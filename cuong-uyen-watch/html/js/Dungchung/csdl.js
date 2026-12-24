export const DB = {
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

/* Dữ liệu mẫu (chỉ nạp lần đầu) */
export function seed() {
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
}

seed();