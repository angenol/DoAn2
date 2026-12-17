/* ===== Trang quản trị: CHỈ xử lý logic. Giao diện nằm trong index.html + admin.css =====
   JS nhân bản các <template> trong HTML rồi điền dữ liệu (data-f="tên") – không tạo HTML bằng chuỗi. */

let tab = 'dash';

/* ---------- Vai trò & phân quyền ---------- */
const ROLE = { admin: 'Quản trị', staff: 'Nhân viên', user: 'Khách hàng' };
const PERMS = {
  admin: ['dash', 'prod', 'cat', 'sup', 'ord', 'promo', 'stats', 'staff', 'usr', 'delProd', 'delOrd', 'delUsr', 'price', 'pw', 'revenue'],
  /* Nhân viên vận hành: xem tổng quan (không doanh thu), thêm/sửa sản phẩm & tồn kho (không đổi giá, không xóa),
     xử lý đơn hàng (đổi trạng thái, sửa, tạo đơn tại cửa hàng, không xóa), chăm sóc khách hàng (xem/sửa thông tin,
     không xóa, không xem mật khẩu). Không: nhà cung cấp, khuyến mãi/giá, thống kê doanh thu, quản lý nhân viên. */
  staff: ['dash', 'prod', 'ord', 'usr']
};
const can = k => (PERMS[(Auth.user() || {}).role] || []).includes(k);
const PAY_DEFAULT = 'Thanh toán khi nhận hàng (COD)';

/* ---------- Hàm hỗ trợ đổ dữ liệu vào giao diện có sẵn ---------- */
const T = id => document.getElementById(id).content.firstElementChild.cloneNode(true);

/* Điền dữ liệu vào phần tử có data-f="khóa" (ảnh -> src, ô nhập -> value, còn lại -> chữ) */
function put(root, data) {
  Object.keys(data).forEach(k => {
    const sel = `[data-f="${k}"]`;
    const els = $$(sel, root);
    if (root.matches && root.matches(sel)) els.unshift(root);
    els.forEach(el => {
      const v = data[k];
      if (el.tagName === 'IMG') el.src = v;
      else if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.value = v;
      else el.textContent = v;
    });
  });
}
/* Bật/tắt phần tử có data-if="khóa" */
const flag = (root, key, on) => $$(`[data-if="${key}"]`, root).forEach(el => {
  el.hidden = !on;
});
/* Gắn id vào các nút thao tác của một dòng */
const tag = (root, id) => $$('[data-act],[data-change]', root).forEach(el => {
  el.dataset.id = id;
});
/* Ẩn các phần tử data-perm mà vai trò hiện tại không được dùng */
const applyPerms = (root = document) => $$('[data-perm]', root).forEach(el => {
  el.hidden = !can(el.dataset.perm);
});
/* Nhân bản mẫu cho từng phần tử của danh sách */
function render(tbody, tpl, list, fn) {
  tbody.replaceChildren(...list.map((x, i) => {
    const n = T(tpl);
    fn(n, x, i);
    return n;
  }));
  const wrap = tbody.closest('.tablewrap');
  if (wrap) {
    wrap.hidden = !list.length;
    if (wrap.nextElementSibling) wrap.nextElementSibling.hidden = list.length > 0;
  }
}
function fillSelect(sel, items, val, txt, first) {
  const opts = first != null ? [new Option(first, '')] : [];
  items.forEach(i => opts.push(new Option(txt(i), val(i))));
  sel.replaceChildren(...opts);
}
function loadForm(f, o) {
  f.reset();
  [...f.elements].forEach(el => {
    if (el.name && el.name in o) el.value = o[el.name] == null ? '' : o[el.name];
  });
}
const formData = f => Object.fromEntries(new FormData(f));
const openPanel = name => {
  $$('.panel').forEach(p => {
    p.hidden = p.id !== 'p-' + name;
  });
};

