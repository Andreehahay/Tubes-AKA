const fotoGlob = import.meta.glob('./foto/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
export const fotoUntuk = (slug) => {
  const k = Object.keys(fotoGlob).find((p) => p.split('/').pop().split('.')[0] === slug);
  return k ? fotoGlob[k] : null;
};
const W = 1024, H = 1440;
const muat = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function garis(c, w, h) {
  c.save(); c.strokeStyle = 'rgba(224,36,31,0.32)'; c.lineWidth = 2;
  for (let k = 0; k < 26; k++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = h * 0.1 + k * (h / 24) + Math.sin(x * 0.006 + k * 0.45) * 38 + Math.sin(x * 0.014 - k * 0.2) * 14;
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}
function fit(c, teks, maxW, mulai, bobot) {
  let s = mulai;
  while (s > 28) { c.font = `${bobot} ${s}px Poppins, system-ui, sans-serif`; if (c.measureText(teks).width <= maxW) break; s -= 4; }
  return s;
}
export async function buatKartu(m) {
  try { await Promise.all([document.fonts.load('800 80px Poppins'), document.fonts.load('600 40px Poppins'), document.fonts.load('400 30px Poppins')]); } catch {}
  const foto = await muat(fotoUntuk(m.slug));
  const mk = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return [cv, cv.getContext('2d')]; };

  const [cf, c] = mk();
  c.fillStyle = '#0c0707'; c.fillRect(0, 0, W, H);
  garis(c, W, H);
  c.fillStyle = '#e0241f'; c.fillRect(0, 0, W, 26);
  const fx = 84, fy = 150, fw = W - 168, fh = 720;
  c.save(); rr(c, fx, fy, fw, fh, 36); c.clip();
  if (foto) {
    const s = Math.max(fw / foto.width, fh / foto.height);
    const dw = foto.width * s, dh = foto.height * s;
    c.drawImage(foto, fx + (fw - dw) / 2, fy + (fh - dh) * 0.12, dw, dh);
  } else {
    const g = c.createLinearGradient(0, fy, 0, fy + fh); g.addColorStop(0, '#2a1514'); g.addColorStop(1, '#120a0a');
    c.fillStyle = g; c.fillRect(fx, fy, fw, fh);
    c.fillStyle = 'rgba(239,230,223,0.1)'; c.font = '800 440px Poppins, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(m.inisial, W / 2, fy + fh / 2 + 20);
    c.fillStyle = 'rgba(239,230,223,0.45)'; c.font = '400 28px Poppins, sans-serif'; c.fillText('taruh foto di src/foto/' + m.slug + '.jpg', W / 2, fy + fh - 44);
  }
  c.restore();
  c.strokeStyle = 'rgba(239,230,223,0.16)'; c.lineWidth = 2; rr(c, fx, fy, fw, fh, 36); c.stroke();
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const s = fit(c, m.nama, W - 168, 84, 800);
  c.fillStyle = '#efe6df'; c.font = `800 ${s}px Poppins, sans-serif`; c.fillText(m.nama, 84, 990);
  c.fillStyle = '#e0241f'; c.font = '600 54px Poppins, sans-serif'; c.fillText(m.nim, 84, 1070);
  c.fillStyle = 'rgba(239,230,223,0.14)'; c.fillRect(84, 1130, W - 168, 2);
  c.fillStyle = 'rgba(239,230,223,0.7)'; c.font = '400 32px Poppins, sans-serif';
  c.fillText('Analisis Kompleksitas Algoritma', 84, 1190);
  c.fillText('Topik 193 · S1 IF-13-07', 84, 1240);

  const [cb, b] = mk();
  b.fillStyle = '#0c0707'; b.fillRect(0, 0, W, H); garis(b, W, H);
  b.fillStyle = '#e0241f'; b.fillRect(0, 0, W, 26);
  b.fillStyle = '#efe6df'; b.font = '800 120px Poppins, sans-serif'; b.fillText('n!', 84, 330);
  b.font = '600 46px Poppins, sans-serif'; b.fillText('Iteratif vs Rekursif', 84, 420);
  b.fillStyle = 'rgba(239,230,223,0.7)'; b.font = '400 34px Poppins, sans-serif';
  ['Menghitung faktorial dengan BigInt', 'dan membandingkan running time', 'kedua pendekatan untuk n = 0 sampai 5.000.'].forEach((t, i) => b.fillText(t, 84, 500 + i * 52));
  const blob = (cv) => new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : cv.toDataURL('image/jpeg', 0.92)), 'image/jpeg', 0.93));
  const [front, back] = await Promise.all([blob(cf), blob(cb)]);
  return { front, back };
}
