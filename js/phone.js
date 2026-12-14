/* ==========================================================================
   The 3D phone — assembles and disassembles with the hero scroll
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('phone-canvas');
const HERO = window.HERO || (window.HERO = { p: 0, mx: 0, my: 0, active: true });

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------------- */
/* measurements                                                           */
/* ---------------------------------------------------------------------- */
const PW = 1.60;      // phone width
const PH = 3.32;      // phone height
const DEPTH = 0.19;   // body depth
const CORNER = 0.29;  // corner radius

let renderer, scene, camera, phone, parts = [], dust, screenMat, keyLight, rimA, rimB;
let clock, width = 1, height = 1, aspect = 1;
let visH = 5.4;
let pSmooth = 0, mx = 0, my = 0, mxS = 0, myS = 0;
let disposed = false;

const DPR = Math.min(window.devicePixelRatio || 1, 1.75);

/* ---------------------------------------------------------------------- */
/* helpers                                                                */
/* ---------------------------------------------------------------------- */
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function roundedPath(w, h, r) {
  const s = new THREE.Path();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function extrude(shape, depth, bevel = 0.006) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 14
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const smoothstep = (a, b, x) => smooth(clamp01((x - a) / (b - a)));

/* ---------------------------------------------------------------------- */
/* the app screen texture                                                 */
/* ---------------------------------------------------------------------- */
function drawScreen() {
  const W = 640, H = 1328;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // outer (bezel) black
  g.fillStyle = '#05070a';
  g.fillRect(0, 0, W, H);

  // screen with rounded corners
  const pad = 12;
  const r = 44;
  g.save();
  g.beginPath();
  g.moveTo(pad + r, pad);
  g.arcTo(W - pad, pad, W - pad, H - pad, r);
  g.arcTo(W - pad, H - pad, pad, H - pad, r);
  g.arcTo(pad, H - pad, pad, pad, r);
  g.arcTo(pad, pad, W - pad, pad, r);
  g.closePath();
  g.clip();

  // app bg
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f7faf8');
  bg.addColorStop(1, '#eef4f1');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // status bar
  g.fillStyle = '#0f766e';
  g.fillRect(0, 0, W, 46);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.font = '600 22px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('9:41', 34, 32);
  // status icons
  g.fillRect(W - 92, 20, 5, 8);
  g.fillRect(W - 82, 17, 5, 11);
  g.fillRect(W - 72, 14, 5, 14);
  g.beginPath();
  g.arc(W - 44, 25, 8, Math.PI * 1.1, Math.PI * 1.9);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.stroke();
  g.fillRect(W - 62, 20, 30, 12);

  // app bar
  g.fillStyle = '#14b8a6';
  g.fillRect(0, 46, W, 112);
  g.fillStyle = '#ffffff';
  g.font = '600 40px system-ui, sans-serif';
  g.fillText('Contacts', 34, 120);
  // search
  g.strokeStyle = 'rgba(255,255,255,.92)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(W - 54, 104, 15, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(W - 43, 115);
  g.lineTo(W - 31, 127);
  g.stroke();

  // contact rows
  const names = [
    ['A', 'Ahmed Hassan', '+20 100 234 5678', '#14b8a6'],
    ['M', 'Mona Salah', '+20 111 887 2345', '#8b5cf6'],
    ['Y', 'Youssef Ali', '+20 122 456 7890', '#f59e0b'],
    ['S', 'Salma Nabil', '+20 106 332 1199', '#ec4899'],
    ['O', 'Omar Khaled', '+20 128 774 5521', '#0ea5e9']
  ];

  let y = 186;
  names.forEach(([initial, name, phone, color]) => {
    // divider
    g.fillStyle = 'rgba(15,118,110,.10)';
    g.fillRect(34, y + 128, W - 68, 2);

    // avatar
    g.fillStyle = color;
    g.beginPath();
    g.arc(88, y + 62, 42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '600 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(initial, 88, y + 74);

    // text
    g.textAlign = 'left';
    g.fillStyle = '#1f2937';
    g.font = '600 30px system-ui, sans-serif';
    g.fillText(name, 152, y + 52);
    g.fillStyle = '#6b7280';
    g.font = '400 24px system-ui, sans-serif';
    g.fillText(phone, 152, y + 90);

    // chevron
    g.strokeStyle = 'rgba(107,114,128,.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W - 56, y + 50);
    g.lineTo(W - 42, y + 64);
    g.lineTo(W - 56, y + 78);
    g.stroke();

    y += 132;
  });

  // section label
  g.fillStyle = 'rgba(15,118,110,.55)';
  g.font = '600 20px system-ui, sans-serif';
  g.letterSpacing = '2px';
  g.fillText('ALL CONTACTS  ·  5', 34, y + 34);

  // FAB
  const fabX = W - 92, fabY = H - 120;
  g.save();
  g.shadowColor = 'rgba(13,148,136,.45)';
  g.shadowBlur = 26;
  g.shadowOffsetY = 8;
  g.fillStyle = '#14b8a6';
  g.beginPath();
  g.arc(fabX, fabY, 46, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(fabX - 18, fabY);
  g.lineTo(fabX + 18, fabY);
  g.moveTo(fabX, fabY - 18);
  g.lineTo(fabX, fabY + 18);
  g.stroke();

  // home indicator
  g.fillStyle = 'rgba(17,24,39,.35)';
  g.beginPath();
  g.roundRect ? g.roundRect(W / 2 - 70, H - 26, 140, 7, 4) : g.rect(W / 2 - 70, H - 26, 140, 7);
  g.fill();

  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/* ---------------------------------------------------------------------- */
/* build                                                                  */
/* ---------------------------------------------------------------------- */
function buildScene() {
  // ---- renderer
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(DPR);
  renderer.setClearAlpha(0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // ---- scene / camera
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 8.6);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.02).texture;

  // ---- lights
  const amb = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(amb);

  keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(4, 6, 7);
  scene.add(keyLight);

  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.8);
  fill.position.set(-6, -2, 4);
  scene.add(fill);

  rimA = new THREE.PointLight(0x19c8b0, 26, 22, 2);
  rimA.position.set(-4.2, 1.6, 3.2);
  scene.add(rimA);

  rimB = new THREE.PointLight(0xa78bfa, 18, 20, 2);
  rimB.position.set(4.4, -2.4, -1.8);
  scene.add(rimB);

  // ---- phone group
  phone = new THREE.Group();
  phone.rotation.order = 'YXZ';
  scene.add(phone);

  /* ---------- materials ---------- */
  const titanium = new THREE.MeshStandardMaterial({
    color: 0xc3cad0,
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.5
  });

  const darkGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0c0f12,
    metalness: 0.15,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.1
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x0e3b2f,
    metalness: 0.25,
    roughness: 0.62
  });

  const chipMat = new THREE.MeshStandardMaterial({
    color: 0x191d20,
    metalness: 0.65,
    roughness: 0.38
  });

  const batteryMat = new THREE.MeshStandardMaterial({
    color: 0x2c3136,
    metalness: 0.55,
    roughness: 0.45
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc9a256,
    metalness: 1,
    roughness: 0.3
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x05070a,
    metalness: 0.4,
    roughness: 0.08,
    clearcoat: 1,
    envMapIntensity: 2
  });

  /* ---------- helper to register a part ---------- */
  function addPart(name, home, out, index) {
    const g = new THREE.Group();
    g.position.set(home[0], home[1], home[2]);
    g.userData = {
      name,
      home: new THREE.Vector3(home[0], home[1], home[2]),
      out: { x: out[0], y: out[1], z: out[2], rx: out[3], ry: out[4], rz: out[5] },
      index,
      phase: Math.random() * Math.PI * 2
    };
    phone.add(g);
    parts.push(g);
    return g;
  }

  /* ---------- 01 back glass ---------- */
  {
    const g = addPart('back', [0, 0, -0.105], [-1.85, -0.55, -1.05, 0.30, -0.55, 0.34], 0);
    const slab = new THREE.Mesh(extrude(roundedRectShape(PW, PH, CORNER), 0.028), darkGlass);
    g.add(slab);
  }

  /* ---------- 02 camera module ---------- */
  {
    const g = addPart('camera', [-0.42, 1.06, -0.075], [-1.55, 1.20, -0.35, -0.42, -0.30, 0.46], 1);

    const plate = new THREE.Mesh(extrude(roundedRectShape(0.72, 0.86, 0.16), 0.05), darkGlass);
    g.add(plate);

    const lensPositions = [
      [-0.15, 0.21],
      [-0.15, -0.21],
      [0.15, 0.0]
    ];
    lensPositions.forEach(([lx, ly]) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.075, 28), chipMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(lx, ly, 0.03);
      g.add(barrel);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 28), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, ly, 0.045);
      g.add(lens);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 8, 30), goldMat);
      bezel.position.set(lx, ly, 0.062);
      g.add(bezel);
    });

    const flash = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16), new THREE.MeshStandardMaterial({
      color: 0xfff3c4, emissive: 0xffe9a8, emissiveIntensity: 0.6, roughness: 0.3
    }));
    flash.rotation.x = Math.PI / 2;
    flash.position.set(0.22, 0.33, 0.05);
    g.add(flash);
  }

  /* ---------- 03 battery ---------- */
  {
    const g = addPart('battery', [0, -0.66, -0.055], [1.75, -1.05, -0.75, -0.20, 0.46, -0.42], 2);

    const cell = new THREE.Mesh(extrude(roundedRectShape(0.96, 1.28, 0.12), 0.055), batteryMat);
    g.add(cell);

    const label = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.012), new THREE.MeshStandardMaterial({
      color: 0x19c8b0,
      emissive: 0x0e8c7c,
      emissiveIntensity: 0.8,
      roughness: 0.4
    }));
    label.position.set(-0.06, 0.38, 0.035);
    g.add(label);

    const label2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.012), new THREE.MeshStandardMaterial({
      color: 0x8b918c, roughness: 0.5
    }));
    label2.position.set(-0.18, 0.28, 0.035);
    g.add(label2);

    // connector
    const conn = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.02), goldMat);
    conn.position.set(0.1, 0.6, 0.03);
    g.add(conn);
  }

  /* ---------- 04 motherboard ---------- */
  {
    const g = addPart('board', [0, 0.72, -0.03], [-1.70, 1.10, -0.55, 0.22, 0.66, 0.26], 3);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.98, 0.024), pcbMat);
    g.add(plate);

    const chips = [
      [0.22, 0.2, 0.3, 0.3],
      [-0.28, 0.24, 0.24, 0.24],
      [0.16, -0.26, 0.34, 0.2],
      [-0.3, -0.3, 0.16, 0.16]
    ];
    chips.forEach(([x, y, w, h]) => {
      const chip = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), chipMat);
      chip.position.set(x, y, 0.032);
      g.add(chip);
    });

    // pin rows on one chip
    for (let i = 0; i < 5; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.05), goldMat);
      pin.position.set(-0.16 + i * 0.035, 0.72, 0.038);
      g.add(pin);
    }

    // ribbon cable
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.012), new THREE.MeshStandardMaterial({
      color: 0xb08a4a, metalness: 0.8, roughness: 0.45
    }));
    ribbon.position.set(0.44, -0.14, 0.03);
    ribbon.rotation.z = -0.12;
    g.add(ribbon);
  }

  /* ---------- 05 metal frame ---------- */
  {
    const g = addPart('frame', [0, 0, 0], [2.05, 0.25, 0.45, 0.10, 0.80, -0.30], 4);
    const outer = roundedRectShape(PW + 0.045, PH + 0.045, CORNER + 0.01);
    outer.holes.push(roundedPath(PW - 0.055, PH - 0.055, CORNER - 0.03));
    const ring = new THREE.Mesh(extrude(outer, DEPTH, 0.008), titanium);
    g.add(ring);

    // side buttons
    const btnMat = titanium;
    [-1, 1].forEach((side) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.05), btnMat);
      b.position.set(side * (PW / 2 + 0.026), 0.55, 0);
      g.add(b);
    });
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.05), btnMat);
    b2.position.set(PW / 2 + 0.026, -0.3, 0);
    g.add(b2);
  }

  /* ---------- 06 display ---------- */
  {
    const g = addPart('display', [0, 0, 0.068], [-1.60, -1.25, 0.85, -0.42, 0.42, 0.18], 5);

    // dark slab so the internals become hidden
    const slab = new THREE.Mesh(extrude(roundedRectShape(PW - 0.03, PH - 0.03, CORNER - 0.02), 0.022), new THREE.MeshStandardMaterial({
      color: 0x07090b,
      metalness: 0.2,
      roughness: 0.35
    }));
    g.add(slab);

    // lit screen surface
    const tex = drawScreen();
    screenMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.42,
      metalness: 0.0,
      roughness: 0.32
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.075, PH - 0.075), screenMat);
    screen.position.z = 0.015;
    g.add(screen);

    // dynamic island
    const island = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.035, 0.16, 4, 12),
      new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.4 })
    );
    island.rotation.z = Math.PI / 2;
    island.position.set(0, PH / 2 - 0.15, 0.017);
    g.add(island);
  }

  /* ---------- 07 front glass ---------- */
  {
    const g = addPart('glass', [0, 0, 0.104], [1.50, 1.05, 1.05, 0.50, -0.50, -0.34], 6);
    const glass = new THREE.Mesh(
      extrude(roundedRectShape(PW + 0.015, PH + 0.015, CORNER + 0.005), 0.012, 0.004),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.14,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 2.4,
        depthWrite: false
      })
    );
    g.add(glass);
  }

  /* ---------- dust ---------- */
  const dustGeo = new THREE.BufferGeometry();
  const N = 140;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3 + 0] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 7;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0x9ff4e5,
    size: 0.022,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  }));
  scene.add(dust);

  clock = new THREE.Clock();
  resize();
}

