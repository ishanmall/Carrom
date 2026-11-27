// =========================================================
// 1. DEVICE DETECTION & LOADING UI HELPER
// =========================================================
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBar = document.getElementById('loading-bar');
const loadingPct = document.getElementById('loading-pct');
const loadingStatus = document.getElementById('loading-status');

function setLoadingProgress(pct, text) {
  loadingBar.style.width = `${pct}%`;
  loadingPct.textContent = `${pct}%`;
  if (text) loadingStatus.textContent = text;
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

// =========================================================
// 2. MENU & CONFIGURATION STATE
// =========================================================
let selectedMode = 'computer'; // 'computer' | 'player'
let selectedCount = 1;         // computer: 1, 2, 3 sides | player: 2, 3, 4 players
let soundEnabled = true;
let cameraLocked = false;      // false = free manual 3D rotation, true = locked at chosen angle

const modeComputerBtn = document.getElementById('mode-computer');
const modePlayerBtn = document.getElementById('mode-player');
const startGameBtn = document.getElementById('start-game-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const openMenuGameOverBtn = document.getElementById('open-menu-gameover-btn');
const openMenuHudBtn = document.getElementById('open-menu-hud-btn');
const lockBtn = document.getElementById('lock-btn');
const resetCamBtn = document.getElementById('reset-cam-btn');
const soundBtn = document.getElementById('sound-btn');

modeComputerBtn.addEventListener('click', () => selectMode('computer'));
modePlayerBtn.addEventListener('click', () => selectMode('player'));
startGameBtn.addEventListener('click', startGame);
playAgainBtn.addEventListener('click', startGame);
openMenuGameOverBtn.addEventListener('click', openMenu);
openMenuHudBtn.addEventListener('click', openMenu);
lockBtn.addEventListener('click', toggleCameraLock);
resetCamBtn.addEventListener('click', resetCameraView);
soundBtn.addEventListener('click', toggleSound);

function selectMode(mode) {
  selectedMode = mode;
  modeComputerBtn.classList.toggle('active', mode === 'computer');
  modePlayerBtn.classList.toggle('active', mode === 'player');
  selectedCount = mode === 'computer' ? 1 : 2;
  renderCountButtons();
}

function selectCount(val) {
  selectedCount = val;
  renderCountButtons();
}

function renderCountButtons() {
  const container = document.getElementById('count-buttons');
  const label = document.getElementById('count-label');
  container.innerHTML = '';

  if (selectedMode === 'computer') {
    label.textContent = '2. Select Computer Sides';
    const options = [
      { val: 1, title: '1 Side AI', sub: 'You vs 1 CPU' },
      { val: 2, title: '2 Sides AI', sub: 'You vs 2 CPUs' },
      { val: 3, title: '3 Sides AI', sub: 'All 3 Sides CPU' }
    ];
    options.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn' + (selectedCount === opt.val ? ' active' : '');
      btn.innerHTML = `${opt.title}<span>${opt.sub}</span>`;
      btn.addEventListener('click', () => selectCount(opt.val));
      container.appendChild(btn);
    });
  } else {
    label.textContent = '2. Select Number of Players';
    const options = [
      { val: 2, title: '2 Players', sub: 'South & North' },
      { val: 3, title: '3 Players', sub: '3 Sides Active' },
      { val: 4, title: '4 Players', sub: 'All 4 Sides' }
    ];
    options.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn' + (selectedCount === opt.val ? ' active' : '');
      btn.innerHTML = `${opt.title}<span>${opt.sub}</span>`;
      btn.addEventListener('click', () => selectCount(opt.val));
      container.appendChild(btn);
    });
  }
}

renderCountButtons();

// =========================================================
// 3. WEB AUDIO SYNTHESIZED SOUND EFFECTS
// =========================================================
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function playClack(intensity = 0.6, pitch = 620) {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;

  const vol = Math.min(0.45, Math.max(0.03, intensity * 0.35));
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitch + Math.random() * 110, now);
  osc.frequency.exponentialRampToValueAtTime(120, now + 0.045);

  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

function playPocketSound() {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(90, now + 0.16);
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.19);
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
}

function updateLockButtonUI() {
  if (cameraLocked) {
    lockBtn.textContent = '🔒 Locked';
    lockBtn.classList.remove('unlocked');
    lockBtn.classList.add('locked');
  } else {
    lockBtn.textContent = '🔓 Rotate: ON';
    lockBtn.classList.remove('locked');
    lockBtn.classList.add('unlocked');
  }
}

function toggleCameraLock() {
  cameraLocked = !cameraLocked;
  updateLockButtonUI();
  if (cameraLocked) {
    showToast('Camera locked at current angle • Drag outside baseline to aim', 2200);
  } else {
    showToast('Rotation unlocked • Drag outside striker to rotate, pinch/scroll to zoom', 2500);
  }
}

// =========================================================
// 4. GAME CONSTANTS & SIDE DEFINITIONS
// =========================================================
const BOARD_HALF = 8.0;
const BASELINE_DIST = 5.65;
const BASELINE_HALF_LEN = 4.5;
const COIN_R = 0.38;
const COIN_H = 0.16;
const STRIKER_R = 0.56;
const STRIKER_H = 0.24;
const POCKET_OFFSET = 7.26;
const POCKET_R = 0.68;
const POCKET_CAPTURE_R = 0.62;
const MAX_SHOT_SPEED = 32.0;

const POCKETS = [
  { x:  POCKET_OFFSET, z:  POCKET_OFFSET },
  { x: -POCKET_OFFSET, z:  POCKET_OFFSET },
  { x:  POCKET_OFFSET, z: -POCKET_OFFSET },
  { x: -POCKET_OFFSET, z: -POCKET_OFFSET }
];

const SIDE_CONFIG = [
  {
    id: 0,
    name: 'South',
    axis: 'x',
    fixedCoord: BASELINE_DIST,
    getPos: (t) => ({ x: t * BASELINE_HALF_LEN, z: BASELINE_DIST }),
    pointToT: (px) => Math.max(-1, Math.min(1, px / BASELINE_HALF_LEN)),
    distToLine: (px, pz) => ({
      perp: Math.abs(pz - BASELINE_DIST),
      along: Math.abs(px)
    }),
    decomposeDelta: (dx, dz) => ({ along: dx, perp: dz })
  },
  {
    id: 1,
    name: 'East',
    axis: 'z',
    fixedCoord: BASELINE_DIST,
    getPos: (t) => ({ x: BASELINE_DIST, z: -t * BASELINE_HALF_LEN }),
    pointToT: (_px, pz) => Math.max(-1, Math.min(1, -pz / BASELINE_HALF_LEN)),
    distToLine: (px, pz) => ({
      perp: Math.abs(px - BASELINE_DIST),
      along: Math.abs(pz)
    }),
    decomposeDelta: (dx, dz) => ({ along: -dz, perp: dx })
  },
  {
    id: 2,
    name: 'North',
    axis: 'x',
    fixedCoord: -BASELINE_DIST,
    getPos: (t) => ({ x: -t * BASELINE_HALF_LEN, z: -BASELINE_DIST }),
    pointToT: (px) => Math.max(-1, Math.min(1, -px / BASELINE_HALF_LEN)),
    distToLine: (px, pz) => ({
      perp: Math.abs(pz + BASELINE_DIST),
      along: Math.abs(px)
    }),
    decomposeDelta: (dx, dz) => ({ along: -dx, perp: -dz })
  },
  {
    id: 3,
    name: 'West',
    axis: 'z',
    fixedCoord: -BASELINE_DIST,
    getPos: (t) => ({ x: -BASELINE_DIST, z: t * BASELINE_HALF_LEN }),
    pointToT: (_px, pz) => Math.max(-1, Math.min(1, pz / BASELINE_HALF_LEN)),
    distToLine: (px, pz) => ({
      perp: Math.abs(px + BASELINE_DIST),
      along: Math.abs(pz)
    }),
    decomposeDelta: (dx, dz) => ({ along: dz, perp: -dx })
  }
];

