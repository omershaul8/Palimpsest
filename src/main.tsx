import './lib/oldName'; // first: moves data saved under the app's old name before anything reads it
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadLibrary } from './lib/library';
import { pruneClips } from './lib/clips';
import { savedText } from './lib/storage';
import './styles.css';
import './pages.css';
import { applyAppLook } from './ui/appLook';
import { setUpFocus } from './ui/focus';
import { setUpInstall } from './ui/install';

/* The visible screen height. On phones 100vh is the height with the address bar hidden, so a short page
   came out a little taller than the screen; every page now starts exactly one screen tall.
   With the keyboard open, `interactive-widget=resizes-content` (index.html) makes the window itself smaller, so the page
   fits above it. A browser that doesn't know it (Safari) slides the page up instead: then the page keeps its full height,
   or it would end in the middle of what is left of the screen. */
const typing = () => !!document.activeElement?.matches('input, textarea, select');
let appHeight = 0;
const setAppHeight = () => {
  const seen = window.visualViewport?.height ?? window.innerHeight;
  const slid = typing() && window.innerHeight - seen > 120;
  const next = Math.round(slid ? window.innerHeight : seen);
  const less = appHeight - next;
  appHeight = next;
  document.documentElement.style.setProperty('--app-h', `${next}px`);
  // The field being typed in stays in view when the page gets shorter.
  if (less > 120 && typing()) requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: 'center' }));
};
setAppHeight();
window.addEventListener('resize', setAppHeight);
window.visualViewport?.addEventListener('resize', setAppHeight);
applyAppLook();
setUpInstall();
setUpFocus();

// Imported books come first, so characters made with them open with their rules in place.
void loadLibrary().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// Clips of portraits that were removed or replaced. Skipped when nothing could be read, so a storage hiccup deletes nothing.
const saved = savedText();
if (saved) void pruneClips(saved);