/* ---------------------------------------------------------------------- */
/* layout                                                                 */
/* ---------------------------------------------------------------------- */
function resize() {
  if (!renderer) return;
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width || window.innerWidth);
  height = Math.max(1, rect.height || window.innerHeight);
  aspect = width / height;

  renderer.setSize(width, height, false);
  camera.aspect = aspect;

  const fov = 34;
  camera.fov = fov;

  const narrow = aspect < 0.82;
  // how much of the viewport height the phone should occupy once assembled
  const targetFrac = narrow ? 0.46 : 0.60;
  const tan = Math.tan((fov * Math.PI) / 360);

  let dist = (PH / targetFrac) / (2 * tan);

  // make sure the width (plus some breathing room) fits too
  const minWidth = narrow ? PW * 2.0 : PW * 2.3;
  const distW = (minWidth / aspect) / (2 * tan);
  dist = Math.max(dist, distW);

  camera.position.z = dist;
  camera.updateProjectionMatrix();

  visH = 2 * dist * tan;

  phone.userData.baseY = 0;
  phone.userData.narrow = narrow;
}

/* ---------------------------------------------------------------------- */
/* animation                                                              */
/* ---------------------------------------------------------------------- */
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  if (disposed) return;

  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!HERO.active && !REDUCE) return; // don't burn the GPU off-screen

  const target = REDUCE ? 0.64 : HERO.p;
  const k = 1 - Math.pow(0.0025, dt);
  pSmooth = lerp(pSmooth, target, k);

  mxS = lerp(mxS, REDUCE ? 0 : HERO.mx, k);
  myS = lerp(myS, REDUCE ? 0 : HERO.my, k);

  updatePhone(pSmooth, clock.getElapsedTime());
  renderer.render(scene, camera);
}

