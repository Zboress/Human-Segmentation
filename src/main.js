import { App } from './core/App.js';
import { ScrollController } from './core/ScrollController.js';
import { evaluate } from './core/Timeline.js';
import { Interface } from './ui/Interface.js';

/**
 * Entry — boot sequence:
 *   1. arm the video (autoplay muted loop playsinline)
 *   2. try WebGL; on failure fall back to the raw <video> cover layer
 *   3. lift the veil only when the first frames are actually flowing,
 *      so the reveal is always onto a live film, never a black frame
 */

const video = document.getElementById('source-video');
const canvas = document.getElementById('stage');

function armAutoplay() {
  const tryPlay = () => video.play().catch(() => {});
  tryPlay();
  // some mobile browsers require a gesture before media flows
  const onGesture = () => {
    tryPlay();
    window.removeEventListener('touchstart', onGesture);
    window.removeEventListener('click', onGesture);
  };
  window.addEventListener('touchstart', onGesture, { passive: true });
  window.addEventListener('click', onGesture);
}

function liftVeil() {
  document.body.classList.add('ready');
}

/**
 * No-WebGL path: the raw <video> becomes the background and the DOM
 * overlay still rides the same damped scroll timeline.
 */
function startFallback() {
  const scroll = new ScrollController();
  const ui = new Interface();
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    scroll.update(dt);
    ui.update(evaluate(scroll.progress), scroll.progress);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function boot() {
  armAutoplay();

  let start;
  try {
    const app = new App(canvas, video);
    start = () => app.start();
  } catch (err) {
    console.warn('[AETHER] WebGL unavailable, running flat fallback.', err);
    document.body.classList.add('no-webgl');
    start = startFallback;
  }

  let booted = false;
  const onReady = () => {
    if (booted) return; // canplay and the safety timeout can both fire
    booted = true;
    liftVeil();
    start();
  };

  if (video.readyState >= 3) {
    onReady();
  } else {
    video.addEventListener('canplay', onReady, { once: true });
    // never strand the visitor behind the veil on a slow connection
    setTimeout(onReady, 4000);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