/* ---------- Khởi động / đăng nhập ---------- */
function boot() {
  expirePromos();
  if (!DB.get('supSeeded')) {
    let ss = DB.get('suppliers', []), ps = DB.get('products', []);
    if (!ss.length) {
      [...new Set(ps.map(p => p.brand))].forEach((b, i) => ss.push({
        id: Date.now() + i, name: 'Nhà phân phối ' + b + ' Việt Nam', contact: 'Phòng kinh doanh',
        phone: '028 3800 000' + i, email: 'sales' + i + '@' + b.toLowerCase().replace(/\s/g, '') + '.vn',
        address: 'TP. Hồ Chí Minh', note: 'Dữ liệu mẫu – hãy cập nhật thông tin thật'
      }));
      ps = ps.map(p => ({ ...p, supplierId: p.supplierId || (ss.find(s => s.name.includes(p.brand)) || {}).id || 0 }));
    }
    DB.set('suppliers', ss);
    DB.set('products', ps);
    DB.set('supSeeded', 1);
  }
  if (!DB.get('staffSeeded')) {
    const us = DB.get('users', []);
    if (!us.some(x => x.email === 'nhanvien@cuonguyen.vn')) {
      us.push({ id: Date.now(), name: 'Nhân viên Demo', email: 'nhanvien@cuonguyen.vn', phone: '0922222222', pass: 'nhanvien123', role: 'staff' });
    }
    DB.set('users', us);
    DB.set('staffSeeded', 1);
  }

  const u = Auth.user();
  const ok = !!u && u.role !== 'user';
  $('#navWho').hidden = !ok;
  $('#out').hidden = !ok;
  $('#navSite').textContent = ok ? 'Xem website' : 'Về website';
  $('#gate').hidden = ok;
  $('#app').hidden = !ok;

  if (!ok) {
    $('#gateDenied').hidden = !u;
    noFill($('#f'));
    return;
  }
  $('#navWho').textContent = u.name + ' · ' + ROLE[u.role];
  applyPerms();
  show();
}

function noFill(f) {
  f.setAttribute('autocomplete', 'off');
  $$('input', f).forEach(i => {
    i.setAttribute('autocomplete', i.type === 'password' ? 'new-password' : 'off');
    i.setAttribute('readonly', '');
    i.addEventListener('focus', () => i.removeAttribute('readonly'), { once: true });
    i.value = '';
  });
  setTimeout(() => $$('input[readonly]', f).forEach(i => {
    i.value = '';
  }), 300);
}

