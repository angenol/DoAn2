/* ===== Tiện ích + "cơ sở dữ liệu" localStorage ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const DB = {
  get(k, d) {
    try {
      const v = localStorage.getItem('cu_' + k);
      return v !== null ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('cu_' + k, JSON.stringify(v));
      return true;
    } catch (e) {
      /* đầy bộ nhớ hoặc bị chặn lưu trữ */
      return false;
    }
  },
  del(k) {
    try {
      localStorage.removeItem('cu_' + k);
    } catch (e) { /* bỏ qua */ }
  }
};

const fmt = n => Number(n || 0).toLocaleString('vi-VN') + '₫';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const STATUS = ['Chờ xử lý', 'Đang giao', 'Hoàn thành', 'Đã hủy'];

/* Quy tắc giá */
const FREE_SHIP_FROM = 2000000;   /* miễn phí giao hàng từ 2 triệu */
const SHIP_FEE = 30000;
const COUPONS = { WELCOME5: 5, CUONGUYEN10: 10 };   /* mã ưu đãi: % giảm */

/* Dữ liệu mẫu (chỉ nạp lần đầu) */
(function seed() {
  if (!DB.get('products')) {
    const P = (id, name, brand, type, price, old, stock, color, desc) => ({
      id, name, brand, type, price, old, stock, color, img: '', desc
    });
    DB.set('products', [
      P(1, 'Tissot Le Locle Powermatic 80', 'Tissot', 'Nam', 17500000, 20500000, 25, '#1b1b1b', 'Đồng hồ cơ Thụy Sĩ trữ cót 80 giờ, kính sapphire chống trầy xước.'),
      P(2, 'Orient Bambino Gen 2 Classic', 'Orient', 'Nam', 5200000, 0, 12, '#1f3a5f', 'Phong cách dress watch cổ điển, mặt kính vòm, dây da thật.'),
      P(3, 'Citizen Eco-Drive Chandler', 'Citizen', 'Nam', 6800000, 0, 0, '#2c2c2c', 'Công nghệ Eco-Drive năng lượng ánh sáng, không cần thay pin.'),
      P(4, 'Seiko Presage Cocktail Time', 'Seiko', 'Unisex', 10800000, 12000000, 10, '#7a1f2b', 'Mặt số họa tiết sunray độc đáo, kính Hardlex, máy cơ tự động.')
    ]);
  }
  if (!DB.get('users')) {
    DB.set('users', [
      { id: 1, name: 'Quản trị viên', email: 'admin@cuonguyen.vn', phone: '0900000000', pass: 'admin123', role: 'admin', status: 'active' },
      { id: 2, name: 'Khách Demo', email: 'khach@demo.vn', phone: '0911111111', pass: '123456', role: 'user', status: 'active', created: Date.now() }
    ]);
  }
  if (!DB.get('categories')) {
    DB.set('categories', [
      { id: 1, name: 'Đồng hồ cơ', desc: 'Máy cơ automatic, tự lên cót bằng chuyển động cổ tay' },
      { id: 2, name: 'Đồng hồ pin (Quartz)', desc: 'Máy pin chính xác, bền bỉ, dễ sử dụng hằng ngày' },
      { id: 3, name: 'Đồng hồ năng lượng ánh sáng', desc: 'Eco-Drive, Solar – không cần thay pin' },
      { id: 4, name: 'Đồng hồ thể thao', desc: 'Chống nước tốt, bấm giờ, thiết kế năng động' }
    ]);
    /* gán danh mục cho các sản phẩm mẫu đã có */
    const map = { 1: 1, 2: 1, 3: 3, 4: 1 };
    DB.set('products', DB.get('products', []).map(p => ({ ...p, categoryId: p.categoryId ?? (map[p.id] || 0) })));
  }
  if (!DB.get('orders')) DB.set('orders', []);
  if (!DB.get('cart')) DB.set('cart', []);
})();

/* Sản phẩm */
const getCategory = id => DB.get('categories', []).find(c => c.id === Number(id)) || null;
const getProduct = id => DB.get('products', []).find(p => p.id === Number(id)) || null;
const discountPct = p => (p && p.old > p.price && p.price >= 0) ? Math.round((1 - p.price / p.old) * 100) : 0;

/* Ảnh đồng hồ vẽ bằng SVG (khi sản phẩm không có link ảnh) */
function isDarkColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
}

