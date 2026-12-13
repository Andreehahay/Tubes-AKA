import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { fmtInt, fmtMs, fmtRasio, fmtSumbu } from './algo.js';

export const C = { ink: '#0b0707', bone: '#efe6df', red: '#e0241f', ash: '#9a8a84', grid: 'rgba(239,230,223,0.09)', axis: 'rgba(239,230,223,0.28)' };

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

// Dimensi dunia 3D
const XW = 10, YH = 4.2, LANE = 1.35, DEPTH = 0.85;
const WARNA = {
  iteratif_ms: { atas: new THREE.Color('#efe6df'), bawah: new THREE.Color('#4a3f3b') },
  rekursif_ms: { atas: new THREE.Color('#e0241f'), bawah: new THREE.Color('#4a0b0a') },
};

// Mesin render 3D: render-on-demand (tanpa loop terus-menerus), geometri sedikit, satu draw call per objek.
function buatMesin(wrap, canvasHost, onTip) {
  const kasar = matchMedia('(pointer: coarse)').matches;
  const kurang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, kasar ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  canvasHost.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const dir = new THREE.DirectionalLight(0xffffff, 2.4); dir.position.set(-4, 9, 8); scene.add(dir);
  const dir2 = new THREE.DirectionalLight(0xffb4a8, 0.7); dir2.position.set(8, 3, -4); scene.add(dir2);

  const target = new THREE.Vector3(XW / 2, YH * 0.42, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.55; controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minAzimuthAngle = -1.3; controls.maxAzimuthAngle = 1.3;
  renderer.domElement.style.touchAction = 'pan-y'; // gulir halaman tetap jalan di layar sentuh

  const statis = new THREE.Group(), dinamis = new THREE.Group(); // dinamis = diskalakan saat animasi masuk
  scene.add(statis, dinamis);
  let tampak = true, ptr = null, arah = 1, azPrev = 0;
  controls.autoRotate = !kurang; controls.autoRotateSpeed = 1.5;
  let labels = [], pilih = null, W = 300, H = 400, data = null, raf = 0, anim = 0, hoverN = null, sedangSeret = false;
  const tmp = new THREE.Vector3();

  const buang = (g) => {
    g.traverse((o) => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    g.clear();
  };

  const fit = () => {
    const off = camera.position.clone().sub(controls.target);
    if (off.lengthSq() < 1e-6) off.set(-0.5, 0.9, 1.3);
    const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    const R = Math.hypot(XW, YH, 3.6) / 2;
    const jarak = (R / Math.sin(Math.min(vf, hf) / 2)) * (camera.aspect < 1.3 ? 1.02 : 0.8);
    camera.position.copy(controls.target).addScaledVector(off.normalize(), jarak);
    camera.updateProjectionMatrix();
  };
  const awal = () => {
    const sp = new THREE.Spherical(20, 1.1, -0.5);
    camera.position.setFromSpherical(sp).add(controls.target);
    fit();
  };

  const proyek = (v) => { tmp.copy(v).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };
  const render = () => {
    camera.updateMatrixWorld();
    for (const l of labels) {
      const [x, y] = proyek(l.pos);
      l.x = x; l.y = y;
      l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${l.ax * 100}%,${l.ay * 100}%)`;
    }
    renderer.render(scene, camera);
  };
  const frame = () => {
    raf = 0;
    const berubah = controls.update();
    let lanjut = berubah || sedangSeret;
    if (controls.autoRotate && tampak && !document.hidden) {
      const az = controls.getAzimuthalAngle();
      if ((az > 0.95 && az > azPrev) || (az < -0.95 && az < azPrev)) arah = -arah;
      azPrev = az; controls.autoRotateSpeed = 1.5 * arah;
      lanjut = true;
      if (ptr && !sedangSeret) cari();
    }
    if (anim) {
      const t = Math.min(1, (performance.now() - anim) / 750), e = 1 - Math.pow(1 - t, 3);
      dinamis.scale.y = Math.max(0.001, e);
      if (t >= 1) anim = 0; else lanjut = true;
    }
    render();
    if (lanjut && !raf) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  controls.addEventListener('start', () => { sedangSeret = true; onTip(null); kick(); });
  controls.addEventListener('end', () => { sedangSeret = false; kick(); });
  controls.addEventListener('change', kick);

  const resize = () => {
    W = Math.max(200, wrap.clientWidth); H = Math.max(200, wrap.clientHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; fit(); kick();
  };

  const tambahLabel = (teks, pos, ax, ay, kelas = '') => {
    const el = document.createElement('div'); el.className = 'lbl ' + kelas; el.textContent = teks; wrap.appendChild(el);
    labels.push({ el, pos, ax: -ax, ay: -ay, teks, x: 0, y: 0, jdl: !!kelas });
  };
  const garis = (pts, warna, opa) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: warna, transparent: true, opacity: opa, depthWrite: false }));
  };

  const set = ({ hasil, skala, acuan, dipilih }) => {
    buang(statis); buang(dinamis); labels.forEach((l) => l.el.remove()); labels = []; pilih = null;
    const { baris, metode } = hasil, log = skala === 'log';
    const seri = [];
    if (metode !== 'rekursif') seri.push('iteratif_ms');
    if (metode !== 'iteratif') seri.push('rekursif_ms');
    const L = seri.length;
    let xMin = Math.min(...baris.map((r) => r.n)), xMax = Math.max(...baris.map((r) => r.n));
    if (xMin === xMax) { xMin = Math.max(0, xMin - 1); xMax += 1; }
    const ys = []; for (const k of seri) for (const r of baris) if (r[k] != null) ys.push(r[k]);
    let yMin, yMax;
    if (log) { const pos = ys.filter((v) => v > 0); yMin = pos.length ? Math.min(...pos) / 1.6 : 1e-4; yMax = pos.length ? Math.max(...pos) * 1.6 : 1; }
    else { yMin = 0; yMax = Math.max(...ys) * 1.08 || 1; }
    const X = (n) => ((n - xMin) / (xMax - xMin)) * XW;
    const Y = log ? (v) => ((Math.log10(Math.max(v, yMin)) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * YH : (v) => ((v - yMin) / (yMax - yMin)) * YH;
    const zPusat = (i) => ((L - 1) / 2 - i) * LANE;
    const zDepan = zPusat(0) + DEPTH / 2 + 0.55, zBelakang = zPusat(L - 1) - DEPTH / 2 - 0.35;

    // kisi: lantai, dinding belakang, dinding kiri
    const ty = log ? tickLog(yMin, yMax) : tickLinear(yMin, yMax, 5);
    const tx = tickLinear(xMin, xMax, Math.max(3, Math.min(7, Math.floor(W / 110))));
    const g = [];
    for (const v of ty) { const y = Y(v); g.push(new THREE.Vector3(0, y, zBelakang), new THREE.Vector3(XW, y, zBelakang)); g.push(new THREE.Vector3(0, y, zBelakang), new THREE.Vector3(0, y, zDepan)); }
    for (const v of tx) { const x = X(v); g.push(new THREE.Vector3(x, 0, zBelakang), new THREE.Vector3(x, YH, zBelakang)); g.push(new THREE.Vector3(x, 0, zBelakang), new THREE.Vector3(x, 0, zDepan)); }
    statis.add(garis(g, 0xefe6df, 0.13));
    const lantai = new THREE.Mesh(new THREE.PlaneGeometry(XW, zDepan - zBelakang), new THREE.MeshBasicMaterial({ color: 0x1d1211, transparent: true, opacity: 0.55, depthWrite: false }));
    lantai.rotation.x = -Math.PI / 2; lantai.position.set(XW / 2, -0.004, (zDepan + zBelakang) / 2); statis.add(lantai);
    const dinding = new THREE.Mesh(new THREE.PlaneGeometry(XW, YH), new THREE.MeshBasicMaterial({ color: 0x140c0c, transparent: true, opacity: 0.5, depthWrite: false }));
    dinding.position.set(XW / 2, YH / 2, zBelakang - 0.004); statis.add(dinding);
    statis.add(garis([new THREE.Vector3(0, 0, zDepan), new THREE.Vector3(XW, 0, zDepan), new THREE.Vector3(0, 0, zDepan), new THREE.Vector3(0, 0, zBelakang), new THREE.Vector3(0, 0, zBelakang), new THREE.Vector3(0, YH, zBelakang)], 0xefe6df, 0.38));

    for (const v of ty) tambahLabel(fmtSumbu(v), new THREE.Vector3(-0.12, Y(v), zDepan), 1, 0.5);
    for (const v of tx) tambahLabel(fmtInt(v), new THREE.Vector3(X(v), -0.12, zDepan + 0.05), 0.5, 0);
    tambahLabel('n (jumlah kelompok)', new THREE.Vector3(XW / 2, -0.12, zDepan + 1.15), 0.5, 0, 'jdl');
    tambahLabel(log ? 'ms (skala log)' : 'ms', new THREE.Vector3(0, YH + 0.1, zDepan), 0, 1.2, 'jdl');

    // dinding seri (area diekstrusi) + garis atas + titik
    const bola = new THREE.SphereGeometry(0.1, 14, 10);
    seri.forEach((k, i) => {
      const t = baris.filter((r) => r[k] != null), zc = zPusat(i), w = WARNA[k];
      let geo;
      if (t.length === 1) { geo = new THREE.BoxGeometry(0.7, Math.max(Y(t[0][k]), 0.02), DEPTH); geo.translate(X(t[0].n), Math.max(Y(t[0][k]), 0.02) / 2, zc); }
      else {
        const sh = new THREE.Shape(); sh.moveTo(X(t[0].n), 0);
        for (const r of t) sh.lineTo(X(r.n), Y(r[k]));
        sh.lineTo(X(t[t.length - 1].n), 0); sh.closePath();
        geo = new THREE.ExtrudeGeometry(sh, { depth: DEPTH, bevelEnabled: false, steps: 1 });
        geo.translate(0, 0, zc - DEPTH / 2);
      }
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
      for (let v = 0; v < pos.count; v++) { c.copy(w.bawah).lerp(w.atas, Math.min(1, 0.15 + (pos.getY(v) / YH) * 1.1)); col.set([c.r, c.g, c.b], v * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      dinamis.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08 })));
      const zf = zc + DEPTH / 2 + 0.004, tepi = [];
      for (let j = 0; j < t.length - 1; j++) tepi.push(new THREE.Vector3(X(t[j].n), Y(t[j][k]), zf), new THREE.Vector3(X(t[j + 1].n), Y(t[j + 1][k]), zf));
      if (tepi.length) dinamis.add(garis(tepi, w.atas, 1));
      const inst = new THREE.InstancedMesh(bola, new THREE.MeshStandardMaterial({ color: w.atas, roughness: 0.3, metalness: 0.1, emissive: w.atas, emissiveIntensity: 0.25 }), t.length);
      const m = new THREE.Matrix4();
      t.forEach((r, j) => { m.makeTranslation(X(r.n), Y(r[k]), zf + 0.02); inst.setMatrixAt(j, m); });
      dinamis.add(inst);
    });
    // acuan teoretis n² log n
    if (acuan && baris.length > 1 && L) {
      const f = (n) => (n < 2 ? 0 : n * n * Math.log2(n)), ak = baris[baris.length - 1], tA = ak[seri[0]];
      if (f(ak.n) > 0 && tA > 0) {
        const c = tA / f(ak.n), n0 = baris[0].n, pts = [];
        for (let i = 0; i <= 120; i++) { const n = n0 + (ak.n - n0) * (i / 120), v = c * f(n); if (!log || v > 0) pts.push(new THREE.Vector3(X(n), Y(v), zDepan - 0.12)); }
        if (pts.length > 1) dinamis.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.028, 5, false), new THREE.MeshBasicMaterial({ color: 0x9a8a84 })));
      }
    }
    // penanda sorotan
    const penanda = new THREE.Mesh(new THREE.BoxGeometry(0.035, YH, zDepan - zBelakang), new THREE.MeshBasicMaterial({ color: 0xe0241f, transparent: true, opacity: 0.35, depthWrite: false }));
    penanda.visible = false; statis.add(penanda);
    const cincin = seri.map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffffff })); r.visible = false; statis.add(r); return r; });
    data = { baris, seri, X, Y, zPusat, zBelakang, zDepan, penanda, cincin };
    sorot(dipilih);
    if (!anim && !kurang) { anim = performance.now(); dinamis.scale.y = 0.001; } else if (kurang) dinamis.scale.y = 1;
    kick();
  };

  function sorot(n) {
    pilih = n;
    if (!data) return;
    const aktif = hoverN ?? pilih, r = aktif == null ? null : data.baris.find((b) => b.n === aktif);
    data.penanda.visible = !!r;
    data.cincin.forEach((c) => (c.visible = false));
    if (r) {
      data.penanda.position.set(data.X(r.n), YH / 2, (data.zDepan + data.zBelakang) / 2);
      data.seri.forEach((k, i) => { if (r[k] == null) return; const c = data.cincin[i]; c.visible = true; c.material.color.copy(WARNA[k].atas); c.position.set(data.X(r.n), data.Y(r[k]), data.zPusat(i) + DEPTH / 2 + 0.06); c.lookAt(camera.position); });
    }
    kick();
  }

  // tooltip: titik terdekat secara horizontal di layar
  function cari() {
    if (!ptr || !data) return;
    const kotak = renderer.domElement.getBoundingClientRect(), px = ptr.clientX - kotak.left;
    camera.updateMatrixWorld();
    let best = null, bd = 56;
    for (const r of data.baris) {
      const [sx] = proyek(tmp.set(data.X(r.n), YH * 0.5, 0));
      const d = Math.abs(sx - px); if (d < bd) { bd = d; best = r; }
    }
    if (!best) { if (hoverN != null) { hoverN = null; sorot(pilih); } onTip(null); return; }
    if (hoverN !== best.n) { hoverN = best.n; sorot(pilih); }
    const k = data.seri[data.seri.length - 1], yy = best[k] ?? best[data.seri[0]];
    const [tx2, ty2] = proyek(new THREE.Vector3(data.X(best.n), data.Y(yy), data.zPusat(data.seri.length - 1)));
    onTip({ d: best, left: tx2, top: ty2, lebar: kotak.width });
  }
  const onMove = (e) => { ptr = e; if (!sedangSeret) kick(); };
  const onLeave = () => { ptr = null; if (hoverN != null) { hoverN = null; sorot(pilih); } onTip(null); };
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);
  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', kick);

  awal();
  const ro = new ResizeObserver(resize); ro.observe(wrap);
  const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) kick(); }); io.observe(wrap);
  const vis = () => kick(); document.addEventListener('visibilitychange', vis);
  resize();

  return {
    set, sorot,
    snapshot() {
      render();
      const src = renderer.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
      const c = cv.getContext('2d'), s = src.width / W;
      c.drawImage(src, 0, 0);
      c.fillStyle = C.ash; c.textBaseline = 'middle';
      for (const l of labels) {
        c.font = `${(l.jdl ? 12 : 11) * s}px Poppins, sans-serif`;
        c.textAlign = l.ax === -1 ? 'right' : l.ax === 0 ? 'left' : 'center';
        c.fillText(l.teks, l.x * s - (l.ax === 0 ? 0 : 0), (l.y + (l.ay === -0.5 ? 0 : l.ay === 0 ? 8 : l.ay === 1.2 ? -10 : 0)) * s);
      }
      return { canvas: cv, scale: s };
    },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onMove); renderer.domElement.removeEventListener('pointerleave', onLeave);
      buang(statis); buang(dinamis); labels.forEach((l) => l.el.remove()); renderer.dispose(); renderer.domElement.remove();
    },
  };
}

export default function Chart({ hasil, skala, acuan, dipilih, apiRef }) {
  const wrap = useRef(null), host = useRef(null), mesin = useRef(null);
  const [tip, setTip] = useState(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    try { mesin.current = buatMesin(wrap.current, host.current, setTip); } catch { setGagal(true); return undefined; }
    if (apiRef) apiRef.current = { snapshot: () => mesin.current.snapshot() };
    return () => { mesin.current?.dispose(); mesin.current = null; if (apiRef) apiRef.current = null; };
  }, []);
  const awal = useRef(true);
  useEffect(() => { mesin.current?.set({ hasil, skala, acuan, dipilih }); awal.current = false; }, [hasil, skala, acuan]);
  useEffect(() => { if (!awal.current) mesin.current?.sorot(dipilih); }, [dipilih]);

  return (
    <div className="chart-wrap">
      <div className="chart3d" ref={wrap} role="img" aria-label="Grafik 3D running time terhadap n">
        <div ref={host} style={{ position: 'absolute', inset: 0 }} />
        {gagal && <p className="redup" style={{ padding: 20 }}>Grafik 3D memerlukan WebGL pada browser.</p>}
        {tip && <div className="tooltip" style={{ left: tip.left > tip.lebar - 220 ? tip.left - 200 : tip.left + 14, top: Math.max(40, tip.top) }}>
          <b>n = {fmtInt(tip.d.n)}</b> <span className="redup">({fmtInt(tip.d.digit)} digit)</span>
          {tip.d.iteratif_ms != null && <div>iteratif {fmtMs(tip.d.iteratif_ms)} ms</div>}
          {tip.d.rekursif_ms != null && <div className="merah">rekursif {fmtMs(tip.d.rekursif_ms)} ms</div>}
          {tip.d.rasio != null && <div className="redup">rasio {fmtRasio(tip.d.rasio)}</div>}
        </div>}
      </div>
    </div>
  );
}
