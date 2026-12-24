import { $, DB, fmt, ask, toast, can, put, tag, applyPerms, render, loadForm, formData, sumOk, custOrders, odate, logAct, orderRows, setPeriod, inPer, mountPerbars, hbars, bootAdmin } from '../dungchung.js';

let cq = '', detailId = null;

function drawCust() {
  const q = cq.trim().toLowerCase();
  const us = DB.get('users', []).filter(u => u.role === 'user' && (u.name + ' ' + u.email + ' ' + u.phone).toLowerCase().includes(q));
  render($('#custBody'), 'tpl-cust-row', us, (tr, u) => {
    const o = custOrders(u);
    put(tr, {
      name: u.name, email: u.email, phone: u.phone, created: u.created ? new Date(u.created).toLocaleDateString('vi-VN') : '—',
      orders: o.length, spent: fmt(sumOk(o)), last: o[0] ? o[0].date : 'Chưa mua'
    });
    tag(tr, u.id);
    applyPerms(tr);
  });
}

function renderUsr() {
  $('#p-usr').hidden = false;
  $('#p-custDetail').hidden = true;
  $('#cs').value = cq;
  drawCust();
}

function renderCustDetail(id, reset = false) {
  detailId = id;
  if (reset) setPeriod('all', '', 'custDetail');
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return renderUsr();
  $('#p-usr').hidden = true;
  $('#p-custDetail').hidden = false;

  const os = custOrders(u).filter(o => inPer(odate(o).getTime())), bought = {};
  os.filter(o => o.status !== 'Đã hủy').forEach(o => o.items.forEach(i => {
    bought[i.name] = (bought[i.name] || 0) + i.qty;
  }));
  const fav = Object.entries(bought).sort((a, b) => b[1] - a[1]).slice(0, 3);

  $('#cdName').textContent = u.name;
  $('#cdEdit').dataset.id = u.id;
  $('#cdEmail').textContent = u.email;
  $('#cdPhone').textContent = u.phone;
  $('#cdAddr').textContent = u.addr || 'Chưa có địa chỉ';
  $('#cdCreated').textContent = u.created ? new Date(u.created).toLocaleDateString('vi-VN') : '—';
  mountPerbars(() => renderCustDetail(id));
  $('#cdOrders').textContent = os.length;
  $('#cdSpent').textContent = fmt(sumOk(os));
  $('#cdDone').textContent = os.filter(o => o.status === 'Hoàn thành').length;
  $('#cdCancel').textContent = os.filter(o => o.status === 'Đã hủy').length;
  $('#hbFav').hidden = !fav.length;
  hbars('hbFav', fav, n => n + ' cái');
  orderRows($('#cdOrdBody'), os, false);
}

function editC(id) {
  const u = DB.get('users', []).find(x => x.id === id) || { name: '', email: '', phone: '', addr: '', pass: '' };
  const f = $('#cf');
  loadForm(f, u);
  f.dataset.id = id || '';
  const showPw = can('pw') || !id;
  f.elements.pass.disabled = !showPw;
  $('#cfPassWrap').hidden = !showPw;
  $('#cfPassLbl').textContent = can('pw') ? 'Mật khẩu' : 'Mật khẩu tạm';
  if (!can('pw')) f.elements.pass.value = '';
  put($('#dlgCust'), { title: (id ? 'Sửa' : 'Thêm') + ' khách hàng' });
  $('#dlgCust').showModal();
}

function saveCust(e) {
  e.preventDefault();
  const id = +e.target.dataset.id || 0;
  const f = formData(e.target);
  let us = DB.get('users', []);
  if (us.some(x => x.id !== id && x.email.toLowerCase() === f.email.toLowerCase())) return toast('Email đã tồn tại', 'err');
  if (id) us = us.map(x => x.id === id ? { ...x, ...f } : x);
  else us.push({ id: Date.now(), ...f, role: 'user', created: Date.now() });
  DB.set('users', us);
  logAct(id ? 'Sửa khách hàng' : 'Thêm khách hàng', f.name);
  $('#dlgCust').close();
  toast('Đã lưu');
  if (detailId && !$('#p-custDetail').hidden) renderCustDetail(detailId);
  else renderUsr();
}

function delC(id) {
  if (!can('delUsr')) return toast('Bạn không có quyền xóa khách hàng', 'err');
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  if (!ask('Xóa khách hàng "' + u.name + '"? Các đơn hàng cũ của khách vẫn được giữ lại.')) return;
  DB.set('users', DB.get('users', []).filter(x => x.id !== id));
  logAct('Xóa khách hàng', u.name);
  toast('Đã xóa khách hàng');
  renderUsr();
}

bootAdmin('usr', () => {
  renderUsr();
  $('#cf').addEventListener('submit', saveCust);
  $('#cs').addEventListener('input', e => { cq = e.target.value; drawCust(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editC') editC(+b.dataset.id || 0);
    if (b.dataset.act === 'delC') delC(+b.dataset.id);
    if (b.dataset.act === 'custDetail') renderCustDetail(+b.dataset.id, true);
    if (b.dataset.act === 'tab' && b.dataset.tab === 'usr') renderUsr();
  });
});