// =========================================================
// 5. THREE.JS SCENE & RESPONSIVE MANUAL ORBIT CAMERA
// =========================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121621);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 300);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouchDevice ? 1.75 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Manual spherical camera state (never auto-rotates!)
let camAzimuth = 0;         // 360-degree horizontal rotation (radians)
let camPolar = 0.62;        // Vertical tilt: 0.04 (top-down) to 1.18 (low 3D angle)
let camZoom = 1.0;          // User zoom multiplier (0.65 to 1.45)
let baseCamDistance = 24.0; // Auto-calculated so FULL carrom board fits on PC & mobile

function computeResponsiveBaseDistance() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalfV = Math.tan(vFovRad / 2);
  const tanHalfH = tanHalfV * aspect;

  const isPortrait = aspect < 0.95;
  const fitHalfW = isPortrait ? 10.6 : 10.2;
  const fitHalfH = isPortrait ? 11.4 : 9.4;

  const distW = fitHalfW / tanHalfH;
  const distH = fitHalfH / tanHalfV;
  baseCamDistance = Math.max(distW, distH);

  if (isPortrait && camPolar > 0.55) {
    camPolar = Math.min(camPolar, 0.48);
  }
}

function applyManualCamera() {
  const dist = baseCamDistance * camZoom;
  const sinP = Math.sin(camPolar);
  const cosP = Math.cos(camPolar);

  camera.position.set(
    dist * sinP * Math.sin(camAzimuth),
    dist * cosP,
    dist * sinP * Math.cos(camAzimuth)
  );
  camera.lookAt(0, 0, 0);
}

function resetCameraView() {
  const isPortrait = window.innerWidth < window.innerHeight;
  camAzimuth = 0;
  camPolar = isPortrait ? 0.36 : 0.60;
  camZoom = 1.0;
  computeResponsiveBaseDistance();
  applyManualCamera();
  showToast('Camera view reset', 1400);
}

// Lighting
const ambientLight = new THREE.AmbientLight(0xfff4e0, 0.54);
scene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0xfff5e4, 0.86);
mainLight.position.set(7, 22, 11);
mainLight.castShadow = true;
const shadowMapRes = isTouchDevice ? 1024 : 2048;
mainLight.shadow.mapSize.width = shadowMapRes;
mainLight.shadow.mapSize.height = shadowMapRes;
mainLight.shadow.camera.near = 2;
mainLight.shadow.camera.far = 55;
const shadowBounds = 14;
mainLight.shadow.camera.left = -shadowBounds;
mainLight.shadow.camera.right = shadowBounds;
mainLight.shadow.camera.top = shadowBounds;
mainLight.shadow.camera.bottom = -shadowBounds;
mainLight.shadow.bias = -0.0005;
scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0xbcd4ff, 0.28);
fillLight.position.set(-12, 14, -10);
scene.add(fillLight);

// =========================================================
// 6. BOARD & PROCEDURAL TEXTURES
// =========================================================
let cachedStrikerTexture = null;

function createBoardTexture() {
  const size = isTouchDevice ? 768 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Natural birch wood surface
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.75);
  grad.addColorStop(0, '#edd49c');
  grad.addColorStop(0.65, '#e2c27e');
  grad.addColorStop(1, '#d3af67');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle wood grain
  ctx.strokeStyle = 'rgba(120, 72, 28, 0.055)';
  ctx.lineWidth = Math.max(1.5, size / 512);
  for (let i = 0; i < 140; i++) {
    const y = (i / 140) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + Math.sin(i) * 5, size * 0.66, y - Math.cos(i) * 5, size, y);
    ctx.stroke();
  }

  const worldToPx = (v) => ((v + BOARD_HALF) / (BOARD_HALF * 2)) * size;
  const scale = size / (BOARD_HALF * 2);
  const cx = size / 2;
  const cy = size / 2;
  const lwScale = size / 1024;

  // Center 8-point compass rose
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -1.68 * scale);
    ctx.lineTo(0.24 * scale, -0.45 * scale);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#1f1f1f' : '#b91c1c';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -1.68 * scale);
    ctx.lineTo(-0.24 * scale, -0.45 * scale);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#1f1f1f';
    ctx.fill();
  }
  ctx.restore();

  // Center rings
  ctx.beginPath();
  ctx.arc(cx, cy, 1.72 * scale, 0, Math.PI * 2);
  ctx.lineWidth = 5 * lwScale;
  ctx.strokeStyle = '#1f1f1f';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 1.84 * scale, 0, Math.PI * 2);
  ctx.lineWidth = 2.5 * lwScale;
  ctx.strokeStyle = '#b91c1c';
  ctx.stroke();

  // Inner Queen circle
  ctx.beginPath();
  ctx.arc(cx, cy, 0.42 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.lineWidth = 3 * lwScale;
  ctx.strokeStyle = '#111';
  ctx.stroke();

  // 4 Baselines and Diagonal Arrows
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((side * Math.PI) / 2);

    const yBase = BASELINE_DIST * scale;
    const halfL = BASELINE_HALF_LEN * scale;
    const bandH = 0.34 * scale;

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 5 * lwScale;
    ctx.beginPath();
    ctx.moveTo(-halfL, yBase + bandH);
    ctx.lineTo(halfL, yBase + bandH);
    ctx.stroke();

    ctx.lineWidth = 2.5 * lwScale;
    ctx.beginPath();
    ctx.moveTo(-halfL, yBase - bandH);
    ctx.lineTo(halfL, yBase - bandH);
    ctx.stroke();

    [-halfL, halfL].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, yBase, bandH, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.lineWidth = 3 * lwScale;
      ctx.strokeStyle = '#1c1917';
      ctx.stroke();
    });

    // Diagonal arrow
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 3 * lwScale;
    ctx.beginPath();
    ctx.moveTo(2.15 * scale, 2.15 * scale);
    ctx.lineTo(5.9 * scale, 5.9 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(2.55 * scale, 2.55 * scale, 0.72 * scale, -Math.PI * 0.15, Math.PI * 0.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5.9 * scale, 5.9 * scale);
    ctx.lineTo(5.55 * scale, 5.85 * scale);
    ctx.moveTo(5.9 * scale, 5.9 * scale);
    ctx.lineTo(5.85 * scale, 5.55 * scale);
    ctx.stroke();

    ctx.restore();
  }

  // Painted pockets
  POCKETS.forEach(p => {
    ctx.beginPath();
    ctx.arc(worldToPx(p.x), worldToPx(p.z), POCKET_R * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();
    ctx.lineWidth = 4 * lwScale;
    ctx.strokeStyle = '#3f2a1d';
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function buildBoard3D() {
  const boardGroup = new THREE.Group();

  // Table pedestal
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x1b1e28, roughness: 0.9 });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(18, 19, 1.5, 48), tableMat);
  table.position.y = -1.35;
  table.receiveShadow = true;
  boardGroup.add(table);

  // Playing surface
  const surfaceGeo = new THREE.BoxGeometry(BOARD_HALF * 2, 0.5, BOARD_HALF * 2);
  const boardTex = createBoardTexture();
  const sideWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.6 });
  const topSurfaceMat = new THREE.MeshStandardMaterial({
    map: boardTex,
    roughness: 0.38,
    metalness: 0.03
  });
  const surfaceMesh = new THREE.Mesh(surfaceGeo, [
    sideWoodMat, sideWoodMat, topSurfaceMat, sideWoodMat, sideWoodMat, sideWoodMat
  ]);
  surfaceMesh.position.y = -0.25;
  surfaceMesh.receiveShadow = true;
  boardGroup.add(surfaceMesh);

  // Rosewood Outer Frame
  const frameThickness = 1.35;
  const frameHeight = 0.95;
  const outerLen = BOARD_HALF * 2 + frameThickness * 2;
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3b1d0e,
    roughness: 0.35,
    metalness: 0.08
  });

  const northRail = new THREE.Mesh(new THREE.BoxGeometry(outerLen, frameHeight, frameThickness), frameMat);
  northRail.position.set(0, 0.12, -(BOARD_HALF + frameThickness / 2));
  northRail.castShadow = true;
  northRail.receiveShadow = true;

  const southRail = northRail.clone();
  southRail.position.z = BOARD_HALF + frameThickness / 2;

  const eastRail = new THREE.Mesh(new THREE.BoxGeometry(frameThickness, frameHeight, BOARD_HALF * 2), frameMat);
  eastRail.position.set(BOARD_HALF + frameThickness / 2, 0.12, 0);
  eastRail.castShadow = true;
  eastRail.receiveShadow = true;

  const westRail = eastRail.clone();
  westRail.position.x = -(BOARD_HALF + frameThickness / 2);

  boardGroup.add(northRail, southRail, eastRail, westRail);

  // Brass corner caps
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.25, metalness: 0.85 });
  const cornerPos = BOARD_HALF + frameThickness * 0.52;
  [
    [ cornerPos,  cornerPos],
    [-cornerPos,  cornerPos],
    [ cornerPos, -cornerPos],
    [-cornerPos, -cornerPos]
  ].forEach(([cx, cz]) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.99, 1.5), brassMat);
    cap.position.set(cx, 0.12, cz);
    boardGroup.add(cap);
  });

  // Recessed Pocket Holes
  const pocketMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  POCKETS.forEach(p => {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R, POCKET_R * 0.92, 0.06, 32), pocketMat);
    hole.position.set(p.x, -0.015, p.z);
    boardGroup.add(hole);
  });

  scene.add(boardGroup);
}

