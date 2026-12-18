import * as THREE from 'three';

// Keyframes by scroll progress (6 screens -> p = 0, .2, .4, .6, .8, 1)
const KF = [
  { p: 0.0, x: 0.0, y: -1.72, s: 1.75, sun: [-0.4, 0.35, 1.0] },
  { p: 0.2, x: 1.15, y: 0.0, s: 1.0, sun: [-0.9, 0.3, 0.8] },
  { p: 0.4, x: -1.15, y: 0.0, s: 1.05, sun: [0.2, 0.25, 1.0] },
  { p: 0.6, x: 0.0, y: 0.38, s: 1.12, sun: [1.0, 0.15, -0.7] },
  { p: 0.8, x: 1.1, y: 0.0, s: 1.0, sun: [0.9, 0.2, -0.2] },
  { p: 1.0, x: 0.0, y: 0.72, s: 0.6, sun: [0.3, 0.3, 0.6] },
];

const CITIES = [
  ['Москва', 55.75, 37.62], ['Алматы', 43.24, 76.89], ['Актобе', 50.28, 57.17],
  ['Стамбул', 41.01, 28.98], ['Дубай', 25.2, 55.27], ['Лондон', 51.5, -0.12],
  ['Нью-Йорк', 40.71, -74.0], ['Токио', 35.68, 139.69], ['Сеул', 37.56, 126.98],
  ['Бангкок', 13.75, 100.5], ['Берлин', 52.52, 13.4], ['Ташкент', 41.3, 69.24],
];
const LINKS = [[2, 1], [2, 0], [0, 3], [3, 4], [1, 11], [0, 10], [10, 5], [5, 6], [1, 8], [8, 7], [4, 9], [11, 4]];

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function ll(lat, lon, r = 1) {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-Math.cos(th) * Math.sin(phi), Math.cos(phi), Math.sin(th) * Math.sin(phi)).multiplyScalar(r);
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(200,225,255,.55)');
  gr.addColorStop(1, 'rgba(120,170,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createGlobe(canvas, { onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 0, 6);

  const manager = new THREE.LoadingManager(() => onReady && onReady());
  const loader = new THREE.TextureLoader(manager);
  const base = import.meta.env.BASE_URL + 'tex/';
  const tex = (f, srgb = true) => { const t = loader.load(base + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const dayTex = tex('earth_atmos_2048.jpg'), nightTex = tex('earth_lights_2048.png'), cloudTex = tex('earth_clouds_1024.png');

  const holder = new THREE.Group();           // position / scale by scroll
  const tilt = new THREE.Group(); tilt.rotation.z = 0.32; tilt.rotation.x = 0.18;
  const spin = new THREE.Group();             // rotation by scroll
  holder.add(tilt); tilt.add(spin); scene.add(holder);

  // Halo behind the globe
  const glowMap = glowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2 }));
  halo.position.z = -1.2; halo.scale.setScalar(4.2); holder.add(halo);

  // Earth (real satellite photo textures: day + city lights)
  const uni = {
    uDay: { value: dayTex }, uNight: { value: nightTex },
    uSun: { value: new THREE.Vector3(-0.4, 0.35, 1).normalize() },
    uGlow: { value: 0.2 }, uNightAmt: { value: 0.0 },
  };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D uDay; uniform sampler2D uNight;
      uniform vec3 uSun; uniform float uGlow; uniform float uNightAmt;
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){
        vec3 n = normalize(vN);
        float l = dot(n, normalize(uSun));
        float dayK = smoothstep(-0.18, 0.32, l);
        vec3 day = texture2D(uDay, vUv).rgb;
        vec3 lights = texture2D(uNight, vUv).rgb;
        vec3 col = day * mix(0.035, 1.25, dayK) * (0.55 + 0.45 * max(l, 0.0));
        col += lights * vec3(1.0, 0.82, 0.55) * (1.0 - dayK) * uNightAmt * 2.6;
        float fr = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 2.6);
        col += vec3(0.42, 0.66, 1.0) * fr * (0.3 + uGlow * 0.9);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  spin.add(earth);

  // Clouds
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 64, 64),
    new THREE.MeshLambertMaterial({ map: cloudTex, transparent: true, opacity: 0.55, depthWrite: false }));
  spin.add(clouds);
  const sunLight = new THREE.DirectionalLight(0xffffff, 2.2); scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.05));

  // Atmosphere rim
  const atmoU = { uGlow: { value: 0.2 } };
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.0, 64, 64), new THREE.ShaderMaterial({
    uniforms: atmoU, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uGlow; varying vec3 vN;
      void main(){ float i = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.2);
        gl_FragColor = vec4(vec3(0.45, 0.7, 1.0) * i * (0.2 + uGlow * 0.75), 1.0); }`,
  }));
  atmo.scale.setScalar(1.2); holder.add(atmo);

  // Friends pins
  const pins = [];
  const dotGeo = new THREE.SphereGeometry(0.014, 12, 12);
  CITIES.forEach(([, lat, lon], i) => {
    const pos = ll(lat, lon, 1.012);
    const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    dot.position.copy(pos);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.position.copy(pos.clone().multiplyScalar(1.01));
    spin.add(dot, glow); pins.push({ dot, glow, phase: i * 0.7 });
  });

  // Connection arcs
  const arcs = [];
  LINKS.forEach(([a, b]) => {
    const A = ll(CITIES[a][1], CITIES[a][2]), B = ll(CITIES[b][1], CITIES[b][2]);
    const ang = A.angleTo(B), pts = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const v = new THREE.Vector3().copy(A).lerp(B, t).normalize().multiplyScalar(1.01 + Math.sin(Math.PI * t) * ang * 0.28);
      pts.push(v);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    geo.setDrawRange(0, 0); spin.add(line); arcs.push(line);
  });

  // Stars
  const N = 1800, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 60);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false }));
  scene.add(stars);

  // State
  let target = 0, prog = 0, mobile = false, raf = 0, last = performance.now(), idle = 0;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROT0 = -(60 + 90) * Math.PI / 180; // Kazakhstan faces the camera at start

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    mobile = w < 820;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = mobile ? 7.6 : 6;
    camera.updateProjectionMatrix();
  }
  resize(); window.addEventListener('resize', resize);

  function sample(p) {
    let i = 0; while (i < KF.length - 2 && p > KF[i + 1].p) i++;
    const a = KF[i], b = KF[i + 1], t = sstep(a.p, b.p, p);
    return {
      x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t),
      sun: new THREE.Vector3(lerp(a.sun[0], b.sun[0], t), lerp(a.sun[1], b.sun[1], t), lerp(a.sun[2], b.sun[2], t)).normalize(),
    };
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    prog += (target - prog) * Math.min(1, dt * 5);
    if (!reduce) idle += dt * 0.05;
    const p = prog, k = sample(p);

    const halfW = Math.tan(camera.fov * Math.PI / 360) * camera.position.z * camera.aspect;
    const fit = Math.min(1, halfW / 3.1);
    holder.position.set(mobile ? 0 : k.x / 1.15 * halfW * 0.5, mobile ? lerp(k.y * 0.9, 1.15, sstep(0.04, 0.18, p)) : k.y, 0);
    holder.scale.setScalar(k.s * (mobile ? lerp(0.95, 0.72, sstep(0.04, 0.18, p)) : Math.abs(k.x) > 0.3 ? fit : 1));
    spin.rotation.y = ROT0 + p * Math.PI * 2.6 + idle;
    clouds.rotation.y = idle * 0.4 + p * 0.3;
    stars.rotation.y = p * 0.6 + idle * 0.2;
    stars.rotation.x = p * 0.15;

    uni.uSun.value.copy(k.sun);
    sunLight.position.copy(k.sun).multiplyScalar(10);
    const glow = 0.2 + 1.0 * sstep(0.02, 0.62, p) - 0.25 * sstep(0.85, 1, p);
    uni.uGlow.value = glow; atmoU.uGlow.value = glow;
    uni.uNightAmt.value = sstep(0.3, 0.58, p);
    halo.material.opacity = 0.05 + glow * 0.17;
    halo.scale.setScalar(3.6 + glow * 1.4);
    clouds.material.opacity = 0.55 - 0.35 * sstep(0.45, 0.6, p);

    const pinA = sstep(0.3, 0.42, p);
    const t = now / 1000;
    pins.forEach(({ dot, glow: g, phase }) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + phase);
      dot.material.opacity = pinA;
      g.material.opacity = pinA * (0.45 + 0.55 * pulse);
      g.scale.setScalar(0.1 + 0.08 * pulse);
    });
    const arcA = sstep(0.5, 0.64, p);
    arcs.forEach((l, i) => {
      const local = Math.min(1, Math.max(0, arcA * 1.6 - i * 0.05));
      l.geometry.setDrawRange(0, Math.floor(65 * local));
      l.material.opacity = 0.75 * local * (1 - 0.6 * sstep(0.9, 1, p));
    });

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    setProgress(v) { target = v; },
    dispose() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); renderer.dispose(); },
  };
}
