import { useEffect, useRef, useState } from 'react';
import Lanyard from './Lanyard.jsx';
import Contour from './Contour.jsx';
import { buatKartu } from './cards.js';

export const ANGGOTA = [
  { slug: 'ofi', nama: 'Ofi Andre Khoiruniza', nim: '109082500061', inisial: 'O' },
  { slug: 'andika', nama: 'Andika Fathur Rizki', nim: '109082530012', inisial: 'A' },
  { slug: 'nayaka', nama: 'Nayaka Farros Riandra', nim: '109082500055', inisial: 'N' },
];

// Muat kartu 3D hanya saat slot mendekati layar, dan berurutan agar tidak ada lonjakan beban awal.
function Slot({ urut, kartu }) {
  const el = useRef(null);
  const [aktif, setAktif] = useState(false);
  useEffect(() => {
    let t;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); t = setTimeout(() => setAktif(true), urut * 160); }
    }, { rootMargin: '60% 0px' });
    io.observe(el.current);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [urut]);
  return (
    <div className="slot" ref={el}>
      {aktif && kartu && <Lanyard frontImage={kartu.front} backImage={kartu.back} cardColor="#0c0707" strapColor="#b3201c" strapWidth={0.5} strapLength={0.55} size={0.4} metal="graphite" finish="glossy" breeze={0.35} />}
    </div>
  );
}

export default function Intro({ buka }) {
  const [kartu, setKartu] = useState([]);
  useEffect(() => { let hidup = true; Promise.all(ANGGOTA.map(buatKartu)).then((k) => hidup && setKartu(k)); return () => { hidup = false; }; }, []);
  return (
    <section className="intro">
      <Contour />
      <div className="intro-teks">
        <p className="kelas">Analisis Kompleksitas Algoritma · S1 IF-13-07</p>
        <h1>Topik 193<br />Faktorial iteratif lawan rekursif</h1>
        <button className="cta" onClick={buka}>Buka simulasi</button>
      </div>
      <div className="intro-kartu" aria-label="Kartu anggota, bisa ditarik">
        {ANGGOTA.map((a, i) => (
          <Slot key={a.slug} urut={i} kartu={kartu[i]} />
        ))}
      </div>
    </section>
  );
}