// =========================================================
// 7. HIGH-CONTRAST 3D AIM, BOUNCE & STRETCH GUIDES
// =========================================================
const baselineHighlightMat = new THREE.MeshBasicMaterial({
  color: 0xd97706,
  transparent: true,
  opacity: 0.28,
  side: THREE.DoubleSide
});
const baselineHighlight = new THREE.Mesh(
  new THREE.PlaneGeometry(BASELINE_HALF_LEN * 2, 0.85),
  baselineHighlightMat
);
baselineHighlight.rotation.x = -Math.PI / 2;
baselineHighlight.position.set(0, 0.015, BASELINE_DIST);
baselineHighlight.visible = false;
scene.add(baselineHighlight);

const strikerHaloMat = new THREE.MeshBasicMaterial({
  color: 0x16a34a,
  transparent: true,
  opacity: 0.78,
  side: THREE.DoubleSide
});
const strikerHalo = new THREE.Mesh(
  new THREE.RingGeometry(STRIKER_R + 0.07, STRIKER_R + 0.2, 40),
  strikerHaloMat
);
strikerHalo.rotation.x = -Math.PI / 2;
strikerHalo.position.set(0, 0.025, BASELINE_DIST);
strikerHalo.visible = false;
scene.add(strikerHalo);

// 3D Aiming Group (Real thick meshes + reflected wall-bounce path)
const aimGroup = new THREE.Group();
scene.add(aimGroup);

// Forward trajectory dashes (enough for multi-bounce paths)
const AIM_DASH_COUNT = 28;
const aimDashes = [];
const aimDashGeo = new THREE.BoxGeometry(0.15, 0.045, 0.36);
const aimDashMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

for (let i = 0; i < AIM_DASH_COUNT; i++) {
  const dash = new THREE.Mesh(aimDashGeo, aimDashMat);
  dash.visible = false;
  aimGroup.add(dash);
  aimDashes.push(dash);
}

// Bounce point markers where the path reflects off board edges
const MAX_AIM_BOUNCES = 3;
const bounceMarkers = [];
const bounceMarkerGeo = new THREE.RingGeometry(0.1, 0.22, 24);
const bounceMarkerMat = new THREE.MeshBasicMaterial({
  color: 0xdc2626,
  side: THREE.DoubleSide
});

for (let i = 0; i < MAX_AIM_BOUNCES; i++) {
  const marker = new THREE.Mesh(bounceMarkerGeo, bounceMarkerMat);
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  aimGroup.add(marker);
  bounceMarkers.push(marker);
}

// Solid dark arrowhead at tip of reflected trajectory
const arrowShape = new THREE.Shape();
arrowShape.moveTo(0, 0.42);
arrowShape.lineTo(-0.26, -0.22);
arrowShape.lineTo(0, -0.08);
arrowShape.lineTo(0.26, -0.22);
arrowShape.closePath();

const arrowGeo = new THREE.ShapeGeometry(arrowShape);
arrowGeo.rotateX(-Math.PI / 2);
const aimArrow = new THREE.Mesh(
  arrowGeo,
  new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
);
aimGroup.add(aimArrow);

// Pull-back stretch bar: bold dark crimson/black solid 3D bar + drag knob
const pullBarMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
const pullBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 1), pullBarMat);
aimGroup.add(pullBar);

const pullKnobOuter = new THREE.Mesh(
  new THREE.CylinderGeometry(0.32, 0.32, 0.06, 28),
  new THREE.MeshBasicMaterial({ color: 0x0f172a })
);
const pullKnobInner = new THREE.Mesh(
  new THREE.CylinderGeometry(0.18, 0.18, 0.075, 24),
  new THREE.MeshBasicMaterial({ color: 0xdc2626 })
);
const pullKnob = new THREE.Group();
pullKnob.add(pullKnobOuter, pullKnobInner);
aimGroup.add(pullKnob);

// High-contrast dark-rimmed power ring around striker
const powerRingGroup = new THREE.Group();
const powerRingOuterBorder = new THREE.Mesh(
  new THREE.RingGeometry(STRIKER_R + 0.11, STRIKER_R + 0.34, 44),
  new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
);
powerRingOuterBorder.rotation.x = -Math.PI / 2;

const ringMat = new THREE.MeshBasicMaterial({
  color: 0x15803d,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.95
});
const powerRing = new THREE.Mesh(
  new THREE.RingGeometry(STRIKER_R + 0.15, STRIKER_R + 0.29, 44),
  ringMat
);
powerRing.rotation.x = -Math.PI / 2;
powerRing.position.y = 0.005;

powerRingGroup.add(powerRingOuterBorder, powerRing);
powerRingGroup.position.y = 0.04;
aimGroup.add(powerRingGroup);

aimGroup.visible = false;

// =========================================================
// 8. GAME ENTITIES & DETAILED 3D STRIKER / COINS
// =========================================================
let players = [];
let currentPlayerIdx = 0;
let gameState = 'MENU'; // 'MENU' | 'STARTING' | 'AIMING' | 'SHOOTING' | 'AI_THINKING' | 'TURN_END' | 'GAMEOVER'
let coins = [];
let striker = null;
let currentStrikerT = 0;
let droppingMeshes = [];

let pocketedThisTurn = [];
let strikerPocketedThisTurn = false;
let queenPendingPlayer = null;

let aiThinkTimer = null;
let aiFireTimer = null;
let nextTurnTimer = null;

function clearPendingTimers() {
  clearTimeout(aiThinkTimer);
  clearTimeout(aiFireTimer);
  clearTimeout(nextTurnTimer);
  aiThinkTimer = null;
  aiFireTimer = null;
  nextTurnTimer = null;
}

function createCoinMesh(type) {
  const group = new THREE.Group();
  const colors = {
    white: { main: 0xf8efe0, ring: 0xcab894 },
    black: { main: 0x222227, ring: 0x52525b },
    queen: { main: 0xdc2626, ring: 0xfca5a5 }
  }[type];

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_H, 28),
    new THREE.MeshStandardMaterial({ color: colors.main, roughness: 0.3, metalness: 0.08 })
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const groove = new THREE.Mesh(
    new THREE.RingGeometry(COIN_R * 0.42, COIN_R * 0.65, 24),
    new THREE.MeshStandardMaterial({ color: colors.ring, roughness: 0.4, side: THREE.DoubleSide })
  );
  groove.rotation.x = -Math.PI / 2;
  groove.position.y = COIN_H / 2 + 0.004;
  group.add(groove);

  return group;
}

