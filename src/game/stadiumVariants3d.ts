import * as THREE from 'three';
import { FIELD, type GraphicsQuality, type TimeOfDay, type Weather } from './types';

export interface VenueHooks {
  group: THREE.Group;
  applyAtmosphere: (timeOfDay: TimeOfDay, weather: Weather) => void;
  setQuality: (quality: GraphicsQuality) => void;
  setTeamColors: (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary?: string,
    homeShort?: string,
    awaySecondary?: string
  ) => void;
  update: (dt: number, elapsed: number, goalBoost: number) => void;
  updateJumbotron?: (
    homeShort: string,
    awayShort: string,
    homeColor: string,
    awayColor: string,
    homeScore: number,
    awayScore: number,
    clockText: string,
    isGoal?: boolean
  ) => void;
  dispose: () => void;
}

export interface VenueBuildContext {
  adOffX: number;
  adOffZ: number;
  maxAnisotropy: number;
  beamMat: THREE.ShaderMaterial;
  flareMat: THREE.SpriteMaterial;
  supFlagTex: THREE.CanvasTexture;
  flashTex: THREE.CanvasTexture;
  smokeTex: THREE.CanvasTexture;
  standSeatTex: THREE.CanvasTexture;
  specJerseyTex: THREE.CanvasTexture;
  specBodyGeo: THREE.BufferGeometry;
  specLowerGeo: THREE.BufferGeometry;
  specHeadGeo: THREE.BufferGeometry;
  specArmsGeo: THREE.BufferGeometry;
  crowdShaderUniforms: {
    uCrowdTime: { value: number };
    uExcitement: { value: number };
  };
  jumboTex: THREE.CanvasTexture;
  outerMat: THREE.MeshStandardMaterial;
  attachCrowdShader: (
    mat: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial,
    mode: 'BODY' | 'LOWER' | 'HEAD' | 'ARMS'
  ) => void;
  buildFlagShaderMat: (poleHeight: number, isCloth: boolean) => THREE.MeshLambertMaterial;
}

function mergeSimpleGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    pos.set(p.array as Float32Array, vOff * 3);
    if (n) norm.set(n.array as Float32Array, vOff * 3);
    if (u) uvs.set(u.array as Float32Array, vOff * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
      iOff += gi.length;
    } else {
      for (let k = 0; k < p.count; k++) idx[iOff + k] = vOff + k;
      iOff += p.count;
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/* -------------------------------------------------------------------------- */
/*                    1. CT DO CLUBE (TRAINING GROUND)                        */
/* -------------------------------------------------------------------------- */

function createTrainingGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Lush rolling countryside / training complex meadow
  ctx.fillStyle = '#33591f';
  ctx.fillRect(0, 0, s, s);

  let seed = 13371;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const px = rand() * s;
    const py = rand() * s;
    const r = 18 + rand() * 58;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    if (i % 3 === 0) {
      g.addColorStop(0, 'rgba(92, 134, 48, 0.22)');
      g.addColorStop(1, 'rgba(92, 134, 48, 0)');
    } else if (i % 3 === 1) {
      g.addColorStop(0, 'rgba(28, 52, 16, 0.24)');
      g.addColorStop(1, 'rgba(28, 52, 16, 0)');
    } else {
      g.addColorStop(0, 'rgba(116, 128, 54, 0.14)');
      g.addColorStop(1, 'rgba(116, 128, 54, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle gravel/paved service path circling the main CT pitch
  const cx = s / 2;
  const cy = s / 2;
  ctx.strokeStyle = 'rgba(120, 124, 118, 0.55)';
  ctx.lineWidth = 26;
  ctx.strokeRect(cx - 110, cy - 88, 220, 166);
  ctx.fillStyle = 'rgba(110, 115, 112, 0.45)';
  ctx.fillRect(cx - 46, cy - 118, 92, 34); // North clubhouse courtyard

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawTrainingBannerCanvas(
  canvas: HTMLCanvasElement,
  primary: string,
  secondary: string,
  shortName: string,
  label: string
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Diagonal dynamic club-secondary stripe
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, w, Math.round(h * 0.14));
  ctx.fillRect(0, Math.round(h * 0.86), w, Math.round(h * 0.14));
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h);
  ctx.lineTo(w * 0.22, 0);
  ctx.lineTo(w * 0.30, 0);
  ctx.lineTo(w * 0.16, h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.72, h);
  ctx.lineTo(w * 0.86, 0);
  ctx.lineTo(w * 0.94, 0);
  ctx.lineTo(w * 0.80, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pick high-contrast ink over primary color
  const col = new THREE.Color(primary);
  const lum = 0.299 * col.r + 0.587 * col.g + 0.114 * col.b;
  const ink = lum > 0.62 ? '#0f172a' : '#FFFFFF';
  ctx.fillStyle = ink;
  ctx.font = `800 ${Math.round(h * 0.42)}px "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label || `CT • ${shortName}`, w / 2, h / 2 + 2);
}

/**
 * CT do Clube (Club Training Ground):
 * Natural outdoor parkland perimeter with ball-stop fences, club-colored windbreak
 * tarps & signage, modern clubhouse pavilion, auxiliary training pitch with mini goals
 * and cones, slim floodlight poles, small academy stand, and surrounding tree groves.
 */
export function buildTrainingComplex(ctx: VenueBuildContext): VenueHooks {
  const { adOffX, adOffZ, maxAnisotropy, beamMat, flareMat } = ctx;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _sc = new THREE.Vector3(1, 1, 1);
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // 1. Lush natural parkland meadow ground texture (replaces city grid!)
  const groundTex = createTrainingGroundTexture(maxAnisotropy);
  ctx.outerMat.map = groundTex;
  ctx.outerMat.color.setHex(0xffffff);
  ctx.outerMat.roughness = 0.94;
  ctx.outerMat.metalness = 0.0;
  ctx.outerMat.needsUpdate = true;
  disposables.push(groundTex);

  // Dynamic club-colored materials (updated via setTeamColors!)
  const clubPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.12,
  });
  const clubSecondaryMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.48,
    metalness: 0.1,
  });

  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 1024;
  bannerCanvas.height = 128;
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  bannerTex.wrapS = THREE.RepeatWrapping;
  bannerTex.repeat.set(2, 1);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.62,
    metalness: 0.05,
  });

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 112;
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });
  disposables.push(clubPrimaryMat, clubSecondaryMat, bannerTex, bannerMat, signTex, signMat);

  // Low club-colored perimeter training boards (no loud scrolling LED ads)
  const boardH = 0.88;
  const nBoardGeo = new THREE.BoxGeometry(adOffX * 2, boardH, 0.28);
  const wBoardGeo = new THREE.BoxGeometry(0.28, boardH, adOffZ * 2);
  const sCurbGeo = new THREE.BoxGeometry(adOffX * 2, 0.24, 0.24);
  const nBoard = new THREE.Mesh(nBoardGeo, bannerMat);
  nBoard.position.set(0, boardH / 2, -adOffZ);
  const wBoard = new THREE.Mesh(wBoardGeo, bannerMat);
  wBoard.position.set(-adOffX, boardH / 2, 0);
  const eBoard = new THREE.Mesh(wBoardGeo, bannerMat);
  eBoard.position.set(adOffX, boardH / 2, 0);
  const sCurb = new THREE.Mesh(sCurbGeo, clubPrimaryMat);
  sCurb.position.set(0, 0.12, adOffZ);
  group.add(nBoard, wBoard, eBoard, sCurb);
  disposables.push(nBoardGeo, wBoardGeo, sCurbGeo);

  // 2. Perimeter Steel Ball-Stop Fencing + Club-Branded Windbreak Tarps
  const fencePostMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.72,
  });
  const meshNetMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.9,
    depthWrite: false,
  });
  const fPostGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6);
  const fX = adOffX + 4.8;
  const fZ = adOffZ + 4.8;

  const postSpots: Array<[number, number]> = [];
  for (let x = -fX; x <= fX; x += 9.5) postSpots.push([x, -fZ]);
  for (let z = -fZ + 9.5; z <= fZ - 9.5; z += 9.5) {
    postSpots.push([-fX, z]);
    postSpots.push([fX, z]);
  }
  const fPosts = new THREE.InstancedMesh(fPostGeo, fencePostMat, postSpots.length);
  postSpots.forEach(([px, pz], i) => {
    _m.makeTranslation(px, 2.2, pz);
    fPosts.setMatrixAt(i, _m);
  });
  fPosts.instanceMatrix.needsUpdate = true;
  fPosts.computeBoundingSphere();
  group.add(fPosts);

  const nFenceGeo = new THREE.PlaneGeometry(fX * 2, 4.1);
  const nFence = new THREE.Mesh(nFenceGeo, meshNetMat);
  nFence.position.set(0, 2.2, -fZ);
  const sFenceGeo = new THREE.PlaneGeometry(fZ * 2, 4.1);
  const wFence = new THREE.Mesh(sFenceGeo, meshNetMat);
  wFence.rotation.y = Math.PI / 2;
  wFence.position.set(-fX, 2.2, 0);
  const eFence = new THREE.Mesh(sFenceGeo, meshNetMat);
  eFence.rotation.y = -Math.PI / 2;
  eFence.position.set(fX, 2.2, 0);
  group.add(nFence, wFence, eFence);

  // Club-colored windbreak tarps hugging lower half of fences
  const nTarpGeo = new THREE.BoxGeometry(fX * 2 - 22, 1.95, 0.16);
  const nTarpLeft = new THREE.Mesh(nTarpGeo, bannerMat);
  nTarpLeft.scale.x = 0.42;
  nTarpLeft.position.set(-fX * 0.56, 1.0, -fZ + 0.12);
  const nTarpRight = new THREE.Mesh(nTarpGeo, bannerMat);
  nTarpRight.scale.x = 0.42;
  nTarpRight.position.set(fX * 0.56, 1.0, -fZ + 0.12);
  const wTarpGeo = new THREE.BoxGeometry(0.16, 1.95, fZ * 1.45);
  const wTarp = new THREE.Mesh(wTarpGeo, clubPrimaryMat);
  wTarp.position.set(-fX + 0.12, 1.0, 0);
  const eTarp = new THREE.Mesh(wTarpGeo, clubPrimaryMat);
  eTarp.position.set(fX - 0.12, 1.0, 0);
  group.add(nTarpLeft, nTarpRight, wTarp, eTarp);
  disposables.push(fencePostMat, meshNetMat, fPostGeo, nFenceGeo, sFenceGeo, nTarpGeo, wTarpGeo);

  // 3. Modern Composite Clubhouse / CT Pavilion (North Center, 12 distinct architectural parts!)
  const clubGroup = new THREE.Group();
  clubGroup.position.set(0, 0, -fZ - 8.5);
  const concMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.06 });
  const darkConcMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.25 });
  const glassFacadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    opacity: 0.72,
    transparent: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78, metalness: 0.02 });

  const plinthGeo = new THREE.BoxGeometry(36, 0.9, 11.5);
  const plinth = new THREE.Mesh(plinthGeo, darkConcMat);
  plinth.position.set(0, 0.45, 0);
  plinth.receiveShadow = true;

  const mainWallGeo = new THREE.BoxGeometry(33, 6.2, 8.6);
  const mainWall = new THREE.Mesh(mainWallGeo, concMat);
  mainWall.position.set(0, 4.0, -0.6);
  mainWall.castShadow = true;

  const glassGeo = new THREE.BoxGeometry(27, 4.2, 0.35);
  const glass = new THREE.Mesh(glassGeo, glassFacadeMat);
  glass.position.set(0, 3.6, 3.72);

  // Warm interior lobby backlight behind glass facade (glows softly at night!)
  const lobbyGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffecd2,
    emissive: 0xffc978,
    emissiveIntensity: 0.32,
    roughness: 0.5,
  });
  const lobbyGlowGeo = new THREE.BoxGeometry(25.6, 3.4, 0.16);
  const lobbyGlow = new THREE.Mesh(lobbyGlowGeo, lobbyGlowMat);
  lobbyGlow.position.set(0, 3.4, 3.48);

  // Cantilever roof deck + club-colored fascia trim & secondary stripe
  const roofGeo = new THREE.BoxGeometry(39, 0.65, 13.0);
  const roof = new THREE.Mesh(roofGeo, darkConcMat);
  roof.position.set(0, 7.55, 0.6);
  roof.castShadow = true;

  const fasciaGeo = new THREE.BoxGeometry(39.4, 0.92, 0.45);
  const fascia = new THREE.Mesh(fasciaGeo, clubPrimaryMat);
  fascia.position.set(0, 7.62, 7.05);

  const stripeGeo = new THREE.BoxGeometry(33.4, 0.42, 0.35);
  const stripe = new THREE.Mesh(stripeGeo, clubSecondaryMat);
  stripe.position.set(0, 6.0, 3.8);

  const pillarGeo = new THREE.BoxGeometry(0.95, 7.1, 0.95);
  [-15.8, -8.5, 8.5, 15.8].forEach((px) => {
    const pil = new THREE.Mesh(pillarGeo, clubPrimaryMat);
    pil.position.set(px, 3.9, 5.2);
    clubGroup.add(pil);
  });

  // Warm timber slat louvers flanking the glass lobby
  const louverGeo = new THREE.BoxGeometry(0.35, 5.6, 0.7);
  for (let i = -3; i <= 3; i++) {
    const lvL = new THREE.Mesh(louverGeo, woodMat);
    lvL.position.set(-13.8 + i * 0.55, 3.7, 3.95);
    const lvR = new THREE.Mesh(louverGeo, woodMat);
    lvR.position.set(13.8 + i * 0.55, 3.7, 3.95);
    clubGroup.add(lvL, lvR);
  }

  // Rooftop illuminated CT club signage panel
  const signFrameGeo = new THREE.BoxGeometry(14.8, 2.7, 0.55);
  const signFrame = new THREE.Mesh(signFrameGeo, darkConcMat);
  signFrame.position.set(0, 9.4, 5.6);
  const signFaceGeo = new THREE.PlaneGeometry(14.0, 2.2);
  const signFace = new THREE.Mesh(signFaceGeo, signMat);
  signFace.position.set(0, 9.4, 5.9);

  // Side steel balcony railings & rooftop HVAC block
  const hvacGeo = new THREE.BoxGeometry(4.6, 1.4, 2.8);
  const hvac = new THREE.Mesh(hvacGeo, darkConcMat);
  hvac.position.set(-9.5, 8.55, -1.6);

  clubGroup.add(plinth, mainWall, lobbyGlow, glass, roof, fascia, stripe, signFrame, signFace, hvac);
  group.add(clubGroup);

  // Parked Team Bus ("Ônibus do Clube") in the North-East CT courtyard
  const busGroup = new THREE.Group();
  busGroup.position.set(27.5, 0, -fZ - 14.2);
  busGroup.rotation.y = -0.32;
  const busGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.72 });
  const busTireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.08 });
  const busBodyGeo = new THREE.BoxGeometry(11.4, 2.95, 2.65);
  const busBody = new THREE.Mesh(busBodyGeo, clubPrimaryMat);
  busBody.position.y = 1.92;
  busBody.castShadow = true;
  const busStripeGeo = new THREE.BoxGeometry(11.48, 0.42, 2.7);
  const busStripe = new THREE.Mesh(busStripeGeo, clubSecondaryMat);
  busStripe.position.y = 1.25;
  const busWinGeo = new THREE.BoxGeometry(10.6, 1.15, 2.72);
  const busWin = new THREE.Mesh(busWinGeo, busGlassMat);
  busWin.position.set(0.2, 2.38, 0);
  const busWindshieldGeo = new THREE.BoxGeometry(0.18, 1.75, 2.42);
  const busWindshield = new THREE.Mesh(busWindshieldGeo, busGlassMat);
  busWindshield.position.set(-5.68, 2.15, 0);
  const busWheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14);
  busWheelGeo.rotateX(Math.PI / 2);
  [-3.8, 2.6, 4.1].forEach((wx) => {
    const wL = new THREE.Mesh(busWheelGeo, busTireMat);
    wL.position.set(wx, 0.48, 1.24);
    const wR = new THREE.Mesh(busWheelGeo, busTireMat);
    wR.position.set(wx, 0.48, -1.24);
    busGroup.add(wL, wR);
  });
  busGroup.add(busBody, busStripe, busWin, busWindshield);
  group.add(busGroup);

  disposables.push(
    concMat,
    darkConcMat,
    glassFacadeMat,
    lobbyGlowMat,
    lobbyGlowGeo,
    woodMat,
    plinthGeo,
    mainWallGeo,
    glassGeo,
    roofGeo,
    fasciaGeo,
    stripeGeo,
    pillarGeo,
    louverGeo,
    signFrameGeo,
    signFaceGeo,
    hvacGeo,
    busGlassMat,
    busTireMat,
    busBodyGeo,
    busStripeGeo,
    busWinGeo,
    busWindshieldGeo,
    busWheelGeo
  );

  // 4. Compact Academy / Staff Bleacher Stand on North-West side + Small Club Crowd
  const standGroup = new THREE.Group();
  standGroup.position.set(-34, 0, -fZ - 6.0);
  const tierGeo = new THREE.BoxGeometry(24, 0.72, 1.35);
  for (let t = 0; t < 4; t++) {
    const m = new THREE.Mesh(tierGeo, t === 1 || t === 3 ? clubPrimaryMat : concMat);
    m.position.set(0, 0.45 + t * 0.72, -t * 1.35);
    m.receiveShadow = true;
    standGroup.add(m);
  }
  const sRoofGeo = new THREE.BoxGeometry(25, 0.35, 6.2);
  const sRoof = new THREE.Mesh(sRoofGeo, darkConcMat);
  sRoof.position.set(0, 5.55, -2.4);
  sRoof.rotation.x = 0.1;
  standGroup.add(sRoof);
  const sColGeo = new THREE.BoxGeometry(0.28, 5.35, 0.28);
  [-11.5, 0, 11.5].forEach((sx) => {
    const c = new THREE.Mesh(sColGeo, clubPrimaryMat);
    c.position.set(sx, 2.68, -4.9);
    standGroup.add(c);
  });
  group.add(standGroup);
  disposables.push(tierGeo, sRoofGeo, sColGeo);

  // Mirror smaller stand on North-East side for balanced broadcast framing
  const standEast = standGroup.clone();
  standEast.position.set(34, 0, -fZ - 6.0);
  group.add(standEast);

  // Modest club supporters in both North CT bleachers (50% Home West stand / 50% Away East stand)
  interface CtFanSeed {
    x: number;
    y: number;
    z: number;
    s: number;
    phase: number;
    skinCol: number;
    hairCol: number;
    pantsCol: number;
    sector: 'HOME' | 'AWAY';
  }
  const rawCtCrowd: CtFanSeed[] = [];
  const skinPalette = [0xf0c29e, 0xd89d72, 0xb57548, 0x734224, 0xe8ba96, 0x8d5534];
  const hairPalette = [0x121114, 0x261a14, 0x4b2f1f, 0x6e4b30, 0x8c5a32, 0x9ca3af];
  const ctPantsPalette = [0x1e3a5f, 0x1e293b, 0x111827, 0x334155];
  [-34, 34].forEach((cx) => {
    const sector: 'HOME' | 'AWAY' = cx < 0 ? 'HOME' : 'AWAY';
    for (let t = 0; t < 4; t++) {
      for (let i = 0; i < 16; i++) {
        if ((i + t) % 5 === 0) continue; // airy casual seating
        const idx = rawCtCrowd.length;
        rawCtCrowd.push({
          x: cx - 10.6 + (21.2 * i) / 15 + (Math.random() - 0.5) * 0.25,
          y: 0.81 + t * 0.72,
          z: -fZ - 6.0 - t * 1.35,
          s: 0.94 + Math.random() * 0.10,
          phase: Math.random() * Math.PI * 2,
          skinCol: skinPalette[Math.floor(Math.random() * skinPalette.length)],
          hairCol: hairPalette[idx % hairPalette.length],
          pantsCol: ctPantsPalette[idx % ctPantsPalette.length],
          sector,
        });
      }
    }
  });
  const ctHome = rawCtCrowd.filter((f) => f.sector === 'HOME');
  const ctAway = rawCtCrowd.filter((f) => f.sector === 'AWAY');
  const detShuffleCt = <T,>(arr: T[], seedInit: number) => {
    let s = seedInit;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  detShuffleCt(ctHome, 5150);
  detShuffleCt(ctAway, 5051);
  const smallCrowdSeeds: CtFanSeed[] = [];
  for (let i = 0; i < Math.min(ctHome.length, ctAway.length); i++) {
    smallCrowdSeeds.push(ctHome[i], ctAway[i]);
  }
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: ctx.specJerseyTex });
  const lowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const headMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const armsMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: ctx.specJerseyTex });
  ctx.attachCrowdShader(bodyMat, 'BODY');
  ctx.attachCrowdShader(lowerMat, 'LOWER');
  ctx.attachCrowdShader(headMat, 'HEAD');
  ctx.attachCrowdShader(armsMat, 'ARMS');

  const scBodyGeo = ctx.specBodyGeo.clone();
  const scLowerGeo = ctx.specLowerGeo.clone();
  const scHeadGeo = ctx.specHeadGeo.clone();
  const scArmsGeo = ctx.specArmsGeo.clone();
  const animArr = new Float32Array(smallCrowdSeeds.length * 3);
  const scHairArr = new Float32Array(smallCrowdSeeds.length * 3);
  const scArmSkinArr = new Float32Array(smallCrowdSeeds.length * 3);
  smallCrowdSeeds.forEach((sc, i) => {
    animArr[i * 3] = sc.phase;
    animArr[i * 3 + 1] = sc.x * 0.1;
    animArr[i * 3 + 2] = 0.55;
    _col.setHex(sc.hairCol);
    scHairArr[i * 3] = _col.r;
    scHairArr[i * 3 + 1] = _col.g;
    scHairArr[i * 3 + 2] = _col.b;
    _col.setHex(sc.skinCol);
    scArmSkinArr[i * 3] = _col.r;
    scArmSkinArr[i * 3 + 1] = _col.g;
    scArmSkinArr[i * 3 + 2] = _col.b;
  });
  const animAttr = new THREE.InstancedBufferAttribute(animArr, 3);
  scBodyGeo.setAttribute('aCrowdAnim', animAttr);
  scLowerGeo.setAttribute('aCrowdAnim', animAttr);
  scHeadGeo.setAttribute('aCrowdAnim', animAttr);
  scArmsGeo.setAttribute('aCrowdAnim', animAttr);
  scHeadGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(scHairArr, 3));
  scArmsGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(scArmSkinArr, 3));

  const cBodyMesh = new THREE.InstancedMesh(scBodyGeo, bodyMat, smallCrowdSeeds.length);
  const cLowerMesh = new THREE.InstancedMesh(scLowerGeo, lowerMat, smallCrowdSeeds.length);
  const cHeadMesh = new THREE.InstancedMesh(scHeadGeo, headMat, smallCrowdSeeds.length);
  const cArmsMesh = new THREE.InstancedMesh(scArmsGeo, armsMat, smallCrowdSeeds.length);
  smallCrowdSeeds.forEach((sc, i) => {
    _p.set(sc.x, sc.y, sc.z);
    _e.set(0, (Math.random() - 0.5) * 0.14, 0);
    _q.setFromEuler(_e);
    _sc.set(sc.s, sc.s, sc.s);
    _m.compose(_p, _q, _sc);
    cBodyMesh.setMatrixAt(i, _m);
    cLowerMesh.setMatrixAt(i, _m);
    cHeadMesh.setMatrixAt(i, _m);
    cArmsMesh.setMatrixAt(i, _m);
    _col.setHex(sc.pantsCol);
    cLowerMesh.setColorAt(i, _col);
    _col.setHex(sc.skinCol);
    cHeadMesh.setColorAt(i, _col);
  });
  [cBodyMesh, cLowerMesh, cHeadMesh, cArmsMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  disposables.push(scBodyGeo, scLowerGeo, scHeadGeo, scArmsGeo, bodyMat, lowerMat, headMat, armsMat);

  // 5. Auxiliary Training Half-Pitch with Mini Goals & Agility Cones (visible West & East!)
  const auxGeo = new THREE.PlaneGeometry(24, 34);
  const auxMat = new THREE.MeshStandardMaterial({ color: 0x3b6e22, roughness: 0.92 });
  const auxLineMat = new THREE.MeshBasicMaterial({ color: 0xeef3e9, opacity: 0.72, transparent: true });
  const auxPitch = new THREE.Mesh(auxGeo, auxMat);
  auxPitch.rotation.x = -Math.PI / 2;
  auxPitch.position.set(-fX - 20, -0.06, -12);
  const auxLineGeo = new THREE.EdgesGeometry(auxGeo);
  const auxLines = new THREE.LineSegments(auxLineGeo, auxLineMat);
  auxLines.rotation.x = -Math.PI / 2;
  auxLines.position.set(-fX - 20, -0.04, -12);
  group.add(auxPitch, auxLines);

  // Mini aluminum training goals + orange cones
  const miniPostGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6);
  const miniBarGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6);
  miniBarGeo.rotateZ(Math.PI / 2);
  const miniPostMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.75 });
  const miniGoal = new THREE.Group();
  miniGoal.position.set(-fX - 20, 0, -26);
  const mp1 = new THREE.Mesh(miniPostGeo, miniPostMat);
  mp1.position.set(-1.6, 0.75, 0);
  const mp2 = new THREE.Mesh(miniPostGeo, miniPostMat);
  mp2.position.set(1.6, 0.75, 0);
  const mb = new THREE.Mesh(miniBarGeo, miniPostMat);
  mb.position.set(0, 1.5, 0);
  miniGoal.add(mp1, mp2, mb);
  group.add(miniGoal);

  const coneGeo = new THREE.ConeGeometry(0.22, 0.42, 7);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const coneMesh = new THREE.InstancedMesh(coneGeo, coneMat, 14);
  for (let i = 0; i < 14; i++) {
    const col = i < 7 ? 0 : 1;
    const row = i % 7;
    _m.makeTranslation(-fX - 24 + col * 8, 0.21, -21 + row * 2.8);
    coneMesh.setMatrixAt(i, _m);
  }
  coneMesh.instanceMatrix.needsUpdate = true;
  coneMesh.computeBoundingSphere();
  group.add(coneMesh);

  // Authentic CT training gear: 4-man free-kick mannequin wall, agility poles, flat ladder & ball rack
  const dummyMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.52, metalness: 0.08 });
  const dummyBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const dummyTorsoGeo = new THREE.BoxGeometry(0.46, 0.96, 0.2);
  const dummyHeadGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const dummyPoleGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.72, 6);
  const wallGroup = new THREE.Group();
  wallGroup.position.set(-fX - 18.5, 0, -14.5);
  wallGroup.rotation.y = 0.22;
  for (let d = 0; d < 4; d++) {
    const ox = -1.1 + d * 0.74;
    const leg = new THREE.Mesh(dummyPoleGeo, dummyBaseMat);
    leg.position.set(ox, 0.36, 0);
    const torsoD = new THREE.Mesh(dummyTorsoGeo, dummyMat);
    torsoD.position.set(ox, 1.18, 0);
    torsoD.castShadow = true;
    const headD = new THREE.Mesh(dummyHeadGeo, dummyMat);
    headD.position.set(ox, 1.82, 0);
    wallGroup.add(leg, torsoD, headD);
  }
  group.add(wallGroup);

  // Vertical slalom agility poles (neon yellow)
  const slalomGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.65, 6);
  const slalomMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const slalomPoles = new THREE.InstancedMesh(slalomGeo, slalomMat, 8);
  for (let i = 0; i < 8; i++) {
    _m.makeTranslation(-fX - 14.5 + (i % 2 === 0 ? -0.6 : 0.6), 0.82, -8 + i * 1.9);
    slalomPoles.setMatrixAt(i, _m);
  }
  slalomPoles.instanceMatrix.needsUpdate = true;
  slalomPoles.computeBoundingSphere();
  group.add(slalomPoles);

  // Flat speed agility ladder + ball cart next to main touchline bench area
  const rungGeo = new THREE.BoxGeometry(0.65, 0.025, 0.06);
  const ladderRungs = new THREE.InstancedMesh(rungGeo, slalomMat, 8);
  for (let i = 0; i < 8; i++) {
    _m.makeTranslation(-fX - 27, 0.02, -6 + i * 0.52);
    ladderRungs.setMatrixAt(i, _m);
  }
  ladderRungs.instanceMatrix.needsUpdate = true;
  ladderRungs.computeBoundingSphere();
  group.add(ladderRungs);

  const rackGeo = new THREE.BoxGeometry(1.15, 0.72, 0.75);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65, wireframe: true });
  const rackMesh = new THREE.Mesh(rackGeo, rackMat);
  rackMesh.position.set(-fX - 1.8, 0.38, -14);
  const ctBallGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const ctBallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const ctBalls = new THREE.InstancedMesh(ctBallGeo, ctBallMat, 6);
  for (let i = 0; i < 6; i++) {
    _m.makeTranslation(
      -fX - 2.1 + (i % 3) * 0.28,
      i < 3 ? 0.25 : 0.5,
      -14.15 + Math.floor(i / 3) * 0.28
    );
    ctBalls.setMatrixAt(i, _m);
  }
  ctBalls.instanceMatrix.needsUpdate = true;
  group.add(rackMesh, ctBalls);

  disposables.push(
    auxGeo,
    auxMat,
    auxLineGeo,
    auxLineMat,
    miniPostGeo,
    miniBarGeo,
    miniPostMat,
    coneGeo,
    coneMat,
    dummyMat,
    dummyBaseMat,
    dummyTorsoGeo,
    dummyHeadGeo,
    dummyPoleGeo,
    slalomGeo,
    slalomMat,
    rungGeo,
    rackGeo,
    rackMat,
    ctBallGeo,
    ctBallMat
  );

  // 6. Modest Slim Training Floodlight Poles (6 poles around perimeter)
  const poleGeo = new THREE.CylinderGeometry(0.24, 0.42, 22, 8);
  const headGeo = new THREE.BoxGeometry(4.2, 1.35, 0.65);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.8 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffebc0,
    emissiveIntensity: 1.15,
    roughness: 0.22,
  });
  const ctBeamGeo = new THREE.ConeGeometry(11, 30, 16, 1, true);
  ctBeamGeo.translate(0, -15, 0);

  const poleCoords: Array<[number, number]> = [
    [-fX - 3, -fZ - 2],
    [0, -fZ - 16],
    [fX + 3, -fZ - 2],
    [-fX - 3, fZ - 8],
    [fX + 3, fZ - 8],
  ];
  const ctFlares: THREE.Sprite[] = [];
  poleCoords.forEach(([px, pz]) => {
    const tg = new THREE.Group();
    tg.position.set(px, 0, pz);
    const p = new THREE.Mesh(poleGeo, poleMat);
    p.position.y = 11;
    const h = new THREE.Mesh(headGeo, bulbMat);
    h.position.y = 22.2;
    h.lookAt(0, 0, 0);
    const fl = new THREE.Sprite(flareMat);
    fl.position.set(0, 22.2, 0);
    fl.scale.set(5.5, 5.5, 1);
    ctFlares.push(fl);
    const bm = new THREE.Mesh(ctBeamGeo, beamMat);
    bm.position.set(0, 20.5, 0);
    const dir = new THREE.Vector3(-px * 0.55, -20.5, -pz * 0.55).normalize();
    bm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    tg.add(p, h, fl, bm);
    group.add(tg);
  });
  disposables.push(poleGeo, headGeo, poleMat, bulbMat, ctBeamGeo);

  // 7. Dense Natural Forest / Tree Groves ringing the CT meadow (composite trunks + crowns)
  let tSeed = 91827;
  const tRand = () => {
    tSeed = (tSeed * 16807) % 2147483647;
    return (tSeed - 1) / 2147483646;
  };
  const treeSpots: Array<[number, number, number]> = [];
  for (let i = 0; i < 230; i++) {
    const ang = tRand() * Math.PI * 2;
    const dist = 68 + tRand() * 145;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    // Keep main pitch, clubhouse & auxiliary field clear
    if (tx > -92 && tx < 74 && tz > -68 && tz < 46) continue;
    // Keep South broadcast camera sightline open
    if (Math.abs(tx) < 52 && tz >= 34 && tz < 92) continue;
    // Keep North team-bus parking plaza clear
    if (Math.abs(tx) < 24 && tz <= -90 && tz >= -188) continue;
    treeSpots.push([tx, tz, 0.9 + tRand() * 0.85]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x422d1e, roughness: 0.94 });
  const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeSpots.length);
  const crownsUpper = new THREE.InstancedMesh(crownGeo, crownMat, treeSpots.length);
  const foliagePalette = [0x26542c, 0x2f6830, 0x1e4724, 0x3f7a38, 0x2c5c2e, 0x4b7f37];
  treeSpots.forEach(([tx, tz, sc], i) => {
    _e.set(0, tRand() * Math.PI * 2, 0);
    _q.setFromEuler(_e);
    _p.set(tx, 1.4 * sc - 0.1, tz);
    _sc.set(sc, sc, sc);
    _m.compose(_p, _q, _sc);
    trunks.setMatrixAt(i, _m);

    _p.set(tx, 3.9 * sc - 0.1, tz);
    _sc.set(sc * (0.9 + tRand() * 0.3), sc * (0.85 + tRand() * 0.35), sc * (0.9 + tRand() * 0.3));
    _m.compose(_p, _q, _sc);
    crowns.setMatrixAt(i, _m);
    _col.setHex(foliagePalette[i % foliagePalette.length]);
    crowns.setColorAt(i, _col);

    // Offset second organic crown lobe for fuller silhouettes
    _p.set(tx + (tRand() - 0.5) * 1.15 * sc, 5.45 * sc - 0.1, tz + (tRand() - 0.5) * 1.15 * sc);
    _sc.set(sc * 0.68, sc * 0.66, sc * 0.68);
    _m.compose(_p, _q, _sc);
    crownsUpper.setMatrixAt(i, _m);
    _col.setHex(foliagePalette[(i + 2) % foliagePalette.length]);
    crownsUpper.setColorAt(i, _col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  crownsUpper.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  if (crownsUpper.instanceColor) crownsUpper.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  crownsUpper.computeBoundingSphere();
  group.add(trunks, crowns, crownsUpper);

  // Rolling distant countryside horizon hills ringing the CT parkland
  const hillGeo = new THREE.SphereGeometry(42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x264b1d, roughness: 0.96, metalness: 0.0 });
  const hillMesh = new THREE.InstancedMesh(hillGeo, hillMat, 14);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const dist = 245 + (i % 3) * 18;
    const hx = Math.cos(a) * dist;
    const hz = Math.sin(a) * dist;
    _p.set(hx, -2.5, hz);
    _e.set(0, a, 0);
    _q.setFromEuler(_e);
    _sc.set(1.4 + (i % 2) * 0.45, 0.32 + (i % 3) * 0.1, 1.0);
    _m.compose(_p, _q, _sc);
    hillMesh.setMatrixAt(i, _m);
  }
  hillMesh.instanceMatrix.needsUpdate = true;
  hillMesh.computeBoundingSphere();
  group.add(hillMesh);

  disposables.push(trunkGeo, trunkMat, crownGeo, crownMat, hillGeo, hillMat);

  // 8. Small Training Field Scoreboard Clock next to North-East corner
  const scoreBoardGeo = new THREE.BoxGeometry(8.2, 3.2, 0.55);
  const scoreFaceGeo = new THREE.PlaneGeometry(7.6, 2.75);
  const sbMat = new THREE.MeshBasicMaterial({ map: ctx.jumboTex });
  const sbGroup = new THREE.Group();
  sbGroup.position.set(adOffX - 4, 5.2, -fZ + 0.5);
  sbGroup.rotation.y = -0.25;
  const sbFrame = new THREE.Mesh(scoreBoardGeo, darkConcMat);
  const sbFace = new THREE.Mesh(scoreFaceGeo, sbMat);
  sbFace.position.set(0, 0, 0.3);
  sbGroup.add(sbFrame, sbFace);
  group.add(sbGroup);
  disposables.push(scoreBoardGeo, scoreFaceGeo, sbMat);

  // Dynamic club branding hook
  const setTeamColors = (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary = '#FFFFFF',
    homeShort = 'CT',
    awaySecondary = '#FFFFFF'
  ) => {
    clubPrimaryMat.color.set(homePrimary);
    clubSecondaryMat.color.set(homeSecondary);
    drawTrainingBannerCanvas(
      bannerCanvas,
      homePrimary,
      homeSecondary,
      homeShort,
      `CT • ${homeShort}   |   CENTRO DE TREINAMENTO`
    );
    bannerTex.needsUpdate = true;

    drawTrainingBannerCanvas(
      signCanvas,
      homePrimary,
      homeSecondary,
      homeShort,
      `CT ${homeShort}`
    );
    signTex.needsUpdate = true;

    const hCol = new THREE.Color(homePrimary);
    const hSecCol = new THREE.Color(homeSecondary);
    const aCol = new THREE.Color(awayPrimary);
    const aSecCol = new THREE.Color(awaySecondary);
    smallCrowdSeeds.forEach((sc, i) => {
      const r = ((i * 73) % 100) / 100;
      const primary = sc.sector === 'HOME' ? hCol : aCol;
      const secondary = sc.sector === 'HOME' ? hSecCol : aSecCol;
      _col.copy(r < 0.78 ? primary : secondary);
      cBodyMesh.setColorAt(i, _col);
      cArmsMesh.setColorAt(i, _col);
    });
    if (cBodyMesh.instanceColor) cBodyMesh.instanceColor.needsUpdate = true;
    if (cArmsMesh.instanceColor) cArmsMesh.instanceColor.needsUpdate = true;
  };
  setTeamColors('#DC2626', '#1D4ED8', '#FFFFFF', 'CLB', '#FFFFFF');

  return {
    group,
    setTeamColors,
    setQuality(quality) {
      const ratio = quality === 'ULTRA' ? 0.75 : quality === 'HIGH' ? 0.55 : quality === 'MEDIUM' ? 0.35 : 0.18;
      trunks.count = Math.max(32, Math.round(treeSpots.length * ratio));
      crowns.count = trunks.count;
      crownsUpper.count = quality === 'LOW' ? 0 : trunks.count;
      const cCount = Math.max(24, Math.round(smallCrowdSeeds.length * ratio));
      cBodyMesh.count = cCount;
      cLowerMesh.count = cCount;
      cHeadMesh.count = cCount;
      cArmsMesh.count = cCount;
      cArmsMesh.visible = quality !== 'LOW';
    },
    applyAtmosphere(timeOfDay, weather) {
      const isDay = timeOfDay === 'DAY';
      const isSunset = timeOfDay === 'SUNSET';
      const isRain = weather === 'RAIN';
      const isSnow = weather === 'SNOW';
      bulbMat.emissiveIntensity = isDay ? (isRain || isSnow ? 1.15 : 0.14) : isSunset ? 2.15 : 2.85;
      signMat.emissiveIntensity = isDay ? 0.08 : isSunset ? 0.42 : 0.54;
      lobbyGlowMat.emissiveIntensity = isDay ? 0.06 : isSunset ? 0.92 : 1.25;
      hillMat.color.setHex(
        isSnow ? (isSunset ? 0xdfc8c8 : 0xcad6cd) : isDay ? 0x264b1d : isSunset ? 0x2c361a : 0x132613
      );
      ctx.outerMat.color.setHex(
        isSnow ? (isSunset ? 0xebd6d0 : 0xd9e8de) : isRain ? 0xc2d1c4 : isDay ? 0xffffff : isSunset ? 0xf2d2b8 : 0xb2c2b6
      );
      ctx.outerMat.roughness = isRain ? 0.52 : 0.94;
      ctFlares.forEach((f) => {
        f.scale.setScalar(isDay ? (isRain ? 4.5 : 0.01) : isSunset ? 8.2 : 10.5);
      });
    },
    update(_dt, elapsed, goalBoost) {
      ctx.crowdShaderUniforms.uCrowdTime.value = elapsed;
      ctx.crowdShaderUniforms.uExcitement.value = THREE.MathUtils.clamp(goalBoost, 0, 1);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                  2. MEGA ESTÁDIO (ENCLOSED PACKED ARENA)                   */
/* -------------------------------------------------------------------------- */

/**
 * Colossal 4-sided enclosed cathedral bowl with 3 steep seating tiers, 4 rounded
 * closed corner bowls, dual 360° glowing LED ribbons, overarching steel space-frame
 * roof halo with continuous LED lighting ring, hanging jumbotrons, outer fortress shell,
 * and an ultra-dense packed crowd on all four sides.
 *
 * Broadcast camera safety: the South bowl inner face starts at z = +62, cleanly behind
 * BROADCAST (z=39.5..53) and ELEVATED (z=46..59) cameras so sightlines stay 100% open.
 */
export function buildMegaArena(ctx: VenueBuildContext): VenueHooks {
  const { adOffX, adOffZ, flashTex } = ctx;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _sc = new THREE.Vector3(1, 1, 1);
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // Dark sleek stadium concrete floor (city excluded so GPU focuses on the giant enclosed bowl!)
  ctx.outerMat.map = null;
  ctx.outerMat.color.setHex(0x131922);
  ctx.outerMat.roughness = 0.88;
  ctx.outerMat.metalness = 0.08;
  ctx.outerMat.needsUpdate = true;

  // Seat textures with molded rows + yellow safety aisle steps
  const megaSeatTex = ctx.standSeatTex.clone();
  megaSeatTex.repeat.set(10, 1);
  megaSeatTex.needsUpdate = true;

  // Materials with strong architectural contrast
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x151e29, roughness: 0.86, metalness: 0.12 });
  const facadeMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.42, metalness: 0.58 });
  const seatBaseMat = new THREE.MeshStandardMaterial({
    color: 0x143356,
    map: megaSeatTex,
    roughness: 0.72,
    metalness: 0.06,
  });
  const seatAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd9a11e,
    map: megaSeatTex,
    roughness: 0.58,
    metalness: 0.12,
  });
  const clubBannerMat = new THREE.MeshStandardMaterial({
    color: 0xf5c400,
    roughness: 0.52,
    metalness: 0.1,
  });
  const railMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.78,
  });
  const skyboxGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffc66e,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.45,
  });
  const vomitoryMat = new THREE.MeshStandardMaterial({ color: 0x05080d, roughness: 0.96 });
  const roofShellMat = new THREE.MeshStandardMaterial({ color: 0x1f2b3a, roughness: 0.3, metalness: 0.78 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x73869c, roughness: 0.25, metalness: 0.88 });
  const ledLowerMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });
  const ledUpperMat = new THREE.MeshStandardMaterial({
    color: 0xf5b700,
    emissive: 0xf5b700,
    emissiveIntensity: 0.58,
    roughness: 0.28,
  });
  const haloLedMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: 0xffeec8,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const haloBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d4,
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(
    megaSeatTex,
    concreteMat,
    facadeMat,
    seatBaseMat,
    seatAccentMat,
    clubBannerMat,
    railMetalMat,
    skyboxGlassMat,
    vomitoryMat,
    roofShellMat,
    trussMat,
    ledLowerMat,
    ledUpperMat,
    haloLedMat,
    haloBeamMat
  );

  // Bowl geometry anchors (South pushed back cleanly behind broadcast cameras!)
  const northZ = -adOffZ - 3.0;  // -39.5
  const southZ = 62.0;           // +62.0 (keeps BROADCAST & ELEVATED inside the bowl!)
  const westX = -adOffX - 3.0;   // -58.2
  const eastX = adOffX + 3.0;    // +58.2
  const bowlDepth = 29.0;        // 3 steep tiers + back concourse wall
  const roofY = 30.8;

  const haloBeams: THREE.Mesh[] = [];

  const buildMegaStand = (length: number, x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;

    // Front concrete apron wall + team-colored fascia banner + metal safety railing
    const frontWallGeo = new THREE.BoxGeometry(length, 1.0, 0.45);
    const frontWall = new THREE.Mesh(frontWallGeo, concreteMat);
    frontWall.position.set(0, 0.5, 0.95);
    const bannerGeo = new THREE.BoxGeometry(length - 2, 0.52, 0.14);
    const frontBanner = new THREE.Mesh(bannerGeo, clubBannerMat);
    frontBanner.position.set(0, 0.55, 1.2);
    const railGeo = new THREE.BoxGeometry(length, 0.08, 0.08);
    const rail = new THREE.Mesh(railGeo, railMetalMat);
    rail.position.set(0, 1.28, 0.95);
    sg.add(frontWall, frontBanner, rail);
    disposables.push(frontWallGeo, bannerGeo, railGeo);

    // Lower bowl (6 tiers)
    for (let t = 0; t < 6; t++) {
      const g = new THREE.BoxGeometry(length, 1.15, 1.55);
      const m = new THREE.Mesh(g, t === 3 ? seatAccentMat : seatBaseMat);
      m.position.set(0, 1.1 + t * 1.15, -t * 1.55);
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    }

    // Concourse entry vomitory portals in lower bowl
    const vomGeo = new THREE.BoxGeometry(3.2, 2.2, 0.85);
    const vomCount = length > 110 ? 4 : 3;
    for (let v = 0; v < vomCount; v++) {
      const vx = -length * 0.34 + (length * 0.68 * v) / Math.max(1, vomCount - 1);
      const vom = new THREE.Mesh(vomGeo, vomitoryMat);
      vom.position.set(vx, 4.4, -3.5);
      sg.add(vom);
    }
    disposables.push(vomGeo);

    // Lower 360° LED Ribbon
    const r1Geo = new THREE.BoxGeometry(length, 0.92, 0.5);
    const r1 = new THREE.Mesh(r1Geo, ledLowerMat);
    r1.position.set(0, 8.2, -9.2);
    sg.add(r1);
    disposables.push(r1Geo);

    // Middle club tier (6 tiers)
    for (let t = 0; t < 6; t++) {
      const g = new THREE.BoxGeometry(length, 1.28, 1.62);
      const m = new THREE.Mesh(g, t % 2 === 0 ? seatBaseMat : concreteMat);
      m.position.set(0, 9.2 + t * 1.28, -10.0 - t * 1.62);
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    }

    // Illuminated VIP Skybox ("Camarotes") mezzanine glass gallery below upper LED
    const skyGlassGeo = new THREE.BoxGeometry(length * 0.86, 1.65, 0.42);
    const skyGlass = new THREE.Mesh(skyGlassGeo, skyboxGlassMat);
    skyGlass.position.set(0, 16.0, -18.7);
    sg.add(skyGlass);
    const mullionGeo = new THREE.BoxGeometry(0.32, 1.75, 0.55);
    const mCount = Math.max(8, Math.round(length / 9));
    for (let mi = 0; mi <= mCount; mi++) {
      const mx = -length * 0.43 + (length * 0.86 * mi) / mCount;
      const mul = new THREE.Mesh(mullionGeo, facadeMat);
      mul.position.set(mx, 16.0, -18.6);
      sg.add(mul);
    }
    disposables.push(skyGlassGeo, mullionGeo);

    // Upper 360° LED Ribbon
    const r2Geo = new THREE.BoxGeometry(length, 0.85, 0.5);
    const r2 = new THREE.Mesh(r2Geo, ledUpperMat);
    r2.position.set(0, 17.2, -19.5);
    sg.add(r2);
    disposables.push(r2Geo);

    // Upper towering steep bowl (7 tiers!)
    for (let t = 0; t < 7; t++) {
      const g = new THREE.BoxGeometry(length, 1.48, 1.52);
      const m = new THREE.Mesh(g, t === 4 ? seatAccentMat : t % 2 === 0 ? seatBaseMat : concreteMat);
      m.position.set(0, 18.2 + t * 1.48, -20.2 - t * 1.52);
      sg.add(m);
      disposables.push(g);
    }

    // Colossal enclosed back fortress wall + exterior metallic ribs
    const wallGeo = new THREE.BoxGeometry(length + 2, 31.8, 1.8);
    const wall = new THREE.Mesh(wallGeo, facadeMat);
    wall.position.set(0, 15.9, -bowlDepth - 1.2);
    sg.add(wall);
    disposables.push(wallGeo);

    // Massive cantilever steel roof deck overhanging seats toward pitch
    const roofGeo = new THREE.BoxGeometry(length + 6, 0.9, 34.5);
    const roof = new THREE.Mesh(roofGeo, roofShellMat);
    roof.position.set(0, roofY, -14.8);
    roof.rotation.x = 0.065;
    sg.add(roof);
    disposables.push(roofGeo);

    // Continuous intense under-roof floodlight halo strip + downward soft light curtain
    const ledGeo = new THREE.BoxGeometry(length - 2, 0.42, 1.2);
    const led = new THREE.Mesh(ledGeo, haloLedMat);
    led.position.set(0, roofY - 1.55, 1.6);
    sg.add(led);
    const beamCurtainGeo = new THREE.PlaneGeometry(length - 6, 13.5);
    const beamCurtain = new THREE.Mesh(beamCurtainGeo, haloBeamMat);
    beamCurtain.position.set(0, roofY - 8.1, 3.8);
    beamCurtain.rotation.x = -0.34;
    sg.add(beamCurtain);
    haloBeams.push(beamCurtain);
    disposables.push(ledGeo, beamCurtainGeo);

    // Steel space-frame radial trusses along roof
    const ribCount = Math.max(6, Math.round(length / 13));
    const ribGeo = new THREE.BoxGeometry(0.85, 2.1, 35.0);
    for (let i = 0; i <= ribCount; i++) {
      const rx = -length / 2 + (length * i) / ribCount;
      const rib = new THREE.Mesh(ribGeo, trussMat);
      rib.position.set(rx, roofY + 1.35, -14.8);
      rib.rotation.x = 0.065;
      sg.add(rib);
    }
    disposables.push(ribGeo);

    group.add(sg);
  };

  const sideSpanZ = southZ - northZ; // ~101.5m
  const sideCenterZ = (northZ + southZ) / 2;
  const endSpanX = eastX - westX;    // ~116.4m

  buildMegaStand(endSpanX + 6, 0, northZ, 0);                 // North (3 tiers)
  buildMegaStand(endSpanX + 6, 0, southZ, Math.PI);           // South (ENCLOSED!)
  buildMegaStand(sideSpanZ + 6, westX, sideCenterZ, Math.PI / 2);  // West (3 tiers)
  buildMegaStand(sideSpanZ + 6, eastX, sideCenterZ, -Math.PI / 2); // East (3 tiers)

  // 4 Closed Towering Corner Bowls sealing all 4 corners tightly!
  const buildClosedCorner = (cx: number, cz: number, rotY: number) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = rotY;
    for (let t = 0; t < 16; t++) {
      const rOut = 6.0 + t * 1.68;
      const tg = new THREE.CylinderGeometry(rOut, rOut, 1.9 + t * 0.11, 14, 1, false, 0, Math.PI / 2);
      const mat =
        t === 4 ? ledLowerMat : t === 10 ? ledUpperMat : t % 2 === 0 ? seatBaseMat : concreteMat;
      const m = new THREE.Mesh(tg, mat);
      m.position.set(0, 1.0 + t * 1.82, 0);
      cg.add(m);
      disposables.push(tg);
    }
    const cRoofGeo = new THREE.CylinderGeometry(33.5, 33.5, 1.0, 16, 1, false, 0, Math.PI / 2);
    const cRoof = new THREE.Mesh(cRoofGeo, roofShellMat);
    cRoof.position.set(0, roofY, 0);
    cg.add(cRoof);
    disposables.push(cRoofGeo);
    group.add(cg);
  };
  buildClosedCorner(westX, northZ, Math.PI);
  buildClosedCorner(eastX, northZ, Math.PI / 2);
  buildClosedCorner(westX, southZ, -Math.PI / 2);
  buildClosedCorner(eastX, southZ, 0);

  // Inner curved roof-edge skylight parapet (gives that unmistakable enclosed stadium look!)
  const ringMat = trussMat;
  const rEdgeGeoX = new THREE.BoxGeometry(endSpanX + 8, 1.2, 1.5);
  const rEdgeGeoZ = new THREE.BoxGeometry(1.5, 1.2, sideSpanZ + 8);
  const rNorth = new THREE.Mesh(rEdgeGeoX, ringMat);
  rNorth.position.set(0, roofY - 0.5, northZ + 2.2);
  const rSouth = new THREE.Mesh(rEdgeGeoX, ringMat);
  rSouth.position.set(0, roofY - 0.5, southZ - 2.2);
  const rWest = new THREE.Mesh(rEdgeGeoZ, ringMat);
  rWest.position.set(westX + 2.2, roofY - 0.5, sideCenterZ);
  const rEast = new THREE.Mesh(rEdgeGeoZ, ringMat);
  rEast.position.set(eastX - 2.2, roofY - 0.5, sideCenterZ);
  group.add(rNorth, rSouth, rWest, rEast);
  disposables.push(rEdgeGeoX, rEdgeGeoZ);

  // Colossal Roof-Hung Jumbotrons (North-West & North-East + Central North suspended screen!)
  const jumboFrameGeo = new THREE.BoxGeometry(19.5, 7.6, 1.2);
  const jumboScreenGeo = new THREE.PlaneGeometry(18.2, 6.6);
  const jumboScreenMat = new THREE.MeshBasicMaterial({ map: ctx.jumboTex });

  const placeJumbo = (x: number, y: number, z: number, rotY: number) => {
    const jg = new THREE.Group();
    jg.position.set(x, y, z);
    jg.rotation.y = rotY;
    const jFrame = new THREE.Mesh(jumboFrameGeo, roofShellMat);
    const jScreen = new THREE.Mesh(jumboScreenGeo, jumboScreenMat);
    jScreen.position.set(0, 0, 0.65);
    jg.add(jFrame, jScreen);
    group.add(jg);
  };
  placeJumbo(-adOffX - 4, 24.5, northZ + 4.5, Math.PI * 0.22);
  placeJumbo(adOffX + 4, 24.5, northZ + 4.5, -Math.PI * 0.22);
  placeJumbo(0, 25.5, northZ + 2.5, 0);
  disposables.push(jumboFrameGeo, jumboScreenGeo, jumboScreenMat);

  // Ultra-Dense Packed 360° Cheering Crowd (all 3 tiers × all 4 sides!)
  interface MegaFan {
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    phase: number;
    skinColor: number;
    hairColor: number;
    pantsColor: number;
    sector: 'HOME' | 'AWAY';
  }
  const rawFans: MegaFan[] = [];
  const headPalette = [0xf0c29e, 0xd89d72, 0xb57548, 0x734224, 0xe8ba96, 0x8d5534];
  const megaHairPalette = [0x121114, 0x261a14, 0x4b2f1f, 0x6e4b30, 0x8c5a32, 0x9ca3af, 0x242730];
  const megaPantsPalette = [0x1e3a5f, 0x1e293b, 0x111827, 0x334155, 0x3f4756, 0x172554];

  const seedStrip = (
    cnt: number,
    rotY: number,
    sectorFn: (x: number) => 'HOME' | 'AWAY',
    posFn: (i: number) => [number, number, number]
  ) => {
    for (let i = 0; i < cnt; i++) {
      if (Math.random() < 0.03) continue; // 97% packed house!
      const [x, y, z] = posFn(i);
      const idx = rawFans.length;
      rawFans.push({
        x,
        y,
        z,
        rotY,
        scale: 0.94 + Math.random() * 0.11,
        phase: Math.random() * Math.PI * 2,
        skinColor: headPalette[Math.floor(Math.random() * headPalette.length)],
        hairColor: megaHairPalette[idx % megaHairPalette.length],
        pantsColor: megaPantsPalette[idx % megaPantsPalette.length],
        sector: sectorFn(x),
      });
    }
  };
  const splitX = (x: number): 'HOME' | 'AWAY' => (x < 0 ? 'HOME' : 'AWAY');

  // North 3 tiers (very dense, straight in broadcast camera!)
  for (let t = 0; t < 6; t++) {
    seedStrip(82, 0, splitX, (i) => [-54 + (108 * i) / 81, 1.675 + t * 1.15, northZ - t * 1.55]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(80, 0, splitX, (i) => [-54 + (108 * i) / 79, 9.84 + t * 1.28, northZ - 10.0 - t * 1.62]);
  }
  for (let t = 0; t < 7; t++) {
    seedStrip(78, 0, splitX, (i) => [-54 + (108 * i) / 77, 18.94 + t * 1.48, northZ - 20.2 - t * 1.52]);
  }

  // West 3 tiers (HOME end wall!)
  for (let t = 0; t < 6; t++) {
    seedStrip(58, Math.PI / 2, () => 'HOME', (i) => [westX - t * 1.55, 1.675 + t * 1.15, northZ + 4 + ((sideSpanZ - 8) * i) / 57]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(54, Math.PI / 2, () => 'HOME', (i) => [westX - 10.0 - t * 1.62, 9.84 + t * 1.28, northZ + 4 + ((sideSpanZ - 8) * i) / 53]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(50, Math.PI / 2, () => 'HOME', (i) => [westX - 20.2 - t * 1.52, 18.94 + t * 1.48, northZ + 4 + ((sideSpanZ - 8) * i) / 49]);
  }

  // East 3 tiers (AWAY end wall!)
  for (let t = 0; t < 6; t++) {
    seedStrip(58, -Math.PI / 2, () => 'AWAY', (i) => [eastX + t * 1.55, 1.675 + t * 1.15, northZ + 4 + ((sideSpanZ - 8) * i) / 57]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(54, -Math.PI / 2, () => 'AWAY', (i) => [eastX + 10.0 + t * 1.62, 9.84 + t * 1.28, northZ + 4 + ((sideSpanZ - 8) * i) / 53]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(50, -Math.PI / 2, () => 'AWAY', (i) => [eastX + 20.2 + t * 1.52, 18.94 + t * 1.48, northZ + 4 + ((sideSpanZ - 8) * i) / 49]);
  }

  // South 2 visible tiers (packed wall visible on goal celebrations, walkouts & behind-goal cameras!)
  for (let t = 0; t < 6; t++) {
    seedStrip(60, Math.PI, splitX, (i) => [-52 + (104 * i) / 59, 1.675 + t * 1.15, southZ + t * 1.55]);
  }
  for (let t = 0; t < 6; t++) {
    seedStrip(56, Math.PI, splitX, (i) => [-52 + (104 * i) / 55, 9.84 + t * 1.28, southZ + 10.0 + t * 1.62]);
  }

  // Balance 50/50 HOME & AWAY and interleave across all 4 walls & 3 tiers so every quality tier stays 50/50
  const homeFans = rawFans.filter((f) => f.sector === 'HOME');
  const awayFans = rawFans.filter((f) => f.sector === 'AWAY');
  const detShuffleMega = <T,>(arr: T[], seedInit: number) => {
    let s = seedInit;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  detShuffleMega(homeFans, 9001);
  detShuffleMega(awayFans, 1009);
  const megaPairs = Math.min(homeFans.length, awayFans.length);
  const fans: MegaFan[] = [];
  for (let i = 0; i < megaPairs; i++) {
    fans.push(homeFans[i], awayFans[i]);
  }

  const mBodyGeo = ctx.specBodyGeo.clone();
  const mLowerGeo = ctx.specLowerGeo.clone();
  const mHeadGeo = ctx.specHeadGeo.clone();
  const mArmsGeo = ctx.specArmsGeo.clone();
  const animArr = new Float32Array(fans.length * 3);
  const mHairArr = new Float32Array(fans.length * 3);
  const mArmSkinArr = new Float32Array(fans.length * 3);
  fans.forEach((f, i) => {
    animArr[i * 3] = f.phase;
    animArr[i * 3 + 1] = Math.atan2(f.z, f.x) * 8.0 + f.x * 0.1;
    animArr[i * 3 + 2] = 0.72 + ((i * 29) % 100) / 140;
    _col.setHex(f.hairColor);
    mHairArr[i * 3] = _col.r;
    mHairArr[i * 3 + 1] = _col.g;
    mHairArr[i * 3 + 2] = _col.b;
    _col.setHex(f.skinColor);
    mArmSkinArr[i * 3] = _col.r;
    mArmSkinArr[i * 3 + 1] = _col.g;
    mArmSkinArr[i * 3 + 2] = _col.b;
  });
  const animAttr = new THREE.InstancedBufferAttribute(animArr, 3);
  mBodyGeo.setAttribute('aCrowdAnim', animAttr);
  mLowerGeo.setAttribute('aCrowdAnim', animAttr);
  mHeadGeo.setAttribute('aCrowdAnim', animAttr);
  mArmsGeo.setAttribute('aCrowdAnim', animAttr);
  mHeadGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(mHairArr, 3));
  mArmsGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(mArmSkinArr, 3));

  const mBodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: ctx.specJerseyTex });
  const mLowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mHeadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mArmsMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: ctx.specJerseyTex });
  ctx.attachCrowdShader(mBodyMat, 'BODY');
  ctx.attachCrowdShader(mLowerMat, 'LOWER');
  ctx.attachCrowdShader(mHeadMat, 'HEAD');
  ctx.attachCrowdShader(mArmsMat, 'ARMS');

  const crowdBody = new THREE.InstancedMesh(mBodyGeo, mBodyMat, fans.length);
  const crowdLower = new THREE.InstancedMesh(mLowerGeo, mLowerMat, fans.length);
  const crowdHead = new THREE.InstancedMesh(mHeadGeo, mHeadMat, fans.length);
  const crowdArms = new THREE.InstancedMesh(mArmsGeo, mArmsMat, fans.length);
  fans.forEach((f, i) => {
    _p.set(f.x, f.y, f.z);
    _e.set(0, f.rotY + (Math.random() - 0.5) * 0.14, 0);
    _q.setFromEuler(_e);
    _sc.set(f.scale, f.scale, f.scale);
    _m.compose(_p, _q, _sc);
    crowdBody.setMatrixAt(i, _m);
    crowdLower.setMatrixAt(i, _m);
    crowdHead.setMatrixAt(i, _m);
    crowdArms.setMatrixAt(i, _m);
    _col.setHex(f.pantsColor);
    crowdLower.setColorAt(i, _col);
    _col.setHex(f.skinColor);
    crowdHead.setColorAt(i, _col);
  });
  [crowdBody, crowdLower, crowdHead, crowdArms].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.frustumCulled = false;
    group.add(m);
  });
  disposables.push(mBodyGeo, mLowerGeo, mHeadGeo, mArmsGeo, mBodyMat, mLowerMat, mHeadMat, mArmsMat);

  // Giant waving bandeirões across all 3 tiers (interleaved 50% Home / 50% Away)!
  type MegaFlagSeed = { x: number; y: number; z: number; rotY: number; phase: number; s: number; sector: 'HOME' | 'AWAY' };
  const rawMegaFlags: MegaFlagSeed[] = [];
  for (let i = 0; i < 20; i++) {
    const tier = i % 3;
    rawMegaFlags.push({
      x: -50 + (100 * i) / 19,
      y: tier === 0 ? 4.95 : tier === 1 ? 13.4 : 24.4,
      z: northZ - (tier === 0 ? 4.2 : tier === 1 ? 14.0 : 24.5),
      rotY: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
      s: 0.95 + Math.random() * 0.4,
      sector: i < 10 ? 'HOME' : 'AWAY',
    });
  }
  for (let i = 0; i < 10; i++) {
    const zPos = northZ + 12 + ((sideSpanZ - 24) * i) / 9;
    rawMegaFlags.push({
      x: westX - (i % 2 === 0 ? 5.5 : 15.0),
      y: i % 2 === 0 ? 4.95 : 13.5,
      z: zPos,
      rotY: Math.PI / 2,
      phase: Math.random() * Math.PI * 2,
      s: 1.0 + Math.random() * 0.35,
      sector: 'HOME',
    });
    rawMegaFlags.push({
      x: eastX + (i % 2 === 0 ? 5.5 : 15.0),
      y: i % 2 === 0 ? 4.95 : 13.5,
      z: zPos,
      rotY: -Math.PI / 2,
      phase: Math.random() * Math.PI * 2,
      s: 1.0 + Math.random() * 0.35,
      sector: 'AWAY',
    });
  }
  const homeMegaFlags = rawMegaFlags.filter((f) => f.sector === 'HOME');
  const awayMegaFlags = rawMegaFlags.filter((f) => f.sector === 'AWAY');
  detShuffleMega(homeMegaFlags, 3141);
  detShuffleMega(awayMegaFlags, 1413);
  const flagSeeds: MegaFlagSeed[] = [];
  for (let i = 0; i < Math.min(homeMegaFlags.length, awayMegaFlags.length); i++) {
    flagSeeds.push(homeMegaFlags[i], awayMegaFlags[i]);
  }

  const gFlagGeo = new THREE.PlaneGeometry(4.6, 3.0, 14, 6);
  gFlagGeo.translate(2.3, 4.4, 0);
  const gPoleGeo = new THREE.CylinderGeometry(0.06, 0.085, 6.0, 6);
  gPoleGeo.translate(0, 3.0, 0);
  const gPhases = new THREE.InstancedBufferAttribute(new Float32Array(flagSeeds.map((f) => f.phase)), 1);
  gFlagGeo.setAttribute('aFlagPhase', gPhases);
  gPoleGeo.setAttribute('aFlagPhase', gPhases);
  const gFlagMat = ctx.buildFlagShaderMat(6.0, true);
  const gPoleMat = ctx.buildFlagShaderMat(6.0, false);
  const gFlagMesh = new THREE.InstancedMesh(gFlagGeo, gFlagMat, flagSeeds.length);
  const gPoleMesh = new THREE.InstancedMesh(gPoleGeo, gPoleMat, flagSeeds.length);
  flagSeeds.forEach((f, i) => {
    _p.set(f.x, f.y, f.z);
    _e.set(0.18, f.rotY, 0);
    _q.setFromEuler(_e);
    _sc.set(f.s, f.s, f.s);
    _m.compose(_p, _q, _sc);
    gFlagMesh.setMatrixAt(i, _m);
    gPoleMesh.setMatrixAt(i, _m);
  });
  [gFlagMesh, gPoleMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.frustumCulled = false;
    group.add(m);
  });
  disposables.push(gFlagGeo, gPoleGeo, gFlagMat, gPoleMat);

  // Camera flashes sparkling around the packed mega bowl
  const flashCount = 240;
  const flashPos = new Float32Array(flashCount * 3);
  for (let i = 0; i < flashCount; i++) {
    const src = fans[Math.floor((i * 17.3) % fans.length)];
    flashPos[i * 3] = src.x;
    flashPos[i * 3 + 1] = src.y + 1.48;
    flashPos[i * 3 + 2] = src.z + (src.z < 0 ? 0.55 : -0.55);
  }
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  const flashMat = new THREE.PointsMaterial({
    map: flashTex,
    size: 1.6,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashPoints = new THREE.Points(flashGeo, flashMat);
  group.add(flashPoints);
  disposables.push(flashGeo, flashMat);

  // Dynamic team colors for fans, flags & accent LEDs
  let homeLedHex = 0x38bdf8;
  const setTeamColors = (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary = '#FFFFFF',
    _homeShort?: string,
    awaySecondary = '#FFFFFF'
  ) => {
    const hBase = new THREE.Color(homePrimary);
    const hSec = new THREE.Color(homeSecondary);
    const aBase = new THREE.Color(awayPrimary);
    const aSec = new THREE.Color(awaySecondary);
    homeLedHex = hBase.getHex();
    seatAccentMat.color.copy(hBase);
    clubBannerMat.color.copy(hBase);

    fans.forEach((f, i) => {
      const r = ((i * 73) % 100) / 100;
      const primary = f.sector === 'HOME' ? hBase : aBase;
      const secondary = f.sector === 'HOME' ? hSec : aSec;
      _col.copy(r < 0.78 ? primary : secondary);
      crowdBody.setColorAt(i, _col);
      crowdArms.setColorAt(i, _col);
    });
    if (crowdBody.instanceColor) crowdBody.instanceColor.needsUpdate = true;
    if (crowdArms.instanceColor) crowdArms.instanceColor.needsUpdate = true;

    flagSeeds.forEach((f, i) => {
      const primary = f.sector === 'HOME' ? hBase : aBase;
      const secondary = f.sector === 'HOME' ? hSec : aSec;
      _col.copy(i % 4 === 3 ? secondary : primary);
      gFlagMesh.setColorAt(i, _col);
    });
    if (gFlagMesh.instanceColor) gFlagMesh.instanceColor.needsUpdate = true;
  };
  setTeamColors('#F5C400', '#C81E2B', '#FFFFFF', 'MEGA', '#FFFFFF');

  let activeTimeOfDay: TimeOfDay = 'NIGHT';
  let activeQuality: GraphicsQuality = 'HIGH';

  return {
    group,
    setTeamColors,
    setQuality(quality) {
      activeQuality = quality;
      const ratio = quality === 'ULTRA' ? 0.42 : quality === 'HIGH' ? 0.28 : quality === 'MEDIUM' ? 0.18 : 0.10;
      crowdBody.count = Math.max(200, Math.round(fans.length * ratio));
      crowdLower.count = crowdBody.count;
      crowdHead.count = crowdBody.count;
      crowdArms.count = crowdBody.count;
      crowdArms.visible = quality !== 'LOW';
      gFlagMesh.count = Math.max(6, Math.round(flagSeeds.length * ratio));
      gPoleMesh.count = gFlagMesh.count;
      haloBeams.forEach((b) => {
        b.visible = quality !== 'LOW' && activeTimeOfDay !== 'DAY';
      });
    },
    applyAtmosphere(timeOfDay, weather) {
      activeTimeOfDay = timeOfDay;
      const isDay = timeOfDay === 'DAY';
      const isSunset = timeOfDay === 'SUNSET';
      haloLedMat.emissiveIntensity = isDay ? (weather === 'CLEAR' ? 0.4 : 1.05) : isSunset ? 1.85 : 2.45;
      ledLowerMat.emissiveIntensity = isDay ? 0.42 : isSunset ? 0.95 : 1.18;
      ledUpperMat.emissiveIntensity = isDay ? 0.34 : isSunset ? 0.85 : 1.05;
      skyboxGlassMat.emissiveIntensity = isDay ? 0.14 : isSunset ? 0.72 : 1.02;
      haloBeamMat.opacity = isDay
        ? weather === 'RAIN' ? 0.05 : 0.0
        : isSunset
          ? weather === 'RAIN' ? 0.13 : 0.095
          : weather === 'RAIN' ? 0.18 : 0.135;
      haloBeams.forEach((b) => {
        b.visible = !isDay && activeQuality !== 'LOW';
      });
      ctx.outerMat.color.setHex(isDay ? 0x263240 : isSunset ? 0x2e2220 : 0x10161e);
    },
    update(_dt, elapsed, goalBoost) {
      if (goalBoost > 0.2) {
        const flash = Math.sin(elapsed * 15) > 0;
        ledLowerMat.emissive.setHex(flash ? 0xf5b700 : homeLedHex);
        ledUpperMat.emissive.setHex(flash ? 0xffffff : 0xf5b700);
        ledLowerMat.emissiveIntensity = 1.25;
        ledUpperMat.emissiveIntensity = 1.15;
      } else {
        ledLowerMat.emissive.setHex(0x0ea5e9);
        ledUpperMat.emissive.setHex(0xf5b700);
        ledLowerMat.emissiveIntensity = activeTimeOfDay === 'DAY' ? 0.36 : activeTimeOfDay === 'SUNSET' ? 0.62 : 0.74;
        ledUpperMat.emissiveIntensity = activeTimeOfDay === 'DAY' ? 0.28 : activeTimeOfDay === 'SUNSET' ? 0.52 : 0.6;
      }
      if (activeQuality !== 'LOW') {
        flashMat.size = 1.15 + goalBoost * 0.7;
        flashMat.opacity =
          (activeQuality === 'MEDIUM' ? 0.14 : 0.22) +
          Math.abs(Math.sin(elapsed * (goalBoost > 0.2 ? 18 : 7))) * (0.28 + goalBoost * 0.2);
      } else {
        flashMat.opacity = 0;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/* -------------------------------------------------------------------------- */
/*              3. CALDEIRÃO SUL-AMERICANO (INTIMATE BOILER)                  */
/* -------------------------------------------------------------------------- */

function createChainLinkFenceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  // Subtle metallic diamond chain-link wire (alpha-tested for clean crisp view through fence!)
  const step = 32;
  ctx.strokeStyle = 'rgba(205, 214, 224, 0.92)';
  ctx.lineWidth = 3.2;
  for (let i = -s; i <= s * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, s);
    ctx.lineTo(i + s, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBarrioGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Sun-baked South American concrete plaza & asphalt streets
  ctx.fillStyle = '#3c3935';
  ctx.fillRect(0, 0, s, s);

  let seed = 44711;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const px = rand() * s;
    const py = rand() * s;
    const r = 6 + rand() * 24;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(116, 98, 82, 0.14)'
        : i % 3 === 1
          ? 'rgba(32, 30, 28, 0.22)'
          : 'rgba(148, 128, 108, 0.08)';
    ctx.fillRect(px, py, r, r);
  }
  // Subtle neighborhood street grid surrounding the block
  ctx.strokeStyle = 'rgba(26, 26, 28, 0.55)';
  ctx.lineWidth = 14;
  ctx.strokeRect(118, 118, s - 236, s - 236);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Caldeirão Sul-Americano:
 * Steep raw-concrete terraces packed right behind the touchline, dynamic club-painted
 * horizontal bands, chain-link wire fences (alambrados) behind both goals, hanging
 * supporter faixas, corrugated steel North roof, iconic tilted lattice floodlight masts,
 * colored team flare smoke plumes, and a dense colorful barrio skyline outside!
 */
export function buildCauldronArena(ctx: VenueBuildContext): VenueHooks {
  const { adOffX, adOffZ, maxAnisotropy, beamMat, flareMat, flashTex, smokeTex } = ctx;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _sc = new THREE.Vector3(1, 1, 1);
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // 1. Weathered barrio concrete & asphalt surround
  const groundTex = createBarrioGroundTexture(maxAnisotropy);
  ctx.outerMat.map = groundTex;
  ctx.outerMat.color.setHex(0xffffff);
  ctx.outerMat.roughness = 0.92;
  ctx.outerMat.metalness = 0.02;
  ctx.outerMat.needsUpdate = true;
  disposables.push(groundTex);

  // Materials — raw brutalist South American concrete + weathered steel + team paint bands
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.92, metalness: 0.04 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.95, metalness: 0.04 });
  const homePaintMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.82, metalness: 0.05 });
  const homeSecPaintMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82, metalness: 0.05 });
  const awayBannerMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x525d68, roughness: 0.42, metalness: 0.78 });
  const roofSheetMat = new THREE.MeshStandardMaterial({ color: 0x34404d, roughness: 0.46, metalness: 0.68 });
  const fenceTex = createChainLinkFenceTexture(maxAnisotropy);
  fenceTex.repeat.set(16, 2.2);
  const fenceMat = new THREE.MeshStandardMaterial({
    map: fenceTex,
    alphaTest: 0.38,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.62,
    depthWrite: false,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffcf78, // Warm classic sodium floodlights!
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  disposables.push(
    concreteMat,
    darkConcreteMat,
    homePaintMat,
    homeSecPaintMat,
    awayBannerMat,
    steelMat,
    roofSheetMat,
    fenceTex,
    fenceMat,
    bulbMat
  );

  // Tight bowl hugging the touchline!
  const northZ = -adOffZ - 1.5;
  const westX = -adOffX - 1.4;
  const eastX = adOffX + 1.4;
  const southZ = 59.5;

  const buildCauldronStand = (
    length: number,
    tiers: number,
    tierH: number,
    tierD: number,
    x: number,
    z: number,
    rotY: number,
    hasRoof: boolean,
    isAwaySide = false
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;

    // Raw concrete front wall painted with bold club band + yellow curb stripe
    const wallGeo = new THREE.BoxGeometry(length, 1.55, 0.55);
    const wall = new THREE.Mesh(wallGeo, isAwaySide ? awayBannerMat : homePaintMat);
    wall.position.set(0, 0.78, 0.45);
    const curbGeo = new THREE.BoxGeometry(length, 0.24, 0.62);
    const curb = new THREE.Mesh(curbGeo, homeSecPaintMat);
    curb.position.set(0, 1.55, 0.45);
    sg.add(wall, curb);
    disposables.push(wallGeo, curbGeo);

    // Steep concrete terrace steps (alternating raw concrete + bold team horizontal stripes!)
    for (let t = 0; t < tiers; t++) {
      const mat =
        !isAwaySide && t % 5 === 2
          ? homePaintMat
          : !isAwaySide && t % 5 === 3
            ? homeSecPaintMat
            : t % 2 === 0
              ? concreteMat
              : darkConcreteMat;
      const g = new THREE.BoxGeometry(length, tierH, tierD);
      const m = new THREE.Mesh(g, mat);
      m.position.set(0, 1.65 + t * tierH, -t * tierD - 0.35);
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    }

    // Bright concrete vertical stair aisles cutting through the bowl
    const aisleCount = Math.max(3, Math.round(length / 22));
    const aisleGeo = new THREE.BoxGeometry(1.15, tiers * tierH + 0.5, tiers * tierD + 0.4);
    for (let a = 0; a < aisleCount; a++) {
      const ax = -length * 0.4 + (length * 0.8 * a) / Math.max(1, aisleCount - 1);
      const aisle = new THREE.Mesh(aisleGeo, darkConcreteMat);
      aisle.position.set(ax, 1.65 + (tiers * tierH) / 2, -(tiers * tierD) / 2 - 0.32);
      aisle.rotation.x = Math.atan2(tierH, tierD);
      sg.add(aisle);
    }
    disposables.push(aisleGeo);

    // Hanging vertical supporter banners (faixas) draped over mid-tier rail
    if (tiers >= 9) {
      const faixaGeo = new THREE.PlaneGeometry(5.6, 2.2);
      const faixaCount = Math.max(4, Math.floor(length / 18));
      for (let f = 0; f < faixaCount; f++) {
        const fx = -length * 0.42 + (length * 0.84 * f) / Math.max(1, faixaCount - 1);
        const fMat = isAwaySide ? awayBannerMat : f % 2 === 0 ? homePaintMat : homeSecPaintMat;
        const faixa = new THREE.Mesh(faixaGeo, fMat);
        faixa.position.set(fx, 1.65 + Math.floor(tiers * 0.45) * tierH, -Math.floor(tiers * 0.45) * tierD + 0.42);
        sg.add(faixa);
      }
      disposables.push(faixaGeo);
    }

    // Rear parapet wall
    const backH = 1.9 + tiers * tierH + 1.8;
    const backGeo = new THREE.BoxGeometry(length, backH, 1.4);
    const back = new THREE.Mesh(backGeo, concreteMat);
    back.position.set(0, backH / 2, -tiers * tierD - 0.9);
    sg.add(back);
    disposables.push(backGeo);

    // Classic corrugated steel cantilever half-roof (North stand only!)
    if (hasRoof) {
      const roofD = tiers * tierD * 0.82 + 4.5;
      const roofGeo = new THREE.BoxGeometry(length + 3, 0.55, roofD);
      const roof = new THREE.Mesh(roofGeo, roofSheetMat);
      roof.position.set(0, backH + 1.8, -tiers * tierD * 0.55);
      roof.rotation.x = 0.08;
      sg.add(roof);
      const ribGeo = new THREE.BoxGeometry(0.55, 1.25, roofD + 0.4);
      const ribCount = 8;
      for (let i = 0; i <= ribCount; i++) {
        const rx = -length / 2 + (length * i) / ribCount;
        const rib = new THREE.Mesh(ribGeo, steelMat);
        rib.position.set(rx, backH + 2.45, -tiers * tierD * 0.55);
        rib.rotation.x = 0.08;
        sg.add(rib);
      }
      disposables.push(roofGeo, ribGeo);
    }

    group.add(sg);
  };

  // Steep towering North stand + tight close-in West/East goal ends + low South terrace
  buildCauldronStand(adOffX * 2 + 3.5, 14, 1.18, 1.18, 0, northZ, 0, true, false);
  buildCauldronStand(adOffZ * 2 + 3.5, 13, 1.18, 1.18, westX, 0, Math.PI / 2, false, false);
  buildCauldronStand(adOffZ * 2 + 3.5, 12, 1.18, 1.18, eastX, 0, -Math.PI / 2, false, true);
  buildCauldronStand(adOffX * 2 + 4, 4, 0.98, 1.45, 0, southZ, Math.PI, false, false);

  // Iconic South American chain-link perimeter fences (alambrados) behind both goals!
  const fenceGeo = new THREE.PlaneGeometry(adOffZ * 2 + 0.4, 3.6);
  const fencePostGeo = new THREE.CylinderGeometry(0.09, 0.11, 3.9, 6);
  const fenceRailGeo = new THREE.BoxGeometry(adOffZ * 2 + 0.6, 0.11, 0.11);
  fenceRailGeo.rotateY(Math.PI / 2);
  [-1, 1].forEach((sign) => {
    const fx = sign * (adOffX + 0.85);
    const fence = new THREE.Mesh(fenceGeo, fenceMat);
    fence.rotation.y = sign === -1 ? Math.PI / 2 : -Math.PI / 2;
    fence.position.set(fx, 3.2, 0);
    group.add(fence);

    const rail = new THREE.Mesh(fenceRailGeo, steelMat);
    rail.position.set(fx, 5.0, 0);
    group.add(rail);

    for (let pz = -adOffZ; pz <= adOffZ; pz += 10.5) {
      const post = new THREE.Mesh(fencePostGeo, steelMat);
      post.position.set(fx, 3.1, pz);
      group.add(post);
    }
  });
  disposables.push(fenceGeo, fencePostGeo, fenceRailGeo);

  // 4 Iconic Tilted South American Lattice Floodlight Towers
  const mastGeo = new THREE.BoxGeometry(1.15, 36, 1.15);
  const strutGeo = new THREE.BoxGeometry(0.32, 36.2, 0.32);
  const headGeo = new THREE.BoxGeometry(11.5, 4.4, 0.85);
  const beamGeo = new THREE.CylinderGeometry(1.1, 15.0, 56, 14, 1, true);
  beamGeo.translate(0, -28, 0);
  const towers: Array<[number, number]> = [
    [-adOffX - 19, -adOffZ - 17],
    [adOffX + 19, -adOffZ - 17],
    [-adOffX - 19, adOffZ + 18],
    [adOffX + 19, adOffZ + 18],
  ];
  towers.forEach(([tx, tz]) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    tg.lookAt(0, 0, 0);

    const pole = new THREE.Mesh(mastGeo, concreteMat);
    pole.position.set(0, 17.5, -1.6);
    pole.rotation.x = 0.085; // iconic forward tilt leaning toward pitch!
    tg.add(pole);

    const sL = new THREE.Mesh(strutGeo, steelMat);
    sL.position.set(-1.1, 17.5, -0.4);
    sL.rotation.x = 0.085;
    const sR = new THREE.Mesh(strutGeo, steelMat);
    sR.position.set(1.1, 17.5, -0.4);
    sR.rotation.x = 0.085;
    tg.add(sL, sR);

    const bank = new THREE.Mesh(headGeo, bulbMat);
    bank.position.set(0, 35.8, 0.45);
    bank.rotation.x = 0.36;
    tg.add(bank);

    const flare = new THREE.Sprite(flareMat);
    flare.position.set(0, 35.8, 1.3);
    flare.scale.set(11.5, 11.5, 1);
    tg.add(flare);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 35.4, 0.8);
    beam.rotation.x = Math.PI * 0.28;
    tg.add(beam);

    group.add(tg);
  });
  disposables.push(mastGeo, strutGeo, headGeo, beamGeo);

  // Dual Corner Scoreboards embedded on North corners
  const sbFrameGeo = new THREE.BoxGeometry(15.2, 6.2, 1.0);
  const sbScreenGeo = new THREE.PlaneGeometry(14.0, 5.2);
  const sbScreenMat = new THREE.MeshBasicMaterial({ map: ctx.jumboTex });
  [
    [-adOffX - 4.0, 21.8, northZ - 4.0, Math.PI * 0.22],
    [adOffX + 4.0, 21.8, northZ - 4.0, -Math.PI * 0.22],
  ].forEach(([sx, sy, sz, rotY]) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const frame = new THREE.Mesh(sbFrameGeo, darkConcreteMat);
    const screen = new THREE.Mesh(sbScreenGeo, sbScreenMat);
    screen.position.z = 0.56;
    sg.add(frame, screen);
    group.add(sg);
  });
  disposables.push(sbFrameGeo, sbScreenGeo, sbScreenMat);

  // Dense colorful South American barrio neighborhood outside the stadium!
  const bCount = 92;
  const barrioGeo = new THREE.BoxGeometry(1, 1, 1);
  const barrioMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.05 });
  const barrioMesh = new THREE.InstancedMesh(barrioGeo, barrioMat, bCount);
  const tankGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.5, 8);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.1 }); // iconic blue water tanks!
  const tankMesh = new THREE.InstancedMesh(tankGeo, tankMat, bCount);
  const barrioPalette = [0xc26d4a, 0xd8a35d, 0x7b8f9c, 0xc7bdb0, 0xb85845, 0x5c7f6f, 0xd4c29a, 0x8f7a6d];
  let bSeed = 88421;
  const bRand = () => {
    bSeed = (bSeed * 16807) % 2147483647;
    return (bSeed - 1) / 2147483646;
  };
  for (let i = 0; i < bCount; i++) {
    const ang = (i / bCount) * Math.PI * 2 + (bRand() - 0.5) * 0.08;
    const dist = 108 + bRand() * 72;
    const bw = 9 + bRand() * 14;
    const bd = 9 + bRand() * 14;
    const bh = 8 + bRand() * 20;
    const bx = Math.cos(ang) * dist * 1.18;
    const bz = Math.sin(ang) * dist * 0.96 - 10;
    _p.set(bx, bh / 2, bz);
    _q.setFromEuler(_e.set(0, ang + bRand() * 0.2, 0));
    _sc.set(bw, bh, bd);
    _m.compose(_p, _q, _sc);
    barrioMesh.setMatrixAt(i, _m);
    _col.setHex(barrioPalette[Math.floor(bRand() * barrioPalette.length)]);
    barrioMesh.setColorAt(i, _col);

    // Classic blue rooftop water tank on top of barrio houses
    _p.set(bx + (bRand() - 0.5) * 2.5, bh + 0.75, bz + (bRand() - 0.5) * 2.5);
    _sc.setScalar(0.85 + bRand() * 0.45);
    _m.compose(_p, _q, _sc);
    tankMesh.setMatrixAt(i, _m);
  }
  barrioMesh.instanceMatrix.needsUpdate = true;
  if (barrioMesh.instanceColor) barrioMesh.instanceColor.needsUpdate = true;
  barrioMesh.computeBoundingSphere();
  tankMesh.instanceMatrix.needsUpdate = true;
  tankMesh.computeBoundingSphere();
  group.add(barrioMesh, tankMesh);
  disposables.push(barrioGeo, barrioMat, tankGeo, tankMat);

  // Packed standing crowd + oversized supporter flags + team-colored flare smoke!
  interface CFan {
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    phase: number;
    sector: 'HOME' | 'AWAY';
  }
  const fans: CFan[] = [];
  const seedCauldronRow = (
    cnt: number,
    rotY: number,
    sectorFn: (x: number) => 'HOME' | 'AWAY',
    fn: (i: number) => [number, number, number]
  ) => {
    for (let i = 0; i < cnt; i++) {
      const [fx, fy, fz] = fn(i);
      fans.push({
        x: fx,
        y: fy,
        z: fz,
        rotY,
        scale: 0.94 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        sector: sectorFn(fx),
      });
    }
  };
  for (let t = 0; t < 13; t++) {
    seedCauldronRow(78, 0, (x) => (x < 6 ? 'HOME' : 'AWAY'), (i) => [
      -adOffX + (adOffX * 2 * i) / 77,
      2.22 + t * 1.18,
      northZ - 0.35 - t * 1.18,
    ]);
  }
  for (let t = 0; t < 12; t++) {
    seedCauldronRow(50, Math.PI / 2, () => 'HOME', (i) => [
      westX - 0.35 - t * 1.18,
      2.22 + t * 1.18,
      -adOffZ + (adOffZ * 2 * i) / 49,
    ]);
  }
  for (let t = 0; t < 11; t++) {
    seedCauldronRow(48, -Math.PI / 2, () => 'AWAY', (i) => [
      eastX + 0.35 + t * 1.18,
      2.22 + t * 1.18,
      -adOffZ + (adOffZ * 2 * i) / 47,
    ]);
  }

  const cBodyMat = new THREE.MeshLambertMaterial({ map: ctx.specJerseyTex });
  const cLowerMat = new THREE.MeshLambertMaterial();
  const cHeadMat = new THREE.MeshLambertMaterial();
  const cArmsMat = new THREE.MeshLambertMaterial();
  ctx.attachCrowdShader(cBodyMat, 'BODY');
  ctx.attachCrowdShader(cLowerMat, 'LOWER');
  ctx.attachCrowdShader(cHeadMat, 'HEAD');
  ctx.attachCrowdShader(cArmsMat, 'ARMS');

  const crowdBody = new THREE.InstancedMesh(ctx.specBodyGeo, cBodyMat, fans.length);
  const crowdLower = new THREE.InstancedMesh(ctx.specLowerGeo, cLowerMat, fans.length);
  const crowdHead = new THREE.InstancedMesh(ctx.specHeadGeo, cHeadMat, fans.length);
  const crowdArms = new THREE.InstancedMesh(ctx.specArmsGeo, cArmsMat, fans.length);
  const pantsPal = [0x1e3a5f, 0x1e293b, 0x111827, 0x334155];
  const skinPal = [0xf0c29e, 0xd89d72, 0xb57548, 0x734224, 0x8d5534];
  const phaseArr = new Float32Array(fans.length);
  fans.forEach((f, i) => {
    phaseArr[i] = f.phase;
    _p.set(f.x, f.y, f.z);
    _q.setFromEuler(_e.set(0, f.rotY, 0));
    _sc.setScalar(f.scale);
    _m.compose(_p, _q, _sc);
    crowdBody.setMatrixAt(i, _m);
    crowdLower.setMatrixAt(i, _m);
    crowdHead.setMatrixAt(i, _m);
    crowdArms.setMatrixAt(i, _m);
    _col.setHex(pantsPal[i % pantsPal.length]);
    crowdLower.setColorAt(i, _col);
    _col.setHex(skinPal[i % skinPal.length]);
    crowdHead.setColorAt(i, _col);
  });
  [crowdBody, crowdLower, crowdHead, crowdArms].forEach((m) => {
    m.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  disposables.push(cBodyMat, cLowerMat, cHeadMat, cArmsMat);

  // Oversized South American Barra Brava waving flags!
  const flagSeeds: Array<{ x: number; y: number; z: number; rotY: number; sector: 'HOME' | 'AWAY' }> = [];
  for (let i = 0; i < 40; i++) {
    const isWest = i < 20;
    const isEast = i >= 20 && i < 32;
    if (isWest) {
      flagSeeds.push({
        x: westX - 4.2 - (i % 5) * 1.4,
        y: 6.2 + (i % 4) * 1.8,
        z: -adOffZ + 4 + ((adOffZ * 2 - 8) * (i % 20)) / 19,
        rotY: Math.PI / 2,
        sector: 'HOME',
      });
    } else if (isEast) {
      flagSeeds.push({
        x: eastX + 4.2 + (i % 4) * 1.4,
        y: 6.2 + (i % 3) * 1.8,
        z: -adOffZ + 5 + ((adOffZ * 2 - 10) * (i - 20)) / 11,
        rotY: -Math.PI / 2,
        sector: 'AWAY',
      });
    } else {
      flagSeeds.push({
        x: -36 + ((i - 32) / 7) * 72,
        y: 9.2 + (i % 3) * 1.6,
        z: northZ - 7.8 - (i % 2) * 2.2,
        rotY: 0,
        sector: i < 36 ? 'HOME' : 'AWAY',
      });
    }
  }
  const gPoleGeo = new THREE.CylinderGeometry(0.06, 0.08, 6.2, 6);
  gPoleGeo.translate(0, 3.1, 0);
  const gFlagGeo = new THREE.PlaneGeometry(4.4, 2.8, 8, 2);
  gFlagGeo.translate(2.2, 4.9, 0);
  const gPoleMat = ctx.buildFlagShaderMat(6.2, false);
  const gFlagMat = ctx.buildFlagShaderMat(6.2, true);
  const gPoleMesh = new THREE.InstancedMesh(gPoleGeo, gPoleMat, flagSeeds.length);
  const gFlagMesh = new THREE.InstancedMesh(gFlagGeo, gFlagMat, flagSeeds.length);
  const fPhase = new Float32Array(flagSeeds.length);
  flagSeeds.forEach((fs, i) => {
    fPhase[i] = i * 1.7;
    _p.set(fs.x, fs.y, fs.z);
    _q.setFromEuler(_e.set(0, fs.rotY, 0));
    _sc.setScalar(0.95 + (i % 3) * 0.14);
    _m.compose(_p, _q, _sc);
    gPoleMesh.setMatrixAt(i, _m);
    gFlagMesh.setMatrixAt(i, _m);
  });
  gFlagGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(fPhase, 1));
  gPoleGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(fPhase, 1));
  gPoleMesh.instanceMatrix.needsUpdate = true;
  gFlagMesh.instanceMatrix.needsUpdate = true;
  gPoleMesh.computeBoundingSphere();
  gFlagMesh.computeBoundingSphere();
  group.add(gPoleMesh, gFlagMesh);
  disposables.push(gPoleGeo, gFlagGeo, gPoleMat, gFlagMat);

  // Colored team flare smoke plumes billowing behind the goals!
  const flareSmokeMat = new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xdc2626,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const smokePlumes: Array<{ sp: THREE.Sprite; bx: number; bz: number; phase: number; spSpeed: number }> = [];
  const smokeBases: Array<[number, number]> = [
    [westX - 3.6, -12],
    [westX - 3.6, 0],
    [westX - 3.6, 12],
    [eastX + 3.6, -10],
    [eastX + 3.6, 10],
  ];
  for (let i = 0; i < 15; i++) {
    const [bx, bz] = smokeBases[i % smokeBases.length];
    const sp = new THREE.Sprite(flareSmokeMat);
    sp.position.set(bx, 5.2, bz);
    group.add(sp);
    smokePlumes.push({ sp, bx, bz, phase: i * 1.15, spSpeed: 0.48 + (i % 4) * 0.14 });
  }
  disposables.push(flareSmokeMat);

  // Crowd camera flash sparks
  const flashCount = 96;
  const flashPos = new Float32Array(flashCount * 3);
  for (let i = 0; i < flashCount; i++) {
    const side = i % 3;
    if (side === 0) {
      flashPos[i * 3] = (Math.random() - 0.5) * adOffX * 1.9;
      flashPos[i * 3 + 1] = 4.0 + Math.random() * 14;
      flashPos[i * 3 + 2] = northZ - 1 - Math.random() * 13;
    } else if (side === 1) {
      flashPos[i * 3] = westX - 1 - Math.random() * 12;
      flashPos[i * 3 + 1] = 4.0 + Math.random() * 13;
      flashPos[i * 3 + 2] = (Math.random() - 0.5) * adOffZ * 1.8;
    } else {
      flashPos[i * 3] = eastX + 1 + Math.random() * 12;
      flashPos[i * 3 + 1] = 4.0 + Math.random() * 12;
      flashPos[i * 3 + 2] = (Math.random() - 0.5) * adOffZ * 1.8;
    }
  }
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  const flashMat = new THREE.PointsMaterial({
    map: flashTex,
    color: 0xffefc2,
    size: 1.05,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashPoints = new THREE.Points(flashGeo, flashMat);
  group.add(flashPoints);
  disposables.push(flashGeo, flashMat);

  const setTeamColors = (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary = '#FFFFFF',
    _homeShort?: string,
    awaySecondary = '#FFFFFF'
  ) => {
    const hBase = new THREE.Color(homePrimary);
    const hSec = new THREE.Color(homeSecondary);
    const aBase = new THREE.Color(awayPrimary);
    const aSec = new THREE.Color(awaySecondary);
    homePaintMat.color.copy(hBase);
    homeSecPaintMat.color.copy(hSec);
    awayBannerMat.color.copy(aBase);
    flareSmokeMat.color.copy(hBase).lerp(new THREE.Color(0xffffff), 0.28);

    fans.forEach((f, i) => {
      const r = ((i * 59) % 100) / 100;
      _col.copy(f.sector === 'HOME' ? (r < 0.72 ? hBase : hSec) : r < 0.72 ? aBase : aSec);
      crowdBody.setColorAt(i, _col);
      crowdArms.setColorAt(i, _col);
    });
    if (crowdBody.instanceColor) crowdBody.instanceColor.needsUpdate = true;
    if (crowdArms.instanceColor) crowdArms.instanceColor.needsUpdate = true;

    flagSeeds.forEach((f, i) => {
      _col.copy(f.sector === 'HOME' ? (i % 3 === 2 ? hSec : hBase) : i % 3 === 2 ? aSec : aBase);
      gFlagMesh.setColorAt(i, _col);
    });
    if (gFlagMesh.instanceColor) gFlagMesh.instanceColor.needsUpdate = true;
  };
  setTeamColors('#DC2626', '#1D4ED8', '#FFFFFF', 'CAL', '#FFFFFF');

  let activeTimeOfDay: TimeOfDay = 'NIGHT';
  let activeQuality: GraphicsQuality = 'HIGH';

  return {
    group,
    setTeamColors,
    setQuality(quality) {
      activeQuality = quality;
      const ratio = quality === 'ULTRA' ? 0.54 : quality === 'HIGH' ? 0.36 : quality === 'MEDIUM' ? 0.22 : 0.12;
      crowdBody.count = Math.max(220, Math.round(fans.length * ratio));
      crowdLower.count = crowdBody.count;
      crowdHead.count = crowdBody.count;
      crowdArms.count = crowdBody.count;
      crowdArms.visible = quality !== 'LOW';
      gFlagMesh.count = Math.max(8, Math.round(flagSeeds.length * ratio));
      gPoleMesh.count = gFlagMesh.count;
    },
    applyAtmosphere(timeOfDay, weather) {
      activeTimeOfDay = timeOfDay;
      const isDay = timeOfDay === 'DAY';
      const isSunset = timeOfDay === 'SUNSET';
      bulbMat.emissiveIntensity = isDay ? (weather === 'CLEAR' ? 0.28 : 1.25) : isSunset ? 2.25 : 2.95;
      ctx.outerMat.color.setHex(isDay ? 0xffffff : isSunset ? 0xf2d0b6 : 0x9ca4b0);
    },
    update(_dt, elapsed, goalBoost) {
      const showSmoke = activeQuality !== 'LOW';
      flareSmokeMat.opacity = showSmoke
        ? Math.min(0.46, (activeTimeOfDay === 'NIGHT' ? 0.2 : activeTimeOfDay === 'SUNSET' ? 0.18 : 0.14) + goalBoost * 0.28)
        : 0;
      for (let i = 0; i < smokePlumes.length; i++) {
        const sp = smokePlumes[i];
        sp.sp.visible = showSmoke;
        if (!showSmoke) continue;
        const cycle = ((elapsed * sp.spSpeed + sp.phase) % 4.0) / 4.0;
        const lift = cycle * (7.5 + goalBoost * 5.0);
        sp.sp.position.set(
          sp.bx + Math.sin(elapsed * 0.8 + sp.phase) * 1.6,
          4.2 + lift,
          sp.bz + Math.cos(elapsed * 0.7 + sp.phase) * 1.4
        );
        const sc = 4.2 + cycle * (6.8 + goalBoost * 4.2);
        sp.sp.scale.set(sc, sc, 1);
      }
      if (activeQuality !== 'LOW') {
        flashMat.size = 1.05 + goalBoost * 0.65;
        flashMat.opacity =
          (activeQuality === 'MEDIUM' ? 0.12 : 0.2) +
          Math.abs(Math.sin(elapsed * (goalBoost > 0.2 ? 16 : 6))) * (0.25 + goalBoost * 0.22);
      } else {
        flashMat.opacity = 0;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/* -------------------------------------------------------------------------- */
/*              4. ARENA LITORAL (TROPICAL COASTAL BEACH ARENA)               */
/* -------------------------------------------------------------------------- */

function createBeachSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Warm sunlit golden coastal sand radiating outward from the island arena
  const grad = ctx.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s * 0.5);
  grad.addColorStop(0.0, '#e5cf9f');
  grad.addColorStop(0.68, '#d9bd86');
  grad.addColorStop(0.88, '#b99c6b'); // slightly damp sand near surf edge!
  grad.addColorStop(1.0, '#8d7f5e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  let seed = 90123;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const px = rand() * s;
    const py = rand() * s;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 245, 214, 0.22)' : 'rgba(140, 110, 68, 0.16)';
    ctx.fillRect(px, py, 2.2, 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTensileSailGeo(width: number, depth: number, archH: number): THREE.BufferGeometry {
  const segX = 16;
  const segZ = 8;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const u = lx / (width * 0.5); // -1..1
    const v = (lz + depth * 0.5) / depth; // 0 rear -> 1 front overhanging pitch
    const wave = Math.cos(u * Math.PI * 1.5) * archH * 0.55;
    const liftFront = Math.pow(v, 1.35) * archH;
    const droopCenter = -Math.sin(v * Math.PI) * archH * 0.22;
    pos.setY(i, liftFront + wave * (0.35 + v * 0.65) + droopCenter);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Arena Litoral (Tropical Beachfront Stadium):
 * Open sunlit island sand beach surrounded by a massive animated GLSL ocean with
 * rolling waves, turquoise shallows, surf foam & shimmering sun/moon specular track!
 * Swaying instanced coconut palm trees, warm lit wooden boardwalk promenade,
 * beach cabanas/umbrellas, whitewashed low curved seating bowl & nautical tensile sail roofs!
 */
export function buildCoastalArena(ctx: VenueBuildContext): VenueHooks {
  const { adOffX, adOffZ, maxAnisotropy, beamMat, flareMat } = ctx;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _sc = new THREE.Vector3(1, 1, 1);
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // 1. Golden sand beach apron inside the ocean shoreline
  const sandTex = createBeachSandTexture(maxAnisotropy);
  ctx.outerMat.map = sandTex;
  ctx.outerMat.color.setHex(0xffffff);
  ctx.outerMat.roughness = 0.94;
  ctx.outerMat.metalness = 0.0;
  ctx.outerMat.needsUpdate = true;
  disposables.push(sandTex);

  // Island sand terrace sculpted above water plane with deep skirt so surf never exposes edges
  const islandGeo = new THREE.CylinderGeometry(128, 152, 2.8, 56);
  const islandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    color: 0xf7e7c0,
    roughness: 0.92,
    metalness: 0.0,
  });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(0, -1.52, -6); // Top surface stays flush at y = -0.12
  island.scale.set(1.08, 1.0, 0.88);
  island.receiveShadow = true;
  group.add(island);
  disposables.push(islandGeo, islandMat);

  // 2. Massive Animated GLSL Ocean surrounding the entire arena horizon (strictly masked outside the island!)
  const oceanUniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color(0x14b8a6) },
    uDeepColor: { value: new THREE.Color(0x0369a1) },
    uSunColor: { value: new THREE.Color(0xfff4d6) },
    uSunDir: { value: new THREE.Vector3(0.35, 0.42, -0.84).normalize() },
    uFoamColor: { value: new THREE.Color(0xf0fdff) },
    uWaveAmp: { value: 0.45 },
  };
  const oceanGeo = new THREE.PlaneGeometry(760, 760, 88, 88);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uWaveAmp;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        vec4 wp0 = modelMatrix * vec4(p, 1.0);
        // Elliptical shore mask matching island top radius (138.2 x 112.6 centered at 0, -6)
        vec2 dp = (wp0.xz - vec2(0.0, -6.0)) / vec2(140.0, 114.0);
        float shoreDist = length(dp);
        float waveMask = smoothstep(0.98, 1.32, shoreDist);

        float w1 = sin(p.x * 0.055 + uTime * 1.15) * cos(p.z * 0.048 + uTime * 0.9);
        float w2 = sin(p.x * 0.11 - p.z * 0.09 + uTime * 1.65) * 0.45;
        float wave = (w1 + w2) * uWaveAmp * waveMask;
        // Clamp any inland vertex safely below the sand skirt
        p.y += shoreDist < 0.96 ? -1.2 : wave;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWave = wave;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uFoamColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        // Elliptical distance from island beach center (matches island scale)
        vec2 dp = (vWorldPos.xz - vec2(0.0, -6.0)) / vec2(140.0, 114.0);
        float dist = length(dp);
        if (dist < 0.97) discard;

        float shoreBlend = smoothstep(0.97, 1.42, dist);
        vec3 waterCol = mix(uShallowColor, uDeepColor, shoreBlend);

        // Animated surf foam rings lapping outside the sandy island shore
        float surfWave = sin(dist * 54.0 - uTime * 2.2 + sin(vWorldPos.x * 0.12) * 1.5);
        float foamEdge = (1.0 - smoothstep(0.98, 1.16, dist)) * smoothstep(0.2, 0.85, surfWave);
        float crests = smoothstep(0.38, 0.68, vWave) * 0.24;

        // Dynamic wave specular shimmer aligned to sun/moon direction
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 nApprox = normalize(vec3(
          cos(vWorldPos.x * 0.14 + uTime * 1.2) * 0.16,
          1.0,
          sin(vWorldPos.z * 0.12 + uTime * 1.0) * 0.16
        ));
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(0.0, dot(nApprox, halfVec)), 52.0) * 1.35;
        float fresnel = pow(1.0 - max(0.0, dot(nApprox, viewDir)), 3.2);

        vec3 col = mix(waterCol, uFoamColor, clamp(foamEdge * 0.78 + crests, 0.0, 0.9));
        col += uSunColor * (spec + fresnel * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -1.08;
  group.add(ocean);
  disposables.push(oceanGeo, oceanMat);

  // 3. Whitewashed Architectural Concrete + Ocean Blue / Coral Seating + Timber Boardwalk
  const whiteConcreteMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.78, metalness: 0.04 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x9b724a, roughness: 0.84, metalness: 0.02 });
  const seatTealMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.56, metalness: 0.06 });
  const seatAccentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5, metalness: 0.08 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ec, roughness: 0.28, metalness: 0.72 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.8 });
  const bollardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffc864,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf4,
    emissive: 0xffeec4,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  disposables.push(
    whiteConcreteMat,
    timberMat,
    seatTealMat,
    seatAccentMat,
    sailMat,
    mastMat,
    cableMat,
    bollardGlowMat,
    bulbMat
  );

  // Timber coastal boardwalk ring framing the stadium perimeter
  const walkRingGeo = new THREE.RingGeometry(82, 92, 48);
  walkRingGeo.rotateX(-Math.PI / 2);
  const walkRing = new THREE.Mesh(walkRingGeo, timberMat);
  walkRing.position.set(0, -0.08, -4);
  walkRing.scale.set(1.08, 1.0, 0.82);
  walkRing.receiveShadow = true;
  group.add(walkRing);
  disposables.push(walkRingGeo);

  // Low airy whitewashed stands so the shimmering ocean horizon stays open!
  const buildCoastalStand = (
    length: number,
    tiers: number,
    x: number,
    z: number,
    rotY: number,
    hasSail: boolean
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;

    const frontWallGeo = new THREE.BoxGeometry(length, 1.05, 0.45);
    const frontWall = new THREE.Mesh(frontWallGeo, whiteConcreteMat);
    frontWall.position.set(0, 0.52, 0.8);
    sg.add(frontWall);
    disposables.push(frontWallGeo);

    for (let t = 0; t < tiers; t++) {
      const g = new THREE.BoxGeometry(length, 0.96, 1.55);
      const m = new THREE.Mesh(g, t === Math.floor(tiers * 0.55) ? seatAccentMat : seatTealMat);
      m.position.set(0, 1.1 + t * 0.96, -t * 1.55);
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    }

    const backH = 1.1 + tiers * 0.96;
    const backWallGeo = new THREE.BoxGeometry(length, backH, 0.8);
    const backWall = new THREE.Mesh(backWallGeo, whiteConcreteMat);
    backWall.position.set(0, backH / 2, -tiers * 1.55 - 0.5);
    sg.add(backWall);
    disposables.push(backWallGeo);

    if (hasSail) {
      const sailCount = Math.max(2, Math.round(length / 36));
      const sailW = length / sailCount - 1.2;
      const sailGeo = createTensileSailGeo(sailW, tiers * 1.55 + 6.5, 2.8);
      const mastGeo = new THREE.CylinderGeometry(0.18, 0.28, backH + 8.5, 10);
      for (let i = 0; i < sailCount; i++) {
        const sx = -length / 2 + (length * (i + 0.5)) / sailCount;
        const sail = new THREE.Mesh(sailGeo, sailMat);
        sail.position.set(sx, backH + 2.2, -(tiers * 1.55) * 0.45);
        sg.add(sail);

        const mPosX = sx - sailW * 0.48;
        const mast = new THREE.Mesh(mastGeo, mastMat);
        mast.position.set(mPosX, (backH + 8.5) / 2, -tiers * 1.55 - 0.8);
        mast.rotation.x = 0.14;
        sg.add(mast);
      }
      const endMast = new THREE.Mesh(mastGeo, mastMat);
      endMast.position.set(length / 2 - 0.6, (backH + 8.5) / 2, -tiers * 1.55 - 0.8);
      endMast.rotation.x = 0.14;
      sg.add(endMast);
      disposables.push(sailGeo, mastGeo);
    }

    group.add(sg);
  };

  buildCoastalStand(adOffX * 2 + 2, 7, 0, -adOffZ - 3.2, 0, true);            // North breezy ocean stand
  buildCoastalStand(adOffZ * 2 + 2, 6, -adOffX - 3.2, 0, Math.PI / 2, true); // West stand
  buildCoastalStand(adOffZ * 2 + 2, 6, adOffX + 3.2, 0, -Math.PI / 2, true); // East stand

  // Elevated beach-deck scoreboard on North-West promenade corner
  const sbPoleGeo = new THREE.CylinderGeometry(0.32, 0.42, 14, 10);
  const sbFrameGeo = new THREE.BoxGeometry(15.6, 6.2, 0.85);
  const sbScreenGeo = new THREE.PlaneGeometry(14.6, 5.2);
  const sbScreenMat = new THREE.MeshBasicMaterial({ map: ctx.jumboTex });
  const sbGroup = new THREE.Group();
  sbGroup.position.set(-adOffX - 8.5, 13.5, -adOffZ - 14.5);
  sbGroup.rotation.y = Math.PI * 0.25;
  const pL = new THREE.Mesh(sbPoleGeo, mastMat);
  pL.position.set(-5.0, -7.0, 0);
  const pR = new THREE.Mesh(sbPoleGeo, mastMat);
  pR.position.set(5.0, -7.0, 0);
  const sbFrame = new THREE.Mesh(sbFrameGeo, whiteConcreteMat);
  const sbScreen = new THREE.Mesh(sbScreenGeo, sbScreenMat);
  sbScreen.position.z = 0.48;
  sbGroup.add(pL, pR, sbFrame, sbScreen);
  group.add(sbGroup);
  disposables.push(sbPoleGeo, sbFrameGeo, sbScreenGeo, sbScreenMat);

  // Slim white nautical floodlight poles at the 4 corners
  const cPoleGeo = new THREE.CylinderGeometry(0.24, 0.42, 32, 10);
  const cHeadGeo = new THREE.BoxGeometry(8.5, 2.6, 0.65);
  const beamGeo = new THREE.CylinderGeometry(0.9, 13, 52, 12, 1, true);
  beamGeo.translate(0, -26, 0);
  [
    [-adOffX - 13, -adOffZ - 13],
    [adOffX + 13, -adOffZ - 13],
    [-adOffX - 13, adOffZ + 14],
    [adOffX + 13, adOffZ + 14],
  ].forEach(([tx, tz]) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    tg.lookAt(0, 0, 0);
    const pole = new THREE.Mesh(cPoleGeo, mastMat);
    pole.position.y = 16;
    const bank = new THREE.Mesh(cHeadGeo, bulbMat);
    bank.position.set(0, 32.2, 0.5);
    bank.rotation.x = 0.38;
    const flare = new THREE.Sprite(flareMat);
    flare.position.set(0, 32.2, 1.3);
    flare.scale.set(9.5, 9.5, 1);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 31.8, 0.8);
    beam.rotation.x = Math.PI * 0.28;
    tg.add(pole, bank, flare, beam);
    group.add(tg);
  });
  disposables.push(cPoleGeo, cHeadGeo, beamGeo);

  // 4. Instanced Curved Coconut Palm Trees swaying gently in the sea breeze!
  const palmCount = 46;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.7, 3.6, 0.2),
    new THREE.Vector3(1.5, 7.6, 0.1),
    new THREE.Vector3(2.1, 11.2, -0.2),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.28, 7, false);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92, metalness: 0.0 });
  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);

  // Composite palm frond crown (7 arched sweeping blades merged cleanly into one geometry)
  const frondParts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 7; f++) {
    const yaw = (f / 7) * Math.PI * 2;
    const blade = new THREE.PlaneGeometry(0.95, 5.2, 1, 6);
    blade.translate(0, 2.6, 0);
    const bp = blade.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < bp.count; k++) {
      const y = bp.getY(k);
      const t = y / 5.2;
      const archZ = -t * t * 2.2 + t * 0.7;
      const widthTaper = Math.sin(t * Math.PI);
      bp.setX(k, bp.getX(k) * Math.max(0.12, widthTaper));
      bp.setZ(k, archZ);
    }
    blade.rotateX(Math.PI * 0.38);
    blade.rotateY(yaw);
    blade.translate(2.1, 11.2, -0.2);
    blade.computeVertexNormals();
    frondParts.push(blade);
  }
  const crownGeo = mergeSimpleGeos(frondParts);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x2f8540,
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, palmCount);

  for (let i = 0; i < palmCount; i++) {
    const ang = (i / palmCount) * Math.PI * 2;
    const dist = 84 + (i % 4) * 6.5;
    const px = Math.cos(ang) * dist * 1.08;
    const pz = Math.sin(ang) * dist * 0.85 - 4;
    if (pz > 52 && Math.abs(px) < 42) {
      // Keep broadcast camera south view corridor completely clear!
      _p.set(px + (px >= 0 ? 48 : -48), 0, pz - 16);
    } else {
      _p.set(px, 0, pz);
    }
    _q.setFromEuler(_e.set(0, ang + i * 0.9, 0));
    _sc.setScalar(0.82 + (i % 5) * 0.11);
    _m.compose(_p, _q, _sc);
    palmTrunks.setMatrixAt(i, _m);
    palmCrowns.setMatrixAt(i, _m);
    _col.setHex(i % 2 === 0 ? 0x2f8540 : 0x3b9a49);
    palmCrowns.setColorAt(i, _col);
  }
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  if (palmCrowns.instanceColor) palmCrowns.instanceColor.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmCrowns.computeBoundingSphere();
  group.add(palmTrunks, palmCrowns);
  disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);

  // Beach Umbrellas & glowing Boardwalk Bollards ringing the promenade
  const umbPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6);
  const umbTopGeo = new THREE.ConeGeometry(2.15, 0.8, 8);
  const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.9, 6);
  const umbCount = 16;
  const umbPoles = new THREE.InstancedMesh(umbPoleGeo, mastMat, umbCount);
  const umbTops = new THREE.InstancedMesh(umbTopGeo, umbMat, umbCount);
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardGlowMat, 24);
  const umbPalette = [0x0ea5e9, 0xf97316, 0xf8fafc, 0x14b8a6, 0xf59e0b];
  for (let i = 0; i < umbCount; i++) {
    const ang = -Math.PI + (i / (umbCount - 1)) * Math.PI; // Back beach shoreline facing ocean!
    const px = Math.cos(ang) * 102;
    const pz = Math.sin(ang) * 76 - 10;
    _p.set(px, 1.35, pz);
    _q.identity();
    _sc.setScalar(1);
    _m.compose(_p, _q, _sc);
    umbPoles.setMatrixAt(i, _m);
    _p.set(px, 2.75, pz);
    _m.compose(_p, _q, _sc);
    umbTops.setMatrixAt(i, _m);
    _col.setHex(umbPalette[i % umbPalette.length]);
    umbTops.setColorAt(i, _col);
  }
  umbPoles.instanceMatrix.needsUpdate = true;
  umbTops.instanceMatrix.needsUpdate = true;
  if (umbTops.instanceColor) umbTops.instanceColor.needsUpdate = true;
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    _p.set(Math.cos(ang) * 93, 0.42, Math.sin(ang) * 70 - 4);
    _m.compose(_p, _q, _sc);
    bollards.setMatrixAt(i, _m);
  }
  bollards.instanceMatrix.needsUpdate = true;
  group.add(umbPoles, umbTops, bollards);
  disposables.push(umbPoleGeo, umbTopGeo, umbMat, bollardGeo);

  // Relaxed sunny coastal crowd
  interface BeachFan {
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    phase: number;
    sector: 'HOME' | 'AWAY';
  }
  const fans: BeachFan[] = [];
  const seedBeachRow = (
    cnt: number,
    rotY: number,
    sectorFn: (x: number) => 'HOME' | 'AWAY',
    fn: (i: number) => [number, number, number]
  ) => {
    for (let i = 0; i < cnt; i++) {
      if (Math.random() < 0.14) continue;
      const [fx, fy, fz] = fn(i);
      fans.push({ x: fx, y: fy, z: fz, rotY, scale: 0.94 + Math.random() * 0.1, phase: Math.random() * Math.PI * 2, sector: sectorFn(fx) });
    }
  };
  for (let t = 0; t < 6; t++) {
    seedBeachRow(72, 0, (x) => (x < 0 ? 'HOME' : 'AWAY'), (i) => [
      -(adOffX - 2) + ((adOffX - 2) * 2 * i) / 71,
      1.62 + t * 0.96,
      -adOffZ - 3.2 - t * 1.55,
    ]);
  }
  for (let t = 0; t < 5; t++) {
    seedBeachRow(44, Math.PI / 2, () => 'HOME', (i) => [
      -adOffX - 3.2 - t * 1.55,
      1.62 + t * 0.96,
      -(adOffZ - 2) + ((adOffZ - 2) * 2 * i) / 43,
    ]);
    seedBeachRow(44, -Math.PI / 2, () => 'AWAY', (i) => [
      adOffX + 3.2 + t * 1.55,
      1.62 + t * 0.96,
      -(adOffZ - 2) + ((adOffZ - 2) * 2 * i) / 43,
    ]);
  }

  const cBodyMat = new THREE.MeshLambertMaterial({ map: ctx.specJerseyTex });
  const cLowerMat = new THREE.MeshLambertMaterial();
  const cHeadMat = new THREE.MeshLambertMaterial();
  const cArmsMat = new THREE.MeshLambertMaterial();
  ctx.attachCrowdShader(cBodyMat, 'BODY');
  ctx.attachCrowdShader(cLowerMat, 'LOWER');
  ctx.attachCrowdShader(cHeadMat, 'HEAD');
  ctx.attachCrowdShader(cArmsMat, 'ARMS');
  const crowdBody = new THREE.InstancedMesh(ctx.specBodyGeo, cBodyMat, fans.length);
  const crowdLower = new THREE.InstancedMesh(ctx.specLowerGeo, cLowerMat, fans.length);
  const crowdHead = new THREE.InstancedMesh(ctx.specHeadGeo, cHeadMat, fans.length);
  const crowdArms = new THREE.InstancedMesh(ctx.specArmsGeo, cArmsMat, fans.length);
  const phaseArr = new Float32Array(fans.length);
  fans.forEach((f, i) => {
    phaseArr[i] = f.phase;
    _p.set(f.x, f.y, f.z);
    _q.setFromEuler(_e.set(0, f.rotY, 0));
    _sc.setScalar(f.scale);
    _m.compose(_p, _q, _sc);
    crowdBody.setMatrixAt(i, _m);
    crowdLower.setMatrixAt(i, _m);
    crowdHead.setMatrixAt(i, _m);
    crowdArms.setMatrixAt(i, _m);
    _col.setHex(i % 2 === 0 ? 0x0f172a : 0xf1f5f9);
    crowdLower.setColorAt(i, _col);
    _col.setHex([0xf0c29e, 0xd89d72, 0xb57548, 0x8d5534][i % 4]);
    crowdHead.setColorAt(i, _col);
  });
  [crowdBody, crowdLower, crowdHead, crowdArms].forEach((m) => {
    m.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  disposables.push(cBodyMat, cLowerMat, cHeadMat, cArmsMat);

  const setTeamColors = (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary = '#FFFFFF',
    _homeShort?: string,
    awaySecondary = '#FFFFFF'
  ) => {
    const hBase = new THREE.Color(homePrimary);
    const hSec = new THREE.Color(homeSecondary);
    const aBase = new THREE.Color(awayPrimary);
    const aSec = new THREE.Color(awaySecondary);
    seatAccentMat.color.copy(hBase);

    fans.forEach((f, i) => {
      const r = ((i * 47) % 100) / 100;
      _col.copy(f.sector === 'HOME' ? (r < 0.72 ? hBase : hSec) : r < 0.72 ? aBase : aSec);
      crowdBody.setColorAt(i, _col);
      crowdArms.setColorAt(i, _col);
    });
    if (crowdBody.instanceColor) crowdBody.instanceColor.needsUpdate = true;
    if (crowdArms.instanceColor) crowdArms.instanceColor.needsUpdate = true;
  };
  setTeamColors('#0284C7', '#F97316', '#FFFFFF', 'LIT', '#FFFFFF');

  return {
    group,
    setTeamColors,
    setQuality(quality) {
      const ratio = quality === 'ULTRA' ? 0.56 : quality === 'HIGH' ? 0.38 : quality === 'MEDIUM' ? 0.24 : 0.14;
      crowdBody.count = Math.max(160, Math.round(fans.length * ratio));
      crowdLower.count = crowdBody.count;
      crowdHead.count = crowdBody.count;
      crowdArms.count = crowdBody.count;
      crowdArms.visible = quality !== 'LOW';
    },
    applyAtmosphere(timeOfDay, weather) {
      const isDay = timeOfDay === 'DAY';
      const isSunset = timeOfDay === 'SUNSET';
      const isRain = weather === 'RAIN';
      const isSnow = weather === 'SNOW';
      bulbMat.emissiveIntensity = isDay ? (weather === 'CLEAR' ? 0.24 : 1.2) : isSunset ? 2.15 : 2.75;
      bollardGlowMat.emissiveIntensity = isDay ? 0.18 : isSunset ? 1.25 : 1.75;

      if (isSunset && isRain) {
        oceanUniforms.uShallowColor.value.setHex(0x4a5b6a);
        oceanUniforms.uDeepColor.value.setHex(0x232436);
        oceanUniforms.uSunColor.value.setHex(0xd98a5f);
        oceanUniforms.uFoamColor.value.setHex(0xd8c2b8);
        oceanUniforms.uWaveAmp.value = 0.85;
      } else if (isSunset && isSnow) {
        oceanUniforms.uShallowColor.value.setHex(0x7c8ea0);
        oceanUniforms.uDeepColor.value.setHex(0x3a425e);
        oceanUniforms.uSunColor.value.setHex(0xffc9a8);
        oceanUniforms.uFoamColor.value.setHex(0xfff0ea);
        oceanUniforms.uWaveAmp.value = 0.4;
      } else if (isSunset) {
        oceanUniforms.uShallowColor.value.setHex(0x1f8596);
        oceanUniforms.uDeepColor.value.setHex(0x1b345e);
        oceanUniforms.uSunColor.value.setHex(0xffaa64);
        oceanUniforms.uFoamColor.value.setHex(0xffe6cc);
        oceanUniforms.uWaveAmp.value = 0.46;
      } else if (isDay && isRain) {
        oceanUniforms.uShallowColor.value.setHex(0x2c6e78);
        oceanUniforms.uDeepColor.value.setHex(0x1e384b);
        oceanUniforms.uSunColor.value.setHex(0xb8cde0);
        oceanUniforms.uFoamColor.value.setHex(0xd6e6f2);
        oceanUniforms.uWaveAmp.value = 0.85;
      } else if (isDay && isSnow) {
        oceanUniforms.uShallowColor.value.setHex(0x52889c);
        oceanUniforms.uDeepColor.value.setHex(0x2b4b68);
        oceanUniforms.uSunColor.value.setHex(0xe8f4ff);
        oceanUniforms.uFoamColor.value.setHex(0xf8fbff);
        oceanUniforms.uWaveAmp.value = 0.42;
      } else if (isDay) {
        oceanUniforms.uShallowColor.value.setHex(0x14b8a6);
        oceanUniforms.uDeepColor.value.setHex(0x0369a1);
        oceanUniforms.uSunColor.value.setHex(0xfff4d6);
        oceanUniforms.uFoamColor.value.setHex(0xf4feff);
        oceanUniforms.uWaveAmp.value = 0.45;
      } else if (isRain) {
        oceanUniforms.uShallowColor.value.setHex(0x0c2432);
        oceanUniforms.uDeepColor.value.setHex(0x040d18);
        oceanUniforms.uSunColor.value.setHex(0x7aa4d4);
        oceanUniforms.uFoamColor.value.setHex(0x9cb4c8);
        oceanUniforms.uWaveAmp.value = 0.92;
      } else {
        oceanUniforms.uShallowColor.value.setHex(0x0e4c64);
        oceanUniforms.uDeepColor.value.setHex(0x051a2e);
        oceanUniforms.uSunColor.value.setHex(0xcbe2ff);
        oceanUniforms.uFoamColor.value.setHex(0x9cc0dc);
        oceanUniforms.uWaveAmp.value = 0.48;
      }
      ctx.outerMat.color.setHex(isDay ? 0xffffff : isSunset ? 0xf2ccb0 : 0x74808f);
    },
    update(_dt, elapsed) {
      oceanUniforms.uTime.value = elapsed;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// Keep unused merge helper exported for potential future stadium details without dead-code warnings
export { mergeSimpleGeos };
