import { DB } from './csdl.js';
import { getProduct } from './danhmuc.js';
import { COUPONS, FREE_SHIP_FROM, SHIP_FEE } from './banggia.js';
import { toast } from './thaotacdom.js';

/* Giỏ hàng */
export const Cart = {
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