import { $, fmt, ask, toast } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { COUPONS } from '../Dungchung/banggia.js';
import { watchImg } from '../Dungchung/danhmuc.js';
import { Cart } from '../Dungchung/giohang.js';
import { initShell, syncBadge } from '../ungdung.js';

initShell();

function buildCartRow({ p, qty }) {
  const tr = document.createElement('tr');

  const tdProd = document.createElement('td');
  const prod = document.createElement('div');
  prod.className = 'prod';

  const img = document.createElement('img');
  img.src = watchImg(p);
  img.dataset.pid = p.id;
  img.alt = p.name;

  const info = document.createElement('div');
  const link = document.createElement('a');
  link.href = 'chitiet.html?id=' + p.id;
  const strong = document.createElement('strong');
  strong.textContent = p.name;
  link.appendChild(strong);

  const meta = document.createElement('small');
  meta.textContent = `${p.brand} · còn ${p.stock}`;

  info.append(link, document.createElement('br'), meta);
  prod.append(img, info);
  tdProd.appendChild(prod);

  const tdPrice = document.createElement('td');
  tdPrice.textContent = fmt(p.price);

  const tdQty = document.createElement('td');
  const qtyBox = document.createElement('div');
  qtyBox.className = 'qty';
  qtyBox.dataset.id = p.id;

  const minus = document.createElement('button');
  minus.type = 'button';
  minus.dataset.act = 'minus';
  minus.setAttribute('aria-label', 'Giảm');
  minus.textContent = '-';

  const input = document.createElement('input');
  input.type = 'number';
  input.value = String(qty);
  input.min = '0';
  input.max = String(p.stock);

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.dataset.act = 'plus';
  plus.setAttribute('aria-label', 'Tăng');
  plus.textContent = '+';

  qtyBox.append(minus, input, plus);
  tdQty.appendChild(qtyBox);

  const tdSub = document.createElement('td');
  const subBold = document.createElement('b');
  subBold.textContent = fmt(p.price * qty);
  tdSub.appendChild(subBold);

  const tdDel = document.createElement('td');
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'x';
  delBtn.dataset.delId = p.id;
  delBtn.title = 'Xóa';
  delBtn.textContent = '✕';
  tdDel.appendChild(delBtn);

  tr.append(tdProd, tdPrice, tdQty, tdSub, tdDel);
  return tr;
}

function buildSummaryLine({ p, qty }) {
  const line = document.createElement('div');
  line.className = 'line';

  const label = document.createElement('span');
  label.textContent = `${p.name} (x${qty})`;

  const val = document.createElement('b');
  val.textContent = fmt(p.price * qty);

  line.append(label, val);
  return line;
}

function renderCart() {
  Cart.sanitize();
  const items = Cart.detailed();
  const has = items.length > 0;
  $('#cartFull').hidden = !has;
  $('#cartEmpty').hidden = has;
  syncBadge();
  if (!has) return;

  $('#cartBody').replaceChildren(...items.map(buildCartRow));

  const pr = Cart.pricing();
  $('#sumItems').replaceChildren(...items.map(buildSummaryLine));
  $('#subLine').textContent = fmt(pr.subtotal);
  $('#discRow').hidden = !pr.discount;
  $('#discLabel').textContent = `Mã ${pr.code} (-${pr.pct}%)`;
  $('#discLine').textContent = '-' + fmt(pr.discount);

  const shipEl = $('#shipLine');
  if (pr.ship) {
    shipEl.textContent = fmt(pr.ship);
  } else {
    const ok = document.createElement('span');
    ok.className = 'ok';
    ok.textContent = 'Miễn phí';
    shipEl.replaceChildren(ok);
  }

  $('#totalLine').textContent = fmt(pr.total);
  if (pr.code) $('#couponInput').value = pr.code;
}

const body = $('#cartBody');
body.addEventListener('click', e => {
  const del = e.target.closest('[data-del-id]');
  if (del) {
    if (!ask('Xóa sản phẩm này khỏi giỏ hàng?')) return;
    Cart.set(del.dataset.delId, 0);
    toast('Đã xóa sản phẩm khỏi giỏ hàng');
    return renderCart();
  }
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const box = btn.closest('.qty');
  const cur = parseInt($('input', box).value, 10) || 1;
  changeQty(box.dataset.id, cur + (btn.dataset.act === 'plus' ? 1 : -1));
});

body.addEventListener('change', e => {
  const box = e.target.closest('.qty');
  if (!box) return;
  const v = parseInt(e.target.value, 10);
  changeQty(box.dataset.id, isNaN(v) ? 1 : v);
});

function changeQty(id, want) {
  if (want <= 0) {
    if (!ask('Số lượng về 0 sẽ xóa sản phẩm khỏi giỏ hàng. Bạn có chắc chắn không?')) return renderCart();
    Cart.set(id, 0);
    toast('Đã xóa sản phẩm khỏi giỏ hàng');
    return renderCart();
  }
  const got = Cart.set(id, want);
  if (got < want) toast(`Vượt quá tồn kho (tối đa ${got})`, 'err');
  renderCart();
}

$('#couponBtn').addEventListener('click', () => {
  const code = $('#couponInput').value.trim().toUpperCase();
  const msg = $('#couponMsg');
  if (!code) {
    DB.del('coupon');
    msg.textContent = '';
  } else if (COUPONS[code]) {
    DB.set('coupon', code);
    msg.textContent = `Đã áp dụng mã ${code}: giảm ${COUPONS[code]}%`;
    msg.className = 'coupon-msg ok';
  } else {
    DB.del('coupon');
    msg.textContent = 'Mã ưu đãi không hợp lệ';
    msg.className = 'coupon-msg bad';
  }
  const keep = msg.textContent, cls = msg.className;
  renderCart();
  msg.textContent = keep;
  msg.className = cls;
});

renderCart();
