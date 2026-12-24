import { $, DB, fmt, ask, toast, put, flag, tag, render, fillSelect, loadForm, formData, todayS, vnD, sumOk, mineOrders, odate, logAct, logRows, orderRows, period, setPeriod, perVal, inPer, mountPerbars, cols, bootAdmin } from '../dungchung.js';

let stF = 'all', logSel = '', detailId = null;

function renderStaffList() {
  $('#p-staff').hidden = false;
  $('#p-staffDetail').hidden = true;
  if (period.owner !== 'log') setPeriod('day', '', 'log');

  const all = DB.get('users', []).filter(u => u.role === 'staff');
  const us = all.filter(u => stF === 'all' || (u.status || 'working') === stF);
  const L = DB.get('logs', []);
  const sel = all.find(u => String(u.id) === String(logSel));

  $('#sfl [value="all"]').textContent = 'Tất cả (' + all.length + ')';
  $('#sfl [value="working"]').textContent = 'Đang làm việc (' + all.filter(u => u.status !== 'resigned').length + ')';
  $('#sfl [value="resigned"]').textContent = 'Đã nghỉ việc (' + all.filter(u => u.status === 'resigned').length + ')';
  $('#sfl').value = stF;

  render($('#staffBody'), 'tpl-staff-row', us, (tr, u) => {
    const m = mineOrders(u), l = L.find(x => x.uid === u.id), rs = u.status === 'resigned';
    put(tr, { name: u.name, email: u.email, phone: u.phone, joined: vnD(u.joined), orders: m.length, revenue: fmt(sumOk(m)) });
    flag(tr, 'working', !rs);
    flag(tr, 'resigned', rs);
    flag(tr, 'left', rs && !!u.left);
    if (rs && u.left) put(tr, { left: vnD(u.left) });
    flag(tr, 'hasAct', !!l);
    flag(tr, 'noAct', !l);
    if (l) put(tr, { lastT: l.t, lastA: l.action });
    tag(tr, u.id);
  });

  fillSelect($('#lgs'), all, u => u.id, u => u.name + (u.status === 'resigned' ? ' (đã nghỉ việc)' : ''), '— Chọn nhân viên để xem —');
  $('#lgs').value = logSel;
  $('#logBox').hidden = !sel;
  if (sel) {
    mountPerbars(renderStaffList);
    logRows($('#logBody'), L.filter(x => x.uid === sel.id && inPer(x.ts)).slice(0, 200));
  }
}

function renderStaffDetail(id, reset = false) {
  detailId = id;
  if (reset) setPeriod('month', '', 'staffDetail');
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return renderStaffList();
  $('#p-staff').hidden = true;
  $('#p-staffDetail').hidden = false;

  const os = mineOrders(u).filter(o => inPer(odate(o).getTime()));
  const ok = os.filter(o => o.status !== 'Đã hủy');
  const L = DB.get('logs', []).filter(x => x.uid === id && inPer(x.ts));
  const rs = u.status === 'resigned';

  $('#sdName').textContent = u.name;
  $('#sdOk').hidden = rs;
  $('#sdOff').hidden = !rs;
  $('#sdInfo').textContent = u.email + ' · ' + u.phone + ' · Vào làm: ' + vnD(u.joined) + (rs ? ' · Nghỉ việc: ' + vnD(u.left) : '');
  mountPerbars(() => renderStaffDetail(id));

  $('#sdOrders').textContent = os.length;
  $('#sdRev').textContent = fmt(sumOk(os));
  $('#sdDone').textContent = os.filter(o => o.status === 'Hoàn thành').length;
  $('#sdCancel').textContent = os.filter(o => o.status === 'Đã hủy').length;
  $('#sdLogs').textContent = L.length;

  let lb = null, vl = null;
  if (period.mode === 'month') {
    const [y, m] = perVal().split('-').map(Number), n = new Date(y, m, 0).getDate();
    lb = []; vl = [];
    for (let i = 1; i <= n; i++) { lb.push(i); vl.push(sumOk(ok.filter(o => odate(o).getDate() === i))); }
  } else if (period.mode === 'year') {
    lb = []; vl = [];
    for (let i = 0; i < 12; i++) { lb.push('T' + (i + 1)); vl.push(sumOk(ok.filter(o => odate(o).getMonth() === i))); }
  }
  $('#sdChartBox').hidden = !lb;
  if (lb) {
    $('#sdChartTitle').textContent = period.mode === 'month' ? 'theo ngày' : 'theo tháng';
    cols($('#sdChart'), lb, vl);
  }
  orderRows($('#sdOrdBody'), os, false);
  logRows($('#sdLogBody'), L.slice(0, 100));
}

function editSt(id) {
  const u = DB.get('users', []).find(x => x.id === id) || { name: '', email: '', phone: '', pass: '', joined: todayS(), status: 'working', left: '' };
  const f = $('#tf');
  loadForm(f, { ...u, status: u.status || 'working' });
  f.dataset.id = id || '';
  put($('#dlgStaff'), { title: (id ? 'Sửa' : 'Thêm') + ' nhân viên' });
  $('#dlgStaff').showModal();
}

function saveStaff(e) {
  e.preventDefault();
  const id = +e.target.dataset.id || 0;
  const f = formData(e.target);
  let us = DB.get('users', []);
  if (us.some(x => x.id !== id && x.email.toLowerCase() === f.email.toLowerCase())) return toast('Email đã tồn tại', 'err');
  if (f.status === 'working') f.left = '';
  else if (!f.left) f.left = todayS();
  if (id) us = us.map(x => x.id === id ? { ...x, ...f, role: 'staff' } : x);
  else us.push({ id: Date.now(), ...f, role: 'staff' });
  DB.set('users', us);
  logAct(id ? 'Sửa nhân viên' : 'Thêm nhân viên', f.name);
  $('#dlgStaff').close();
  toast(id ? 'Đã cập nhật nhân viên' : 'Đã thêm nhân viên');
  stF = 'all';
  if (detailId && !$('#p-staffDetail').hidden) renderStaffDetail(detailId);
  else renderStaffList();
}

function delSt(id) {
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  if (!ask('Xóa nhân viên "' + u.name + '"?\nNên chọn "Cho nghỉ việc" nếu muốn giữ hồ sơ. Các đơn đã bán vẫn được giữ lại.')) return;
  DB.set('users', DB.get('users', []).filter(x => x.id !== id));
  logAct('Xóa nhân viên', u.name);
  toast('Đã xóa nhân viên');
  renderStaffList();
}

bootAdmin('staff', () => {
  renderStaffList();
  $('#tf').addEventListener('submit', saveStaff);
  $('#sfl').addEventListener('change', e => { stF = e.target.value; renderStaffList(); });
  $('#lgs').addEventListener('change', e => { logSel = e.target.value; renderStaffList(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editSt') editSt(+b.dataset.id || 0);
    if (b.dataset.act === 'delSt') delSt(+b.dataset.id);
    if (b.dataset.act === 'staffDetail') renderStaffDetail(+b.dataset.id, true);
    if (b.dataset.act === 'tab' && b.dataset.tab === 'staff') renderStaffList();
  });
});