function show() {
  if (!can(tab)) tab = 'dash';
  $$('.side a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  ({ dash, prod, cat: catTab, sup, ord, promo, stats, staff: staffTab, usr })[tab]();
}

/* ---------- Tổng quan ---------- */
function dash() {
  openPanel('dash');
  const o = DB.get('orders', []);
  $('#dProd').textContent = DB.get('products', []).length;
  $('#dOrd').textContent = o.length;
  $('#dCus').textContent = DB.get('users', []).filter(u => u.role === 'user').length;
  $('#dRev').textContent = fmt(sumOk(o));
  orderRows($('#dashOrders'), o.slice(0, 5), false);
}

/* Bảng đơn hàng dùng chung (edit = có chọn trạng thái + nút Sửa/Xóa) */
function orderRows(tbody, list, edit) {
  render(tbody, 'tpl-order-row', list, (tr, o) => {
    put(tr, { id: o.id, name: o.name, contact: o.phone + ' – ' + o.addr, total: fmt(o.total), date: o.date, status: o.status });
    flag(tr, 'src', !!o.src);
    if (o.src) put(tr, { src: o.src + (o.by ? ' · ' + o.by : '') });
    $('[data-items]', tr).replaceChildren(...o.items.map(i => {
      const l = T('tpl-item-line');
      put(l, { text: i.name + ' ×' + i.qty });
      return l;
    }));
    if (edit) {
      $$('[data-view]', tr).forEach(e => e.remove());
      $('.status-sel', tr).value = o.status;
      tag(tr, o.id);
      applyPerms(tr);
    } else {
      $$('[data-edit]', tr).forEach(e => e.remove());
    }
  });
}

/* ---------- Sản phẩm ---------- */
function prod() {
  openPanel('prod');
  const sn = id => {
    const s = DB.get('suppliers', []).find(x => x.id === id);
    return s ? s.name : '—';
  };
  /* bộ lọc theo danh mục (giữ lựa chọn hiện tại) */
  const sel = $('#pcat'), keep = sel.value;
  fillSelect(sel, DB.get('categories', []), c => c.id, c => c.name, 'Mọi danh mục');
  sel.append(new Option('Chưa phân loại', '0'));
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : '';
  const list = DB.get('products', []).filter(p => sel.value === '' || String(p.categoryId || 0) === sel.value);
  render($('#prodBody'), 'tpl-prod-row', list, (tr, p) => {
    put(tr, { img: watchImg(p), name: p.name, brand: p.brand, category: (getCategory(p.categoryId) || {}).name || 'Chưa phân loại', supplier: sn(p.supplierId), price: fmt(p.price), stock: p.stock });
    tag(tr, p.id);
    applyPerms(tr);
  });
}

function editP(id) {
  const p = DB.get('products', []).find(x => x.id === id) ||
    { name: '', brand: '', type: 'Nam', price: '', old: 0, stock: 10, img: '', desc: '', color: '#1b1b1b', specsText: '' };
  const f = $('#pf');
  fillSelect(f.elements.supplierId, DB.get('suppliers', []), s => s.id, s => s.name, '— Chưa chọn —');
  fillSelect(f.elements.categoryId, DB.get('categories', []), c => c.id, c => c.name, '— Chưa phân loại —');
  loadForm(f, { ...p, supplierId: p.supplierId || '', categoryId: p.categoryId || '' });
  refreshPreview();
  f.dataset.id = id || '';
  /* nhân viên nhập được giá khi thêm sản phẩm mới, nhưng không đổi được giá sản phẩm đã có */
  const lockPrice = !can('price') && !!id;
  f.elements.price.readOnly = lockPrice;
  f.elements.old.readOnly = lockPrice;
  f.elements.price.title = lockPrice ? 'Chỉ quản trị được đổi giá' : '';
  put($('#dlgProd'), { title: (id ? 'Sửa' : 'Thêm') + ' sản phẩm' });
  $('#dlgProd').showModal();
}
function saveProd(e) {
  e.preventDefault();
  const id = +e.target.dataset.id || 0;
  const f = formData(e.target);
  ['price', 'old', 'stock'].forEach(k => {
    f[k] = +f[k] || 0;
  });
  f.supplierId = f.supplierId ? +f.supplierId : 0;
  f.categoryId = f.categoryId ? +f.categoryId : 0;
  if (!can('price') && id) {
    const o0 = DB.get('products', []).find(x => x.id === id);
    f.price = o0 ? o0.price : f.price;
    f.old = o0 ? o0.old : f.old;
  }
  let ps = DB.get('products', []);
  if (id) {
    ps = ps.map(x => {
      if (x.id !== id) return x;
      const n = { ...x, ...f };
      if (x.promo && f.price !== x.price) {
        delete n.promo;
        delete n.base;
        delete n.oldBefore;
      }
      return n;
    });
  } else {
    ps.push({ id: Date.now(), ...f });
  }
  if (!DB.set('products', ps)) return toast('Không đủ dung lượng lưu trữ trình duyệt – hãy chọn ảnh nhỏ hơn', 'err');
  logAct(id ? 'Sửa sản phẩm' : 'Thêm sản phẩm', f.name);
  $('#dlgProd').close();
  toast('Đã lưu');
  prod();
}
/* ---------- Tải ảnh sản phẩm (JPG/PNG) ---------- */
const IMG_MAX_FILE = 25 * 1024 * 1024;  /* tối đa 25MB cho file gốc (ảnh sẽ được thu nhỏ trước khi lưu) */
const IMG_MAX_SAVED = 700 * 1024;       /* ảnh lưu lại tối đa ~700KB để không đầy localStorage */

function imgHint(msg, bad) {
  const h = $('#pfImgHint');
  h.textContent = msg;
  h.classList.toggle('bad', !!bad);
}
/* Ảnh xem trước: ảnh đã tải, hoặc ảnh vẽ theo màu mặt đang chọn */
function refreshPreview() {
  const f = $('#pf');
  const img = f.elements.img.value;
  $('#pfPreview').src = img || watchImg({ id: +f.dataset.id || 1, brand: f.elements.brand.value, color: f.elements.color.value });
  if (img) imgHint('Đã có ảnh sản phẩm. Chọn file khác để thay thế.');
  else imgHint('Chưa tải ảnh – đang dùng ảnh vẽ theo màu mặt đồng hồ.');
}
/* Thu nhỏ ảnh bằng canvas. JPG giữ JPG, WebP giữ WebP, các loại khác (PNG, GIF, BMP, SVG, AVIF…) lưu PNG để giữ nền trong suốt.
   Nếu vẫn quá nặng thì chuyển sang JPG (nền trắng). */
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const w0 = im.naturalWidth || 400, h0 = im.naturalHeight || 400;   /* SVG có thể không có kích thước */
      const first = file.type === 'image/jpeg' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/png';
      const types = first === 'image/jpeg' ? ['image/jpeg'] : [first, 'image/jpeg'];
      let out = '';
      for (const type of types) {
        for (const max of [900, 700, 500, 360]) {
          const k = Math.min(1, max / Math.max(w0, h0));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w0 * k));
          cv.height = Math.max(1, Math.round(h0 * k));
          const ctx = cv.getContext('2d');
          if (type === 'image/jpeg') {
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, cv.width, cv.height);
          }
          ctx.drawImage(im, 0, 0, cv.width, cv.height);
          out = cv.toDataURL(type, 0.85);
          if (out.length <= IMG_MAX_SAVED) return resolve(out);
        }
      }
      out.length <= IMG_MAX_SAVED * 2 ? resolve(out) : reject(new Error('big'));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('bad'));
    };
    im.src = url;
  });
}
async function pickImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (!/^image\//.test(file.type)) {
    e.target.value = '';
    return imgHint('File này không phải ảnh. Hãy chọn một tệp ảnh.', true);
  }
  if (file.size > IMG_MAX_FILE) {
    e.target.value = '';
    return imgHint('Ảnh quá lớn (tối đa 25MB). Hãy chọn ảnh nhỏ hơn.', true);
  }
  try {
    $('#pf').elements.img.value = await shrinkImage(file);
    refreshPreview();
    toast('Đã tải ảnh lên');
  } catch (err) {
    e.target.value = '';
    imgHint(err.message === 'big' ? 'Ảnh quá nặng, hãy chọn ảnh khác.' : 'Trình duyệt không đọc được định dạng ảnh này, hãy chọn ảnh khác (JPG, PNG, WebP…).', true);
  }
}
function clearImage() {
  $('#pf').elements.img.value = '';
  $('#pfFile').value = '';
  refreshPreview();
}

