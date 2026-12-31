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
    mat: THREE.MeshStandardMaterial,
    mode: 'BODY' | 'LOWER' | 'HEAD' | 'ARMS'
  ) => void;
  buildFlagShaderMat: (poleHeight: number, isCloth: boolean) => THREE.MeshStandardMaterial;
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

  clubGroup.add(plinth, mainWall, glass, roof, fascia, stripe, signFrame, signFace, hvac);
  group.add(clubGroup);
  disposables.push(
    concMat,
    darkConcMat,
    glassFacadeMat,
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
    hvacGeo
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
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ctx.specJerseyTex, roughness: 0.78 });
  const lowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
  const armsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ctx.specJerseyTex, roughness: 0.74 });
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
  disposables.push(auxGeo, auxMat, auxLineGeo, auxLineMat, miniPostGeo, miniBarGeo, miniPostMat, coneGeo, coneMat);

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
    treeSpots.push([tx, tz, 0.9 + tRand() * 0.85]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x422d1e, roughness: 0.94 });
  const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeSpots.length);
  const foliagePalette = [0x26542c, 0x2f6830, 0x1e4724, 0x3f7a38, 0x2c5c2e, 0x4b7f37];
  treeSpots.forEach(([tx, tz, sc], i) => {
    _e.set(0, tRand() * Math.PI * 2, 0);
    _q.setFromEuler(_e);
    _p.set(tx, 1.4 * sc - 0.1, tz);
    _sc.set(sc, sc, sc);
    _m.compose(_p, _q, _sc);
    trunks.setMatrixAt(i, _m);

    _p.set(tx, 4.1 * sc - 0.1, tz);
    _sc.set(sc * (0.9 + tRand() * 0.3), sc * (0.85 + tRand() * 0.35), sc * (0.9 + tRand() * 0.3));
    _m.compose(_p, _q, _sc);
    crowns.setMatrixAt(i, _m);
    _col.setHex(foliagePalette[i % foliagePalette.length]);
    crowns.setColorAt(i, _col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);
  disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);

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
      const cCount = Math.max(24, Math.round(smallCrowdSeeds.length * ratio));
      cBodyMesh.count = cCount;
      cLowerMesh.count = cCount;
      cHeadMesh.count = cCount;
      cArmsMesh.count = cCount;
      cArmsMesh.visible = quality !== 'LOW';
    },
    applyAtmosphere(timeOfDay, weather) {
      const isDay = timeOfDay === 'DAY';
      const isRain = weather === 'RAIN';
      const isSnow = weather === 'SNOW';
      bulbMat.emissiveIntensity = isDay ? (isRain || isSnow ? 0.45 : 0.14) : 1.15;
      signMat.emissiveIntensity = isDay ? 0.08 : 0.34;
      ctx.outerMat.color.setHex(isSnow ? 0xd9e8de : isRain ? 0xc2d1c4 : isDay ? 0xffffff : 0xb2c2b6);
      ctx.outerMat.roughness = isRain ? 0.56 : 0.94;
      ctFlares.forEach((f) => {
        f.scale.setScalar(isDay ? 0.01 : 5.5);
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

  // Materials with strong architectural contrast
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x151e29, roughness: 0.86, metalness: 0.12 });
  const facadeMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.42, metalness: 0.58 });
  const seatBaseMat = new THREE.MeshStandardMaterial({ color: 0x102845, roughness: 0.72, metalness: 0.06 });
  const seatAccentMat = new THREE.MeshStandardMaterial({ color: 0xd9a11e, roughness: 0.58, metalness: 0.12 });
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
  disposables.push(
    concreteMat,
    facadeMat,
    seatBaseMat,
    seatAccentMat,
    roofShellMat,
    trussMat,
    ledLowerMat,
    ledUpperMat,
    haloLedMat
  );

  // Bowl geometry anchors (South pushed back cleanly behind broadcast cameras!)
  const northZ = -adOffZ - 3.0;  // -39.5
  const southZ = 62.0;           // +62.0 (keeps BROADCAST & ELEVATED inside the bowl!)
  const westX = -adOffX - 3.0;   // -58.2
  const eastX = adOffX + 3.0;    // +58.2
  const bowlDepth = 29.0;        // 3 steep tiers + back concourse wall
  const roofY = 30.8;

  const buildMegaStand = (length: number, x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;

    // Lower bowl (6 tiers)
    for (let t = 0; t < 6; t++) {
      const g = new THREE.BoxGeometry(length, 1.15, 1.55);
      const m = new THREE.Mesh(g, t === 3 ? seatAccentMat : seatBaseMat);
      m.position.set(0, 1.1 + t * 1.15, -t * 1.55);
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    }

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

    // Continuous intense under-roof floodlight halo strip
    const ledGeo = new THREE.BoxGeometry(length - 2, 0.42, 1.2);
    const led = new THREE.Mesh(ledGeo, haloLedMat);
    led.position.set(0, roofY - 1.55, 1.6);
    sg.add(led);
    disposables.push(ledGeo);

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

  const mBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ctx.specJerseyTex, roughness: 0.78 });
  const mLowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const mHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
  const mArmsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ctx.specJerseyTex, roughness: 0.74 });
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
      const ratio = quality === 'ULTRA' ? 0.65 : quality === 'HIGH' ? 0.45 : quality === 'MEDIUM' ? 0.25 : 0.12;
      crowdBody.count = Math.max(200, Math.round(fans.length * ratio));
      crowdLower.count = crowdBody.count;
      crowdHead.count = crowdBody.count;
      crowdArms.count = crowdBody.count;
      crowdArms.visible = quality !== 'LOW';
      gFlagMesh.count = Math.max(6, Math.round(flagSeeds.length * ratio));
      gPoleMesh.count = gFlagMesh.count;
    },
    applyAtmosphere(timeOfDay, weather) {
      activeTimeOfDay = timeOfDay;
      const isDay = timeOfDay === 'DAY';
      haloLedMat.emissiveIntensity = isDay ? (weather === 'CLEAR' ? 0.35 : 0.78) : 1.48;
      ledLowerMat.emissiveIntensity = isDay ? 0.36 : 0.74;
      ledUpperMat.emissiveIntensity = isDay ? 0.28 : 0.6;
      ctx.outerMat.color.setHex(isDay ? 0x263240 : 0x10161e);
    },
    update(_dt, elapsed, goalBoost) {
      ctx.crowdShaderUniforms.uCrowdTime.value = elapsed;
      ctx.crowdShaderUniforms.uExcitement.value = THREE.MathUtils.lerp(
        ctx.crowdShaderUniforms.uExcitement.value,
        THREE.MathUtils.clamp(goalBoost, 0, 1),
        0.08
      );
      if (goalBoost > 0.2) {
        const flash = Math.sin(elapsed * 15) > 0;
        ledLowerMat.emissive.setHex(flash ? 0xf5b700 : homeLedHex);
        ledUpperMat.emissive.setHex(flash ? 0xffffff : 0xf5b700);
        ledLowerMat.emissiveIntensity = 1.25;
        ledUpperMat.emissiveIntensity = 1.15;
      } else {
        ledLowerMat.emissive.setHex(0x0ea5e9);
        ledUpperMat.emissive.setHex(0xf5b700);
        ledLowerMat.emissiveIntensity = activeTimeOfDay === 'DAY' ? 0.36 : 0.74;
        ledUpperMat.emissiveIntensity = activeTimeOfDay === 'DAY' ? 0.28 : 0.6;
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

// Keep unused merge helper exported for potential future stadium details without dead-code warnings
export { mergeSimpleGeos };