function createStrikerTexture() {
  if (cachedStrikerTexture) return cachedStrikerTexture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx - 40, cy - 40, 20, cx, cy, size / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#eef6ff');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#0369a1';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.35, 0, Math.PI * 2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#d97706';
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.31);
    ctx.lineTo(size * 0.06, -size * 0.1);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#0284c7' : '#ea580c';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -size * 0.31);
    ctx.lineTo(-size * 0.06, -size * 0.1);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#075985' : '#b91c1c';
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  cachedStrikerTexture = tex;
  return tex;
}

function createStrikerMesh() {
  const group = new THREE.Group();
  const topTex = createStrikerTexture();

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    roughness: 0.2,
    metalness: 0.18
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.15,
    metalness: 0.1
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(STRIKER_R * 0.96, STRIKER_R, STRIKER_H, 40),
    [sideMat, topMat, bottomMat]
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const goldRim = new THREE.Mesh(
    new THREE.TorusGeometry(STRIKER_R * 0.94, 0.032, 16, 40),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.22,
      metalness: 0.85
    })
  );
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = STRIKER_H / 2 - 0.015;
  goldRim.castShadow = true;
  group.add(goldRim);

  const lowerBand = new THREE.Mesh(
    new THREE.CylinderGeometry(STRIKER_R + 0.008, STRIKER_R + 0.008, STRIKER_H * 0.34, 40, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.1
    })
  );
  lowerBand.position.y = -STRIKER_H * 0.16;
  group.add(lowerBand);

  group.userData = { sideMat };
  return group;
}

function clearPieces() {
  coins.forEach(c => scene.remove(c.mesh));
  coins = [];
  if (striker) {
    scene.remove(striker.mesh);
    striker = null;
  }
  droppingMeshes.forEach(d => scene.remove(d.mesh));
  droppingMeshes = [];
}

function spawnRack() {
  clearPieces();
  const d = COIN_R * 2 + 0.025;

  const addCoin = (type, x, z) => {
    const mesh = createCoinMesh(type);
    mesh.position.set(x, COIN_H / 2, z);
    scene.add(mesh);
    coins.push({
      type,
      x, z,
      vx: 0, vz: 0,
      r: COIN_R,
      mass: 1.0,
      active: true,
      mesh
    });
  };

  addCoin('queen', 0, 0);

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const type = i % 2 === 0 ? 'white' : 'black';
    addCoin(type, Math.cos(angle) * d, Math.sin(angle) * d);
  }

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    addCoin('white', Math.cos(angle) * (2 * d), Math.sin(angle) * (2 * d));
  }

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + Math.PI / 6;
    const rMid = Math.sqrt(3) * d;
    addCoin('black', Math.cos(angle) * rMid, Math.sin(angle) * rMid);
  }

  const strikerMesh = createStrikerMesh();
  strikerMesh.position.set(0, STRIKER_H / 2, BASELINE_DIST);
  scene.add(strikerMesh);
  striker = {
    type: 'striker',
    x: 0,
    z: BASELINE_DIST,
    vx: 0,
    vz: 0,
    r: STRIKER_R,
    mass: 2.4,
    active: true,
    mesh: strikerMesh
  };
}

// =========================================================
// 9. MATCH INITIALIZATION & TURN MANAGEMENT
// =========================================================
function updateBaselineHighlight(sideId, visible) {
  baselineHighlight.visible = visible;
  if (!visible) return;
  const side = SIDE_CONFIG[sideId];
  if (side.axis === 'x') {
    baselineHighlight.rotation.set(-Math.PI / 2, 0, 0);
    baselineHighlight.position.set(0, 0.015, side.fixedCoord);
  } else {
    baselineHighlight.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    baselineHighlight.position.set(side.fixedCoord, 0.015, 0);
  }
}

function startGame() {
  ensureAudio();
  clearPendingTimers();
  gameState = 'STARTING';

  document.getElementById('menu-overlay').classList.add('hidden');
  document.getElementById('gameover-overlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');

  players = [];
  if (selectedMode === 'computer') {
    const sideMap = {
      1: [0, 2],
      2: [0, 1, 2],
      3: [0, 1, 2, 3]
    }[selectedCount];

    sideMap.forEach((sideId, idx) => {
      const isHuman = idx === 0;
      players.push({
        name: isHuman ? 'You' : `CPU ${idx}`,
        isAI: !isHuman,
        side: sideId,
        score: 0
      });
    });
  } else {
    const sideMap = {
      2: [0, 2],
      3: [0, 1, 2],
      4: [0, 1, 2, 3]
    }[selectedCount];

    sideMap.forEach((sideId, idx) => {
      players.push({
        name: `Player ${idx + 1}`,
        isAI: false,
        side: sideId,
        score: 0
      });
    });
  }

  currentPlayerIdx = 0;
  queenPendingPlayer = null;
  spawnRack();
  computeResponsiveBaseDistance();
  applyManualCamera();
  updateLockButtonUI();
  updateScoreboard();
  prepareTurn();
  showToast('Slide along your baseline box to move striker • Pull back to shoot', 3400);
}

function openMenu() {
  clearPendingTimers();
  gameState = 'MENU';
  dragMode = null;
  activePointers.clear();
  aimGroup.visible = false;
  strikerHalo.visible = false;
  baselineHighlight.visible = false;
  document.getElementById('power-pill').style.display = 'none';
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('gameover-overlay').classList.add('hidden');
  document.getElementById('menu-overlay').classList.remove('hidden');
}

let toastTimer = null;
function showToast(msg, duration = 2200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

function updateScoreboard() {
  const sb = document.getElementById('scoreboard');
  sb.innerHTML = '';
  players.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'player-card' + (idx === currentPlayerIdx ? ' active' : '');
    const sideName = SIDE_CONFIG[p.side].name;
    const queenBadge = queenPendingPlayer === idx ? ' 👑' : '';
    card.innerHTML = `
      <div class="p-top">
        <span>${p.name}${queenBadge}</span>
        <span class="badge ${p.isAI ? 'ai' : 'human'}">${p.isAI ? 'AI' : 'P' + (idx + 1)}</span>
      </div>
      <div class="p-score">${p.score}</div>
      <div class="p-side">${sideName} Side</div>
    `;
    sb.appendChild(card);
  });
}

function isStrikerPositionValid(x, z) {
  for (const c of coins) {
    if (!c.active) continue;
    if (Math.hypot(x - c.x, z - c.z) < STRIKER_R + COIN_R + 0.04) {
      return false;
    }
  }
  return true;
}

function findFreeBaselineT(sideId) {
  const side = SIDE_CONFIG[sideId];
  for (let step = 0; step <= 40; step++) {
    const offsets = step === 0 ? [0] : [step * 0.025, -step * 0.025];
    for (const t of offsets) {
      if (Math.abs(t) > 1) continue;
      const pos = side.getPos(t);
      if (isStrikerPositionValid(pos.x, pos.z)) return t;
    }
  }
  return 0;
}

function placeStrikerAtT(t) {
  currentStrikerT = Math.max(-1, Math.min(1, t));
  const p = players[currentPlayerIdx];
  const pos = SIDE_CONFIG[p.side].getPos(currentStrikerT);
  striker.x = pos.x;
  striker.z = pos.z;
  striker.vx = 0;
  striker.vz = 0;
  striker.active = true;
  striker.mesh.visible = true;
  striker.mesh.position.set(striker.x, STRIKER_H / 2, striker.z);

  const valid = isStrikerPositionValid(striker.x, striker.z);
  strikerHalo.position.set(striker.x, 0.025, striker.z);
  strikerHalo.visible = true;

  if (valid) {
    strikerHaloMat.color.setHex(0x16a34a);
    striker.mesh.userData.sideMat.color.setHex(0x0369a1);
  } else {
    strikerHaloMat.color.setHex(0xdc2626);
    striker.mesh.userData.sideMat.color.setHex(0xdc2626);
  }
  return valid;
}

