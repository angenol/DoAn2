import { $, DB, fmt, sumOk, orderRows, bootAdmin } from '../dungchung.js';

function renderDash() {
  const o = DB.get('orders', []);
  $('#dProd').textContent = DB.get('products', []).length;
  $('#dOrd').textContent = o.length;
  $('#dCus').textContent = DB.get('users', []).filter(u => u.role === 'user').length;
  $('#dRev').textContent = fmt(sumOk(o));
  orderRows($('#dashOrders'), o.slice(0, 5), false);
}

bootAdmin('dash', renderDash);