function delP(id) {
  if (!can('delProd')) return toast('Bạn không có quyền xóa sản phẩm', 'err');
  if (!ask('Xóa sản phẩm này?')) return;
  const p = DB.get('products', []).find(x => x.id === id);
  DB.set('products', DB.get('products', []).filter(x => x.id !== id));
  logAct('Xóa sản phẩm', p ? p.name : id);
  prod();
}

/* ---------- Đơn hàng ---------- */
function ord() {
  openPanel('ord');
  orderRows($('#ordBody'), DB.get('orders', []), true);
}

/* Hủy đơn -> trả hàng về kho; khôi phục đơn đã hủy -> trừ kho lại. Trả false nếu không thực hiện được */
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
function setSt(id, s) {
  const o = DB.get('orders', []).find(x => x.id === id);
  if (!o) return;
  if (!ask('Đổi trạng thái đơn ' + id + ' thành "' + s + '"?' + (s === 'Đã hủy' ? '\nHàng trong đơn sẽ được hoàn về kho.' : ''))) return ord();
  if (!stockSync(o, s)) return ord();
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
  ord();
}
function delO(id) {
  if (!can('delOrd')) return toast('Bạn không có quyền xóa đơn hàng', 'err');
  if (!ask('Xóa đơn hàng ' + id + '?')) return;
  DB.set('orders', DB.get('orders', []).filter(o => o.id !== id));
  logAct('Xóa đơn hàng', id);
  toast('Đã xóa đơn hàng');
  ord();
}

