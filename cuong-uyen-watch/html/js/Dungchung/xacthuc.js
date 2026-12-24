import { DB } from './csdl.js';

/* Phiên đăng nhập */
export const Auth = {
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