function prepareTurn() {
  if (gameState === 'MENU' || gameState === 'GAMEOVER') return;
  const p = players[currentPlayerIdx];
  pocketedThisTurn = [];
  strikerPocketedThisTurn = false;
  aimGroup.visible = false;

  const initialT = findFreeBaselineT(p.side);
  placeStrikerAtT(initialT);
  updateBaselineHighlight(p.side, !p.isAI);
  updateScoreboard();

  if (p.isAI) {
    gameState = 'AI_THINKING';
    showToast(`${p.name} (${SIDE_CONFIG[p.side].name}) is aiming...`, 1400);
    aiThinkTimer = setTimeout(executeAITurn, 850);
  } else {
    gameState = 'AIMING';
    if (players.length > 1 && selectedMode === 'player') {
      showToast(`${p.name}'s Turn (${SIDE_CONFIG[p.side].name} Side)`, 1800);
    }
  }
}

function returnQueenToCenter() {
  const queen = coins.find(c => c.type === 'queen');
  if (!queen) return;

  droppingMeshes = droppingMeshes.filter(d => d.mesh !== queen.mesh);

  queen.active = true;
  queen.vx = 0;
  queen.vz = 0;

  let placed = false;
  for (let rad = 0; rad <= 3.5 && !placed; rad += 0.2) {
    const steps = rad === 0 ? 1 : 16;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      let overlap = false;
      for (const c of coins) {
        if (c === queen || !c.active) continue;
        if (Math.hypot(tx - c.x, tz - c.z) < COIN_R * 2 + 0.04) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        queen.x = tx;
        queen.z = tz;
        placed = true;
        break;
      }
    }
  }
  queen.mesh.position.set(queen.x, COIN_H / 2, queen.z);
  queen.mesh.visible = true;
}

function evaluateTurnEnd() {
  const p = players[currentPlayerIdx];
  let keepTurn = false;
  let msg = '';

  const nonQueenPocketed = pocketedThisTurn.filter(t => t !== 'queen');
  const queenPocketedNow = pocketedThisTurn.includes('queen');

  if (strikerPocketedThisTurn) {
    p.score = Math.max(0, p.score - 10);
    msg = `${p.name} Striker Foul! (-10 pts)`;

    if (queenPocketedNow || queenPendingPlayer === currentPlayerIdx) {
      returnQueenToCenter();
      queenPendingPlayer = null;
      msg += ' & Queen Returned!';
    }
    keepTurn = false;
  } else {
    let gained = 0;
    nonQueenPocketed.forEach(type => {
      gained += type === 'white' ? 20 : 10;
    });
    p.score += gained;

    if (queenPendingPlayer === currentPlayerIdx) {
      if (nonQueenPocketed.length > 0) {
        p.score += 50;
        queenPendingPlayer = null;
        keepTurn = true;
        msg = `${p.name} Covered the Queen! (+${50 + gained} pts)`;
      } else {
        returnQueenToCenter();
        queenPendingPlayer = null;
        keepTurn = false;
        msg = 'Queen not covered! Returned to center.';
      }
    } else if (queenPocketedNow) {
      if (nonQueenPocketed.length > 0) {
        p.score += 50;
        keepTurn = true;
        msg = `${p.name} Pocketed & Covered Queen! (+${50 + gained} pts)`;
      } else {
        queenPendingPlayer = currentPlayerIdx;
        keepTurn = true;
        msg = `${p.name} pocketed Queen! Pocket a coin to cover.`;
      }
    } else if (nonQueenPocketed.length > 0) {
      keepTurn = true;
      msg = `${p.name} scored +${gained} pts! Bonus turn.`;
    }
  }

  if (msg) showToast(msg, 2400);
  updateScoreboard();

  const remainingCoins = coins.filter(c => c.active).length;
  if (remainingCoins === 0) {
    if (queenPendingPlayer !== null) {
      players[queenPendingPlayer].score += 50;
      queenPendingPlayer = null;
    }
    endMatch();
    return;
  }

  if (!keepTurn) {
    currentPlayerIdx = (currentPlayerIdx + 1) % players.length;
  }

  nextTurnTimer = setTimeout(prepareTurn, 500);
}

function endMatch() {
  clearPendingTimers();
  gameState = 'GAMEOVER';
  aimGroup.visible = false;
  strikerHalo.visible = false;
  baselineHighlight.visible = false;

  const sorted = [...players].sort((a, b) => b.score - a.score);
  const topScore = sorted[0].score;
  const winners = sorted.filter(p => p.score === topScore);

  document.getElementById('winner-title').textContent =
    winners.length > 1 ? "It's a Tie!" : `${winners[0].name} Wins!`;
  document.getElementById('winner-sub').textContent =
    winners.length > 1
      ? `Shared victory with ${topScore} points`
      : `Champion from ${SIDE_CONFIG[winners[0].side].name} Side with ${topScore} points`;

  const list = document.getElementById('ranking-list');
  list.innerHTML = '';
  sorted.forEach((p, idx) => {
    const row = document.createElement('div');
    row.className = 'rank-row' + (p.score === topScore ? ' winner' : '');
    row.innerHTML = `
      <span><strong>#${idx + 1}</strong> &nbsp; ${p.name} (${SIDE_CONFIG[p.side].name})</span>
      <strong>${p.score} pts</strong>
    `;
    list.appendChild(row);
  });

  document.getElementById('gameover-overlay').classList.remove('hidden');
}

// =========================================================
// 10. DIRECT BASELINE SLIDING, BOUNCE AIMING & ROTATION
// =========================================================
const raycaster = new THREE.Raycaster();
const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const pointerNDC = new THREE.Vector2();
const hitPoint = new THREE.Vector3();

const activePointers = new Map();
let dragMode = null; // null | 'STRIKER_DECIDE' | 'SLIDE' | 'AIM' | 'ROTATE' | 'PINCH'
let primaryPointerId = null;
let aimAnchor = new THREE.Vector3();
let dragCurrent = new THREE.Vector3();
let pointerStartPt = new THREE.Vector3();
let slideStartStrikerT = 0;
let slideStartPointerT = 0;

let lastRotX = 0;
let lastRotY = 0;
let lastPinchDist = 0;
let lastPinchMidX = 0;
let lastPinchMidY = 0;

function getBoardPoint(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const intersected = raycaster.ray.intersectPlane(boardPlane, hitPoint);
  return intersected ? hitPoint.clone() : new THREE.Vector3(0, 0, 0);
}

function traceReflectedPath(startX, startZ, dirX, dirZ, totalLen) {
  const wallLimit = BOARD_HALF - STRIKER_R;
  const segments = [];
  const bouncePoints = [];

  let cx = startX;
  let cz = startZ;
  let dx = dirX;
  let dz = dirZ;
  let remaining = totalLen;

  for (let b = 0; b <= MAX_AIM_BOUNCES && remaining > 0.001; b++) {
    let tx = Infinity;
    let tz = Infinity;

    if (dx > 1e-6) tx = (wallLimit - cx) / dx;
    else if (dx < -1e-6) tx = (-wallLimit - cx) / dx;

    if (dz > 1e-6) tz = (wallLimit - cz) / dz;
    else if (dz < -1e-6) tz = (-wallLimit - cz) / dz;

    if (tx < 0) tx = 0;
    if (tz < 0) tz = 0;

    const tHit = Math.min(tx, tz);

    if (tHit >= remaining || !isFinite(tHit)) {
      segments.push({
        x0: cx,
        z0: cz,
        x1: cx + dx * remaining,
        z1: cz + dz * remaining,
        dx,
        dz,
        len: remaining
      });
      remaining = 0;
      break;
    }

    const hitX = cx + dx * tHit;
    const hitZ = cz + dz * tHit;

    if (tHit > 0.001) {
      segments.push({
        x0: cx,
        z0: cz,
        x1: hitX,
        z1: hitZ,
        dx,
        dz,
        len: tHit
      });
    }

    if (bouncePoints.length < MAX_AIM_BOUNCES) {
      bouncePoints.push({ x: hitX, z: hitZ });
    }

    remaining -= tHit;

    if (Math.abs(tx - tz) < 1e-3) {
      dx = -dx;
      dz = -dz;
    } else if (tx < tz) {
      dx = -dx;
    } else {
      dz = -dz;
    }

    cx = hitX + dx * 0.001;
    cz = hitZ + dz * 0.001;
  }

  return { segments, bouncePoints };
}