/* ---------- Thêm đơn tại cửa hàng ---------- */
let addCtx = { ps: [], us: [] };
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
  ord();
}

/* ---------- Khuyến mãi ---------- */
function clearPromo(p) {
  const q = { ...p, price: p.base ?? p.price, old: p.oldBefore || 0 };
  delete q.promo;
  delete q.base;
  delete q.oldBefore;
  return q;
}
function expirePromos() {
  const t = new Date().toLocaleDateString('en-CA');
  let ch = false;
  const ps = DB.get('products', []).map(p => {
    if (p.promo && p.promo.end && t > p.promo.end) {
      ch = true;
      return clearPromo(p);
    }
    return p;
  });
  if (ch) DB.set('products', ps);
}
function promo() {
  openPanel('promo');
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
const picked = () => $$('.pk:checked').map(c => +c.value);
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
  promo();
}
function removePromo() {
  const ids = picked();
  if (!ids.length) return toast('Hãy chọn ít nhất 1 sản phẩm', 'err');
  if (!ask('Gỡ khuyến mãi của ' + ids.length + ' sản phẩm và trả về giá cũ?')) return;
  DB.set('products', DB.get('products', []).map(p => ids.includes(p.id) && p.promo ? clearPromo(p) : p));
  logAct('Gỡ khuyến mãi', ids.length + ' sản phẩm');
  toast('Đã gỡ khuyến mãi');
  promo();
}

/* ---------- Nhật ký hoạt động ---------- */
function logAct(action, detail = '') {
  const u = Auth.user();
  if (!u) return;
  const L = DB.get('logs', []);
  L.unshift({ t: new Date().toLocaleString('vi-VN'), ts: Date.now(), uid: u.id, name: u.name, role: u.role, action, detail: String(detail) });
  DB.set('logs', L.slice(0, 500));
}
function logRows(tbody, list) {
  render(tbody, 'tpl-log-row', list, (tr, x) => {
    put(tr, { t: x.t, name: x.name, role: '(' + (ROLE[x.role] || x.role) + ')', action: x.action, detail: x.detail });
  });
}

const mineOrders = u => DB.get('orders', []).filter(o => o.byId === u.id || (!o.byId && o.by === u.name));
const custOrders = u => DB.get('orders', []).filter(o => o.userId === u.id || (!o.userId && o.phone === u.phone));
const sumOk = a => a.filter(o => o.status !== 'Đã hủy').reduce((s, o) => s + o.total, 0);
function odate(o) {
  if (o.ts) return new Date(o.ts);
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(o.date || '');
  return m ? new Date(+m[3], m[2] - 1, +m[1]) : new Date(0);
}

/* ---------- Bộ lọc thời gian dùng chung (ngày / tháng / năm) ---------- */
let P = { mode: 'month', val: '' };
const todayS = () => new Date().toLocaleDateString('en-CA');
const vnD = s => s ? s.split('-').reverse().join('/') : '—';
const perVal = () => {
  const t = todayS();
  return P.val || (P.mode === 'day' ? t : P.mode === 'month' ? t.slice(0, 7) : t.slice(0, 4));
};
function inPer(ts) {
  if (P.mode === 'all') return true;
  const s = new Date(ts).toLocaleDateString('en-CA'), v = String(perVal());
  return P.mode === 'day' ? s === v : P.mode === 'month' ? s.slice(0, 7) === v : s.slice(0, 4) === v;
}
function perbar(scope, cb) {
  const bar = $('.perbar', scope), pm = $('.pm', bar);
  pm.value = P.mode;
  $$('.pv', bar).forEach(i => {
    const on = i.dataset.mode === P.mode;
    i.hidden = !on;
    if (on) i.value = perVal();
    i.onchange = () => {
      P.val = i.value;
      cb();
    };
  });
  pm.onchange = () => {
    P.mode = pm.value;
    P.val = '';
    cb();
  };
}

