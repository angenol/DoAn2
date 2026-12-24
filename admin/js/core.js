/* Logic dùng chung cho toàn bộ trang quản trị (auth/gate, quyền, template, log, bộ lọc thời gian, biểu đồ) */

import { $, $$, fmt, ask, toast } from '../../html/js/Dungchung/thaotacdom.js';
import { DB, seed } from '../../html/js/Dungchung/csdl.js';
import { Auth } from '../../html/js/Dungchung/xacthuc.js';

seed();

export { $, $$, fmt, ask, toast, DB, Auth };

export const ROLE = { admin: 'Quản trị', staff: 'Nhân viên', user: 'Khách hàng' };
export const PERMS = {
  admin: ['dash', 'prod', 'cat', 'sup', 'ord', 'promo', 'stats', 'staff', 'usr', 'delProd', 'delOrd', 'delUsr', 'price', 'pw', 'revenue'],
  staff: ['dash', 'prod', 'ord', 'usr']
};
export const can = k => (PERMS[(Auth.user() || {}).role] || []).includes(k);
export const PAY_DEFAULT = 'Thanh toán khi nhận hàng (COD)';

/* ---------- Hỗ trợ đổ dữ liệu vào <template> ---------- */
export const T = id => document.getElementById(id).content.firstElementChild.cloneNode(true);

export function put(root, data) {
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

export const flag = (root, key, on) => $$(`[data-if="${key}"]`, root).forEach(el => {
  el.hidden = !on;
});

export const tag = (root, id) => $$('[data-act],[data-change]', root).forEach(el => {
  el.dataset.id = id;
});

export const applyPerms = (root = document) => $$('[data-perm]', root).forEach(el => {
  el.hidden = !can(el.dataset.perm);
});

export function render(tbody, tpl, list, fn) {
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

export function fillSelect(sel, items, val, txt, first) {
  const opts = first != null ? [new Option(first, '')] : [];
  items.forEach(i => opts.push(new Option(txt(i), val(i))));
  sel.replaceChildren(...opts);
}

export function loadForm(f, o) {
  f.reset();
  [...f.elements].forEach(el => {
    if (el.name && el.name in o) el.value = o[el.name] == null ? '' : o[el.name];
  });
}

export const formData = f => Object.fromEntries(new FormData(f));

export const todayS = () => new Date().toLocaleDateString('en-CA');
export const vnD = s => s ? s.split('-').reverse().join('/') : '—';
export const sumOk = a => a.filter(o => o.status !== 'Đã hủy').reduce((s, o) => s + o.total, 0);
export const mineOrders = u => DB.get('orders', []).filter(o => o.byId === u.id || (!o.byId && o.by === u.name));
export const custOrders = u => DB.get('orders', []).filter(o => o.userId === u.id || (!o.userId && o.phone === u.phone));

export function odate(o) {
  if (o.ts) return new Date(o.ts);
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(o.date || '');
  return m ? new Date(+m[3], m[2] - 1, +m[1]) : new Date(0);
}

/* ---------- Khuyến mãi hết hạn ---------- */
export function clearPromo(p) {
  const q = { ...p, price: p.base ?? p.price, old: p.oldBefore || 0 };
  delete q.promo;
  delete q.base;
  delete q.oldBefore;
  return q;
}

export function expirePromos() {
  const t = todayS();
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

/* ---------- Nhật ký hoạt động ---------- */
export function logAct(action, detail = '') {
  const u = Auth.user();
  if (!u) return;
  const L = DB.get('logs', []);
  L.unshift({ t: new Date().toLocaleString('vi-VN'), ts: Date.now(), uid: u.id, name: u.name, role: u.role, action, detail: String(detail) });
  DB.set('logs', L.slice(0, 500));
}

export function logRows(tbody, list) {
  render(tbody, 'tpl-log-row', list, (tr, x) => {
    put(tr, { t: x.t, name: x.name, role: '(' + (ROLE[x.role] || x.role) + ')', action: x.action, detail: x.detail });
  });
}

/* ---------- Bảng đơn hàng dùng chung ---------- */
export function orderRows(tbody, list, edit, handlers = {}) {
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
      const sel = $('.status-sel', tr);
      sel.value = o.status;
      if (handlers.onSetSt) sel.addEventListener('change', () => handlers.onSetSt(o.id, sel.value));
      tag(tr, o.id);
      applyPerms(tr);
    } else {
      $$('[data-edit]', tr).forEach(e => e.remove());
    }
  });
}