function updateAimVisuals(vxDir, vzDir, powerRatio) {
  const sx = striker.x;
  const sz = striker.z;
  const initialAngleY = Math.atan2(vxDir, vzDir);

  // 1. Reflected Forward Trajectory Dashes & Bounce Markers
  const totalLen = 2.4 + powerRatio * 14.5;
  const startOffset = STRIKER_R + 0.42;
  const spacing = 0.68;

  const { segments, bouncePoints } = traceReflectedPath(sx, sz, vxDir, vzDir, totalLen);

  // Render dashes along the multi-segment reflected path
  let segIdx = 0;
  let segStartDist = 0;

  for (let i = 0; i < AIM_DASH_COUNT; i++) {
    const dash = aimDashes[i];
    const targetDist = startOffset + i * spacing;

    if (targetDist >= totalLen - 0.34 || segments.length === 0) {
      dash.visible = false;
      continue;
    }

    while (segIdx < segments.length - 1 && segStartDist + segments[segIdx].len < targetDist) {
      segStartDist += segments[segIdx].len;
      segIdx++;
    }

    const seg = segments[segIdx];
    const localDist = Math.min(seg.len, Math.max(0, targetDist - segStartDist));
    dash.visible = true;
    dash.position.set(
      seg.x0 + seg.dx * localDist,
      0.16,
      seg.z0 + seg.dz * localDist
    );
    dash.rotation.y = Math.atan2(seg.dx, seg.dz);
  }

  // Show wall bounce rings
  for (let i = 0; i < MAX_AIM_BOUNCES; i++) {
    const marker = bounceMarkers[i];
    if (i < bouncePoints.length) {
      marker.visible = true;
      marker.position.set(bouncePoints[i].x, 0.165, bouncePoints[i].z);
    } else {
      marker.visible = false;
    }
  }

  // Dark Arrowhead at end of reflected path
  const lastSeg = segments[segments.length - 1];
  if (lastSeg) {
    aimArrow.visible = true;
    aimArrow.position.set(lastSeg.x1, 0.165, lastSeg.z1);
    aimArrow.rotation.y = Math.atan2(lastSeg.dx, lastSeg.dz) + Math.PI;
  } else {
    aimArrow.visible = false;
  }

  // 2. Thick Dark Pull-Back Tension Stretch Bar + Handle Knob
  const pullLen = 0.45 + powerRatio * 4.2;
  const midPull = pullLen / 2;
  pullBar.scale.set(1, 1, pullLen);
  pullBar.position.set(sx - vxDir * midPull, 0.155, sz - vzDir * midPull);
  pullBar.rotation.y = initialAngleY;

  const tensionColor = new THREE.Color().setHSL(0.015, 0.85, 0.24 - powerRatio * 0.12);
  pullBarMat.color.copy(tensionColor);

  pullKnob.position.set(sx - vxDir * pullLen, 0.155, sz - vzDir * pullLen);

  // 3. Dark-rimmed Power Ring around striker
  powerRingGroup.position.set(sx, 0.04, sz);
  const scale = 1 + powerRatio * 0.85;
  powerRingGroup.scale.set(scale, scale, 1);

  const hue = (1 - powerRatio) * 0.34;
  ringMat.color.setHSL(hue, 0.88, 0.34);

  aimGroup.visible = true;

  const pill = document.getElementById('power-pill');
  pill.style.display = 'block';
  pill.textContent = `Power: ${Math.round(powerRatio * 100)}%`;
  pill.style.color = powerRatio > 0.78 ? '#f87171' : '#fde047';
}

function hideAimVisuals() {
  aimGroup.visible = false;
  document.getElementById('power-pill').style.display = 'none';
}

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (gameState === 'MENU' || gameState === 'GAMEOVER') return;
  ensureAudio();

  renderer.domElement.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  // Two-finger pinch-zoom & rotate on mobile (only when unlocked)
  if (activePointers.size === 2) {
    hideAimVisuals();
    if (!cameraLocked) {
      dragMode = 'PINCH';
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      lastPinchMidX = (pts[0].x + pts[1].x) / 2;
      lastPinchMidY = (pts[0].y + pts[1].y) / 2;
    } else {
      dragMode = null;
    }
    return;
  }

  if (activePointers.size > 2) return;
  primaryPointerId = e.pointerId;

  // Right-click drag on PC rotates immediately if unlocked
  if (e.button === 2) {
    if (!cameraLocked) {
      dragMode = 'ROTATE';
      lastRotX = e.clientX;
      lastRotY = e.clientY;
      container.classList.add('dragging');
    }
    return;
  }

  // During shooting or AI turns, allow hand rotation if unlocked
  if (gameState !== 'AIMING') {
    if (!cameraLocked) {
      dragMode = 'ROTATE';
      lastRotX = e.clientX;
      lastRotY = e.clientY;
      container.classList.add('dragging');
    }
    return;
  }

  const pt = getBoardPoint(e.clientX, e.clientY);
  const p = players[currentPlayerIdx];
  const side = SIDE_CONFIG[p.side];

  const strikerHitRadius = e.pointerType === 'touch' ? STRIKER_R * 2.2 : STRIKER_R * 1.85;
  const baselinePerpTol = e.pointerType === 'touch' ? 1.05 : 0.85;

  const distToStriker = Math.hypot(pt.x - striker.x, pt.z - striker.z);
  const lineCheck = side.distToLine(pt.x, pt.z);
  const inBaselineBox = lineCheck.perp <= baselinePerpTol && lineCheck.along <= BASELINE_HALF_LEN + 0.55;

  if (distToStriker <= strikerHitRadius) {
    // Grabbed striker directly: decide on drag whether user is sliding sideways or pulling back to aim
    dragMode = 'STRIKER_DECIDE';
    pointerStartPt.copy(pt);
    slideStartStrikerT = currentStrikerT;
    slideStartPointerT = side.pointToT(pt.x, pt.z);
    aimAnchor.set(striker.x, 0, striker.z);
    dragCurrent.copy(pt);
    container.classList.add('dragging');
  } else if (inBaselineBox) {
    // Touched inside baseline box: do NOT teleport! Slide striker smoothly relative to drag
    dragMode = 'SLIDE';
    slideStartStrikerT = currentStrikerT;
    slideStartPointerT = side.pointToT(pt.x, pt.z);
    container.classList.add('dragging');
  } else if (!cameraLocked) {
    // Unlocked: dragging anywhere else rotates the 3D board by hand
    dragMode = 'ROTATE';
    lastRotX = e.clientX;
    lastRotY = e.clientY;
    container.classList.add('dragging');
  } else {
    // Locked: dragging outside baseline aims & shoots effortlessly
    if (!isStrikerPositionValid(striker.x, striker.z)) {
      showToast('Slide the striker to an open spot on your baseline first!', 2000);
      return;
    }
    dragMode = 'AIM';
    aimAnchor.copy(pt);
    dragCurrent.copy(pt);
    container.classList.add('dragging');
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (dragMode === 'PINCH' && activePointers.size === 2 && !cameraLocked) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;

    if (lastPinchDist > 10) {
      const scaleChange = lastPinchDist / Math.max(10, dist);
      camZoom = Math.max(0.65, Math.min(1.45, camZoom * scaleChange));
    }

    const dx = midX - lastPinchMidX;
    const dy = midY - lastPinchMidY;
    camAzimuth -= dx * 0.007;
    camPolar = Math.max(0.05, Math.min(1.18, camPolar - dy * 0.006));
    applyManualCamera();

    lastPinchDist = dist;
    lastPinchMidX = midX;
    lastPinchMidY = midY;
    return;
  }

  if (e.pointerId !== primaryPointerId || !dragMode) return;

  if (dragMode === 'ROTATE' && !cameraLocked) {
    const dx = e.clientX - lastRotX;
    const dy = e.clientY - lastRotY;
    lastRotX = e.clientX;
    lastRotY = e.clientY;

    const sens = e.pointerType === 'touch' ? 0.0075 : 0.0065;
    camAzimuth -= dx * sens;
    camPolar = Math.max(0.05, Math.min(1.18, camPolar - dy * sens));
    applyManualCamera();
    return;
  }

  if (gameState !== 'AIMING') return;

  const pt = getBoardPoint(e.clientX, e.clientY);
  const p = players[currentPlayerIdx];
  const side = SIDE_CONFIG[p.side];

  if (dragMode === 'STRIKER_DECIDE') {
    const moveX = pt.x - pointerStartPt.x;
    const moveZ = pt.z - pointerStartPt.z;
    const moveDist = Math.hypot(moveX, moveZ);

    if (moveDist < 0.22) return;

    const { along, perp } = side.decomposeDelta(moveX, moveZ);
    const lineCheck = side.distToLine(pt.x, pt.z);

    if (Math.abs(along) > Math.abs(perp) * 1.15 && lineCheck.perp < 0.82) {
      dragMode = 'SLIDE';
    } else {
      if (!isStrikerPositionValid(striker.x, striker.z)) {
        showToast('Striker is overlapping a coin! Slide it along your baseline.', 2000);
        dragMode = 'SLIDE';
      } else {
        dragMode = 'AIM';
        aimAnchor.set(striker.x, 0, striker.z);
      }
    }
  }

  if (dragMode === 'SLIDE') {
    const curPtrT = side.pointToT(pt.x, pt.z);
    const deltaT = curPtrT - slideStartPointerT;
    placeStrikerAtT(slideStartStrikerT + deltaT);
    return;
  }

  if (dragMode === 'AIM') {
    dragCurrent.copy(pt);
    const dx = aimAnchor.x - dragCurrent.x;
    const dz = aimAnchor.z - dragCurrent.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.42) {
      hideAimVisuals();
      return;
    }

    const maxPull = 5.2;
    const powerRatio = Math.min(1, (dist - 0.32) / (maxPull - 0.32));
    updateAimVisuals(dx / dist, dz / dist, powerRatio);
  }
});