/* ---------- Biểu đồ ---------- */
function cols(box, labels, values) {
  const m = Math.max(1, ...values);
  box.classList.toggle('dense', labels.length > 14);
  box.replaceChildren(...values.map((v, i) => {
    const c = T('tpl-col');
    c.title = labels[i] + ': ' + fmt(v);
    put(c, { label: labels[i] });
    const b = $('.bar', c);
    b.style.setProperty('--h', v / m * 82);
    b.classList.toggle('has', v > 0);
    return c;
  }));
}
function hbars(id, rows, f = fmt) {
  const box = $('#' + id), m = Math.max(1, ...rows.map(r => r[1]));
  $('.hb-list', box).replaceChildren(...rows.map(r => {
    const n = T('tpl-hbar');
    put(n, { name: r[0], value: f(r[1]) });
    $('.hb-fill', n).style.setProperty('--w', r[1] / m * 100);
    return n;
  }));
  $('.empty', box).hidden = rows.length > 0;
}

/* ---------- Nhân viên ---------- */
let stF = 'all', logSel = '';
function staffTab() {
  openPanel('staff');
  if (P.owner !== 'log') P = { mode: 'day', val: '', owner: 'log' };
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
    perbar($('#logBox'), staffTab);
    logRows($('#logBody'), L.filter(x => x.uid === sel.id && inPer(x.ts)).slice(0, 200));
  }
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
  boot();
}
function delSt(id) {
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  if (!ask('Xóa nhân viên "' + u.name + '"?\nNên chọn "Cho nghỉ việc" nếu muốn giữ hồ sơ. Các đơn đã bán vẫn được giữ lại.')) return;
  DB.set('users', DB.get('users', []).filter(x => x.id !== id));
  logAct('Xóa nhân viên', u.name);
  toast('Đã xóa nhân viên');
  staffTab();
}
function staffDetail(id, reset) {
  if (reset) P = { mode: 'month', val: '' };
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  openPanel('staffDetail');
  const os = mineOrders(u).filter(o => inPer(odate(o).getTime()));
  const ok = os.filter(o => o.status !== 'Đã hủy');
  const L = DB.get('logs', []).filter(x => x.uid === id && inPer(x.ts));
  const rs = u.status === 'resigned';

  $('#sdName').textContent = u.name;
  $('#sdOk').hidden = rs;
  $('#sdOff').hidden = !rs;
  $('#sdInfo').textContent = u.email + ' · ' + u.phone + ' · Vào làm: ' + vnD(u.joined) + (rs ? ' · Nghỉ việc: ' + vnD(u.left) : '');
  perbar($('#p-staffDetail'), () => staffDetail(id));

  $('#sdOrders').textContent = os.length;
  $('#sdRev').textContent = fmt(sumOk(os));
  $('#sdDone').textContent = os.filter(o => o.status === 'Hoàn thành').length;
  $('#sdCancel').textContent = os.filter(o => o.status === 'Đã hủy').length;
  $('#sdLogs').textContent = L.length;

  let lb = null, vl = null;
  if (P.mode === 'month') {
    const [y, m] = perVal().split('-').map(Number), n = new Date(y, m, 0).getDate();
    lb = [];
    vl = [];
    for (let i = 1; i <= n; i++) {
      lb.push(i);
      vl.push(sumOk(ok.filter(o => odate(o).getDate() === i)));
    }
  } else if (P.mode === 'year') {
    lb = [];
    vl = [];
    for (let i = 0; i < 12; i++) {
      lb.push('T' + (i + 1));
      vl.push(sumOk(ok.filter(o => odate(o).getMonth() === i)));
    }
  }
  $('#sdChartBox').hidden = !lb;
  if (lb) {
    $('#sdChartTitle').textContent = P.mode === 'month' ? 'theo ngày' : 'theo tháng';
    cols($('#sdChart'), lb, vl);
  }
  orderRows($('#sdOrdBody'), os, false);
  logRows($('#sdLogBody'), L.slice(0, 100));
}

