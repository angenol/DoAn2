import { $, fmt } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { STATUS } from '../Dungchung/banggia.js';
import { getProduct } from '../Dungchung/danhmuc.js';
import { Auth } from '../Dungchung/xacthuc.js';
import { initShell } from '../ungdung.js';

initShell();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeStat(label, value) {
  const card = el('div', 'stat', label);
  card.appendChild(el('b', '', value));
  return card;
}

function makeLine(labelNode, valueText, extraClass = '', valueClass = '') {
  const row = el('div', extraClass ? `line ${extraClass}` : 'line');
  const span = document.createElement('span');
  if (labelNode instanceof Node) {
    span.appendChild(labelNode);
  } else {
    span.textContent = labelNode;
  }
  const b = el('b', valueClass, valueText);
  row.append(span, b);
  return row;
}

const u = Auth.user();
if (!u) {
  location.href = 'dangnhap.html?next=donhang.html';
} else {
  const mine = DB.get('orders', []).filter(o => o.userId === u.id || (!o.userId && u.phone && o.phone === u.phone));
  const sel = $('#statusFilter');
  const box = $('#orderList');
  const cls = { 'Chờ xử lý': 'wait', 'Đang giao': 'ship', 'Hoàn thành': 'done', 'Đã hủy': 'cancel' };

  function draw() {
    const st = sel.value;
    const list = mine.filter(o => !st || o.status === st);
    const spent = mine.filter(o => o.status !== 'Đã hủy').reduce((t, o) => t + o.total, 0);
    const doneCount = mine.filter(o => o.status === 'Hoàn thành').length;

    $('#orderStats').replaceChildren(
      makeStat('Tổng số đơn', String(mine.length)),
      makeStat('Đã hoàn thành', String(doneCount)),
      makeStat('Tổng chi tiêu', fmt(spent))
    );

    if (!list.length) {
      if (mine.length) {
        box.replaceChildren(el('p', 'empty', 'Không có đơn hàng nào ở trạng thái này.'));
      } else {
        const emptyBox = el('div', 'box empty');
        const shopLink = el('a', 'btn', 'Mua sắm ngay');
        shopLink.href = 'sanpham.html';
        emptyBox.append(el('p', '', 'Bạn chưa có đơn hàng nào.'), shopLink);
        box.replaceChildren(emptyBox);
      }
      return;
    }

    const cards = list.map(o => {
      const card = el('article', 'ord');

      const head = el('div', 'ord-head');
      const headLeft = document.createElement('div');
      headLeft.append(el('b', '', `Đơn ${o.id}`), document.createElement('br'), el('small', '', o.date));
      head.append(headLeft, el('span', `badge-st ${cls[o.status] || ''}`, o.status));

      const itemsBox = el('div', 'ord-items');
      o.items.forEach(i => {
        const p = i.id ? getProduct(i.id) : null;
        const label = document.createDocumentFragment();
        if (p) {
          const link = el('a', '', i.name);
          link.href = `chitiet.html?id=${p.id}`;
          label.append(link, ` × ${i.qty}`);
        } else {
          label.append(`${i.name} × ${i.qty}`);
        }
        itemsBox.appendChild(makeLine(label, fmt(i.price * i.qty)));
      });

      if (o.discount) itemsBox.appendChild(makeLine(`Mã ${o.coupon}`, '-' + fmt(o.discount)));
      if (o.ship) itemsBox.appendChild(makeLine('Phí giao hàng', fmt(o.ship)));
      itemsBox.appendChild(makeLine('Tổng thanh toán', fmt(o.total), 'total', 'price'));

      const infoParts = [`📍 ${o.addr} · ${o.pay}`];
      if (o.note) infoParts.push(`Ghi chú: ${o.note}`);
      const info = el('small', 'ord-info', infoParts.join(' · '));

      card.append(head, itemsBox, info);
      return card;
    });

    box.replaceChildren(...cards);
  }

  sel.replaceChildren(new Option('Tất cả trạng thái', ''), ...STATUS.map(s => new Option(s, s)));
  sel.addEventListener('change', draw);
  draw();
}
