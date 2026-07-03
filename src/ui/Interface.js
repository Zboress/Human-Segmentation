import { STAGES } from '../core/Timeline.js';

/**
 * Interface — choreographs the DOM overlay from the same damped
 * timeline that drives the WebGL film, so glass UI and lens move as
 * one body.
 *
 * Acts are positioned with CSS custom properties (--o / --y) rather
 * than direct style writes, keeping all visual language in the
 * stylesheet and all timing in Timeline.js.
 */
export class Interface {
  constructor() {
    this.headline = document.getElementById('act-headline');
    this.statement = document.getElementById('act-statement');
    this.finale = document.getElementById('act-finale');
    this.scrollHint = document.getElementById('scroll-hint');
    this.railFill = document.getElementById('rail-fill');
    this.railPct = document.getElementById('rail-pct');
    this.stageLabel = document.getElementById('stage-label');

    this._stageIndex = -1;
    this._pctShown = -1;
    this._finaleLive = false;
  }

  /**
   * @param {object} tl evaluated Timeline values
   * @param {number} p  damped progress 0..1
   */
  update(tl, p) {
    this._setAct(this.headline, tl.headline, -tl.headlineLift * 60);
    this._setAct(this.statement, tl.statement, (1 - tl.statement) * 30);
    this._setAct(this.finale, tl.finale, (1 - tl.finale) * 44);

    this.scrollHint.style.opacity = tl.scrollHint.toFixed(3);

    // CTA becomes clickable only once it has genuinely arrived
    const finaleLive = tl.finale > 0.6;
    if (this._finaleLive !== finaleLive) {
      this._finaleLive = finaleLive;
      this.finale.classList.toggle('is-live', finaleLive);
    }

    // progress rail
    this.railFill.style.transform = `scaleY(${p.toFixed(4)})`;
    const pct = Math.round(p * 100);
    if (pct !== this._pctShown) {
      this._pctShown = pct;
      this.railPct.textContent = String(pct).padStart(3, '0');
    }

    // stage readout
    const idx = STAGES.findIndex((s) => p < s.until);
    if (idx !== this._stageIndex) {
      this._stageIndex = idx;
      this.stageLabel.innerHTML = STAGES[idx].label;
    }
  }

  _setAct(el, opacity, translateY) {
    el.style.setProperty('--o', opacity.toFixed(3));
    el.style.setProperty('--y', `${translateY.toFixed(2)}px`);
    // keep hidden acts out of the accessibility tree
    const hidden = opacity < 0.01;
    if (el._hidden !== hidden) {
      el._hidden = hidden;
      el.setAttribute('aria-hidden', hidden ? 'true' : 'false');
    }
  }
}
