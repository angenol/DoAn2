import { $, $$, DB, fmt, ask, toast, can, T, put, tag, applyPerms, render, fillSelect, loadForm, formData, logAct, bootAdmin } from '../dungchung.js';
import { getCategory, watchImg } from '../../../html/js/Dungchung/danhmuc.js';

const IMG_MAX_FILE = 25 * 1024 * 1024;
const IMG_MAX_SAVED = 700 * 1024;

function imgHint(msg, bad) {
  const h = $('#pfImgHint');
  h.textContent = msg;
  h.classList.toggle('bad', !!bad);
}

function refreshPreview() {
  const f = $('#pf');
  const img = f.elements.img.value;
  $('#pfPreview').src = img || watchImg({ id: +f.dataset.id || 1, brand: f.elements.brand.value, color: f.elements.color.value });
  imgHint(img ? 'Đã có ảnh sản phẩm. Chọn file khác để thay thế.' : 'Chưa tải ảnh – đang dùng ảnh vẽ theo màu mặt đồng hồ.');
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const w0 = im.naturalWidth || 400, h0 = im.naturalHeight || 400;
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

function renderProd() {
  const sn = id => (DB.get('suppliers', []).find(x => x.id === id) || {}).name || '—';
  const sel = $('#pcat'), keep = sel.value || new URLSearchParams(location.search).get('cat') || '';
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
  ['price', 'old', 'stock'].forEach(k => { f[k] = +f[k] || 0; });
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
      if (x.promo && f.price !== x.price) { delete n.promo; delete n.base; delete n.oldBefore; }
      return n;
    });
  } else {
    ps.push({ id: Date.now(), ...f });
  }
  if (!DB.set('products', ps)) return toast('Không đủ dung lượng lưu trữ trình duyệt – hãy chọn ảnh nhỏ hơn', 'err');
  logAct(id ? 'Sửa sản phẩm' : 'Thêm sản phẩm', f.name);
  $('#dlgProd').close();
  toast('Đã lưu');
  renderProd();
}

function delP(id) {
  if (!can('delProd')) return toast('Bạn không có quyền xóa sản phẩm', 'err');
  if (!ask('Xóa sản phẩm này?')) return;
  const p = DB.get('products', []).find(x => x.id === id);
  DB.set('products', DB.get('products', []).filter(x => x.id !== id));
  logAct('Xóa sản phẩm', p ? p.name : id);
  renderProd();
}

bootAdmin('prod', () => {
  renderProd();
  $('#pcat').addEventListener('change', renderProd);
  $('#pf').addEventListener('submit', saveProd);
  $('#pfFile').addEventListener('change', pickImage);
  $('#pf').elements.color.addEventListener('input', refreshPreview);
  $('#pf').elements.brand.addEventListener('input', refreshPreview);
  $('[data-act="clearImg"]').addEventListener('click', clearImage);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'editP') editP(+b.dataset.id || 0);
    if (b.dataset.act === 'delP') delP(+b.dataset.id);
  });
});
