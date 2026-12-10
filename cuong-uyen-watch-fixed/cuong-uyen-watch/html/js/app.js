/* ===== Xử lý nghiệp vụ: HTML/CSS chỉ là khung giao diện, JS đổ dữ liệu & xử lý sự kiện ===== */
(function () {
  'use strict';

  const page = document.body.dataset.page || '';

  /* ---------- Hàm dùng chung ---------- */
  const listEl = () => $('#list');

  function cardHTML(p) {
    const pct = discountPct(p);
    const out = p.stock <= 0;
    const url = 'detail.html?id=' + p.id;
    return `<article class="card">
      <a href="${url}" class="imgbox">
        <img src="${esc(watchImg(p))}" data-pid="${p.id}" alt="${esc(p.name)}" loading="lazy">
        ${pct ? `<span class="tag">-${pct}%</span>` : ''}${out ? '<span class="tag out">Hết hàng</span>' : ''}
      </a>
      <div class="body">
        <small>${esc(p.brand)} · ${esc(p.type)}</small>
        <h3><a href="${url}">${esc(p.name)}</a></h3>
        <div class="price">${fmt(p.price)}${p.old > p.price ? ` <s>${fmt(p.old)}</s>` : ''}</div>
        <button type="button" class="btn" data-add-id="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
      </div>
    </article>`;
  }

  const gridHTML = (arr, empty) => arr.length ? arr.map(cardHTML).join('') : `<p class="empty">${esc(empty)}</p>`;

  function syncBadge() {
    $$('.badge').forEach(b => {
      b.textContent = Cart.count();
    });
  }

  /* Chỉ cho chuyển hướng tới trang .html cùng thư mục (tránh open redirect) */
  const safeNext = v => (/^[\w.-]+\.html(\?[\w=&%.-]*)?$/.test(v || '') ? v : '');

  /* ---------- Thanh điều hướng theo trạng thái đăng nhập ---------- */
  function syncAuthNav() {
    const nav = $('#menu');
    if (!nav) return;
    $$('.auth-runtime', nav).forEach(el => el.remove());
    const u = Auth.user();
    $$('[data-guest]', nav).forEach(el => {
      el.hidden = !!u;
    });
    if (!u) return;

    const cartLink = $('.cart-link', nav);
    const add = el => nav.insertBefore(el, cartLink);

    const hist = document.createElement('a');
    hist.href = 'orders.html';
    hist.className = 'auth-runtime' + (page === 'orders' ? ' on' : '');
    hist.textContent = 'Đơn hàng của tôi';
    add(hist);

    if (u.role === 'admin' || u.role === 'staff') {
      const a = document.createElement('a');
      a.href = '../admin/index.html';
      a.className = 'auth-runtime';
      a.textContent = u.role === 'admin' ? 'Quản trị' : 'Nhân viên';
      add(a);
    }

    const out = document.createElement('a');
    out.href = '#';
    out.className = 'auth-runtime';
    out.textContent = 'Đăng xuất';
    out.addEventListener('click', e => {
      e.preventDefault();
      if (!ask('Bạn có chắc chắn muốn đăng xuất không?')) return;
      Auth.logout();
      toast('Đã đăng xuất');
      setTimeout(() => {
        location.href = 'index.html';
      }, 600);
    });
    add(out);

    const who = document.createElement('span');
    who.className = 'who auth-runtime';
    who.textContent = 'Xin chào, ' + String(u.name || u.email).trim().split(/\s+/).pop();
    add(who);
  }

  /* ---------- Trang chủ ---------- */
  function initHome() {
    const ps = DB.get('products', []);
    const hero = $('#heroImg');
    if (hero && ps[0]) {
      hero.src = watchImg(ps[0]);
      hero.dataset.pid = ps[0].id;
    }
    const cats = DB.get('categories', []);
    $('#catSection').hidden = !cats.length;
    $('#cats').replaceChildren(...cats.map(c => {
      const n = document.getElementById('tpl-cat').content.firstElementChild.cloneNode(true);
      n.href = 'products.html?cat=' + c.id;
      $('[data-f="name"]', n).textContent = c.name;
      $('[data-f="count"]', n).textContent = ps.filter(p => p.categoryId === c.id).length + ' sản phẩm';
      n.title = c.desc || '';
      return n;
    }));
    $('#featured').innerHTML = gridHTML(ps.slice(0, 4), 'Chưa có sản phẩm.');
    const sale = ps.filter(p => discountPct(p) > 0 && p.stock > 0).slice(0, 4);
    $('#sale').innerHTML = gridHTML(sale, 'Hiện chưa có sản phẩm giảm giá.');
  }

  /* ---------- Trang sản phẩm & khuyến mãi (lọc, sắp xếp) ---------- */
  function initListing(onlySale) {
    const all = DB.get('products', []).filter(p => !onlySale || discountPct(p) > 0);
    const qEl = $('#q'), bEl = $('#b'), tEl = $('#t'), sEl = $('#s'), mEl = $('#m'), cEl = $('#c');

    if (cEl) {
      const cats = DB.get('categories', []);
      cEl.replaceChildren(new Option('Mọi danh mục', ''), ...cats.map(c => new Option(c.name, c.id)));
      const want = new URLSearchParams(location.search).get('cat');
      if (want && cats.some(c => String(c.id) === want)) cEl.value = want;
    }

    if (bEl) {
      const brands = [...new Set(DB.get('products', []).map(p => p.brand))].sort();
      bEl.innerHTML = '<option value="">Mọi thương hiệu</option>' + brands.map(b => `<option>${esc(b)}</option>`).join('');
    }

    function run() {
      const q = qEl ? qEl.value.trim().toLowerCase() : '';
      const b = bEl ? bEl.value : '';
      const t = tEl ? tEl.value : '';
      const minDisc = mEl ? parseInt(mEl.value, 10) || 0 : 0;
      const c = cEl ? cEl.value : '';
      const sort = sEl ? sEl.value : '';

      const res = all.filter(p =>
        (!q || (p.name + ' ' + p.brand).toLowerCase().includes(q)) &&
        (!b || p.brand === b) &&
        (!t || p.type === t) &&
        (!c || String(p.categoryId) === c) &&
        discountPct(p) >= minDisc
      );
      if (sort === 'a') res.sort((x, y) => x.price - y.price);
      if (sort === 'd') res.sort((x, y) => y.price - x.price);

      listEl().innerHTML = gridHTML(res, 'Không tìm thấy sản phẩm phù hợp.');
      const cnt = $('#count');
      if (cnt) cnt.textContent = onlySale ? `Sản phẩm đang giảm giá (${res.length})` : `${res.length} sản phẩm`;
    }

    [qEl, bEl, tEl, sEl, mEl, cEl].filter(Boolean).forEach(el => {
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    });
    run();
  }

  /* ---------- Trang chi tiết ---------- */
  function parseSpecs(p) {
    const rows = String(p.specsText || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const i = l.indexOf(':');
      return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null;
    }).filter(Boolean);
    if (rows.length) return rows;
    return [['Thương hiệu', p.brand], ['Danh mục', (getCategory(p.categoryId) || {}).name || 'Chưa phân loại'], ['Đối tượng', p.type], ['Bảo hành', '5 năm chính hãng'], ['Tình trạng', p.stock > 0 ? `Còn ${p.stock} sản phẩm` : 'Hết hàng']];
  }

  function initDetail() {
    const id = Number(new URLSearchParams(location.search).get('id'));
    const p = getProduct(id);
    const box = $('#detailBox');

    if (!p) {
      box.innerHTML = '<div class="box empty"><h2>Không tìm thấy sản phẩm</h2><p>Sản phẩm có thể đã bị xóa.</p><a class="btn" href="products.html">← Xem tất cả sản phẩm</a></div>';
      $('#detailExtra').hidden = true;
      return;
    }

    document.title = p.name + ' | Cường Uyên Watches';
    $('#crumbName').textContent = p.name;

    const pct = discountPct(p);
    const out = p.stock <= 0;
    box.innerHTML = `<div class="detail">
      <div class="imgbox2">
        <img src="${esc(watchImg(p))}" data-pid="${p.id}" alt="${esc(p.name)}">
        ${pct ? `<span class="tag">-${pct}%</span>` : ''}
      </div>
      <div>
        <small>${esc(p.brand)} · ${esc(p.type)}${getCategory(p.categoryId) ? ` · <a href="products.html?cat=${p.categoryId}">${esc(getCategory(p.categoryId).name)}</a>` : ''}</small>
        <h1>${esc(p.name)}</h1>
        <div class="price big">${fmt(p.price)}${p.old > p.price ? ` <s>${fmt(p.old)}</s>` : ''}</div>
        ${p.old > p.price ? `<p class="save">🏷️ Tiết kiệm ${fmt(p.old - p.price)}</p>` : ''}
        <p>${esc(p.desc)}</p>
        <p>Tình trạng: ${out ? '<b class="bad">Hết hàng</b>' : `<b class="ok">Còn ${p.stock} sản phẩm</b>`}</p>
        ${out ? '' : `<div class="qty">
          <button type="button" data-q="-1" aria-label="Giảm">−</button>
          <input id="qty" type="number" value="1" min="1" max="${p.stock}">
          <button type="button" data-q="1" aria-label="Tăng">+</button>
        </div>`}
        <div class="row">
          <button type="button" class="btn big" data-add-id="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
          <button type="button" class="btn big alt" id="buyNow" ${out ? 'disabled' : ''}>Mua ngay</button>
        </div>
        <ul class="ticks">
          <li>✔ Hàng chính hãng 100%, bảo hành 5 năm</li>
          <li>✔ Miễn phí giao hàng đơn từ 2 triệu</li>
          <li>✔ Đổi trả trong 30 ngày</li>
        </ul>
      </div>
    </div>`;

    /* Tab mô tả / thông số / chính sách */
    $('#t1').innerHTML = `<p>${esc(p.desc)}</p>`;
    $('#specBody').innerHTML = parseSpecs(p).map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('');

    /* Sản phẩm liên quan: cùng hãng trước, sau đó các sản phẩm khác */
    const others = DB.get('products', []).filter(x => x.id !== p.id);
    const rel = [...others.filter(x => x.brand === p.brand), ...others.filter(x => x.brand !== p.brand)].slice(0, 4);
    $('#related').innerHTML = gridHTML(rel, 'Chưa có sản phẩm liên quan.');

    if (out) return;
    const qty = $('#qty');
    const clamp = () => {
      let v = parseInt(qty.value, 10) || 1;
      v = Math.max(1, Math.min(v, p.stock));
      qty.value = v;
      return v;
    };
    $$('[data-q]', box).forEach(b => b.addEventListener('click', () => {
      qty.value = (parseInt(qty.value, 10) || 1) + Number(b.dataset.q);
      clamp();
    }));
    qty.addEventListener('change', clamp);

    $('#buyNow').addEventListener('click', () => {
      if (Cart.add(p.id, clamp())) {
        syncBadge();
        location.href = 'cart.html';
      }
    });
  }

  function initTabs() {
    const btns = $$('.tabs button');
    btns.forEach(btn => btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.toggle('on', b === btn));
      $$('.tabbody').forEach(panel => {
        panel.hidden = panel.id !== btn.dataset.t;
      });
    }));
  }

  /* ---------- Giỏ hàng ---------- */
  function renderCart() {
    Cart.sanitize();
    const items = Cart.detailed();
    const has = items.length > 0;
    $('#cartFull').hidden = !has;
    $('#cartEmpty').hidden = has;
    syncBadge();
    if (!has) return;

    $('#cartBody').innerHTML = items.map(({ p, qty }) => `<tr>
      <td><div class="prod">
        <img src="${esc(watchImg(p))}" data-pid="${p.id}" alt="${esc(p.name)}">
        <div><a href="detail.html?id=${p.id}"><strong>${esc(p.name)}</strong></a><br><small>${esc(p.brand)} · còn ${p.stock}</small></div>
      </div></td>
      <td>${fmt(p.price)}</td>
      <td><div class="qty" data-id="${p.id}">
        <button type="button" data-act="minus" aria-label="Giảm">-</button>
        <input type="number" value="${qty}" min="0" max="${p.stock}">
        <button type="button" data-act="plus" aria-label="Tăng">+</button>
      </div></td>
      <td><b>${fmt(p.price * qty)}</b></td>
      <td><button type="button" class="x" data-del-id="${p.id}" title="Xóa">✕</button></td>
    </tr>`).join('');

    const pr = Cart.pricing();
    $('#sumItems').innerHTML = items.map(({ p, qty }) =>
      `<div class="line"><span>${esc(p.name)} (x${qty})</span><b>${fmt(p.price * qty)}</b></div>`).join('');
    $('#subLine').textContent = fmt(pr.subtotal);
    $('#discRow').hidden = !pr.discount;
    $('#discLabel').textContent = `Mã ${pr.code} (-${pr.pct}%)`;
    $('#discLine').textContent = '-' + fmt(pr.discount);
    $('#shipLine').innerHTML = pr.ship ? fmt(pr.ship) : '<span class="ok">Miễn phí</span>';
    $('#totalLine').textContent = fmt(pr.total);
    if (pr.code) $('#couponInput').value = pr.code;
  }

  function initCart() {
    const body = $('#cartBody');

    body.addEventListener('click', e => {
      const del = e.target.closest('[data-del-id]');
      if (del) {
        if (!ask('Xóa sản phẩm này khỏi giỏ hàng?')) return;
        Cart.set(del.dataset.delId, 0);
        toast('Đã xóa sản phẩm khỏi giỏ hàng');
        return renderCart();
      }
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const box = btn.closest('.qty');
      const input = $('input', box);
      const cur = parseInt(input.value, 10) || 1;
      changeQty(box.dataset.id, cur + (btn.dataset.act === 'plus' ? 1 : -1));
    });

    body.addEventListener('change', e => {
      const box = e.target.closest('.qty');
      if (!box) return;
      const v = parseInt(e.target.value, 10);
      changeQty(box.dataset.id, isNaN(v) ? 1 : v);
    });

    function changeQty(id, want) {
      if (want <= 0) {
        if (!ask('Số lượng về 0 sẽ xóa sản phẩm khỏi giỏ hàng. Bạn có chắc chắn không?')) return renderCart();
        Cart.set(id, 0);
        toast('Đã xóa sản phẩm khỏi giỏ hàng');
        return renderCart();
      }
      const got = Cart.set(id, want);
      if (got < want) toast(`Vượt quá tồn kho (tối đa ${got})`, 'err');
      renderCart();
    }

    $('#couponBtn').addEventListener('click', () => {
      const code = $('#couponInput').value.trim().toUpperCase();
      const msg = $('#couponMsg');
      if (!code) {
        DB.del('coupon');
        msg.textContent = '';
      } else if (COUPONS[code]) {
        DB.set('coupon', code);
        msg.textContent = `Đã áp dụng mã ${code}: giảm ${COUPONS[code]}%`;
        msg.className = 'coupon-msg ok';
      } else {
        DB.del('coupon');
        msg.textContent = 'Mã ưu đãi không hợp lệ';
        msg.className = 'coupon-msg bad';
      }
      const keep = msg.textContent, cls = msg.className;
      renderCart();
      msg.textContent = keep;
      msg.className = cls;
    });

    renderCart();
  }

  /* ---------- Đặt hàng ---------- */
  function initOrder() {
    Cart.sanitize();
    const items = Cart.detailed();
    const form = $('#orderForm');

    if (!items.length) {
      form.hidden = true;
      $('#orderSide').hidden = true;
      $('#orderEmpty').hidden = false;
      return;
    }

    const pr = Cart.pricing();
    $('#orderItems').innerHTML = items.map(({ p, qty }) =>
      `<div class="line"><span>${esc(p.name)} × ${qty}</span><b>${fmt(p.price * qty)}</b></div>`).join('') +
      (pr.discount ? `<div class="line"><span>Mã ${esc(pr.code)} (-${pr.pct}%)</span><b>-${fmt(pr.discount)}</b></div>` : '') +
      `<div class="line"><span>Phí giao hàng</span><b>${pr.ship ? fmt(pr.ship) : '<span class="ok">Miễn phí</span>'}</b></div>` +
      `<div class="line total"><span>Tổng</span><b class="price">${fmt(pr.total)}</b></div>`;

    const u = Auth.user();
    if (u) {
      if (u.name) form.elements.name.value = u.name;
      if (u.phone) form.elements.phone.value = u.phone;
      if (u.addr) form.elements.addr.value = u.addr;
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      Cart.sanitize();
      const cur = Cart.detailed();
      if (!cur.length) return toast('Giỏ hàng trống hoặc sản phẩm đã hết hàng', 'err');

      const fd = new FormData(form);
      const name = String(fd.get('name') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      const addr = String(fd.get('addr') || '').trim();
      if (!name || !addr) return toast('Vui lòng nhập đầy đủ họ tên và địa chỉ', 'err');
      if (!/^0\d{9}$/.test(phone)) return toast('Số điện thoại phải gồm 10 số, bắt đầu bằng 0', 'err');

      const sum = Cart.pricing();
      if (!ask(`Xác nhận đặt hàng?\n\nSố sản phẩm: ${cur.reduce((t, i) => t + i.qty, 0)}\nTổng thanh toán: ${fmt(sum.total)}\nGiao tới: ${addr}`)) return;

      /* kiểm tra tồn kho lần cuối rồi trừ kho */
      const ps = DB.get('products', []);
      for (const it of cur) {
        const p = ps.find(x => x.id === it.id);
        if (!p || it.qty > p.stock) return toast(`Sản phẩm "${it.p.name}" không đủ hàng trong kho`, 'err');
      }
      cur.forEach(it => {
        ps.find(x => x.id === it.id).stock -= it.qty;
      });
      DB.set('products', ps);

      const price = Cart.pricing();
      const orders = DB.get('orders', []);
      const code = 'DH' + Date.now().toString().slice(-7);
      orders.unshift({
        id: code,
        userId: u ? u.id : null,
        name, phone, addr,
        note: String(fd.get('note') || '').trim(),
        pay: String(fd.get('pay') || 'Thanh toán khi nhận hàng (COD)'),
        status: STATUS[0],
        ts: Date.now(),
        date: new Date().toLocaleString('vi-VN'),
        coupon: price.code,
        discount: price.discount,
        ship: price.ship,
        total: price.total,
        items: cur.map(i => ({ id: i.id, name: i.p.name, price: i.p.price, qty: i.qty }))
      });
      DB.set('orders', orders);
      Cart.clear();
      syncBadge();

      form.hidden = true;
      $('#orderSide').hidden = true;
      $('#orderDone').hidden = false;
      $('#orderCode').textContent = code;
      $('#historyLink').hidden = !u;
      toast('Đặt hàng thành công! Mã đơn: ' + code);
    });
  }

  /* ---------- Lịch sử mua hàng của khách ---------- */
  function initOrders() {
    const u = Auth.user();
    if (!u) {
      location.href = 'login.html?next=orders.html';
      return;
    }
    /* đơn của khách: theo tài khoản, hoặc đơn khách vãng lai cùng số điện thoại */
    const mine = DB.get('orders', []).filter(o => o.userId === u.id || (!o.userId && u.phone && o.phone === u.phone));
    const sel = $('#statusFilter');
    const box = $('#orderList');

    function draw() {
      const st = sel.value;
      const list = mine.filter(o => !st || o.status === st);
      const spent = mine.filter(o => o.status !== 'Đã hủy').reduce((t, o) => t + o.total, 0);
      $('#orderStats').innerHTML =
        `<div class="stat">Tổng số đơn<b>${mine.length}</b></div>` +
        `<div class="stat">Đã hoàn thành<b>${mine.filter(o => o.status === 'Hoàn thành').length}</b></div>` +
        `<div class="stat">Tổng chi tiêu<b>${fmt(spent)}</b></div>`;

      if (!list.length) {
        box.innerHTML = mine.length
          ? '<p class="empty">Không có đơn hàng nào ở trạng thái này.</p>'
          : '<div class="box empty"><p>Bạn chưa có đơn hàng nào.</p><a href="products.html" class="btn">Mua sắm ngay</a></div>';
        return;
      }
      const cls = { 'Chờ xử lý': 'wait', 'Đang giao': 'ship', 'Hoàn thành': 'done', 'Đã hủy': 'cancel' };
      box.innerHTML = list.map(o => `<article class="ord">
        <div class="ord-head">
          <div><b>Đơn ${esc(o.id)}</b><br><small>${esc(o.date)}</small></div>
          <span class="badge-st ${cls[o.status] || ''}">${esc(o.status)}</span>
        </div>
        <div class="ord-items">${o.items.map(i => {
          const p = i.id ? getProduct(i.id) : null;
          const name = p ? `<a href="detail.html?id=${p.id}">${esc(i.name)}</a>` : esc(i.name);
          return `<div class="line"><span>${name} × ${i.qty}</span><b>${fmt(i.price * i.qty)}</b></div>`;
        }).join('')}
          ${o.discount ? `<div class="line"><span>Mã ${esc(o.coupon)}</span><b>-${fmt(o.discount)}</b></div>` : ''}
          ${o.ship ? `<div class="line"><span>Phí giao hàng</span><b>${fmt(o.ship)}</b></div>` : ''}
          <div class="line total"><span>Tổng thanh toán</span><b class="price">${fmt(o.total)}</b></div>
        </div>
        <small class="ord-info">📍 ${esc(o.addr)} · ${esc(o.pay)}${o.note ? ' · Ghi chú: ' + esc(o.note) : ''}</small>
      </article>`).join('');
    }
    sel.innerHTML = '<option value="">Tất cả trạng thái</option>' + STATUS.map(s => `<option>${esc(s)}</option>`).join('');
    sel.addEventListener('change', draw);
    draw();
  }

  /* ---------- Đăng nhập / Đăng ký ---------- */
  function initLogin() {
    const form = $('#loginForm');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const u = Auth.login(fd.get('email'), String(fd.get('pass') || ''));
      if (!u) return toast(Auth.err || 'Sai email hoặc mật khẩu', 'err');
      toast('Đăng nhập thành công');
      const next = safeNext(new URLSearchParams(location.search).get('next'));
      setTimeout(() => {
        location.href = (u.role === 'admin' || u.role === 'staff') ? '../admin/index.html' : (next || 'index.html');
      }, 700);
    });
  }

  function initRegister() {
    const form = $('#registerForm');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const phone = String(fd.get('phone') || '').trim();
      const pass = String(fd.get('pass') || '');
      const pass2 = String(fd.get('pass2') || '');

      if (!name) return toast('Vui lòng nhập họ tên', 'err');
      if (!/^0\d{9}$/.test(phone)) return toast('Số điện thoại phải gồm 10 số, bắt đầu bằng 0', 'err');
      if (pass.length < 6) return toast('Mật khẩu tối thiểu 6 ký tự', 'err');
      if (pass !== pass2) return toast('Mật khẩu nhập lại không khớp', 'err');

      const users = DB.get('users', []);
      if (users.some(x => String(x.email).toLowerCase() === email)) return toast('Email đã được đăng ký', 'err');

      const u = { id: Date.now(), name, email, phone, pass, role: 'user', status: 'active', created: Date.now() };
      users.push(u);
      DB.set('users', users);
      DB.set('session', u.id);
      toast('Đăng ký tài khoản thành công');
      setTimeout(() => {
        location.href = 'index.html';
      }, 700);
    });
  }

  /* ---------- Khởi động ---------- */
  const burger = $('.burger');
  const menu = $('#menu');
  if (burger && menu) burger.addEventListener('click', () => menu.classList.toggle('open'));

  /* Nút "Thêm vào giỏ" (ủy quyền sự kiện cho cả thẻ được vẽ động) */
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-add-id]');
    if (!btn || btn.disabled) return;
    const qtyInput = btn.closest('.detail') ? $('#qty') : null;
    const qty = qtyInput ? Math.max(1, parseInt(qtyInput.value, 10) || 1) : 1;
    if (Cart.add(btn.dataset.addId, qty)) {
      toast('Đã thêm vào giỏ hàng thành công');
      syncBadge();
    }
  });

  /* Ảnh lỗi (link hỏng) -> dùng ảnh SVG mặc định */
  document.addEventListener('error', e => {
    const im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.dataset.pid || im.dataset.fb) return;
    im.dataset.fb = '1';
    const p = getProduct(im.dataset.pid);
    im.src = watchImg({ ...(p || {}), img: '' });
  }, true);

  syncBadge();
  syncAuthNav();

  const routes = {
    home: initHome,
    products: () => initListing(false),
    promo: () => initListing(true),
    detail: () => {
      initDetail();
      initTabs();
    },
    cart: initCart,
    order: initOrder,
    orders: initOrders,
    login: initLogin,
    register: initRegister
  };
  if (routes[page]) routes[page]();
})();
