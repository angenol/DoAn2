import { $, $$, DB, fmt, ask, toast, put, flag, render, vnD, clearPromo, logAct, bootAdmin } from '../dungchung.js';
import { discountPct } from '../../../html/js/Dungchung/banggia.js';

const picked = () => $$('.pk:checked').map(c => +c.value);

function renderPromo() {
  $('#pn').value = 'Khuyến mãi tháng ' + (new Date().getMonth() + 1);
  $('#all').checked = false;
  render($('#promoBody'), 'tpl-promo-row', DB.get('products', []), (tr, p) => {
    $('.pk', tr).value = p.id;
    put(tr, { name: p.name, price: fmt(p.price), old: p.old > p.price ? fmt(p.old) : '—' });
    flag(tr, 'promo', !!p.promo);
    flag(tr, 'pre', !p.promo && p.old > p.price);
    flag(tr, 'none', !p.promo && !(p.old > p.price));
    if (p.promo) put(tr, { promoText: '-' + p.promo.pct + '% · ' + p.promo.name + (p.promo.end ? ' · đến ' + vnD(p.promo.end) : '') });
    else if (p.old > p.price) put(tr, { preText: 'Giảm sẵn -' + discountPct(p) + '%' });
  });
}

function applyPromo() {
  const ids = picked(), pct = +$('#pp').value, name = $('#pn').value.trim() || 'Khuyến mãi', end = $('#pe').value;
  if (!ids.length) return toast('Hãy chọn ít nhất 1 sản phẩm', 'err');
  if (!(pct >= 1 && pct <= 90)) return toast('Phần trăm giảm phải từ 1 đến 90', 'err');
  if (!ask('Áp dụng khuyến mãi "' + name + '" giảm ' + pct + '% cho ' + ids.length + ' sản phẩm?\nGiá bán sẽ thay đổi ngay.')) return;
  DB.set('products', DB.get('products', []).map(p => {
    if (!ids.includes(p.id)) return p;
    const base = p.promo ? p.base : p.price, before = p.promo ? p.oldBefore : p.old;
    return { ...p, base, oldBefore: before, old: base, price: Math.round(base * (100 - pct) / 100 / 1000) * 1000, promo: { name, pct, end } };
  }));
  logAct('Áp dụng khuyến mãi', name + ' -' + pct + '% (' + ids.length + ' sản phẩm)');
  toast('Đã áp dụng cho ' + ids.length + ' sản phẩm');
  renderPromo();
}

function removePromo() {
  const ids = picked();
  if (!ids.length) return toast('Hãy chọn ít nhất 1 sản phẩm', 'err');
  if (!ask('Gỡ khuyến mãi của ' + ids.length + ' sản phẩm và trả về giá cũ?')) return;
  DB.set('products', DB.get('products', []).map(p => ids.includes(p.id) && p.promo ? clearPromo(p) : p));
  logAct('Gỡ khuyến mãi', ids.length + ' sản phẩm');
  toast('Đã gỡ khuyến mãi');
  renderPromo();
}

bootAdmin('promo', () => {
  renderPromo();
  $('#all').addEventListener('change', e => $$('.pk').forEach(c => { c.checked = e.target.checked; }));
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'applyPromo') applyPromo();
    if (b.dataset.act === 'removePromo') removePromo();
  });
});
