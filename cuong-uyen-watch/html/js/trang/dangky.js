// js/pages/register.js
import { $, toast } from '../Dungchung/thaotacdom.js';
import { DB } from '../Dungchung/csdl.js';
import { initShell } from '../ungdung.js';

initShell();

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
  setTimeout(() => { location.href = 'trangchu.html'; }, 700);
});
