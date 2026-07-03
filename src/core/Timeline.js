/**
 * Timeline — the single source of truth mapping scroll progress to
 * every cinematic parameter in the experience.
 *
 *   p = 0.00  ACT I    "SIGNAL"     headline holds, film at rest
 *   p = 0.25  ACT II   "IMMERSION"  UI recedes, light distortion wakes
 *   p = 0.50  ACT III  "DEPTH"      zoom + parallax deepen, cool grade
 *   p = 0.75  ACT IV   "CLARITY"    distortion resolves, exposure lifts,
 *                                   CTA emerges at maximum clarity
 *
 * Each stageN value eases 0→1 across its quarter. Physical parameters
 * are composed from those stages so neighbouring acts blend rather
 * than switch — nothing in the frame ever jumps.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** normalized position of p inside [a, b] */
export const range = (p, a, b) => clamp01((p - a) / (b - a));

/** smooth cinematic ease (inOut cubic) */
export const ease = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** 0→1→0 bell across [a, b], used for elements that pass through frame */
export const bell = (p, a, b) => {
  const t = range(p, a, b);
  return Math.sin(t * Math.PI);
};

export function evaluate(p) {
  const s1 = ease(range(p, 0.0, 0.25)); // signal
  const s2 = ease(range(p, 0.25, 0.5)); // immersion
  const s3 = ease(range(p, 0.5, 0.75)); // depth
  const s4 = ease(range(p, 0.75, 1.0)); // clarity

  // Distortion swells through the mid-journey, then fully resolves —
  // the "lens" physically settling as the destination is reached.
  const turbulence = (0.45 * s1 + 0.55 * s2 + 0.2 * s3) * (1 - s4);

  return {
    s1, s2, s3, s4,

    // -- film (VideoPlane uniforms) --
    zoom: 1 + 0.05 * s1 + 0.1 * s2 + 0.07 * s3 + 0.04 * s4, // → 1.26
    distortion: turbulence,
    aberration: turbulence,
    exposure: 1 - 0.1 * s2 - 0.06 * s3 + 0.28 * s4,
    grade: (0.25 * s1 + 0.45 * s2 + 0.15 * s3) * (1 - 0.85 * s4),
    vignette: 0.42 + 0.22 * s2 + 0.08 * s3 - 0.38 * s4,
    grain: 0.045 + 0.03 * s2 - 0.055 * s4,
    clarity: s4,

    // -- space (Starfield camera travel) --
    travel: ease(clamp01(p)),          // camera push-in across full scroll
    driftDamp: 1 - 0.6 * s4,           // stars settle in the clarity act

    // -- interface --
    headline: 1 - ease(range(p, 0.16, 0.34)),      // act I exit
    headlineLift: ease(range(p, 0.16, 0.34)),
    statement: bell(p, 0.36, 0.68),                 // act II pass-through
    finale: ease(range(p, 0.74, 0.9)),              // act IV arrival
    scrollHint: 1 - range(p, 0.02, 0.1),
  };
}

/** stage metadata for the rail readout */
export const STAGES = [
  { until: 0.25, label: '01&nbsp;/&nbsp;SIGNAL' },
  { until: 0.5, label: '02&nbsp;/&nbsp;IMMERSION' },
  { until: 0.75, label: '03&nbsp;/&nbsp;DEPTH' },
  { until: Infinity, label: '04&nbsp;/&nbsp;CLARITY' },
];
