// js/pages/listing.js
import { $ } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { discountPct } from '../Dungchung/banggia.js';
import { renderGrid, initShell } from '../ungdung.js';

export function mountListing(onlySale) {
  initShell();
  const all = DB.get('products', []).filter(p => !onlySale || discountPct(p) > 0);
  const qEl = $('#q'), bEl = $('#b'), tEl = $('#t'), sEl = $('#s'), mEl = $('#m'), cEl = $('#c');

  if (cEl) {
    const cats = DB.get('categories', []);
    cEl.replaceChildren(new Option('Mọi danh mục', ''), ...cats.map(c => new Option(c.name, c.id)));
    const want = new URLSearchParams(location.search).get('cat');
    if (want && cats.some(c => String(c.id) === want)) cEl.value = want;
  }

  if (bEl) {
    const brands = [...new Set(DB.get('products', []).map(p => p.brand))].sort();
    bEl.replaceChildren(new Option('Mọi thương hiệu', ''), ...brands.map(b => new Option(b, b)));
  }

  function run() {
    const q = qEl ? qEl.value.trim().toLowerCase() : '';
    const b = bEl ? bEl.value : '';
    const t = tEl ? tEl.value : '';
    const minDisc = mEl ? parseInt(mEl.value, 10) || 0 : 0;
    const c = cEl ? cEl.value : '';
    const sort = sEl ? sEl.value : '';

    const res = all.filter(p =>
      (!q || (p.name + ' ' + p.brand).toLowerCase().includes(q)) &&
      (!b || p.brand === b) &&
      (!t || p.type === t) &&
      (!c || String(p.categoryId) === c) &&
      discountPct(p) >= minDisc
    );
    if (sort === 'a') res.sort((x, y) => x.price - y.price);
    if (sort === 'd') res.sort((x, y) => y.price - x.price);

    renderGrid($('#list'), res, 'Không tìm thấy sản phẩm phù hợp.');
    const cnt = $('#count');
    if (cnt) cnt.textContent = onlySale ? `Sản phẩm đang giảm giá (${res.length})` : `${res.length} sản phẩm`;
  }

  [qEl, bEl, tEl, sEl, mEl, cEl].filter(Boolean).forEach(el => {
    el.addEventListener('input', run);
    el.addEventListener('change', run);
  });
  run();
}