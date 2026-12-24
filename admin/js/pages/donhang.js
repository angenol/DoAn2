import { $, $$, DB, fmt, ask, toast, can, T, put, render, fillSelect, loadForm, formData, logAct, orderRows, bootAdmin, Auth } from '../dungchung.js';

let addCtx = { ps: [], us: [] };

function stockSync(o, newSt) {
  const was = o.status === 'Đã hủy', will = newSt === 'Đã hủy';
  if (was === will) return true;
  const ps = DB.get('products', []);
  const find = i => ps.find(p => i.id ? p.id === i.id : p.name === i.name);
  if (!will) {
    for (const i of o.items) {
      const p = find(i);
      if (p && p.stock < i.qty) {
        toast('Không đủ tồn kho để khôi phục đơn: ' + p.name, 'err');
        return false;
      }
    }
  }
  o.items.forEach(i => {
    const p = find(i);
    if (p) p.stock += will ? i.qty : -i.qty;
  });
  DB.set('products', ps);
  return true;
}

function renderOrd() {
  orderRows($('#ordBody'), DB.get('orders', []), true, { onSetSt: setSt });
}

function setSt(id, s) {
  const o = DB.get('orders', []).find(x => x.id === id);
  if (!o) return;
  if (!ask('Đổi trạng thái đơn ' + id + ' thành "' + s + '"?' + (s === 'Đã hủy' ? '\nHàng trong đơn sẽ được hoàn về kho.' : ''))) return renderOrd();
  if (!stockSync(o, s)) return renderOrd();
  DB.set('orders', DB.get('orders', []).map(x => x.id === id ? { ...x, status: s } : x));
  logAct('Đổi trạng thái đơn', id + ' → ' + s);
  toast('Đã cập nhật trạng thái' + (s === 'Đã hủy' ? ' (đã hoàn hàng về kho)' : ''));
}

function editO(id) {
  const o = DB.get('orders', []).find(x => x.id === id);
  if (!o) return;
  const f = $('#of');
  const pay = f.elements.pay;
  if (![...pay.options].some(op => op.value === o.pay)) pay.append(new Option(o.pay, o.pay));
  loadForm(f, o);
  f.dataset.id = id;
  put($('#dlgOrder'), { id: o.id, total: fmt(o.total) });
  $('#ofItems').replaceChildren(...o.items.map(i => {
    const l = T('tpl-item-line');
    put(l, { text: i.name + ' ×' + i.qty + ' – ' + fmt(i.price * i.qty) });
    return l;
  }));
  $('#dlgOrder').showModal();
}

function saveOrder(e) {
  e.preventDefault();
  const id = e.target.dataset.id;
  const o = DB.get('orders', []).find(x => x.id === id);
  if (!o) return;
  const f = formData(e.target);
  if (!ask('Lưu thay đổi cho đơn ' + id + '?')) return;
  if (!stockSync(o, f.status)) return;
  DB.set('orders', DB.get('orders', []).map(x => x.id === id ? { ...x, ...f } : x));
  logAct('Sửa đơn hàng', id);
  $('#dlgOrder').close();
  toast('Đã lưu đơn hàng');
  renderOrd();
}

function delO(id) {
  if (!can('delOrd')) return toast('Bạn không có quyền xóa đơn hàng', 'err');
  if (!ask('Xóa đơn hàng ' + id + '?')) return;
  DB.set('orders', DB.get('orders', []).filter(o => o.id !== id));
  logAct('Xóa đơn hàng', id);
  toast('Đã xóa đơn hàng');
  renderOrd();
}

function addRow() {
  const r = T('tpl-add-row');
  $('.ps', r).replaceChildren(...addCtx.ps.map(p => {
    const o = new Option(p.name + ' – ' + fmt(p.price) + ' (kho ' + p.stock + ')', p.id);
    o.disabled = p.stock <= 0;
    return o;
  }));
  $('#addRows').append(r);
  calc();
}

function calc() {
  let t = 0;
  $$('#addRows .addrow').forEach(r => {
    const p = addCtx.ps.find(x => x.id === +$('.ps', r).value);
    t += (p ? p.price : 0) * (+$('.pq', r).value || 0);
  });
  $('#addTot').textContent = fmt(t);
  return t;
}

function addO() {
  addCtx = { ps: DB.get('products', []), us: DB.get('users', []).filter(u => u.role === 'user') };
  const f = $('#af');
  f.reset();
  fillSelect(f.elements.uid, addCtx.us, u => u.id, u => u.name + ' – ' + u.phone, 'Khách vãng lai');
  $('#addRows').replaceChildren();
  addRow();
  $('#dlgAdd').showModal();
}

function saveAddOrder(e) {
  e.preventDefault();
  if (!ask('Xác nhận tạo đơn tại cửa hàng với tổng ' + $('#addTot').textContent + '?')) return;
  const f = formData(e.target), need = {};
  $$('#addRows .addrow').forEach(r => {
    const id = +$('.ps', r).value, q = +$('.pq', r).value || 0;
    need[id] = (need[id] || 0) + q;
  });
  const cur = DB.get('products', []);
  for (const id in need) {
    const p = cur.find(x => x.id === +id);
    if (!p || need[id] > p.stock) return toast('Không đủ tồn kho: ' + (p ? p.name : ''), 'err');
  }
  const items = Object.keys(need).map(id => {
    const p = cur.find(x => x.id === +id);
    p.stock -= need[id];
    return { id: p.id, name: p.name, price: p.price, qty: need[id] };
  });
  DB.set('products', cur);
  const me = Auth.user();
  const os = DB.get('orders', []);
  const oid = 'DH' + Date.now().toString().slice(-7);
  os.unshift({
    id: oid, byId: me.id, ts: Date.now(), userId: f.uid ? +f.uid : null, name: f.name, phone: f.phone,
    addr: f.addr || 'Mua tại cửa hàng', note: f.note, pay: f.pay, status: f.status, src: 'Tại cửa hàng', by: me.name,
    date: new Date().toLocaleString('vi-VN'), total: items.reduce((s, i) => s + i.price * i.qty, 0), items
  });
  DB.set('orders', os);
  $('#dlgAdd').close();
  logAct('Tạo đơn tại cửa hàng', oid + ' – ' + fmt(os[0].total));
  toast('Đã tạo đơn hàng');
  renderOrd();
}

bootAdmin('ord', () => {
  renderOrd();
  $('#of').addEventListener('submit', saveOrder);
  $('#af').addEventListener('submit', saveAddOrder);
  $('#addRows').addEventListener('input', calc);
  $('#uid').addEventListener('change', e => {
    const u = addCtx.us.find(x => x.id === +e.target.value);
    if (u) {
      $('#af [name=name]').value = u.name;
      $('#af [name=phone]').value = u.phone;
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editO') editO(b.dataset.id);
    if (b.dataset.act === 'delO') delO(b.dataset.id);
    if (b.dataset.act === 'addO') addO();
    if (b.dataset.act === 'addRow') addRow();
    if (b.dataset.act === 'rmRow') { b.parentNode.remove(); calc(); }
  });
});