/* ---------- Thống kê ---------- */
let range = 30;
function stats() {
  openPanel('stats');
  const all = DB.get('orders', []), ps = DB.get('products', []);
  const now = new Date(), Y = now.getFullYear(), M = now.getMonth(), D = now.getDate();
  const from = range ? new Date(Y, M, D - range + 1) : new Date(0);
  const os = all.filter(o => odate(o) >= from), ok = os.filter(o => o.status !== 'Đã hủy');
  const rev = sumOk(os), cancel = os.filter(o => o.status === 'Đã hủy').length;
  const L = [], V = [];
  if (range && range <= 31) {
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(Y, M, D - i);
      L.push(d.getDate() + '/' + (d.getMonth() + 1));
      V.push(sumOk(ok.filter(o => odate(o).toDateString() === d.toDateString())));
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Y, M - i, 1);
      L.push((d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2));
      V.push(sumOk(ok.filter(o => {
        const x = odate(o);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth();
      })));
    }
  }
  const top = {}, brand = {}, who = {}, catRev = {};
  ok.forEach(o => {
    const k = o.src ? 'Cửa hàng – ' + (o.by || '?') : 'Website (online)';
    who[k] = (who[k] || 0) + o.total;
    o.items.forEach(i => {
      const t = top[i.name] || (top[i.name] = { q: 0, r: 0 });
      t.q += i.qty;
      t.r += i.price * i.qty;
      const p = ps.find(x => x.name === i.name), b = p ? p.brand : 'Khác';
      brand[b] = (brand[b] || 0) + i.price * i.qty;
      const cn = (p && getCategory(p.categoryId) || {}).name || 'Chưa phân loại';
      catRev[cn] = (catRev[cn] || 0) + i.price * i.qty;
    });
  });
  const tops = Object.entries(top).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  const sorted = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const inStore = ok.filter(o => o.src).length;

  $('#rg').value = range;
  $('#sRev').textContent = fmt(rev);
  $('#sCnt').textContent = os.length;
  $('#sAvg').textContent = fmt(ok.length ? rev / ok.length : 0);
  $('#sCancel').textContent = (os.length ? Math.round(cancel / os.length * 100) : 0) + '%';
  $('#sChan').textContent = inStore + ' / ' + (ok.length - inStore);
  $('#sChartTitle').textContent = range && range <= 31 ? 'theo ngày' : 'theo tháng';
  cols($('#sChart'), L, V);
  hbars('hbTop', tops.map(t => [t[0], t[1].q]), n => n + ' cái');
  hbars('hbWho', sorted(who));
  hbars('hbCat', sorted(catRev));
  hbars('hbBrand', sorted(brand));
  hbars('hbStatus', STATUS.map(s => [s, os.filter(o => o.status === s).length]), n => n + ' đơn');
  hbars('hbLow', ps.filter(p => p.stock <= 5).map(p => [p.name, p.stock]), n => 'còn ' + n);
}

/* ---------- Danh mục sản phẩm ---------- */
function catTab() {
  openPanel('cat');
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
  catTab();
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
  catTab();
}
function viewCat(id) {
  tab = 'prod';
  show();
  $('#pcat').value = String(id);
  prod();
}