function handlePointerEnd(e) {
  activePointers.delete(e.pointerId);
  if (renderer.domElement.hasPointerCapture(e.pointerId)) {
    renderer.domElement.releasePointerCapture(e.pointerId);
  }

  if (dragMode === 'PINCH') {
    if (activePointers.size < 2) {
      dragMode = null;
      container.classList.remove('dragging');
    }
    return;
  }

  if (e.pointerId !== primaryPointerId) return;

  const finishedMode = dragMode;
  dragMode = null;
  primaryPointerId = null;
  container.classList.remove('dragging');

  if (finishedMode !== 'AIM' || gameState !== 'AIMING') return;

  hideAimVisuals();
  const dx = aimAnchor.x - dragCurrent.x;
  const dz = aimAnchor.z - dragCurrent.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 0.45) return;

  const maxPull = 5.2;
  const powerRatio = Math.min(1, (dist - 0.32) / (maxPull - 0.32));
  fireStriker(dx / dist, dz / dist, powerRatio);
}

renderer.domElement.addEventListener('pointerup', handlePointerEnd);
renderer.domElement.addEventListener('pointercancel', handlePointerEnd);

// Mouse wheel zoom on PC (only when unlocked)
renderer.domElement.addEventListener('wheel', (e) => {
  if (cameraLocked || gameState === 'MENU' || gameState === 'GAMEOVER') return;
  e.preventDefault();
  camZoom = Math.max(0.65, Math.min(1.45, camZoom + e.deltaY * 0.0008));
  applyManualCamera();
}, { passive: false });

// Keyboard striker nudge
window.addEventListener('keydown', (e) => {
  if (gameState !== 'AIMING') return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    placeStrikerAtT(currentStrikerT - 0.06);
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    placeStrikerAtT(currentStrikerT + 0.06);
  }
});

function fireStriker(dirX, dirZ, powerRatio) {
  const speed = 5.5 + powerRatio * (MAX_SHOT_SPEED - 5.5);
  striker.vx = dirX * speed;
  striker.vz = dirZ * speed;
  strikerHalo.visible = false;
  baselineHighlight.visible = false;
  gameState = 'SHOOTING';
  playClack(0.5 + powerRatio * 0.5, 480);
}

// =========================================================
// 11. MULTI-SIDE AI ENGINE
// =========================================================
function isPathClear(ax, az, bx, bz, clearanceR, ignoreCoins = []) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return true;

  for (const c of coins) {
    if (!c.active || ignoreCoins.includes(c)) continue;
    const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / lenSq));
    const px = ax + t * dx;
    const pz = az + t * dz;
    if (Math.hypot(c.x - px, c.z - pz) < clearanceR + COIN_R - 0.04) {
      return false;
    }
  }
  return true;
}

function executeAITurn() {
  if (gameState !== 'AI_THINKING') return;
  const p = players[currentPlayerIdx];
  const side = SIDE_CONFIG[p.side];
  const activeCoins = coins.filter(c => c.active);
  if (activeCoins.length === 0) return;

  let bestShot = null;
  let bestScore = -Infinity;

  const tSamples = [];
  for (let t = -0.95; t <= 0.96; t += 0.19) {
    const pos = side.getPos(t);
    if (isStrikerPositionValid(pos.x, pos.z)) {
      tSamples.push({ t, x: pos.x, z: pos.z });
    }
  }
  if (tSamples.length === 0) {
    const fallbackT = findFreeBaselineT(p.side);
    const pos = side.getPos(fallbackT);
    tSamples.push({ t: fallbackT, x: pos.x, z: pos.z });
  }

  for (const coin of activeCoins) {
    const coinPriority = coin.type === 'queen' ? 1.45 : (coin.type === 'white' ? 1.15 : 1.0);

    for (const pocket of POCKETS) {
      const toPockX = pocket.x - coin.x;
      const toPockZ = pocket.z - coin.z;
      const distToPock = Math.hypot(toPockX, toPockZ);
      if (distToPock < 0.01) continue;

      const pDirX = toPockX / distToPock;
      const pDirZ = toPockZ / distToPock;

      const ghostX = coin.x - pDirX * (COIN_R + STRIKER_R);
      const ghostZ = coin.z - pDirZ * (COIN_R + STRIKER_R);

      if (Math.abs(ghostX) > BOARD_HALF - STRIKER_R || Math.abs(ghostZ) > BOARD_HALF - STRIKER_R) {
        continue;
      }

      const coinPathClear = isPathClear(coin.x, coin.z, pocket.x, pocket.z, COIN_R * 0.9, [coin]);

      for (const st of tSamples) {
        const toGhostX = ghostX - st.x;
        const toGhostZ = ghostZ - st.z;
        const distToGhost = Math.hypot(toGhostX, toGhostZ);
        if (distToGhost < 0.4) continue;

        const sDirX = toGhostX / distToGhost;
        const sDirZ = toGhostZ / distToGhost;

        const alignment = sDirX * pDirX + sDirZ * pDirZ;
        if (alignment < 0.38) continue;

        const strikerPathClear = isPathClear(st.x, st.z, ghostX, ghostZ, STRIKER_R * 0.92, [coin]);

        let score = alignment * 100 * coinPriority;
        score -= distToPock * 3.5;
        score -= distToGhost * 2.2;
        if (!coinPathClear) score -= 75;
        if (!strikerPathClear) score -= 95;

        if (score > bestScore) {
          bestScore = score;
          const power = Math.min(0.92, Math.max(0.38, (distToGhost + distToPock * 1.15) / 21));
          bestShot = { t: st.t, dirX: sDirX, dirZ: sDirZ, power };
        }
      }
    }
  }

  if (!bestShot || bestScore < -20) {
    const st = tSamples[Math.floor(tSamples.length / 2)];
    const target = activeCoins[Math.floor(Math.random() * activeCoins.length)];
    const dx = target.x - st.x;
    const dz = target.z - st.z;
    const dist = Math.hypot(dx, dz) || 1;
    bestShot = { t: st.t, dirX: dx / dist, dirZ: dz / dist, power: 0.72 };
  }

  const jitter = (Math.random() - 0.5) * 0.055;
  const cosJ = Math.cos(jitter);
  const sinJ = Math.sin(jitter);
  const finalDirX = bestShot.dirX * cosJ - bestShot.dirZ * sinJ;
  const finalDirZ = bestShot.dirX * sinJ + bestShot.dirZ * cosJ;

  placeStrikerAtT(bestShot.t);
  updateAimVisuals(finalDirX, finalDirZ, bestShot.power);

  aiFireTimer = setTimeout(() => {
    if (gameState !== 'AI_THINKING') return;
    hideAimVisuals();
    fireStriker(finalDirX, finalDirZ, bestShot.power);
  }, 650);
}

