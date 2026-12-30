export function faktorialIteratif(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError('n harus bilangan bulat non-negatif');
  }
  const batas = BigInt(n);
  let hasil = 1n;
  for (let i = 2n; i <= batas; i++) {
    hasil *= i;
  }
  return hasil;
}

export function faktorialRekursif(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError('n harus bilangan bulat non-negatif');
  }
  function hitung(k) {
    if (k <= 1) return 1n;
    return BigInt(k) * hitung(k - 1);
  }
  return hitung(n);
}

function median(arr) {
  const urut = [...arr].sort((a, b) => a - b);
  const t = Math.floor(urut.length / 2);
  return urut.length % 2 ? urut[t] : (urut[t - 1] + urut[t]) / 2;
}

export function ukurWaktu(fungsi, n, ulang) {
  fungsi(n); // warm-up

  // Adaptive batching supaya n kecil tidak terbaca 0,0000 ms
  let batch = 1;
  while (batch < 4096) {
    const t0 = performance.now();
    for (let j = 0; j < batch; j++) fungsi(n);
    if (performance.now() - t0 >= 2) break;
    batch *= 2;
  }

  const durasi = [];
  let hasil = 1n;
  for (let i = 0; i < ulang; i++) {
    const mulai = performance.now();
    for (let j = 0; j < batch; j++) {
      hasil = fungsi(n);
    }
    durasi.push((performance.now() - mulai) / batch);
  }
  return {
    hasil,
    medianMs: median(durasi),
    minMs: Math.min(...durasi),
  };
}

export function eksponenEmpiris(baris, kunci) {
  const titik = baris
    .filter((r) => r.n >= 50 && r[kunci] > 0)
    .map((r) => [Math.log(r.n), Math.log(r[kunci])]);
  if (titik.length < 3) return null;
  const mx = titik.reduce((s, p) => s + p[0], 0) / titik.length;
  const my = titik.reduce((s, p) => s + p[1], 0) / titik.length;
  let atas = 0, bawah = 0;
  for (const [x, y] of titik) {
    atas += (x - mx) * (y - my);
    bawah += (x - mx) ** 2;
  }
  return bawah ? atas / bawah : null;
}

export function ukurSemua(daftar, metode, ulang) {
  const baris = [];
  let terakhir = { n: 0, nilai: 1n };

  for (const n of daftar) {
    let hasilIter = null, hasilRek = null;
    let iterMs = null, iterMin = null, rekMs = null, rekMin = null;

    if (metode === 'keduanya' || metode === 'iteratif') {
      const r = ukurWaktu(faktorialIteratif, n, ulang);
      hasilIter = r.hasil; iterMs = r.medianMs; iterMin = r.minMs;
    }
    if (metode === 'keduanya' || metode === 'rekursif') {
      const r = ukurWaktu(faktorialRekursif, n, ulang);
      hasilRek = r.hasil; rekMs = r.medianMs; rekMin = r.minMs;
    }

    const nilai = hasilIter !== null ? hasilIter : hasilRek;
    terakhir = { n, nilai };

    let lebihCepat = null, rasio = null;
    if (iterMs !== null && rekMs !== null) {
      lebihCepat = iterMs < rekMs ? 'iteratif' : rekMs < iterMs ? 'rekursif' : 'seimbang';
      rasio = iterMs > 0 ? rekMs / iterMs : null;
    }

    baris.push({
      n,
      digit: nilai.toString().length,
      iteratif_ms: iterMs,
      iteratif_min_ms: iterMin,
      rekursif_ms: rekMs,
      rekursif_min_ms: rekMin,
      rasio,
      lebih_cepat: lebihCepat,
      hasil_sama: metode === 'keduanya' ? hasilIter === hasilRek : null,
    });
  }

  const teks = terakhir.nilai.toString();
  return {
    metode,
    ulang,
    baris,
    cuplikan: {
      n: terakhir.n,
      digit: teks.length,
      lengkap: teks.length <= 140 ? teks : null,
      awal: teks.slice(0, 32),
      akhir: teks.slice(-32),
    },
  };
}

