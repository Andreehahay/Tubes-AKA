import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-800.css';
import './styles.css';
import App from './App.jsx';
createRoot(document.getElementById('root')).render(<App />);