// =========================================================
// 12. RIGID-BODY PHYSICS ENGINE
// =========================================================
function stepPhysics(dt) {
  const SUBSTEPS = 8;
  const subDt = dt / SUBSTEPS;
  const bodies = [];
  coins.forEach(c => { if (c.active) bodies.push(c); });
  if (striker && striker.active) bodies.push(striker);

  const wallRestitution = 0.78;
  const coinRestitution = 0.87;
  let anyMoving = false;

  for (let step = 0; step < SUBSTEPS; step++) {
    for (const b of bodies) {
      if (!b.active) continue;
      b.x += b.vx * subDt;
      b.z += b.vz * subDt;

      const speed = Math.hypot(b.vx, b.vz);
      if (speed > 0.001) {
        const drag = Math.pow(0.28, subDt);
        const newSpeed = speed * drag - 1.65 * subDt;
        if (newSpeed < 0.05) {
          b.vx = 0;
          b.vz = 0;
        } else {
          const ratio = newSpeed / speed;
          b.vx *= ratio;
          b.vz *= ratio;
        }
      }

      for (const p of POCKETS) {
        if (Math.hypot(b.x - p.x, b.z - p.z) < POCKET_CAPTURE_R) {
          handlePocketed(b, p);
          break;
        }
      }

      if (!b.active) continue;

      const limit = BOARD_HALF - b.r;
      if (b.x > limit) {
        b.x = limit;
        if (Math.abs(b.vx) > 1.2 && step === 0) playClack(Math.abs(b.vx) / 22, 340);
        b.vx = -Math.abs(b.vx) * wallRestitution;
      } else if (b.x < -limit) {
        b.x = -limit;
        if (Math.abs(b.vx) > 1.2 && step === 0) playClack(Math.abs(b.vx) / 22, 340);
        b.vx = Math.abs(b.vx) * wallRestitution;
      }

      if (b.z > limit) {
        b.z = limit;
        if (Math.abs(b.vz) > 1.2 && step === 0) playClack(Math.abs(b.vz) / 22, 340);
        b.vz = -Math.abs(b.vz) * wallRestitution;
      } else if (b.z < -limit) {
        b.z = -limit;
        if (Math.abs(b.vz) > 1.2 && step === 0) playClack(Math.abs(b.vz) / 22, 340);
        b.vz = Math.abs(b.vz) * wallRestitution;
      }
    }

    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (!a.active) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (!b.active) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = a.r + b.r;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist && distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;

          const overlap = minDist - dist;
          const invMassA = 1 / a.mass;
          const invMassB = 1 / b.mass;
          const invMassSum = invMassA + invMassB;

          a.x -= nx * overlap * (invMassA / invMassSum);
          a.z -= nz * overlap * (invMassA / invMassSum);
          b.x += nx * overlap * (invMassB / invMassSum);
          b.z += nz * overlap * (invMassB / invMassSum);

          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlongNormal = rvx * nx + rvz * nz;

          if (velAlongNormal < 0) {
            const jImpulse = -(1 + coinRestitution) * velAlongNormal / invMassSum;
            const ix = jImpulse * nx;
            const iz = jImpulse * nz;

            a.vx -= ix * invMassA;
            a.vz -= iz * invMassA;
            b.vx += ix * invMassB;
            b.vz += iz * invMassB;

            const impact = Math.abs(velAlongNormal);
            if (impact > 0.9) {
              playClack(impact / 18, 660);
            }
          }
        }
      }
    }
  }

  for (const b of bodies) {
    if (!b.active) continue;
    const h = b.type === 'striker' ? STRIKER_H : COIN_H;
    b.mesh.position.set(b.x, h / 2, b.z);
    if (Math.hypot(b.vx, b.vz) > 0.06) {
      anyMoving = true;
    }
  }

  return anyMoving;
}

function handlePocketed(body, pocket) {
  body.active = false;
  body.vx = 0;
  body.vz = 0;
  playPocketSound();

  if (body.type === 'striker') {
    strikerPocketedThisTurn = true;
    body.mesh.visible = false;
  } else {
    pocketedThisTurn.push(body.type);
    droppingMeshes.push({
      mesh: body.mesh,
      px: pocket.x,
      pz: pocket.z,
      vy: 0
    });
  }
}

// =========================================================
// 13. MAIN ANIMATION LOOP & ASYNC STARTUP LOADER
// =========================================================
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (strikerHalo.visible) {
    const pulse = 1 + Math.sin(now * 0.006) * 0.07;
    strikerHalo.scale.set(pulse, pulse, 1);
  }

  for (let i = droppingMeshes.length - 1; i >= 0; i--) {
    const d = droppingMeshes[i];
    d.vy += 18 * dt;
    d.mesh.position.x += (d.px - d.mesh.position.x) * 8 * dt;
    d.mesh.position.z += (d.pz - d.mesh.position.z) * 8 * dt;
    d.mesh.position.y -= d.vy * dt;
    if (d.mesh.position.y < -1.2) {
      d.mesh.visible = false;
      droppingMeshes.splice(i, 1);
    }
  }

  if (gameState === 'SHOOTING') {
    const stillMoving = stepPhysics(dt);
    if (!stillMoving) {
      gameState = 'TURN_END';
      evaluateTurnEnd();
    }
  }

  renderer.render(scene, camera);
}

function handleViewportResize() {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  computeResponsiveBaseDistance();
  applyManualCamera();
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 150));

async function initApp() {
  setLoadingProgress(15, 'Preparing 3D Renderer...');
  await nextFrame();

  setLoadingProgress(40, 'Crafting Wood Board & Pocket Textures...');
  await nextFrame();
  buildBoard3D();

  setLoadingProgress(70, 'Creating 3D Coins & Striker...');
  await nextFrame();
  createStrikerTexture();
  spawnRack();

  setLoadingProgress(90, 'Fitting Board to Screen...');
  await nextFrame();
  const isPortrait = window.innerWidth < window.innerHeight;
  camPolar = isPortrait ? 0.36 : 0.60;
  computeResponsiveBaseDistance();
  applyManualCamera();
  renderer.render(scene, camera);

  setLoadingProgress(100, 'Ready to Play!');
  await new Promise(r => setTimeout(r, 260));

  document.getElementById('menu-overlay').classList.remove('hidden');
  loadingOverlay.classList.add('fade-out');
  setTimeout(() => { loadingOverlay.style.display = 'none'; }, 480);

  lastTime = performance.now();
  requestAnimationFrame(animate);
}

initApp();