import { $, DB, ask, toast, put, tag, render, loadForm, formData, logAct, bootAdmin } from '../dungchung.js';

function renderSup() {
  const ps = DB.get('products', []);
  render($('#supBody'), 'tpl-sup-row', DB.get('suppliers', []), (tr, s) => {
    const n = ps.filter(p => p.supplierId === s.id);
    put(tr, { name: s.name, contact: s.contact, phone: s.phone, email: s.email, address: s.address, count: n.length });
    tr.querySelectorAll('[data-if="note"]').forEach(el => { el.hidden = !s.note; });
    if (s.note) put(tr, { note: s.note });
    tr.querySelectorAll('[data-if="names"]').forEach(el => { el.hidden = !n.length; });
    if (n.length) put(tr, { names: n.slice(0, 2).map(p => p.name).join(', ') + (n.length > 2 ? '…' : '') });
    tag(tr, s.id);
  });
}

function editS(id) {
  const s = DB.get('suppliers', []).find(x => x.id === id) || { name: '', contact: '', phone: '', email: '', address: '', note: '' };
  const f = $('#sf');
  loadForm(f, s);
  f.dataset.id = id || '';
  put($('#dlgSup'), { title: (id ? 'Sửa' : 'Thêm') + ' nhà cung cấp' });
  $('#dlgSup').showModal();
}

function saveSup(e) {
  e.preventDefault();
  const id = +e.target.dataset.id || 0;
  const f = formData(e.target);
  let ss = DB.get('suppliers', []);
  if (ss.some(x => x.id !== id && x.name.trim().toLowerCase() === f.name.trim().toLowerCase())) return toast('Nhà cung cấp này đã tồn tại', 'err');
  if (id) ss = ss.map(x => x.id === id ? { ...x, ...f } : x);
  else ss.push({ id: Date.now(), ...f });
  DB.set('suppliers', ss);
  logAct(id ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp', f.name);
  $('#dlgSup').close();
  toast('Đã lưu');
  renderSup();
}

function delS(id) {
  const s = DB.get('suppliers', []).find(x => x.id === id), ps = DB.get('products', []);
  if (!s) return;
  const n = ps.filter(p => p.supplierId === id).length;
  if (!ask('Xóa nhà cung cấp "' + s.name + '"?' + (n ? '\nCó ' + n + ' sản phẩm đang dùng nhà cung cấp này, các sản phẩm đó sẽ chuyển về "Chưa chọn".' : ''))) return;
  DB.set('products', ps.map(p => p.supplierId === id ? { ...p, supplierId: 0 } : p));
  DB.set('suppliers', DB.get('suppliers', []).filter(x => x.id !== id));
  logAct('Xóa nhà cung cấp', s.name);
  toast('Đã xóa nhà cung cấp');
  renderSup();
}

bootAdmin('sup', () => {
  renderSup();
  $('#sf').addEventListener('submit', saveSup);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editS') editS(+b.dataset.id || 0);
    if (b.dataset.act === 'delS') delS(+b.dataset.id);
  });
});