/* ---------- Bộ lọc thời gian dùng chung ---------- */
export const period = { mode: 'month', val: '', owner: '' };

export function setPeriod(mode, val = '', owner = '') {
  period.mode = mode;
  period.val = val;
  period.owner = owner;
}

export const perVal = () => {
  const t = todayS();
  return period.val || (period.mode === 'day' ? t : period.mode === 'month' ? t.slice(0, 7) : t.slice(0, 4));
};

export function inPer(ts) {
  if (period.mode === 'all') return true;
  const s = new Date(ts).toLocaleDateString('en-CA'), v = String(perVal());
  return period.mode === 'day' ? s === v : period.mode === 'month' ? s.slice(0, 7) === v : s.slice(0, 4) === v;
}

export function mountPerbars(cb) {
  $$('[data-perbar]').forEach(h => {
    if (!h.firstElementChild) h.append(T('tpl-perbar'));
    const bar = $('.perbar', h), pm = $('.pm', bar);
    pm.value = period.mode;
    $$('.pv', bar).forEach(i => {
      const on = i.dataset.mode === period.mode;
      i.hidden = !on;
      if (on) i.value = perVal();
      i.onchange = () => {
        period.val = i.value;
        cb();
      };
    });
    pm.onchange = () => {
      period.mode = pm.value;
      period.val = '';
      cb();
    };
  });
}

/* ---------- Biểu đồ dùng chung ---------- */
export function cols(box, labels, values) {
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

export function hbars(id, rows, f = fmt) {
  const box = $('#' + id), m = Math.max(1, ...rows.map(r => r[1]));
  $('.hb-list', box).replaceChildren(...rows.map(r => {
    const n = T('tpl-hbar');
    put(n, { name: r[0], value: f(r[1]) });
    $('.hb-fill', n).style.setProperty('--w', r[1] / m * 100);
    return n;
  }));
  $('.empty', box).hidden = rows.length > 0;
}

/* ---------- Seed dữ liệu mẫu & khung gate/header ---------- */
function seedAdminData() {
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
}

function noFill(f) {
  if (!f) return;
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

export function bindCloseDialogs() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act="closeDlg"]');
    if (!b) return;
    e.preventDefault();
    b.closest('dialog')?.close();
  });
}

export function bootAdmin(pagePerm, onReady) {
  seedAdminData();
  bindCloseDialogs();

  const u = Auth.user();
  const ok = !!u && u.role !== 'user';
  const navWho = $('#navWho'), out = $('#out'), navSite = $('#navSite'), gate = $('#gate'), app = $('#app');
  if (navWho) navWho.hidden = !ok;
  if (out) out.hidden = !ok;
  if (navSite) navSite.textContent = ok ? 'Xem website' : 'Về website';
  if (gate) gate.hidden = ok;
  if (app) app.hidden = !ok;

  if (!ok) {
    const denied = $('#gateDenied');
    if (denied) denied.hidden = !u;
    noFill($('#f'));
    return;
  }

  if (navWho) navWho.textContent = u.name + ' · ' + ROLE[u.role];
  applyPerms();
  $$('.side a[data-tab]').forEach(a => {
    a.classList.toggle('on', a.dataset.tab === document.body.dataset.page);
  });

  if (out && !out.dataset.bound) {
    out.dataset.bound = '1';
    out.addEventListener('click', e => {
      e.preventDefault();
      if (!ask('Bạn có chắc chắn muốn đăng xuất không?')) return;
      logAct('Đăng xuất');
      Auth.logout();
      bootAdmin(pagePerm, onReady);
    });
  }

  const form = $('#f');
  if (form && !form.dataset.bound) {
    form.dataset.bound = '1';
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target), x = Auth.login(fd.get('email'), fd.get('pass'));
      if (!x) return toast(Auth.err || 'Sai thông tin đăng nhập', 'err');
      if (x.role !== 'user') logAct('Đăng nhập', 'trang quản trị');
      bootAdmin(pagePerm, onReady);
    });
  }

  if (pagePerm && !can(pagePerm)) {
    toast('Bạn không có quyền truy cập mục này', 'err');
    const first = ['dash', 'prod', 'ord', 'usr'].find(k => can(k));
    if (first && document.body.dataset.page !== first) {
      const target = $(`.side a[data-tab="${first}"]`);
      if (target) location.href = target.href;
    }
    return;
  }

  onReady(u);
}
