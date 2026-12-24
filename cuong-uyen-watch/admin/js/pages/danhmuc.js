import { $, DB, ask, toast, T, put, tag, render, loadForm, formData, logAct, bootAdmin } from '../dungchung.js';

function renderCat() {
  const ps = DB.get('products', []);
  render($('#catBody'), 'tpl-cat-row', DB.get('categories', []), (tr, c) => {
    put(tr, { name: c.name, desc: c.desc || '—', count: ps.filter(p => p.categoryId === c.id).length });
    tag(tr, c.id);
  });
}

function editCat(id) {
  const c = DB.get('categories', []).find(x => x.id === id) || { name: '', desc: '' };
  const f = $('#catf');
  loadForm(f, c);
  f.dataset.id = id || '';
  put($('#dlgCat'), { title: (id ? 'Sửa' : 'Thêm') + ' danh mục' });
  $('#dlgCat').showModal();
}

function saveCat(e) {
  e.preventDefault();
  const id = +e.target.dataset.id || 0;
  const f = formData(e.target);
  f.name = f.name.trim();
  let cs = DB.get('categories', []);
  if (cs.some(x => x.id !== id && x.name.toLowerCase() === f.name.toLowerCase())) return toast('Danh mục này đã tồn tại', 'err');
  if (id) cs = cs.map(x => x.id === id ? { ...x, ...f } : x);
  else cs.push({ id: Date.now(), ...f });
  DB.set('categories', cs);
  logAct(id ? 'Sửa danh mục' : 'Thêm danh mục', f.name);
  $('#dlgCat').close();
  toast('Đã lưu danh mục');
  renderCat();
}

function delCat(id) {
  const c = DB.get('categories', []).find(x => x.id === id);
  if (!c) return;
  const ps = DB.get('products', []), n = ps.filter(p => p.categoryId === id).length;
  if (!ask('Xóa danh mục "' + c.name + '"?' + (n ? '\nCó ' + n + ' sản phẩm thuộc danh mục này, các sản phẩm đó sẽ chuyển về "Chưa phân loại".' : ''))) return;
  DB.set('products', ps.map(p => p.categoryId === id ? { ...p, categoryId: 0 } : p));
  DB.set('categories', DB.get('categories', []).filter(x => x.id !== id));
  logAct('Xóa danh mục', c.name);
  toast('Đã xóa danh mục');
  renderCat();
}

bootAdmin('cat', () => {
  renderCat();
  $('#catf').addEventListener('submit', saveCat);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editCat') editCat(+b.dataset.id || 0);
    if (b.dataset.act === 'delCat') delCat(+b.dataset.id);
    if (b.dataset.act === 'viewCat') location.href = 'products.html?cat=' + encodeURIComponent(b.dataset.id);
  });
});