/* Position every part for a given hero progress p (0..1) and time t. */
function updatePhone(p, t) {
  const vis = visH || 5.4;

  /* p 0.00 – 0.44  the phone rises from under the fold, still in pieces
     p 0.30 – 0.70  the pieces snap home, back to front
     p 0.70 – 0.80  assembled, lit and floating
     p 0.80 – 1.00  the pieces fly out again and the device exits upward */
  const rise = smoothstep(0.02, 0.46, p);
  const expand = smoothstep(0.80, 1.0, p);

  const enterY = (1 - rise) * (-0.55 * vis);
  const floatY = Math.sin(t * 0.55) * 0.014 * vis * rise * (1 - expand);
  // exitY: phone rises upward on exit (p 0.80-1.00) - positive upward motion
  const exitY = expand * expand * (0.85 * vis) + Math.sin(t * 2) * 0.02 * vis * expand;

  phone.position.y = enterY + floatY + exitY;
  phone.position.z = expand * vis * 0.08;
  phone.rotation.y = lerp(-0.5, 0.08, rise) + expand * 0.35 + mxS * 0.1;
  phone.rotation.x = lerp(0.16, -0.03, rise) - expand * 0.18 + myS * 0.08;
  phone.rotation.z = lerp(0.04, 0, rise) + mxS * 0.02;

  // parts
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const d = part.userData;

    // staggered assembly, front parts last
    const pi = smoothstep(0.30 + d.index * 0.022, 0.62 + d.index * 0.022, p);
    const settle = pi * pi * (3 - 2 * pi);

    // 0.52 = the compact exploded teaser at the top of the page
    const off = (1 - settle) * 0.52 + expand * 1.05;
    const dampX = phone.userData.narrow ? 0.58 : 1;

    const idle = (1 - settle) * (1 - expand);
    const wob = Math.sin(t * 0.8 + d.phase) * 0.028 * idle;

    part.position.set(
      d.home.x + d.out.x * off * dampX + Math.sin(t * 0.6 + d.phase) * 0.012 * idle,
      d.home.y + d.out.y * off + wob,
      d.home.z + d.out.z * off
    );

    part.rotation.set(
      d.out.rx * off * 1.25 + Math.sin(t * 0.5 + d.phase) * 0.04 * idle,
      d.out.ry * off * 1.25 + Math.cos(t * 0.45 + d.phase) * 0.05 * idle,
      d.out.rz * off * 1.25
    );
  }

  // screen lights up as the device closes
  if (screenMat) {
    const on = smoothstep(0.56, 0.76, p) * (1 - smoothstep(0.84, 0.98, p) * 0.55);
    screenMat.emissiveIntensity = 0.1 + on * 0.55;
  }

  // rim lights breathe
  if (rimA) rimA.intensity = 22 + Math.sin(t * 1.3) * 5 + expand * 16;
  if (rimB) rimB.intensity = 14 + Math.cos(t * 1.1) * 4 + expand * 8;

  // dust slowly drifts
  if (dust) {
    dust.rotation.y = t * 0.03;
    dust.rotation.x = Math.sin(t * 0.08) * 0.08;
    dust.position.y = Math.sin(t * 0.25) * 0.12;
  }
}

