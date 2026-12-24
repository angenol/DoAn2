import { $, DB, fmt, sumOk, odate, cols, hbars, bootAdmin } from '../dungchung.js';
import { STATUS } from '../../../html/js/Dungchung/banggia.js';
import { getCategory } from '../../../html/js/Dungchung/danhmuc.js';

let range = 30;

function renderStats() {
  const all = DB.get('orders', []), ps = DB.get('products', []);
  const now = new Date(), Y = now.getFullYear(), M = now.getMonth(), D = now.getDate();
  const from = range ? new Date(Y, M, D - range + 1) : new Date(0);
  const os = all.filter(o => odate(o) >= from), ok = os.filter(o => o.status !== 'Đã hủy');
  const rev = sumOk(os), cancel = os.filter(o => o.status === 'Đã hủy').length;
  const L = [], V = [];
  if (range && range <= 31) {
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(Y, M, D - i);
      L.push(d.getDate() + '/' + (d.getMonth() + 1));
      V.push(sumOk(ok.filter(o => odate(o).toDateString() === d.toDateString())));
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Y, M - i, 1);
      L.push((d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2));
      V.push(sumOk(ok.filter(o => {
        const x = odate(o);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth();
      })));
    }
  }
  const top = {}, brand = {}, who = {}, catRev = {};
  ok.forEach(o => {
    const k = o.src ? 'Cửa hàng – ' + (o.by || '?') : 'Website (online)';
    who[k] = (who[k] || 0) + o.total;
    o.items.forEach(i => {
      const t = top[i.name] || (top[i.name] = { q: 0, r: 0 });
      t.q += i.qty;
      t.r += i.price * i.qty;
      const p = ps.find(x => x.name === i.name), b = p ? p.brand : 'Khác';
      brand[b] = (brand[b] || 0) + i.price * i.qty;
      const cn = (p && getCategory(p.categoryId) || {}).name || 'Chưa phân loại';
      catRev[cn] = (catRev[cn] || 0) + i.price * i.qty;
    });
  });
  const tops = Object.entries(top).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  const sorted = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const inStore = ok.filter(o => o.src).length;

  $('#rg').value = range;
  $('#sRev').textContent = fmt(rev);
  $('#sCnt').textContent = os.length;
  $('#sAvg').textContent = fmt(ok.length ? rev / ok.length : 0);
  $('#sCancel').textContent = (os.length ? Math.round(cancel / os.length * 100) : 0) + '%';
  $('#sChan').textContent = inStore + ' / ' + (ok.length - inStore);
  $('#sChartTitle').textContent = range && range <= 31 ? 'theo ngày' : 'theo tháng';
  cols($('#sChart'), L, V);
  hbars('hbTop', tops.map(t => [t[0], t[1].q]), n => n + ' cái');
  hbars('hbWho', sorted(who));
  hbars('hbCat', sorted(catRev));
  hbars('hbBrand', sorted(brand));
  hbars('hbStatus', STATUS.map(s => [s, os.filter(o => o.status === s).length]), n => n + ' đơn');
  hbars('hbLow', ps.filter(p => p.stock <= 5).map(p => [p.name, p.stock]), n => 'còn ' + n);
}

bootAdmin('stats', () => {
  renderStats();
  $('#rg').addEventListener('change', e => {
    range = +e.target.value;
    renderStats();
  });
});
