import * as THREE from '../../vendor/three.module.min.js';

/**
 * Starfield — a sparse volume of luminous dust rendered over the film.
 *
 * Its real job is depth: as scroll pushes the camera through the
 * volume, near particles sweep past faster than far ones, which sells
 * the whole page as physical travel rather than a scrolling texture.
 * Additive blending + per-particle twinkle keeps it atmospheric, never
 * decorative confetti.
 */

const VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDrift;
  varying float vAlpha;

  void main() {
    vec3 p = position;

    // slow orbital drift, damped in the clarity act
    p.x += sin(uTime * 0.05 + aPhase * 6.2831) * 1.2 * uDrift;
    p.y += cos(uTime * 0.04 + aPhase * 6.2831) * 0.9 * uDrift;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = -mv.z;
    gl_PointSize = aScale * uPixelRatio * 42.0 / dist;

    // fade with distance + slow twinkle
    float twinkle = 0.65 + 0.35 * sin(uTime * (0.4 + aPhase) + aPhase * 40.0);
    vAlpha = smoothstep(90.0, 12.0, dist) * twinkle;
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  varying float vAlpha;

  void main() {
    // soft round sprite with a hot core
    float d = length(gl_PointCoord - 0.5);
    float glow = smoothstep(0.5, 0.05, d);
    float core = smoothstep(0.14, 0.0, d);
    vec3 col = mix(vec3(0.55, 0.68, 1.0), vec3(1.0), core);
    gl_FragColor = vec4(col, glow * vAlpha * 0.55);
  }
`;

export class Starfield {
  constructor({ count = 600 } = {}) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);

    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // cylinder of space ahead of the camera, hollow center so the
      // subject of the film is never occluded
      const radius = 6 + Math.pow(Math.random(), 0.7) * 34;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3 + 0] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 2] = -Math.random() * 160;
      scales[i] = 0.4 + Math.pow(Math.random(), 2.5) * 1.6;
      phases[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uDrift: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.travelDepth = 70; // how far the camera pushes across the scroll
  }

  resize(w, h, pixelRatio) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  /**
   * @param {number} time
   * @param {object} tl evaluated Timeline values
   * @param {THREE.Vector2} parallax damped mouse
   */
  update(time, tl, parallax) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uDrift.value = tl.driftDamp;

    // scroll = travel through the volume; the volume extends to -160
    // so there is always space ahead at full travel (-70)
    this.camera.position.z = -tl.travel * this.travelDepth;

    // mouse gently steers the ship
    this.camera.rotation.y = -parallax.x * 0.03;
    this.camera.rotation.x = parallax.y * 0.02;
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
