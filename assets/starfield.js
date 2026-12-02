// Shared starfield background. Used by every page via:
//   <canvas id="bg-canvas" aria-hidden="true"></canvas>
//   <script type="module" src="assets/starfield.js"></script>
//
// Imports three.js by relative path, so no import map is needed per page.

import * as THREE from './three.module.min.js';

const canvas = document.getElementById('bg-canvas');
if (canvas) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0, 9);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  // Many faint stars, a few bright ones, with subtle stellar colour variation
  // so the field reads like a real sky rather than a uniform grid.
  const starCount = 3200;
  const starGeometry = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);

  // Stellar colour temperatures: blue-white (hot) -> white -> amber (cool).
  function starColor(out, i) {
    const t = Math.random();
    let r, g, b;
    if (t < 0.10)      { r = 0.74; g = 0.81; b = 1.00; }  // hot blue-white (rare)
    else if (t < 0.30) { r = 0.88; g = 0.92; b = 1.00; }  // blue-white
    else if (t < 0.72) { r = 1.00; g = 0.99; b = 0.96; }  // white (most common)
    else if (t < 0.90) { r = 1.00; g = 0.94; b = 0.84; }  // yellow-white
    else               { r = 1.00; g = 0.85; b = 0.70; }  // amber (cool)
    out[i*3] = r; out[i*3+1] = g; out[i*3+2] = b;
  }

  for (let i = 0; i < starCount; i++) {
    // Position on a large sphere shell around the camera.
    const r = 60 + Math.random() * 50;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i*3]   = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    starPositions[i*3+2] = r * Math.cos(phi);

    // Brightness: steep power law -> many faint, few bright (like real magnitudes).
    const mag = Math.pow(Math.random(), 4);
    const brightness = 0.12 + mag * 0.88;

    starColor(starColors, i);
    starColors[i*3]   *= brightness;
    starColors[i*3+1] *= brightness;
    starColors[i*3+2] *= brightness;

    // Size tied to brightness: bright stars render a touch larger.
    starSizes[i] = 1.0 + mag * mag * 4.5;
  }

  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeometry.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

  // Custom shader so each star can have its own size and a soft round falloff.
  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        if (r > 0.5) discard;
        float core = smoothstep(0.5, 0.0, r);
        float glow = pow(core, 2.2);
        gl_FragColor = vec4(vColor * (0.35 + glow), glow);
      }`,
    vertexColors: true
  });

  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  (function animate() {
    requestAnimationFrame(animate);
    if (!reduceMotion) stars.rotation.y += 0.00008;
    renderer.render(scene, camera);
  })();
}