/* ---------------------------------------------------------------------- */
/* boot                                                                   */
/* ---------------------------------------------------------------------- */
function boot() {
  try {
    buildScene();
    requestAnimationFrame(frame);
    window.addEventListener('resize', resize, { passive: true });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => resize());
      ro.observe(canvas);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        // redraw the screen texture once the fonts are settled
        if (screenMat && screenMat.map) {
          const old = screenMat.map;
          const tex = drawScreen();
          screenMat.map = tex;
          screenMat.emissiveMap = tex;
          screenMat.needsUpdate = true;
          old.dispose();
        }
      });
    }
    document.body.classList.add('webgl-ok');
    HERO.phoneReady = true;
    HERO.active = true;
    exposeDebug();
  } catch (err) {
    console.warn('WebGL unavailable, using the CSS phone.', err);
    document.body.classList.add('no-webgl');
  }
}

/* Test hook: pose the phone at an exact progress value and report its screen box. */
function exposeDebug() {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  function project() {
    scene.updateMatrixWorld(true);
    box.setFromObject(phone);
    let minX = 1, maxX = -1, minY = 1, maxY = -1;
    for (let i = 0; i < 8; i++) {
      v.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z
      ).project(camera);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    return {
      left: +((minX + 1) / 2).toFixed(4),
      right: +((maxX + 1) / 2).toFixed(4),
      bottom: +((minY + 1) / 2).toFixed(4),
      top: +((maxY + 1) / 2).toFixed(4)
    };
  }

  window.__PHONE = {
    camera,
    scene,
    renderer,
    draw(p) {
      pSmooth = p;
      HERO.p = p;
      updatePhone(p, 0);
      renderer.render(scene, camera);
      return project();
    },
    box: project,
    parts() {
      return parts.map((part) => ({
        name: part.userData.name,
        pos: part.position.toArray().map((n) => +n.toFixed(3)),
        rot: [part.rotation.x, part.rotation.y, part.rotation.z].map((n) => +n.toFixed(3)),
        home: part.userData.home.toArray().map((n) => +n.toFixed(3))
      }));
    },
    info() {
      return {
        visH: +visH.toFixed(3),
        baseY: +phone.userData.baseY.toFixed(3),
        narrow: !!phone.userData.narrow,
        cameraZ: +camera.position.z.toFixed(3),
        canvas: { w: width, h: height }
      };
    },
    /* Render offscreen and measure how much of the frame the phone actually covers. */
    probe(p, withDust) {
      const w = 200;
      const h = Math.max(80, Math.round(w / (aspect || 1)));
      const rt = new THREE.WebGLRenderTarget(w, h);

      pSmooth = p;
      updatePhone(p, 0);
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);

      const dustWas = dust ? dust.visible : false;
      if (dust) dust.visible = !!withDust;

      const prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, camera);

      const buf = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
      renderer.setRenderTarget(prevTarget);
      rt.dispose();
      if (dust) dust.visible = dustWas;

      let lit = 0, sum = 0, maxV = 0;
      let x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
          if (buf[i + 3] > 8 && lum > 14) {
            lit++;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
          sum += lum;
          if (lum > maxV) maxV = lum;
        }
      }
      const total = w * h;
      return {
        p,
        coverage: +(lit / total).toFixed(4),
        meanLum: +(sum / total).toFixed(2),
        maxLum: Math.round(maxV),
        litBox: lit ? {
          left: +(x0 / w).toFixed(3),
          right: +((x1 + 1) / w).toFixed(3),
          bottom: +(y0 / h).toFixed(3),
          top: +((y1 + 1) / h).toFixed(3)
        } : null
      };
    },
    /* Per-part screen boxes, so an outlier can be identified. */
    partBoxes(p) {
      pSmooth = p;
      updatePhone(p, 0);
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const b = new THREE.Box3();
      const v = new THREE.Vector3();
      return parts.map((part) => {
        b.setFromObject(part);
        let minX = 1, maxX = -1, minY = 1, maxY = -1;
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
          minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
          minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
        }
        return {
          name: part.userData.name,
          left: +((minX + 1) / 2).toFixed(3),
          right: +((maxX + 1) / 2).toFixed(3),
          bottom: +((minY + 1) / 2).toFixed(3),
          top: +((maxY + 1) / 2).toFixed(3),
          pos: part.position.toArray().map((n) => +n.toFixed(2))
        };
      });
    }
  };
}

boot();

window.addEventListener('pagehide', () => { disposed = true; });
