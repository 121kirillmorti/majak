import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';
// SVG refraction in backdrop-filter works only in Chromium; others get the blur fallback
if (navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))) document.documentElement.classList.add('liquid');
createRoot(document.getElementById('root')).render(<App />);