/* ---------- Nhà cung cấp ---------- */
function sup() {
  openPanel('sup');
  const ps = DB.get('products', []);
  render($('#supBody'), 'tpl-sup-row', DB.get('suppliers', []), (tr, s) => {
    const n = ps.filter(p => p.supplierId === s.id);
    put(tr, { name: s.name, contact: s.contact, phone: s.phone, email: s.email, address: s.address, count: n.length });
    flag(tr, 'note', !!s.note);
    if (s.note) put(tr, { note: s.note });
    flag(tr, 'names', n.length > 0);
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
  sup();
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
  sup();
}

/* ---------- Khách hàng ---------- */
let cq = '';
function usr() {
  openPanel('usr');
  $('#cs').value = cq;
  drawCust();
}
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
function custDetail(id, reset) {
  if (reset) P = { mode: 'all', val: '' };
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  openPanel('custDetail');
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
  perbar($('#p-custDetail'), () => custDetail(id));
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
  /* Nhân viên không xem/đổi được mật khẩu khách; thêm khách mới thì nhập mật khẩu tạm */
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
  if (!$('#p-custDetail').hidden && id) custDetail(id);
  else usr();
}
function delC(id) {
  if (!can('delUsr')) return toast('Bạn không có quyền xóa khách hàng', 'err');
  const u = DB.get('users', []).find(x => x.id === id);
  if (!u) return;
  if (!ask('Xóa khách hàng "' + u.name + '"? Các đơn hàng cũ của khách vẫn được giữ lại.')) return;
  DB.set('users', DB.get('users', []).filter(x => x.id !== id));
  logAct('Xóa khách hàng', u.name);
  toast('Đã xóa khách hàng');
  usr();
}

/* ---------- Gắn sự kiện (một lần) ---------- */
const ACT = {
  tab: b => {
    tab = b.dataset.tab;
    show();
  },
  closeDlg: b => b.closest('dialog').close(),
  editP: b => editP(+b.dataset.id || 0),
  clearImg: () => clearImage(),
  delP: b => delP(+b.dataset.id),
  editO: b => editO(b.dataset.id),
  delO: b => delO(b.dataset.id),
  addO: () => addO(),
  addRow: () => addRow(),
  rmRow: b => {
    b.parentNode.remove();
    calc();
  },
  applyPromo: () => applyPromo(),
  removePromo: () => removePromo(),
  editCat: b => editCat(+b.dataset.id || 0),
  delCat: b => delCat(+b.dataset.id),
  viewCat: b => viewCat(+b.dataset.id),
  editS: b => editS(+b.dataset.id || 0),
  delS: b => delS(+b.dataset.id),
  editSt: b => editSt(+b.dataset.id || 0),
  delSt: b => delSt(+b.dataset.id),
  staffDetail: b => staffDetail(+b.dataset.id, true),
  editC: b => editC(+b.dataset.id || 0),
  delC: b => delC(+b.dataset.id),
  custDetail: b => custDetail(+b.dataset.id, true)
};

function init() {
  /* tạo thanh lọc thời gian từ <template> */
  $$('[data-perbar]').forEach(h => h.append(T('tpl-perbar')));

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !ACT[b.dataset.act]) return;
    e.preventDefault();
    ACT[b.dataset.act](b);
  });
  document.addEventListener('change', e => {
    const s = e.target.closest('[data-change="setSt"]');
    if (s) setSt(s.dataset.id, s.value);
    if (e.target.id === 'all') $$('.pk').forEach(c => {
      c.checked = e.target.checked;
    });
  });

  $('#out').addEventListener('click', e => {
    e.preventDefault();
    if (!ask('Bạn có chắc chắn muốn đăng xuất không?')) return;
    logAct('Đăng xuất');
    Auth.logout();
    boot();
  });
  $('#f').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target), x = Auth.login(f.get('email'), f.get('pass'));
    if (!x) return toast(Auth.err || 'Sai thông tin đăng nhập', 'err');
    if (x.role !== 'user') logAct('Đăng nhập', 'trang quản trị');
    boot();
  });

  $('#pf').addEventListener('submit', saveProd);
  $('#pfFile').addEventListener('change', pickImage);
  $('#pf').elements.color.addEventListener('input', refreshPreview);
  $('#pf').elements.brand.addEventListener('input', refreshPreview);
  $('#of').addEventListener('submit', saveOrder);
  $('#af').addEventListener('submit', saveAddOrder);
  $('#sf').addEventListener('submit', saveSup);
  $('#catf').addEventListener('submit', saveCat);
  $('#pcat').addEventListener('change', () => prod());
  $('#tf').addEventListener('submit', saveStaff);
  $('#cf').addEventListener('submit', saveCust);

  $('#addRows').addEventListener('input', calc);
  $('#uid').addEventListener('change', e => {
    const u = addCtx.us.find(x => x.id === +e.target.value);
    if (u) {
      $('#af [name=name]').value = u.name;
      $('#af [name=phone]').value = u.phone;
    }
  });

  $('#sfl').addEventListener('change', e => {
    stF = e.target.value;
    staffTab();
  });
  $('#lgs').addEventListener('change', e => {
    logSel = e.target.value;
    staffTab();
  });
  $('#rg').addEventListener('change', e => {
    range = +e.target.value;
    stats();
  });
  $('#cs').addEventListener('input', e => {
    cq = e.target.value;
    drawCust();
  });

  boot();
}
init();
