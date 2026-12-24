export const STATUS = ['Chờ xử lý', 'Đang giao', 'Hoàn thành', 'Đã hủy'];

/* Quy tắc giá */
export const FREE_SHIP_FROM = 2000000;   /* miễn phí giao hàng từ 2 triệu */
export const SHIP_FEE = 30000;
export const COUPONS = { WELCOME5: 5, CUONGUYEN10: 10 };   /* mã ưu đãi: % giảm */

export const discountPct = p =>
  (p && p.old > p.price && p.price >= 0) ? Math.round((1 - p.price / p.old) * 100) : 0;