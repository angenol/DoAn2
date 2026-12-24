import { $ } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { discountPct } from '../Dungchung/banggia.js';
import { watchImg } from '../Dungchung/danhmuc.js';
import { renderGrid, initShell } from '../ungdung.js';

initShell();

const ps = DB.get('products', []);
const hero = $('#heroImg');
if (hero && ps[0]) {
  hero.src = watchImg(ps[0]);
  hero.dataset.pid = ps[0].id;
}

const cats = DB.get('categories', []);
$('#catSection').hidden = !cats.length;
$('#cats').replaceChildren(...cats.map(c => {
  const n = document.getElementById('tpl-cat').content.firstElementChild.cloneNode(true);
  n.href = 'sanpham.html?cat=' + c.id;
  $('[data-f="name"]', n).textContent = c.name;
  $('[data-f="count"]', n).textContent = ps.filter(p => p.categoryId === c.id).length + ' sản phẩm';
  n.title = c.desc || '';
  return n;
}));

renderGrid($('#featured'), ps.slice(0, 4), 'Chưa có sản phẩm.');
const sale = ps.filter(p => discountPct(p) > 0 && p.stock > 0).slice(0, 4);
renderGrid($('#sale'), sale, 'Hiện chưa có sản phẩm giảm giá.');
