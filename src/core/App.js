import * as THREE from '../../vendor/three.module.min.js';
import { ScrollController } from './ScrollController.js';
import { evaluate } from './Timeline.js';
import { VideoPlane } from '../webgl/VideoPlane.js';
import { Starfield } from '../webgl/Starfield.js';
import { Interface } from '../ui/Interface.js';

/**
 * App — owns the renderer, the clock and the frame loop.
 *
 * Render order per frame:
 *   1. VideoPlane   — the film, fullscreen quad, single-pass grade
 *   2. Starfield    — additive depth volume over the film
 * DOM overlay is updated in the same rAF from the same timeline.
 */
export class App {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLVideoElement} video
   */
  constructor(canvas, video) {
    this.canvas = canvas;
    this.video = video;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // fullscreen quad + points: MSAA buys nothing
      powerPreference: 'high-performance',
      stencil: false,
      depth: false,
    });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    this.scroll = new ScrollController();
    this.film = new VideoPlane(video);
    this.space = new Starfield({
      count: this._isMobile() ? 300 : 600,
    });
    this.ui = new Interface();

    this.clock = new THREE.Clock();
    this.parallax = new THREE.Vector2(); // damped
    this._parallaxTarget = new THREE.Vector2();
    this._running = false;

    this._bind();
    this._resize();
  }

  _isMobile() {
    return window.innerWidth < 768 || navigator.maxTouchPoints > 1;
  }

  _bind() {
    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);

    this._onPointer = (e) => {
      this._parallaxTarget.set(
        (e.clientX / window.innerWidth) * 2 - 1,
        (e.clientY / window.innerHeight) * 2 - 1
      );
    };
    window.addEventListener('pointermove', this._onPointer, { passive: true });

    // halt the loop entirely when the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._running = false;
        this.video.pause();
      } else {
        this.video.play().catch(() => {});
        this.start();
      }
    });
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // DPR clamp: retina crispness without 3x fill cost
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.film.resize(w, h);
    this.space.resize(w, h, pr);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.clock.getDelta(); // flush accumulated time after pauses
    const loop = () => {
      if (!this._running) return;
      this._frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  _frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    const t = this.clock.elapsedTime;

    this.scroll.update(dt);
    const p = this.scroll.progress;
    const tl = evaluate(p);

    if (this.reducedMotion) {
      // preference respected: film stays optically at rest
      tl.distortion = 0;
      tl.aberration = 0;
      tl.zoom = 1;
      this._parallaxTarget.set(0, 0);
    }

    // damp the mouse so re-framing feels operated, not tracked
    const k = 1 - Math.exp(-2.4 * dt);
    this.parallax.lerp(this._parallaxTarget, k);

    this.film.update(t, tl, this.parallax);
    this.space.update(t, tl, this.parallax);
    this.ui.update(tl, p);

    this.renderer.clear();
    this.film.render(this.renderer);
    this.space.render(this.renderer);
  }

  dispose() {
    this._running = false;
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointer);
    this.scroll.dispose();
    this.film.dispose();
    this.space.dispose();
    this.renderer.dispose();
  }
}
