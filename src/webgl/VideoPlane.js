import * as THREE from '../../vendor/three.module.min.js';

/**
 * VideoPlane — the film layer.
 *
 * The hero video is not a background: it is sampled as a texture on a
 * fullscreen quad and re-photographed every frame through a small
 * "virtual lens" shader — scroll-driven zoom, mouse parallax, barrel
 * distortion, radial chromatic aberration, deep-space grade, highlight
 * bloom lift, vignette and animated grain.
 *
 * Everything happens in one pass on one quad: no EffectComposer, no
 * intermediate render targets — the entire cinematic grade costs a
 * single fragment shader, which keeps the experience fluid on
 * integrated GPUs and mobile.
 */

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec2  uCoverScale;   // cover-fit of video aspect into viewport
  uniform vec2  uParallax;     // damped mouse, [-1, 1]
  uniform float uZoom;
  uniform float uDistortion;
  uniform float uAberration;
  uniform float uExposure;
  uniform float uGrade;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uClarity;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    // centered coords, cover-fitted so the film always fills the frame
    vec2 c = (vUv - 0.5) * uCoverScale;

    // virtual dolly: zoom around center
    c /= uZoom;

    // parallax: the film plate drifts against the cursor, like a
    // camera operator gently re-framing
    c += uParallax * vec2(-0.014, 0.010);

    // light distortion: soft barrel that swells with the journey,
    // plus a slow refraction shimmer — glass, not glitch
    float r2 = dot(c, c);
    c *= 1.0 + uDistortion * 0.22 * r2;
    c.x += sin(c.y * 11.0 + uTime * 0.5) * 0.004 * uDistortion;
    c.y += cos(c.x * 9.0  + uTime * 0.4) * 0.003 * uDistortion;

    vec2 uv = c + 0.5;

    // radial chromatic aberration, strongest at frame edges
    vec2 dir = c * (0.004 + 0.006 * uAberration);
    vec3 col;
    col.r = texture2D(uMap, uv + dir).r;
    col.g = texture2D(uMap, uv).g;
    col.b = texture2D(uMap, uv - dir).b;

    // deep-space grade: cool the shadows toward indigo mid-journey
    vec3 graded = col * vec3(0.84, 0.92, 1.14);
    graded = mix(graded, graded * graded * 1.4, 0.18); // richer blacks
    col = mix(col, graded, uGrade);

    // exposure + gentle filmic contrast; clarity act adds punch
    col *= uExposure;
    col = mix(col, smoothstep(0.0, 1.0, col), 0.22 + 0.2 * uClarity);

    // single-pass bloom lift: let highlights breathe without a blur pass
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += col * smoothstep(0.62, 1.0, lum) * (0.16 + 0.22 * uClarity);

    // vignette
    float d = length((vUv - 0.5) * vec2(1.15, 1.0));
    col *= 1.0 - smoothstep(0.38, 0.98, d) * uVignette;

    // fine animated grain — keeps gradients alive, reads as film
    float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 61.7);
    col += (g - 0.5) * uGrain;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class VideoPlane {
  /**
   * @param {HTMLVideoElement} video
   */
  constructor(video) {
    this.video = video;

    this.texture = new THREE.VideoTexture(video);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uMap: { value: this.texture },
        uTime: { value: 0 },
        uCoverScale: { value: new THREE.Vector2(1, 1) },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uZoom: { value: 1 },
        uDistortion: { value: 0 },
        uAberration: { value: 0 },
        uExposure: { value: 1 },
        uGrade: { value: 0 },
        uVignette: { value: 0.42 },
        uGrain: { value: 0.045 },
        uClarity: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;

    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    // vertex shader outputs clip-space directly; camera is a formality
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /** cover-fit the film into the viewport, like object-fit: cover */
  resize(viewportW, viewportH) {
    const videoAspect =
      (this.video.videoWidth || 1920) / (this.video.videoHeight || 1080);
    const screenAspect = viewportW / viewportH;
    const s = this.material.uniforms.uCoverScale.value;
    if (screenAspect > videoAspect) {
      s.set(1, videoAspect / screenAspect);
    } else {
      s.set(screenAspect / videoAspect, 1);
    }
  }

  /**
   * @param {number} time    elapsed seconds
   * @param {object} tl      evaluated Timeline values
   * @param {THREE.Vector2} parallax damped mouse
   */
  update(time, tl, parallax) {
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uZoom.value = tl.zoom;
    u.uDistortion.value = tl.distortion;
    u.uAberration.value = tl.aberration;
    u.uExposure.value = tl.exposure;
    u.uGrade.value = tl.grade;
    u.uVignette.value = tl.vignette;
    u.uGrain.value = tl.grain;
    u.uClarity.value = tl.clarity;
    u.uParallax.value.copy(parallax);
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