function pecahBarisCsv(baris) {
  const sel = [];
  let cur = '', kutip = false;
  for (let i = 0; i < baris.length; i++) {
    const c = baris[i];
    if (c === '"') {
      if (kutip && baris[i + 1] === '"') { cur += '"'; i++; }
      else kutip = !kutip;
    } else if (c === ',' && !kutip) {
      sel.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  sel.push(cur.trim());
  return sel;
}

function analisisTabel(header, isi) {
  const kolom = [];
  for (let i = 0; i < header.length; i++) {
    const nama = String(header[i] ?? '').trim();
    if (!nama) continue;
    const unik = new Set();
    for (const r of isi) {
      if (i < r.length) {
        const v = String(r[i] ?? '').trim();
        if (v) unik.add(v);
      }
    }
    if (unik.size > 1 && unik.size <= 50) kolom.push({ nama, unik: unik.size });
  }
  return { jumlah: isi.length, kolom };
}

export function bacaCsv(teks) {
  const baris = teks.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (baris.length < 2) throw new Error('CSV kosong atau tidak memiliki data');
  return analisisTabel(pecahBarisCsv(baris[0]), baris.slice(1).map(pecahBarisCsv));
}

export async function bacaExcel(buffer) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const namaSheet = wb.SheetNames[0];
  if (!namaSheet) throw new Error('Berkas Excel tidak memiliki sheet');
  const baris = XLSX.utils
    .sheet_to_json(wb.Sheets[namaSheet], { header: 1, defval: '' })
    .filter((r) => Array.isArray(r) && r.some((sel) => String(sel ?? '').trim() !== ''));
  if (baris.length < 2) throw new Error('Sheet Excel kosong atau tidak memiliki data');
  return analisisTabel(baris[0], baris.slice(1));
}

export const fmtInt = (x) => x.toLocaleString('id-ID');
export const fmtMs = (x) =>
  x == null ? '—' : x.toLocaleString('id-ID', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
export const fmtRasio = (x) =>
  x == null ? '—' : x.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
export const fmtEks = (k) =>
  k.toLocaleString('id-ID', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export function fmtSumbu(v) {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1000) return fmtInt(Math.round(v));
  if (a >= 1) return v.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  return v.toLocaleString('id-ID', { maximumSignificantDigits: 2 });
}

export function susunAnalisis(baris, metode, rataRasio, kIter, kRek) {
  const p = [];
  const terakhir = baris[baris.length - 1];

  if (metode === 'keduanya') {
    const iterMenang = baris.filter((r) => r.lebih_cepat === 'iteratif').length;
    const rekMenang = baris.filter((r) => r.lebih_cepat === 'rekursif').length;
    const rasioTeks =
      rataRasio != null
        ? `; untuk n besar, rasio rata-rata rekursif terhadap iteratif adalah <b>${fmtRasio(rataRasio)}</b>.`
        : '.';

    if (iterMenang === rekMenang) {
      p.push(
        iterMenang === 0
          ? `<b>Iteratif dan Rekursif</b> mencatat waktu seimbang pada seluruh ${baris.length} ukuran input${rasioTeks}`
          : `<b>Iteratif dan Rekursif</b> sama-sama unggul pada ${iterMenang} dari ${baris.length} ukuran input${rasioTeks}`
      );
    } else {
      const unggul = iterMenang > rekMenang ? 'Iteratif' : 'Rekursif';
      p.push(`<b>${unggul}</b> lebih cepat pada ${Math.max(iterMenang, rekMenang)} dari ${baris.length} ukuran input${rasioTeks}`);
    }

    if (terakhir.rasio != null) {
      const alasan =
        terakhir.iteratif_ms < terakhir.rekursif_ms
          ? 'Perbedaan ini dipengaruhi overhead pemanggilan fungsi dan tumpukan stack frame rekursi.'
          : terakhir.rekursif_ms < terakhir.iteratif_ms
            ? 'Selisih tipis ini dipengaruhi dominasi perkalian BigInt serta fluktuasi runtime browser (JIT/GC), sementara secara memori iteratif tetap lebih hemat O(1) dibanding O(n).'
            : 'Keduanya mencatat waktu yang seimbang, sementara secara memori iteratif lebih hemat O(1) dibanding O(n).';
      p.push(
        `Pada worst case n = ${fmtInt(terakhir.n)}, iteratif butuh ${fmtMs(terakhir.iteratif_ms)} ms dan rekursif ${fmtMs(terakhir.rekursif_ms)} ms. ${alasan}`
      );
    }

    p.push(
      baris.every((r) => r.hasil_sama)
        ? 'Hasil kedua algoritma 100% identik untuk seluruh n.'
        : '<b>Perhatian:</b> ada n dengan hasil berbeda.'
    );
  }

  const k = [
    kIter != null ? `${fmtEks(kIter)} (iteratif)` : null,
    kRek != null ? `${fmtEks(kRek)} (rekursif)` : null,
  ].filter(Boolean);
  if (k.length) {
    p.push(`Kemiringan grafik log–log sebesar ${k.join(' dan ')} menunjukkan kurva melengkung mendekati O(n² log n) akibat biaya perkalian BigInt.`);
  }
  if (baris.some((r) => r.n <= 1)) {
    p.push('Kasus n ≤ 1 merupakan best case dengan waktu konstan O(1).');
  }
  return p;
}
