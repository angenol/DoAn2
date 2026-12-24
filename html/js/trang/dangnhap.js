// js/pages/login.js
import { $, toast } from '../Dungchung/thaotacdom.js';
import { Auth } from '../Dungchung/xacthuc.js';
import { initShell, safeNext } from '../ungdung.js';

initShell();

const form = $('#loginForm');
form.addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(form);
  const u = Auth.login(fd.get('email'), String(fd.get('pass') || ''));
  if (!u) return toast(Auth.err || 'Sai email hoặc mật khẩu', 'err');
  toast('Đăng nhập thành công');
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  setTimeout(() => {
    location.href = (u.role === 'admin' || u.role === 'staff') ? '../admin/trangchu.html' : (next || 'trangchu.html');
  }, 700);
});
