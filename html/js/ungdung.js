import { $, $$, fmt, ask, toast } from './Dungchung/thaotacdom.js';
import { getProduct, watchImg } from './Dungchung/danhmuc.js';
import { discountPct } from './Dungchung/banggia.js';
import { Auth } from './Dungchung/xacthuc.js';
import { Cart } from './Dungchung/giohang.js';

// Chỉ cho phép đường dẫn dạng "ten-trang.html" hoặc "ten-trang.html?a=1" để tránh lỗi/chèn link lạ
export function safeNext(value) {
  const text = value || '';
  const isValid = /^[\w.-]+\.html(\?[\w=&%.-]*)?$/.test(text);
  return isValid ? text : '';
}

// Tạo 1 thẻ sản phẩm từ thẻ <template id="tpl-card"> trong HTML
export function cardEl(product) {
  const template = $('#tpl-card');
  if (!template) return null;

  const card = template.content.firstElementChild.cloneNode(true);
  const discountPercent = discountPct(product);
  const isOutOfStock = product.stock <= 0;
  const detailUrl = `chitiet.html?id=${product.id}`;

  // Gắn link chi tiết cho mọi chỗ có data-f="url"
  $$('[data-f="url"]', card).forEach((link) => {
    link.href = detailUrl;
  });

  // Ảnh sản phẩm
  const img = $('[data-f="img"]', card);
  if (img) {
    img.src = watchImg(product);
    img.dataset.pid = product.id;
    img.alt = product.name;
  }

  // Nhãn % giảm giá
  const discountTag = $('[data-if="pct"]', card);
  if (discountTag) {
    discountTag.hidden = !discountPercent;
    if (discountPercent) discountTag.textContent = `-${discountPercent}%`;
  }

  // Nhãn hết hàng
  const outOfStockTag = $('[data-if="out"]', card);
  if (outOfStockTag) {
    outOfStockTag.hidden = !isOutOfStock;
  }

  // Thông tin chữ & giá
  const metaEl = $('[data-f="meta"]', card);
  const nameEl = $('[data-f-text="name"]', card);
  const priceEl = $('[data-f="price"]', card);
  if (metaEl) metaEl.textContent = `${product.brand} · ${product.type}`;
  if (nameEl) nameEl.textContent = product.name;
  if (priceEl) priceEl.textContent = fmt(product.price);

  // Giá cũ (chỉ hiện khi lớn hơn giá hiện tại)
  const oldPriceEl = $('[data-if="old"]', card);
  const hasOldPrice = product.old > product.price;
  if (oldPriceEl) {
    oldPriceEl.hidden = !hasOldPrice;
    if (hasOldPrice) oldPriceEl.textContent = fmt(product.old);
  }

  // Nút thêm vào giỏ
  const addButton = $('[data-add-id]', card);
  if (addButton) {
    addButton.dataset.addId = product.id;
    addButton.disabled = isOutOfStock;
    addButton.textContent = isOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ';
  }

  return card;
}

// Đổ danh sách sản phẩm vào khung chứa (hoặc báo trống nếu không có gì)
export function renderGrid(container, products, emptyMessage) {
  if (!container) return;

  if (products.length === 0) {
    const emptyText = document.createElement('p');
    emptyText.className = 'empty';
    emptyText.textContent = emptyMessage;
    container.replaceChildren(emptyText);
    return;
  }

  const cards = products
    .map((product) => cardEl(product))
    .filter((card) => card !== null);

  container.replaceChildren(...cards);
}

// Cập nhật số lượng trên icon giỏ hàng
export function syncBadge() {
  const count = Cart.count();
  $$('.badge').forEach((badge) => {
    badge.textContent = count;
  });
}

// Cập nhật thanh điều hướng theo trạng thái đăng nhập & quyền
export function syncAuthNav() {
  const menu = $('#menu');
  if (!menu) return;

  const currentPage = document.body.dataset.page || '';
  const user = Auth.user();
  const isLoggedIn = Boolean(user);
  const isStaff = isLoggedIn && (user.role === 'admin' || user.role === 'staff');

  $$('[data-guest]', menu).forEach((el) => {
    el.hidden = isLoggedIn;
  });

  $$('[data-auth="user"]', menu).forEach((el) => {
    el.hidden = !isLoggedIn;
  });

  const ordersLink = menu.querySelector('a[href="donhang.html"]');
  if (ordersLink) {
    ordersLink.classList.toggle('on', currentPage === 'orders');
  }

  const staffLink = menu.querySelector('[data-auth="staff"]');
  if (staffLink) {
    staffLink.hidden = !isStaff;
    if (isStaff) {
      staffLink.textContent = user.role === 'admin' ? 'Quản trị' : 'Nhân viên';
    }
  }

  const greetingEl = $('#navWho', menu);
  if (greetingEl && user) {
    const nameParts = String(user.name || user.email).trim().split(/\s+/);
    const lastName = nameParts[nameParts.length - 1]; // Lấy tên cuối (VD: "Nguyễn Văn An" -> "An")
    greetingEl.textContent = `Xin chào, ${lastName}`;
  }
}

// --- Các hàm phụ cho initShell ---

function setupMobileMenu() {
  const burger = $('.burger');
  const menu = $('#menu');
  if (!burger || !menu) return;

  burger.addEventListener('click', () => {
    menu.classList.toggle('open');
  });
}

function setupLogoutButton() {
  const logoutBtn = $('#navLogout');
  if (!logoutBtn || logoutBtn.dataset.bound === '1') return;

  logoutBtn.dataset.bound = '1';
  logoutBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (!ask('Bạn có chắc chắn muốn đăng xuất không?')) return;

    Auth.logout();
    toast('Đã đăng xuất');
    setTimeout(() => {
      location.href = 'trangchu.html';
    }, 600);
  });
}

function setupAddToCartDelegation() {
  // Lắng nghe click ở document để xử lý cho mọi nút được tạo động
  document.addEventListener('click', (event) => {
    const addBtn = event.target.closest('[data-add-id]');
    if (!addBtn || addBtn.disabled) return;

    const detailBox = addBtn.closest('.detail');
    const qtyInput = detailBox ? $('#qty') : null;
    const rawQty = qtyInput ? parseInt(qtyInput.value, 10) : 1;
    const quantity = Math.max(1, rawQty || 1);

    const productId = addBtn.dataset.addId;
    if (Cart.add(productId, quantity)) {
      toast('Đã thêm vào giỏ hàng thành công');
      syncBadge();
    }
  });
}

function setupImageFallback() {
  // Tham số `true` (capture) để bắt được sự kiện `error` của <img> (vì error không tự nổi bọt)
  document.addEventListener('error', (event) => {
    const img = event.target;
    if (!img || img.tagName !== 'IMG') return;
    if (!img.dataset.pid || img.dataset.fb) return;

    img.dataset.fb = '1'; // Đánh dấu đã thử ảnh dự phòng, tránh lặp vô hạn
    const product = getProduct(img.dataset.pid);
    img.src = watchImg({ ...(product || {}), img: '' });
  }, true);
}

// Khởi tạo chung cho khung giao diện của trang
export function initShell() {
  setupMobileMenu();
  setupLogoutButton();
  setupAddToCartDelegation();
  setupImageFallback();

  syncBadge();
  syncAuthNav();
}
