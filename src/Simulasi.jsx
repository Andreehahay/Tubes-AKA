import { useEffect, useMemo, useRef, useState } from 'react';
import Chart, { C } from './Chart.jsx';
import Chart2D from './Chart2D.jsx';
import Contour from './Contour.jsx';
import { ukurSemua, eksponenEmpiris, bacaCsv, bacaExcel, susunAnalisis, fmtInt, fmtMs, fmtRasio, fmtEks } from './algo.js';

const N_MAKS = 5000, MAKS_N = 40, MAKS_ULANG = 50;
const KOLOM_SIM = [{ nama: 'gender', unik: 2 }, { nama: 'race/ethnicity', unik: 5 }, { nama: 'parental level of education', unik: 6 }, { nama: 'lunch', unik: 2 }, { nama: 'test preparation course', unik: 2 }];
const PRESET = { kecil: [0, 1, 2, 3, 5, 8, 10, 15, 20], menengah: [1, 10, 50, 100, 250, 500, 750, 1000], besar: [1, 100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000], 'best–worst': [0, 1, 10, 50, 100, 200, 500, 1000, 2000, 3500, 5000] };

export default function Simulasi({ kembali }) {
  const [metode, setMetode] = useState('keduanya');
  const [skala, setSkala] = useState('linear');
  const [acuan, setAcuan] = useState(true);
  const [daftar, setDaftar] = useState(PRESET['best–worst'].join(', '));
  const [preset, setPreset] = useState('best–worst');
  const [ulang, setUlang] = useState(10);
  const [ds, setDs] = useState({ nama: null, jumlah: 1000, kolom: KOLOM_SIM });
  const [bentuk, setBentuk] = useState('ukuran');
  const [per, setPer] = useState(5);
  const [kolomIdx, setKolomIdx] = useState(0);
  const [hasil, setHasil] = useState(null);
  const [dipilih, setDipilih] = useState(null);
  const [status, setStatus] = useState({ t: 'Menyiapkan pengukuran awal…', galat: false });
  const [sibuk, setSibuk] = useState(false);
  const [salin, setSalin] = useState('Salin');
  const chartApi = useRef(null);
  const svgRef = useRef(null);
  const [mode, setMode] = useState('3d');
  const set = (t, galat = false) => setStatus({ t, galat });

  const nDs = useMemo(() => bentuk === 'kolom' ? (ds.kolom[kolomIdx]?.unik || 0) : Math.ceil(ds.jumlah / Math.max(1, per)), [bentuk, ds, kolomIdx, per]);
  const nDsTampil = Math.min(nDs, N_MAKS);
  const bacaN = () => daftar.split(/[\s,;]+/).filter(Boolean).map(Number);
  const tulisN = (arr) => { const u = [...new Set(arr)].sort((a, b) => a - b); setDaftar(u.join(', ')); setPreset(null); };

  const jalankan = (override) => {
    const mentah = override ?? bacaN();
    const salah = mentah.filter((x) => !Number.isInteger(x) || x < 0 || x > N_MAKS);
    if (!mentah.length) return set('Isi minimal satu nilai n', true);
    if (salah.length) return set(`Nilai tidak valid: ${salah.slice(0, 3).join(', ')} (gunakan 0–${N_MAKS})`, true);
    const d = [...new Set(mentah)].sort((a, b) => a - b);
    if (d.length > MAKS_N) return set(`Maksimal ${MAKS_N} nilai n sekali uji`, true);
    if (!Number.isInteger(ulang) || ulang < 1 || ulang > MAKS_ULANG) return set(`Pengulangan harus 1 sampai ${MAKS_ULANG}`, true);
    setSibuk(true); set('Mengukur…');
    setTimeout(() => {
      const t0 = performance.now();
      try {
        setDipilih(null);
        setHasil(ukurSemua(d, metode, ulang));
        set(`Selesai: ${d.length} ukuran × ${ulang} ulang (${((performance.now() - t0) / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} s)`);
      } catch (e) {
        set(e instanceof RangeError ? 'Batas call stack browser terlampaui pada rekursif. Kurangi nilai n terbesar.' : e.message || 'Terjadi kesalahan saat mengukur', true);
      } finally { setSibuk(false); }
    }, 20);
  };
  const jalankanRef = useRef(); jalankanRef.current = jalankan;
  useEffect(() => { jalankanRef.current(); }, []);
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') jalankanRef.current(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  const unggah = (f) => {
    if (!f) return;
    const excel = /\.(xlsx?|xls)$/i.test(f.name);
    set('Membaca dataset…');
    const r = new FileReader();
    r.onload = async (ev) => {
      try {
        const { jumlah, kolom } = excel ? await bacaExcel(ev.target.result) : bacaCsv(ev.target.result);
        setDs({ nama: f.name, jumlah, kolom: kolom.length ? kolom : [{ nama: '(tidak ada kolom kategori)', unik: 0 }] }); setKolomIdx(0);
        set(`Dataset dimuat: ${fmtInt(jumlah)} siswa, ${kolom.length} kolom kategori`);
      } catch (e) { set(e.message, true); }
    };
    r.onerror = () => set('Gagal membaca berkas dataset', true);
    excel ? r.readAsArrayBuffer(f) : r.readAsText(f);
  };

  // ringkasan
  const ring = useMemo(() => {
    if (!hasil) return null;
    const { baris, metode: mt } = hasil;
    const ak = baris[baris.length - 1];
    const rv = baris.filter((r) => r.rasio != null && r.n >= 100).map((r) => r.rasio);
    const rf = rv.length ? rv : baris.filter((r) => r.rasio != null && r.n >= 10).map((r) => r.rasio);
    const rata = rf.length ? rf.reduce((a, b) => a + b, 0) / rf.length : null;
    const kI = mt !== 'rekursif' ? eksponenEmpiris(baris, 'iteratif_ms') : null;
    const kR = mt !== 'iteratif' ? eksponenEmpiris(baris, 'rekursif_ms') : null;
    return { ak, rata, kI, kR, teks: susunAnalisis(baris, mt, rata, kI, kR) };
  }, [hasil]);

  const unduhCsv = () => {
    const kep = ['n', 'digit_n_faktorial', 'iteratif_ms', 'rekursif_ms', 'rasio_rekursif_per_iteratif', 'lebih_cepat', 'hasil_sama'];
    const isi = hasil.baris.map((r) => [r.n, r.digit, r.iteratif_ms ?? '', r.rekursif_ms ?? '', r.rasio ?? '', r.lebih_cepat ?? '', r.hasil_sama == null ? '' : r.hasil_sama].join(','));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[kep.join(','), ...isi].join('\n')], { type: 'text/csv' })); a.download = `running_time_${hasil.metode}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const salinTabel = () => {
    const kep = ['n', 'Digit n!', 'Iteratif (ms)', 'Rekursif (ms)', 'Rasio', 'Lebih cepat', 'Hasil sama'];
    const b = hasil.baris.map((r) => [r.n, r.digit, r.iteratif_ms != null ? r.iteratif_ms.toFixed(4) : '-', r.rekursif_ms != null ? r.rekursif_ms.toFixed(4) : '-', r.rasio != null ? r.rasio.toFixed(2) + 'x' : '-', r.lebih_cepat ?? '-', r.hasil_sama == null ? '-' : r.hasil_sama ? 'Ya' : 'Tidak'].join('\t'));
    navigator.clipboard.writeText([kep.join('\t'), ...b].join('\n')).then(() => { setSalin('Tersalin'); setTimeout(() => setSalin('Salin'), 1400); set('Tabel disalin, siap ditempel ke Word atau Excel'); }).catch(() => set('Gagal menyalin otomatis, gunakan Unduh CSV', true));
  };
  const unduhPng = () => {
    const judul = (c, k, pad) => {
      c.fillStyle = C.bone; c.font = `600 ${16 * k}px Poppins, sans-serif`; c.fillText('Perbandingan running time: iteratif vs rekursif (n!)', pad, pad + 14 * k);
      c.fillStyle = C.ash; c.font = `400 ${12 * k}px Poppins, sans-serif`; c.fillText(`${mode === '3d' ? 'Grafik 3D · ' : ''}Skala ${skala === 'log' ? 'logaritmik' : 'linear'} · median ${hasil.ulang} pengulangan`, pad, pad + 34 * k);
    };
    const simpan = (cv) => { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = `grafik${mode === '3d' ? '3d' : ''}_running_time_${skala}.png`; a.click(); set('Grafik diunduh sebagai PNG'); };
    if (mode === '3d') {
      const snap = chartApi.current?.snapshot(); if (!snap) return;
      const { canvas: src, scale: k } = snap, pad = 28 * k, hh = 56 * k;
      const cv = document.createElement('canvas'); cv.width = src.width + pad * 2; cv.height = src.height + pad * 2 + hh;
      const c = cv.getContext('2d'); c.fillStyle = '#0b0707'; c.fillRect(0, 0, cv.width, cv.height);
      judul(c, k, pad); c.drawImage(src, pad, pad + hh); simpan(cv);
      return;
    }
    const svg = svgRef.current; if (!svg) return;
    const clone = svg.cloneNode(true); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const w = svg.viewBox.baseVal.width, h = svg.viewBox.baseVal.height, pad = 28, hh = 56, sc = 2;
    const cv = document.createElement('canvas'); cv.width = (w + pad * 2) * sc; cv.height = (h + pad * 2 + hh) * sc;
    const c = cv.getContext('2d'); c.scale(sc, sc);
    const img = new Image();
    img.onload = () => { c.fillStyle = '#0b0707'; c.fillRect(0, 0, cv.width, cv.height); judul(c, 1, pad); c.drawImage(img, pad, pad + hh, w, h); simpan(cv); };
    img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
  };

  const adaI = hasil && hasil.metode !== 'rekursif', adaR = hasil && hasil.metode !== 'iteratif';
  return (
    <section className="sim">
      <Contour dim={0.35} animasi={false} />
      <header className="sim-atas">
        <button className="balik" onClick={kembali}>‹ Kelompok</button>
        <h2>Faktorial: iteratif lawan rekursif</h2>
        <p className="rumus">n! = n · (n − 1) · … · 2 · 1</p>
      </header>

      <div className="panel kontrol">
        <div className="baris-kontrol">
          <div className="f"><span className="fl">Dataset</span>
            <label className="tombol-isi"><input type="file" accept=".csv,.xls,.xlsx" hidden onChange={(e) => { unggah(e.target.files[0]); e.target.value = ''; }} /><span>{ds.nama || 'Unggah CSV atau Excel'}</span><b>{fmtInt(ds.jumlah)}</b></label>
            {ds.nama && <button className="tautan" onClick={() => { setDs({ nama: null, jumlah: 1000, kolom: KOLOM_SIM }); setKolomIdx(0); set('Kembali ke data simulasi'); }}>Pakai simulasi</button>}
          </div>
          <div className="f"><span className="fl">Metode</span>
            <div className="seg">{['keduanya', 'iteratif', 'rekursif'].map((m) => <button key={m} className={metode === m ? 'on' : ''} onClick={() => setMetode(m)}>{m[0].toUpperCase() + m.slice(1)}</button>)}</div>
          </div>
          <div className="f lebar"><span className="fl">Ukuran n (0–5000)
            <span className="preset">{Object.keys(PRESET).map((p) => <button key={p} className={preset === p ? 'on' : ''} onClick={() => { setDaftar(PRESET[p].join(', ')); setPreset(p); }}>{p}</button>)}</span></span>
            <input value={daftar} spellCheck="false" onChange={(e) => { setDaftar(e.target.value); setPreset(null); }} />
          </div>
          <div className="f"><span className="fl">Ulang</span>
            <div className="step"><button onClick={() => setUlang(Math.max(1, ulang - 1))} aria-label="Kurangi">−</button><input type="number" min="1" max="50" value={ulang} onChange={(e) => setUlang(parseInt(e.target.value, 10))} title="Pengulangan per pengukuran (diambil median)" /><button onClick={() => setUlang(Math.min(MAKS_ULANG, (ulang || 0) + 1))} aria-label="Tambah">+</button></div>
          </div>
          <button className="jalan" disabled={sibuk} onClick={() => jalankan()}>Jalankan <kbd>Ctrl ↵</kbd></button>
        </div>
        <div className="baris-sub">
          <span>Kelompok dari dataset</span>
          <label><input type="radio" checked={bentuk === 'ukuran'} onChange={() => setBentuk('ukuran')} /> Ukuran tetap</label>
          {bentuk === 'ukuran' && <span className="step mini"><button onClick={() => setPer(Math.max(1, per - 1))}>−</button><input type="number" value={per} min="1" max="1000" onChange={(e) => setPer(Math.max(1, parseInt(e.target.value, 10) || 1))} /><button onClick={() => setPer(Math.min(1000, per + 1))}>+</button></span>}
          {bentuk === 'ukuran' && <span>siswa/kelompok</span>}
          <label><input type="radio" checked={bentuk === 'kolom'} onChange={() => setBentuk('kolom')} /> Per kategori</label>
          {bentuk === 'kolom' && <select value={kolomIdx} onChange={(e) => setKolomIdx(+e.target.value)}>{ds.kolom.map((k, i) => <option key={k.nama} value={i}>{k.nama} ({k.unik})</option>)}</select>}
          <b className="npill">n = {fmtInt(nDsTampil)}</b>
          <button className="tautan" onClick={() => tulisN([...bacaN().filter(Number.isInteger), nDsTampil])}>Tambahkan</button>
          <button className="tautan" onClick={() => { tulisN([nDsTampil]); jalankan([nDsTampil]); }}>Uji n ini saja</button>
          <span className={'status' + (status.galat ? ' galat' : '')} role="status">{status.t}</span>
        </div>
      </div>

      {hasil && ring && <>
        <div className="ringkas">
          <div><span>Ukuran n terbesar</span><b>{fmtInt(ring.ak.n)}</b><i>kelompok, worst case</i></div>
          <div><span>Panjang n!</span><b>{fmtInt(ring.ak.digit)}</b><i>digit, presisi BigInt</i></div>
          <div><span>Rekursif ÷ iteratif</span><b className="merah">{ring.rata == null ? '—' : fmtRasio(ring.rata)}</b><i>rata-rata, n ≥ 100</i></div>
          <div><span>Pertumbuhan empiris</span><b>{(ring.kI ?? ring.kR) == null ? '—' : <>n<sup>{fmtEks(ring.kI ?? ring.kR)}</sup></>}</b><i>{ring.kI != null ? 'iteratif' : ring.kR != null ? 'rekursif' : 'butuh ≥ 3 nilai n ≥ 50'}, kemiringan log–log</i></div>
        </div>

        <div className="panel grafik">
          <div className="judul-baris"><h3>Running time</h3>
            <div className="alat">
              <div className="seg terang">{['3d', '2d'].map((m) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m.toUpperCase()}</button>)}</div>
              <div className="seg terang">{['linear', 'log'].map((s) => <button key={s} className={skala === s ? 'on' : ''} onClick={() => setSkala(s)}>{s === 'log' ? 'Log' : 'Linear'}</button>)}</div>
              <label className="centang"><input type="checkbox" checked={acuan} onChange={(e) => setAcuan(e.target.checked)} /> Acuan c · n² log n</label>
              <button className="kecil" onClick={unduhPng}>PNG</button>
            </div>
          </div>
          <div className="legenda">{adaI && <span className="li">Iteratif</span>}{adaR && <span className="lr">Rekursif</span>}{acuan && hasil.baris.length > 1 && <span className="la">Acuan teoretis</span>}</div>
          {mode === '3d'
            ? <Chart hasil={hasil} skala={skala} acuan={acuan} dipilih={dipilih} apiRef={chartApi} />
            : <Chart2D hasil={hasil} skala={skala} acuan={acuan} dipilih={dipilih} svgRef={svgRef} key={hasil.baris.length + hasil.metode + skala} />}
        </div>

        <div className="dua">
          <div className="panel tabel">
            <div className="judul-baris"><h3>Tabel</h3><div className="alat"><button className="kecil" onClick={salinTabel}>{salin}</button><button className="kecil" onClick={unduhCsv}>CSV</button></div></div>
            <p className="hint">Klik baris untuk menyorot titiknya di grafik</p>
            <div className="gulir"><table>
              <thead><tr><th className="kr">n</th><th>Digit</th><th>Iter (ms)</th><th>Rek (ms)</th><th>Rasio</th><th className="kr">Cepat</th><th className="kr">Sama</th></tr></thead>
              <tbody>{hasil.baris.map((r, i, a) => (
                <tr key={r.n} tabIndex={0} className={dipilih === r.n ? 'dipilih' : ''} onClick={() => setDipilih(dipilih === r.n ? null : r.n)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDipilih(dipilih === r.n ? null : r.n); } }}>
                  <td className="kr n">{fmtInt(r.n)}{r.n <= 1 ? <em className="tag">best</em> : a.length > 1 && i === a.length - 1 ? <em className="tag w">worst</em> : null}</td>
                  <td>{fmtInt(r.digit)}</td><td className={adaI ? '' : 'redup'}>{fmtMs(r.iteratif_ms)}</td><td className={adaR ? '' : 'redup'}>{fmtMs(r.rekursif_ms)}</td>
                  <td className={r.rasio == null ? 'redup' : ''}>{fmtRasio(r.rasio)}</td>
                  <td className={'kr ' + (r.lebih_cepat === 'rekursif' ? 'merah' : r.lebih_cepat ? '' : 'redup')}>{r.lebih_cepat === 'iteratif' ? 'Iter' : r.lebih_cepat === 'rekursif' ? 'Rek' : r.lebih_cepat === 'seimbang' ? 'Sama' : '—'}</td>
                  <td className={'kr ' + (r.hasil_sama === false ? 'merah' : 'redup')}>{r.hasil_sama === true ? 'Ya' : r.hasil_sama === false ? 'Tidak' : '—'}</td>
                </tr>))}</tbody>
            </table></div>
          </div>
          <div className="panel analisis">
            <h3>Catatan analisis</h3>
            <div className="cup"><span>{fmtInt(hasil.cuplikan.n)}! punya {fmtInt(hasil.cuplikan.digit)} digit</span>{hasil.cuplikan.lengkap ?? <>{hasil.cuplikan.awal}<i> … </i>{hasil.cuplikan.akhir}</>}</div>
            {ring.teks.map((t, i) => <p key={i} dangerouslySetInnerHTML={{ __html: t }} />)}
          </div>
        </div>
      </>}

      <div className="panel teori">
        <div><h3>Iteratif · T(n) ∈ Θ(n), ruang O(1)</h3><pre>{`hasil ← 1\nfor i ← 2 to n:\n    hasil ← hasil × i\nreturn hasil`}</pre><p>Perulangan berjalan n − 1 kali dengan satu perkalian per putaran tanpa menumpuk call stack, sehingga ruang tambahannya konstan O(1).</p></div>
        <div><h3>Rekursif · T(n) ∈ Θ(n), ruang O(n)</h3><pre>{`fakt(n):\n    if n ≤ 1: return 1\n    return n × fakt(n − 1)`}</pre><p>Rekurens T(n) = T(n − 1) + c menghasilkan Θ(n) perkalian dengan ruang call stack O(n). Karena panjang digit n! tumbuh ~ n log n bit, total waktu BigInt keduanya mendekati O(n² log n).</p></div>
      </div>
    </section>
  );
}
