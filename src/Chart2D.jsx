import { useEffect, useRef, useState } from 'react';
import { fmtInt, fmtMs, fmtRasio, fmtSumbu } from './algo.js';
import { C } from './Chart.jsx';
function tickLinear(min, max, jml) {
  const r = max - min || 1, kasar = r / jml, p = Math.pow(10, Math.floor(Math.log10(kasar))), f = kasar / p;
  const l = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p, out = [];
  for (let v = Math.ceil(min / l) * l; v <= max + l * 1e-9; v += l) out.push(+v.toPrecision(12));
  return out;
}
function tickLog(min, max) {
  const out = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) { const v = 10 ** e; if (v >= min * 0.999 && v <= max * 1.001) out.push(v); }
  return out;
}
export default function Chart2D({ hasil, skala, acuan, dipilih, svgRef }) {
  const wrap = useRef(null);
  const [W, setW] = useState(760);
  const [tip, setTip] = useState(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width)))); ro.observe(wrap.current); return () => ro.disconnect(); }, []);
  const sempit = W < 520, H = sempit ? 280 : 400;
  const m = sempit ? { l: 48, r: 12, t: 14, b: 40 } : { l: 64, r: 20, t: 18, b: 46 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const { baris, metode } = hasil;
  const log = skala === 'log';
  const seri = [];
  if (metode !== 'rekursif') seri.push({ k: 'iteratif_ms', warna: C.bone, putus: null });
  if (metode !== 'iteratif') seri.push({ k: 'rekursif_ms', warna: C.red, putus: '7 5' });
  const xs = baris.map((r) => r.n);
  let xMin = Math.min(...xs), xMax = Math.max(...xs);
  if (xMin === xMax) { xMin = Math.max(0, xMin - 1); xMax += 1; }
  const ys = []; for (const s of seri) for (const r of baris) if (r[s.k] != null) ys.push(r[s.k]);
  let yMin, yMax;
  if (log) { const pos = ys.filter((v) => v > 0); yMin = pos.length ? Math.min(...pos) / 1.6 : 1e-4; yMax = pos.length ? Math.max(...pos) * 1.6 : 1; }
  else { yMin = 0; yMax = Math.max(...ys) * 1.08 || 1; }
  const sx = (n) => m.l + ((n - xMin) / (xMax - xMin)) * iw;
  const sy = log ? (v) => m.t + ih - ((Math.log10(Math.max(v, yMin)) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * ih : (v) => m.t + ih - ((v - yMin) / (yMax - yMin)) * ih;
  let ref = null;
  if (acuan && baris.length > 1 && seri.length) {
    const f = (n) => (n < 2 ? 0 : n * n * Math.log2(n)), ak = baris[baris.length - 1], tA = ak[seri[0].k];
    if (f(ak.n) > 0 && tA > 0) { const c = tA / f(ak.n), n0 = baris[0].n; ref = Array.from({ length: 121 }, (_, i) => { const n = n0 + (ak.n - n0) * (i / 120); return [n, c * f(n)]; }).filter(([, v]) => !log || v > 0); }
  }
  const ty = log ? tickLog(yMin, yMax) : tickLinear(yMin, yMax, sempit ? 4 : 5);
  const tx = tickLinear(xMin, xMax, Math.max(3, Math.floor(iw / 90)));
  const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join('');
  const gerak = (e) => {
    const kotak = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const px = ((e.clientX - kotak.left) / kotak.width) * W;
    let d = baris[0]; for (const r of baris) if (Math.abs(sx(r.n) - px) < Math.abs(sx(d.n) - px)) d = r;
    setTip({ d, left: (sx(d.n) / W) * kotak.width, top: (sy(d.rekursif_ms ?? d.iteratif_ms) / H) * kotak.height, lebar: kotak.width });
  };
  return (
    <div className="chart-wrap" ref={wrap}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Grafik running time terhadap n" style={{ fontFamily: 'Poppins, system-ui, sans-serif' }}>
        <rect x="0" y="0" width={W} height={H} fill="none" />
        {ty.map((v) => <g key={v}><line x1={m.l} x2={m.l + iw} y1={sy(v)} y2={sy(v)} stroke={C.grid} /><text x={m.l - 8} y={sy(v) + 4} textAnchor="end" fontSize="11" fill={C.ash}>{fmtSumbu(v)}</text></g>)}
        {tx.map((v) => <g key={v}><line x1={sx(v)} x2={sx(v)} y1={m.t + ih} y2={m.t + ih + 4} stroke={C.axis} /><text x={sx(v)} y={m.t + ih + 20} textAnchor="middle" fontSize="11" fill={C.ash}>{fmtInt(v)}</text></g>)}
        <line x1={m.l} x2={m.l + iw} y1={m.t + ih} y2={m.t + ih} stroke={C.axis} /><line x1={m.l} x2={m.l} y1={m.t} y2={m.t + ih} stroke={C.axis} />
        <text x={m.l + iw} y={H - 6} textAnchor="end" fontSize="12" fill={C.ash}>n (jumlah kelompok)</text>
        <text transform="rotate(-90)" x={-(m.t + ih / 2)} y={13} textAnchor="middle" fontSize="12" fill={C.ash}>{log ? 'ms (skala log)' : 'ms'}</text>
        {ref && <path d={path(ref)} fill="none" stroke={C.ash} strokeWidth="1.4" strokeDasharray="2 4" />}
        {seri.map((s) => {
          const t = baris.filter((r) => r[s.k] != null);
          return <g key={s.k}>
            <path d={path(t.map((r) => [r.n, r[s.k]]))} fill="none" stroke={s.warna} strokeWidth="2.4" strokeDasharray={s.putus ?? undefined} strokeLinejoin="round" pathLength="1" className="garis-seri" />
            {t.map((r) => <g key={r.n}>{dipilih === r.n && <circle cx={sx(r.n)} cy={sy(r[s.k])} r="9" fill="none" stroke={s.warna} opacity=".6" />}<circle cx={sx(r.n)} cy={sy(r[s.k])} r="3.8" fill={s.k === 'iteratif_ms' ? C.ink : s.warna} stroke={s.warna} strokeWidth="2" /></g>)}
          </g>;
        })}
        {tip && <line x1={sx(tip.d.n)} x2={sx(tip.d.n)} y1={m.t} y2={m.t + ih} stroke={C.axis} strokeDasharray="2 3" />}
        <rect x={m.l} y={m.t} width={iw} height={ih} fill="transparent" onPointerMove={gerak} onPointerLeave={() => setTip(null)} />
      </svg>
      {tip && <div className="tooltip" style={{ left: tip.left > tip.lebar - 220 ? tip.left - 200 : tip.left + 14, top: Math.max(40, Math.min(H - 40, tip.top)) }}>
        <b>n = {fmtInt(tip.d.n)}</b> <span className="redup">({fmtInt(tip.d.digit)} digit)</span>
        {tip.d.iteratif_ms != null && <div>iteratif {fmtMs(tip.d.iteratif_ms)} ms</div>}
        {tip.d.rekursif_ms != null && <div className="merah">rekursif {fmtMs(tip.d.rekursif_ms)} ms</div>}
        {tip.d.rasio != null && <div className="redup">rasio {fmtRasio(tip.d.rasio)}</div>}
      </div>}
    </div>
  );
}