function watchImg(p) {
  if (p && p.img) return p.img;
  const c = (p && p.color) || '#222222';
  const fg = isDarkColor(c) ? '#f5e7b8' : '#222222';
  const brand = esc((p && p.brand) ? p.brand.toUpperCase() : 'CUONG UYEN');
  const id = Number((p && p.id) || 1) % 1000;
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * Math.PI / 180;
    ticks += `<line x1="${(200 + Math.sin(a) * 118).toFixed(1)}" y1="${(200 - Math.cos(a) * 118).toFixed(1)}" x2="${(200 + Math.sin(a) * 136).toFixed(1)}" y2="${(200 - Math.cos(a) * 136).toFixed(1)}" stroke="${fg}" stroke-width="${i % 3 ? 3 : 6}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#d9d3c5"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c872"/><stop offset="1" stop-color="#9c7a2a"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><rect x="155" y="0" width="90" height="400" rx="14" fill="#2b2b2b"/><circle cx="200" cy="200" r="160" fill="url(#b)"/><circle cx="200" cy="200" r="146" fill="${esc(c)}"/>${ticks}<text x="200" y="150" text-anchor="middle" font-family="Georgia" font-size="18" fill="${fg}">${brand}</text><line x1="200" y1="200" x2="200" y2="108" stroke="${fg}" stroke-width="6" stroke-linecap="round" transform="rotate(${(id * 47) % 360} 200 200)"/><line x1="200" y1="200" x2="200" y2="82" stroke="${fg}" stroke-width="4" stroke-linecap="round" transform="rotate(${(id * 91 + 120) % 360} 200 200)"/><circle cx="200" cy="200" r="8" fill="#c9a24a"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* Phiên đăng nhập */
const Auth = {
  err: '',
  user() {
    const id = DB.get('session');
    const u = id ? DB.get('users', []).find(x => x.id === id) || null : null;
    if (u && u.status === 'resigned') {
      this.logout();
      return null;
    }
    return u;
  },
  login(email, pass) {
    this.err = '';
    const mail = String(email || '').trim().toLowerCase();
    const u = DB.get('users', []).find(x => String(x.email).toLowerCase() === mail && x.pass === pass);
    if (!u) {
      this.err = 'Sai email hoặc mật khẩu';
      return null;
    }
    if (u.status === 'resigned') {
      this.err = 'Tài khoản này đã nghỉ việc, không thể đăng nhập';
      return null;
    }
    DB.set('session', u.id);
    return u;
  },
  logout() {
    DB.del('session');
  }
};

/* Giỏ hàng */
const Cart = {
  items() {
    return DB.get('cart', []);
  },
  count() {
    return this.items().reduce((s, i) => s + (Number(i.qty) || 0), 0);
  },
  /* Thêm sản phẩm, kiểm tra tồn kho */
  add(id, qty = 1) {
    const pid = Number(id);
    const addQty = Math.max(1, parseInt(qty, 10) || 1);
    const c = this.items();
    const p = getProduct(pid);
    if (!p || p.stock <= 0) {
      toast('Sản phẩm hiện đã hết hàng', 'err');
      return false;
    }
    const it = c.find(i => i.id === pid);
    const cur = it ? it.qty : 0;
    if (cur + addQty > p.stock) {
      toast(`Chỉ còn ${p.stock} sản phẩm trong kho (đang có ${cur} trong giỏ)`, 'err');
      return false;
    }
    if (it) it.qty += addQty;
    else c.push({ id: pid, qty: addQty });
    DB.set('cart', c);
    return true;
  },
  /* Đặt số lượng (không vượt tồn kho). Trả về số lượng thực tế */
  set(id, qty) {
    const pid = Number(id);
    let n = parseInt(qty, 10) || 0;
    const p = getProduct(pid);
    if (p && n > p.stock) n = p.stock;
    let c = this.items();
    c = n <= 0 ? c.filter(i => i.id !== pid) : c.map(i => i.id === pid ? { ...i, qty: n } : i);
    DB.set('cart', c);
    return Math.max(0, n);
  },
  clear() {
    DB.set('cart', []);
    DB.del('coupon');
  },
  /* Bỏ sản phẩm đã bị xóa / hết hàng, cắt số lượng về tồn kho */
  sanitize() {
    const ps = DB.get('products', []);
    const c = [];
    this.items().forEach(i => {
      const p = ps.find(x => x.id === i.id);
      if (!p || p.stock <= 0) return;
      c.push({ id: i.id, qty: Math.max(1, Math.min(Number(i.qty) || 1, p.stock)) });
    });
    DB.set('cart', c);
  },
  detailed() {
    const ps = DB.get('products', []);
    return this.items()
      .map(i => ({ ...i, p: ps.find(p => p.id === i.id) }))
      .filter(i => i.p);
  },
  total() {
    return this.detailed().reduce((s, i) => s + i.p.price * i.qty, 0);
  },
  coupon() {
    const code = String(DB.get('coupon', '') || '').toUpperCase();
    return COUPONS[code] ? code : '';
  },
  /* Tạm tính, giảm giá, phí ship, tổng thanh toán */
  pricing() {
    const subtotal = this.total();
    const code = this.coupon();
    const discount = code ? Math.round(subtotal * COUPONS[code] / 100 / 1000) * 1000 : 0;
    const after = subtotal - discount;
    const ship = (after === 0 || after >= FREE_SHIP_FROM) ? 0 : SHIP_FEE;
    return { subtotal, code, pct: code ? COUPONS[code] : 0, discount, ship, total: after + ship };
  }
};

/* Hộp thoại xác nhận cho các thao tác quan trọng: true = người dùng bấm OK */
const ask = msg => window.confirm(msg);

function toast(msg, type = 'ok') {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.className = 'show ' + type;
  clearTimeout(t._t);
  t._t = setTimeout(() => {
    t.className = '';
  }, 2400);
}
