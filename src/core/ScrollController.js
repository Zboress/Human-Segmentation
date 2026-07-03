/**
 * ScrollController — turns raw window scroll into a single damped
 * progress value in [0, 1].
 *
 * The damper is frame-rate independent (exponential decay) so the
 * motion feels identical at 60 / 120 / 144 Hz. Everything downstream
 * (shader uniforms, DOM acts, rails) reads from `progress`, which is
 * what makes the whole experience feel like one continuous camera move
 * instead of layers reacting separately.
 */
export class ScrollController {
  /**
   * @param {object} opts
   * @param {number} opts.damping  higher = snappier. ~3.2 is "cinematic".
   */
  constructor({ damping = 3.2 } = {}) {
    this.damping = damping;
    this.target = 0;    // raw scroll ratio
    this.progress = 0;  // damped value consumed by the app
    this.velocity = 0;  // signed progress delta / s, for motion accents

    this._measure();
    this._onScroll = () => this._readScroll();
    this._onResize = () => { this._measure(); this._readScroll(); };

    window.addEventListener('scroll', this._onScroll, { passive: true });
    window.addEventListener('resize', this._onResize);
    this._readScroll();

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.damping = 30; // near-instant: respect the preference
    }
  }

  _measure() {
    this.max = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
  }

  _readScroll() {
    this.target = Math.min(1, Math.max(0, window.scrollY / this.max));
  }

  /** @param {number} dt seconds since last frame */
  update(dt) {
    const previous = this.progress;
    const k = 1 - Math.exp(-this.damping * dt);
    this.progress += (this.target - this.progress) * k;
    if (Math.abs(this.target - this.progress) < 0.0002) {
      this.progress = this.target;
    }
    this.velocity = dt > 0 ? (this.progress - previous) / dt : 0;
  }

  dispose() {
    window.removeEventListener('scroll', this._onScroll);
    window.removeEventListener('resize', this._onResize);
  }
}
