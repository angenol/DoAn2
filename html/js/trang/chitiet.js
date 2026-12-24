import { $, $$, fmt } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { discountPct } from '../Dungchung/banggia.js';
import { getCategory, getProduct, watchImg } from '../Dungchung/danhmuc.js';
import { Cart } from '../Dungchung/giohang.js';
import { renderGrid, initShell, syncBadge } from '../ungdung.js';

initShell();

function parseSpecs(p) {
  const rows = String(p.specsText || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':');
    return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null;
  }).filter(Boolean);
  if (rows.length) return rows;
  return [
    ['Thương hiệu', p.brand],
    ['Danh mục', (getCategory(p.categoryId) || {}).name || 'Chưa phân loại'],
    ['Đối tượng', p.type],
    ['Bảo hành', '5 năm chính hãng'],
    ['Tình trạng', p.stock > 0 ? `Còn ${p.stock} sản phẩm` : 'Hết hàng']
  ];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const id = Number(new URLSearchParams(location.search).get('id'));
const p = getProduct(id);
const box = $('#detailBox');

if (!p) {
  const empty = el('div', 'box empty');
  const back = el('a', 'btn', '← Xem tất cả sản phẩm');
  back.href = 'sanpham.html';
  empty.append(
    el('h2', '', 'Không tìm thấy sản phẩm'),
    el('p', '', 'Sản phẩm có thể đã bị xóa.'),
    back
  );
  box.replaceChildren(empty);
  $('#detailExtra').hidden = true;
} else {
  document.title = p.name + ' | Cường Uyên Watches';
  $('#crumbName').textContent = p.name;

  const pct = discountPct(p);
  const out = p.stock <= 0;
  const cat = getCategory(p.categoryId);

  const detail = el('div', 'detail');
  const imgBox = el('div', 'imgbox2');
  const img = document.createElement('img');
  img.src = watchImg(p);
  img.dataset.pid = p.id;
  img.alt = p.name;
  imgBox.appendChild(img);
  if (pct) imgBox.appendChild(el('span', 'tag', `-${pct}%`));

  const info = document.createElement('div');
  const meta = document.createElement('small');
  meta.append(`${p.brand} · ${p.type}`);
  if (cat) {
    meta.append(' · ');
    const catLink = el('a', '', cat.name);
    catLink.href = `sanpham.html?cat=${p.categoryId}`;
    meta.appendChild(catLink);
  }

  const priceRow = el('div', 'price big');
  priceRow.append(fmt(p.price));
  if (p.old > p.price) {
    priceRow.append(' ', el('s', '', fmt(p.old)));
  }

  const statusP = document.createElement('p');
  statusP.append('Tình trạng: ');
  statusP.appendChild(
    out ? el('b', 'bad', 'Hết hàng') : el('b', 'ok', `Còn ${p.stock} sản phẩm`)
  );

  info.append(meta, el('h1', '', p.name), priceRow);

  if (p.old > p.price) {
    info.appendChild(el('p', 'save', `🏷️ Tiết kiệm ${fmt(p.old - p.price)}`));
  }

  info.append(el('p', '', p.desc), statusP);

  if (!out) {
    const qtyBox = el('div', 'qty');
    const minus = el('button', '', '−');
    minus.type = 'button';
    minus.dataset.q = '-1';
    minus.setAttribute('aria-label', 'Giảm');

    const qtyInput = document.createElement('input');
    qtyInput.id = 'qty';
    qtyInput.type = 'number';
    qtyInput.value = '1';
    qtyInput.min = '1';
    qtyInput.max = String(p.stock);

    const plus = el('button', '', '+');
    plus.type = 'button';
    plus.dataset.q = '1';
    plus.setAttribute('aria-label', 'Tăng');

    qtyBox.append(minus, qtyInput, plus);
    info.appendChild(qtyBox);
  }

  const row = el('div', 'row');
  const addBtn = el('button', 'btn big', out ? 'Hết hàng' : 'Thêm vào giỏ');
  addBtn.type = 'button';
  addBtn.dataset.addId = p.id;
  addBtn.disabled = out;

  const buyBtn = el('button', 'btn big alt', 'Mua ngay');
  buyBtn.type = 'button';
  buyBtn.id = 'buyNow';
  buyBtn.disabled = out;

  row.append(addBtn, buyBtn);

  const ticks = el('ul', 'ticks');
  [
    '✔ Hàng chính hãng 100%, bảo hành 5 năm',
    '✔ Miễn phí giao hàng đơn từ 2 triệu',
    '✔ Đổi trả trong 30 ngày'
  ].forEach(t => ticks.appendChild(el('li', '', t)));

  info.append(row, ticks);
  detail.append(imgBox, info);
  box.replaceChildren(detail);

  const descP = document.createElement('p');
  descP.textContent = p.desc;
  $('#t1').replaceChildren(descP);

  const specRows = parseSpecs(p).map(([k, v]) => {
    const tr = document.createElement('tr');
    tr.append(el('th', '', k), el('td', '', v));
    return tr;
  });
  $('#specBody').replaceChildren(...specRows);

  const others = DB.get('products', []).filter(x => x.id !== p.id);
  const rel = [...others.filter(x => x.brand === p.brand), ...others.filter(x => x.brand !== p.brand)].slice(0, 4);
  renderGrid($('#related'), rel, 'Chưa có sản phẩm liên quan.');

  if (!out) {
    const qty = $('#qty');
    const clamp = () => {
      const v = Math.max(1, Math.min(parseInt(qty.value, 10) || 1, p.stock));
      qty.value = v;
      return v;
    };
    $$('[data-q]', box).forEach(b => b.addEventListener('click', () => {
      qty.value = (parseInt(qty.value, 10) || 1) + Number(b.dataset.q);
      clamp();
    }));
    qty.addEventListener('change', clamp);

    $('#buyNow').addEventListener('click', () => {
      if (Cart.add(p.id, clamp())) {
        syncBadge();
        location.href = 'giohang.html';
      }
    });
  }
}

const btns = $$('.tabs button');
btns.forEach(btn => btn.addEventListener('click', () => {
  btns.forEach(b => b.classList.toggle('on', b === btn));
  $$('.tabbody').forEach(panel => { panel.hidden = panel.id !== btn.dataset.t; });
}));
