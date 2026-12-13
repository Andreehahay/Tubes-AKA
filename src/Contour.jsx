import { useEffect, useRef } from 'react';
// Latar kontur. Ringan: maksimal 30 fps, titik lebih jarang, berhenti saat tab/halaman tidak terlihat,
// dan melambat saat kartu sedang diseret supaya GPU/CPU fokus ke kartu.
export default function Contour({ dim = 1, animasi = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, c = cv.getContext('2d', { alpha: true });
    const kurang = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kasar = matchMedia('(pointer: coarse)').matches;
    let w = 0, h = 0, raf = 0, t = 0, mx = 0.5, tampak = true, aktif = false, akhir = 0;
    const jarak = kasar ? 24 : 20, langkah = kasar ? 24 : 16;
    const resize = () => {
      const d = 1; w = cv.clientWidth; h = cv.clientHeight;
      if (!w || !h) return;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d); c.setTransform(d, 0, 0, d, 0, 0); gambar();
    };
    const gambar = () => {
      c.clearRect(0, 0, w, h);
      const n = Math.round(h / jarak);
      c.lineWidth = 1;
      for (let k = 0; k < n; k++) {
        c.beginPath();
        c.strokeStyle = `rgba(224,36,31,${(0.1 + 0.4 * Math.abs(Math.sin(k * 0.21 * (jarak / 15)))).toFixed(2)})`;
        const base = k * jarak, a = k * 0.09, b = k * 0.05;
        for (let x = 0; x <= w + langkah; x += langkah) {
          const y = base + Math.sin(x * 0.004 + a + t) * 60 + Math.sin(x * 0.011 - b - t * 1.4) * 22 + Math.sin(x * 0.0017 + t * 0.6 + mx * 3) * 90;
          x ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
      }
    };
    const loop = (now) => {
      raf = 0;
      if (!tampak || document.hidden) return;
      const gap = aktif ? 66 : 33;
      if (now - akhir >= gap) { t += 0.004 * (gap / 16.7) * 0.5 * 2; akhir = now; gambar(); }
      raf = requestAnimationFrame(loop);
    };
    const mulai = () => { if (!raf && animasi && !kurang && tampak && !document.hidden) raf = requestAnimationFrame(loop); };
    const move = (e) => { mx = e.clientX / innerWidth; };
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) mulai(); });
    io.observe(cv);
    const vis = () => mulai();
    const on = () => { aktif = true; }, off = () => { aktif = false; };
    resize();
    addEventListener('resize', resize); document.addEventListener('visibilitychange', vis);
    addEventListener('kartu-aktif', on); addEventListener('kartu-diam', off);
    if (animasi) addEventListener('pointermove', move, { passive: true });
    mulai();
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis); removeEventListener('kartu-aktif', on); removeEventListener('kartu-diam', off); removeEventListener('pointermove', move); };
  }, [animasi]);
  return <canvas ref={ref} className="contour" style={{ opacity: dim }} aria-hidden="true" />;
}
