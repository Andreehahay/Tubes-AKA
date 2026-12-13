import { useEffect, useState } from 'react';
import Intro from './Intro.jsx';
import Simulasi from './Simulasi.jsx';
export default function App() {
  const baca = () => (location.hash === '#simulasi' ? 'sim' : 'intro');
  const [hal, setHal] = useState(baca);
  useEffect(() => { const h = () => { setHal(baca()); scrollTo(0, 0); }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  return hal === 'intro'
    ? <Intro buka={() => { location.hash = 'simulasi'; }} />
    : <Simulasi kembali={() => { location.hash = ''; history.replaceState(null, '', location.pathname); setHal('intro'); }} />;
}
