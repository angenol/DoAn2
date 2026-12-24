import { DB } from './csdl.js';
import { esc } from './thaotacdom.js';

/* Sản phẩm */
export const getCategory = id => DB.get('categories', []).find(c => c.id === Number(id)) || null;
export const getProduct = id => DB.get('products', []).find(p => p.id === Number(id)) || null;

/* Ảnh đồng hồ vẽ bằng SVG (khi sản phẩm không có link ảnh) */
export function isDarkColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
}

export function watchImg(p) {
  if (p && p.img) return p.img;
  const c = (p && p.color) || '#222222';
  const fg = isDarkColor(c) ? '#f5e7b8' : '#222222';
  const brand = esc((p && p.brand) ? p.brand.toUpperCase() : 'CUONG UYEN');
  const id = Number((p && p.id) || 1) % 1000;
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * Math.PI / 180;
    ticks += `<line x1="${(200 + Math.sin(a) * 118).toFixed(1)}" y1="${(200 - Math.cos(a) * 118).toFixed(1)}" x2="${(200 + Math.sin(a) * 136).toFixed(1)}" y2="${(200 - Math.cos(a) * 136).toFixed(1)}" stroke="${fg}" stroke-width="${i % 3 ? 3 : 6}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#d9d3c5"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c872"/><stop offset="1" stop-color="#9c7a2a"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><rect x="155" y="0" width="90" height="400" rx="14" fill="#2b2b2b"/><circle cx="200" cy="200" r="160" fill="url(#b)"/><circle cx="200" cy="200" r="146" fill="${esc(c)}"/>${ticks}<text x="200" y="150" text-anchor="middle" font-family="Georgia" font-size="18" fill="${fg}">${brand}</text><line x1="200" y1="200" x2="200" y2="108" stroke="${fg}" stroke-width="6" stroke-linecap="round" transform="rotate(${(id * 47) % 360} 200 200)"/><line x1="200" y1="200" x2="200" y2="82" stroke="${fg}" stroke-width="4" stroke-linecap="round" transform="rotate(${(id * 91 + 120) % 360} 200 200)"/><circle cx="200" cy="200" r="8" fill="#c9a24a"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}