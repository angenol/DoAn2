import { $, fmt, ask, toast } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { STATUS } from '../Dungchung/banggia.js';
import { Auth } from '../Dungchung/xacthuc.js';
import { Cart } from '../Dungchung/giohang.js';
import { initShell, syncBadge } from '../ungdung.js';

initShell();
Cart.sanitize();

function makeLine(label, value, extraClass = '', valueClass = '') {
  const row = document.createElement('div');
  row.className = extraClass ? `line ${extraClass}` : 'line';

  const span = document.createElement('span');
  span.textContent = label;

  const b = document.createElement('b');
  if (valueClass) b.className = valueClass;
  if (value instanceof Node) {
    b.appendChild(value);
  } else {
    b.textContent = value;
  }

  row.append(span, b);
  return row;
}

const items = Cart.detailed();
const form = $('#orderForm');

if (!items.length) {
  form.hidden = true;
  $('#orderSide').hidden = true;
  $('#orderEmpty').hidden = false;
} else {
  const pr = Cart.pricing();
  const lines = items.map(({ p, qty }) => makeLine(`${p.name} × ${qty}`, fmt(p.price * qty)));

  if (pr.discount) {
    lines.push(makeLine(`Mã ${pr.code} (-${pr.pct}%)`, '-' + fmt(pr.discount)));
  }

  let shipVal = fmt(pr.ship);
  if (!pr.ship) {
    const ok = document.createElement('span');
    ok.className = 'ok';
    ok.textContent = 'Miễn phí';
    shipVal = ok;
  }
  lines.push(makeLine('Phí giao hàng', shipVal));
  lines.push(makeLine('Tổng', fmt(pr.total), 'total', 'price'));

  $('#orderItems').replaceChildren(...lines);

  const u = Auth.user();
  if (u) {
    if (u.name) form.elements.name.value = u.name;
    if (u.phone) form.elements.phone.value = u.phone;
    if (u.addr) form.elements.addr.value = u.addr;
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    Cart.sanitize();
    const cur = Cart.detailed();
    if (!cur.length) return toast('Giỏ hàng trống hoặc sản phẩm đã hết hàng', 'err');

    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const addr = String(fd.get('addr') || '').trim();
    if (!name || !addr) return toast('Vui lòng nhập đầy đủ họ tên và địa chỉ', 'err');
    if (!/^0\d{9}$/.test(phone)) return toast('Số điện thoại phải gồm 10 số, bắt đầu bằng 0', 'err');

    const sum = Cart.pricing();
    if (!ask(`Xác nhận đặt hàng?\n\nSố sản phẩm: ${cur.reduce((t, i) => t + i.qty, 0)}\nTổng thanh toán: ${fmt(sum.total)}\nGiao tới: ${addr}`)) return;

    const ps = DB.get('products', []);
    for (const it of cur) {
      const p = ps.find(x => x.id === it.id);
      if (!p || it.qty > p.stock) return toast(`Sản phẩm "${it.p.name}" không đủ hàng trong kho`, 'err');
    }
    cur.forEach(it => { ps.find(x => x.id === it.id).stock -= it.qty; });
    DB.set('products', ps);

    const price = Cart.pricing();
    const orders = DB.get('orders', []);
    const code = 'DH' + Date.now().toString().slice(-7);
    orders.unshift({
      id: code,
      userId: u ? u.id : null,
      name, phone, addr,
      note: String(fd.get('note') || '').trim(),
      pay: String(fd.get('pay') || 'Thanh toán khi nhận hàng (COD)'),
      status: STATUS[0],
      ts: Date.now(),
      date: new Date().toLocaleString('vi-VN'),
      coupon: price.code,
      discount: price.discount,
      ship: price.ship,
      total: price.total,
      items: cur.map(i => ({ id: i.id, name: i.p.name, price: i.p.price, qty: i.qty }))
    });
    DB.set('orders', orders);
    Cart.clear();
    syncBadge();

    form.hidden = true;
    $('#orderSide').hidden = true;
    $('#orderDone').hidden = false;
    $('#orderCode').textContent = code;
    $('#historyLink').hidden = !u;
    toast('Đặt hàng thành công! Mã đơn: ' + code);
  });
}
