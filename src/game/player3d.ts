import * as THREE from 'three';
import { heightCanvasToNormalTexture } from './textures3d';
import type { CelebrationMotion } from './celebrations';
import type { StarJerseyStyle, TeamKit } from './types';

export interface PlayerAppearanceOverrides {
  hairStyle?: number;
  hairColor?: string | number;
  jerseyStyle?: StarJerseyStyle;
  bootColor?: string | number;
  bootSoleColor?: string | number;
}

export type SidelinePose =
  | 'BENCH_SIT'
  | 'WARMUP_JOG'
  | 'WARMUP_HIGH_KNEES'
  | 'WARMUP_STRETCH_LUNGE'
  | 'WARMUP_STRETCH_SIDE';

export type CoachAnimState =
  | 'PACE'
  | 'ARMS_CROSSED'
  | 'POINT_TACTICS'
  | 'CLAP'
  | 'CELEBRATE'
  | 'PROTEST';

export interface PlayerRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  setWetness: (wet: boolean) => void;
  updateAnim: (params: {
    dt: number;
    speed: number;
    stridePhase: number;
    isTackling: boolean;
    isDiving: boolean;
    diveDir: number;
    diveHeight?: number;
    kickSwing: number;
    kickKind?: 'SHOT' | 'PASS' | 'GK_KICK' | 'GK_PUNT';
    isDribbling?: boolean;
    isSprinting?: boolean;
    isGK?: boolean;
    isHoldingBall?: boolean;
    dribbleTouch?: number;
    celebrating: boolean;
    celebrationMotion?: CelebrationMotion;
    celebrationTime?: number;
    celebrationSpeed?: number;
    elapsed: number;
    lookYaw?: number;
    cardProtest?: boolean;
    throwInHold?: boolean;
    sidelinePose?: SidelinePose;
    sidelinePhase?: number;
  }) => void;
  dispose: () => void;
}

export interface OfficialRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  setWetness: (wet: boolean) => void;
  updateAnim: (params: {
    dt: number;
    speed: number;
    stridePhase: number;
    elapsed: number;
    lookYaw?: number;
    cardState?: 'NONE' | 'YELLOW' | 'RED';
    cardRaise?: number;
    whistleBlow?: boolean;
    flagRaised?: boolean;
  }) => void;
  dispose: () => void;
}

export interface CoachRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  setWetness: (wet: boolean) => void;
  updateAnim: (params: {
    dt: number;
    speed: number;
    stridePhase: number;
    elapsed: number;
    lookYaw?: number;
    state: CoachAnimState;
    statePhase?: number;
  }) => void;
  dispose: () => void;
}

export type PitchStaffRole = 'CAMERAMAN' | 'GANDULA' | 'SECURITY';

export interface PitchStaffRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  setWetness: (wet: boolean) => void;
  updateAnim: (params: {
    dt: number;
    speed: number;
    stridePhase: number;
    elapsed: number;
    lookYaw?: number;
    scanPhase?: number;
  }) => void;
  dispose: () => void;
}

const SKIN_TONES = [0xf0c29e, 0xd89d72, 0xb57548, 0x734224, 0xe8ba96, 0x8d5534];
const HAIR_COLORS = [
  0x121114, // Jet black
  0x261a14, // Deep espresso
  0x4b2f1f, // Warm chestnut
  0x6e4b30, // Light brown
  0x7d3a20, // Copper / auburn
  0xb98d44, // Golden blonde
  0xdfd3a5, // Platinum bleached
  0x242730, // Ash charcoal
];
const BOOT_COLORS = [0x111827, 0xef4444, 0xf59e0b, 0x06b6d4, 0xf8fafc, 0x8b5cf6];
const IRIS_PALETTE = [0x3b2618, 0x261810, 0x4b5d3b, 0x2d4f6e, 0x5d432c];

// Shared singleton GPU assets across all players & officials
let sharedFabricNormal: THREE.CanvasTexture | null = null;
let sharedSkinNormal: THREE.CanvasTexture | null = null;
let sharedHairNormal: THREE.CanvasTexture | null = null;
let sharedHairAlbedo: THREE.CanvasTexture | null = null;
let sharedLimbSkinTex: THREE.CanvasTexture | null = null;
let sharedBootTex: THREE.CanvasTexture | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedShadowMat: THREE.MeshBasicMaterial | null = null;

// Variant-cached 512x512 painted face detail maps (subtle blush, socket/jaw AO, feathered fade, stippled stubble)
const sharedFaceTexCache = new Map<string, THREE.CanvasTexture>();
const sharedShortsTexCache = new Map<string, THREE.CanvasTexture>();
const sharedSockTexCache = new Map<string, THREE.CanvasTexture>();

let sharedTorsoGeo: THREE.BufferGeometry | null = null;
let sharedTuckedTorsoGeo: THREE.BufferGeometry | null = null;
let sharedCollarGeo: THREE.BufferGeometry | null = null;
let sharedNeckTrapsGeo: THREE.BufferGeometry | null = null;
let sharedPelvisGeo: THREE.BufferGeometry | null = null;
let sharedShortsHemGeo: THREE.BufferGeometry | null = null;
let sharedShoulderSleeveGeo: THREE.BufferGeometry | null = null;
let sharedShoulderCuffTrimGeo: THREE.BufferGeometry | null = null;
let sharedThighGeo: THREE.BufferGeometry | null = null;
let sharedKneeCapGeo: THREE.BufferGeometry | null = null;
let sharedCalfGeo: THREE.BufferGeometry | null = null;
let sharedUpperArmGeo: THREE.BufferGeometry | null = null;
let sharedElbowCapGeo: THREE.BufferGeometry | null = null;
let sharedForeArmGeo: THREE.BufferGeometry | null = null;
let sharedBootGeo: THREE.BufferGeometry | null = null;
let sharedBootSoleGeo: THREE.BufferGeometry | null = null;
let sharedCleatStudsGeo: THREE.BufferGeometry | null = null;
let sharedHeadGeo: THREE.BufferGeometry | null = null;

let sharedLeftHandGeo: THREE.BufferGeometry | null = null;
let sharedRightHandGeo: THREE.BufferGeometry | null = null;
let sharedLeftGloveGeo: THREE.BufferGeometry | null = null;
let sharedRightGloveGeo: THREE.BufferGeometry | null = null;

let sharedLeftEarGeo: THREE.BufferGeometry | null = null;
let sharedRightEarGeo: THREE.BufferGeometry | null = null;
let sharedNoseGeo: THREE.BufferGeometry | null = null;
let sharedMouthShadowGeo: THREE.BufferGeometry | null = null;
let sharedEyebrowLeftGeo: THREE.BufferGeometry | null = null;
let sharedEyebrowRightGeo: THREE.BufferGeometry | null = null;

const sharedHairGeoCache = new Map<number, { hairGeo: THREE.BufferGeometry; bandGeo?: THREE.BufferGeometry }>();

/**
 * Deterministic PRNG for clean repeatable procedural textures (pores, stubble, hair strands).
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Remaps LatheGeometry V coordinates to exact physical vertical height [0..1]
 * instead of uneven point-index spacing, so painted face/jersey/sock maps align accurately.
 */
function normalizeVerticalUVs(geo: THREE.BufferGeometry, minYOverride?: number, maxYOverride?: number): void {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  let minY = minYOverride ?? Infinity;
  let maxY = maxYOverride ?? -Infinity;
  if (minYOverride === undefined || maxYOverride === undefined) {
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (minYOverride === undefined && y < minY) minY = y;
      if (maxYOverride === undefined && y > maxY) maxY = y;
    }
  }
  const span = Math.max(0.0001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const v = THREE.MathUtils.clamp((pos.getY(i) - minY) / span, 0, 1);
    uv.setY(i, v);
  }
  uv.needsUpdate = true;
}

/**
 * Merges static sub-geometries into a single clean BufferGeometry and disposes intermediates.
 */
function mergeSimpleGeos(geos: THREE.BufferGeometry[], disposeInputs = true): THREE.BufferGeometry {
  const nonIndexed: THREE.BufferGeometry[] = [];
  const clones: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const raw of geos) {
    let g = raw;
    if (raw.index) {
      g = raw.toNonIndexed();
      clones.push(g);
    }
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    if (pos) {
      totalVerts += pos.count;
      nonIndexed.push(g);
    }
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const i3 = (vOffset + i) * 3;
      const i2 = (vOffset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);

      if (norm) {
        normals[i3] = norm.getX(i);
        normals[i3 + 1] = norm.getY(i);
        normals[i3 + 2] = norm.getZ(i);
      } else {
        normals[i3 + 1] = 1;
      }

      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }
    vOffset += count;
  }

  for (const c of clones) c.dispose();
  if (disposeInputs) {
    for (const raw of geos) raw.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function getFabricNormalTexture(): THREE.CanvasTexture {
  if (sharedFabricNormal) return sharedFabricNormal;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 14 : -8) + Math.sin(y * 0.45) * 6;
      const v = Math.max(70, Math.min(190, Math.round(128 + weave + ((x * 7 + y * 13) % 12) - 6)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  sharedFabricNormal = heightCanvasToNormalTexture(c, 1.05, 2);
  sharedFabricNormal.wrapS = THREE.RepeatWrapping;
  sharedFabricNormal.wrapT = THREE.RepeatWrapping;
  sharedFabricNormal.repeat.set(5, 5);
  return sharedFabricNormal;
}

function getSkinNormalTexture(): THREE.CanvasTexture {
  if (sharedSkinNormal) return sharedSkinNormal;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(1337);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const pore = rand() > 0.94 ? -12 : (rand() - 0.5) * 8;
      const v = Math.max(96, Math.min(162, Math.round(128 + pore)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  sharedSkinNormal = heightCanvasToNormalTexture(c, 0.24, 1);
  sharedSkinNormal.wrapS = THREE.RepeatWrapping;
  sharedSkinNormal.wrapT = THREE.RepeatWrapping;
  sharedSkinNormal.repeat.set(4, 4);
  return sharedSkinNormal;
}

function getHairNormalTexture(): THREE.CanvasTexture {
  if (sharedHairNormal) return sharedHairNormal;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(4242);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x++) {
    const base = 110 + rand() * 36;
    ctx.strokeStyle = `rgb(${Math.round(base)},${Math.round(base)},${Math.round(base)})`;
    ctx.lineWidth = 1 + rand() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 6, s * 0.33, x + (rand() - 0.5) * 6, s * 0.66, x + (rand() - 0.5) * 3, s);
    ctx.stroke();
  }
  sharedHairNormal = heightCanvasToNormalTexture(c, 1.8, 2);
  sharedHairNormal.wrapS = THREE.RepeatWrapping;
  sharedHairNormal.wrapT = THREE.RepeatWrapping;
  sharedHairNormal.repeat.set(3, 2);
  return sharedHairNormal;
}

function getHairAlbedoTexture(): THREE.CanvasTexture {
  if (sharedHairAlbedo) return sharedHairAlbedo;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(8881);
  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 650; i++) {
    const x = rand() * s;
    const tone = Math.round(175 + rand() * 78);
    ctx.strokeStyle = `rgb(${tone},${tone},${tone})`;
    ctx.lineWidth = 0.8 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 8, s * 0.5, x + (rand() - 0.5) * 5, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  sharedHairAlbedo = tex;
  return tex;
}

function getLimbSkinTexture(): THREE.CanvasTexture {
  if (sharedLimbSkinTex) return sharedLimbSkinTex;
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Subtle muscle-end AO near shorts hem / ankle / elbow
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(72, 40, 28, 0.14)');
  vGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.84, 'rgba(110, 62, 46, 0.06)');
  vGrad.addColorStop(1, 'rgba(68, 38, 28, 0.14)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Gentle front quad / bicep warmth
  for (const fx of [0, w]) {
    const gMid = ctx.createRadialGradient(fx, h * 0.45, 6, fx, h * 0.45, 82);
    gMid.addColorStop(0, 'rgba(255, 240, 232, 0.10)');
    gMid.addColorStop(0.65, 'rgba(205, 118, 96, 0.06)');
    gMid.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gMid;
    ctx.fillRect(fx - 86, 0, 172, h);
  }

  // Lateral muscle definition shadows
  for (const sx of [w * 0.25, w * 0.75]) {
    const gSide = ctx.createRadialGradient(sx, h * 0.5, 4, sx, h * 0.5, 42);
    gSide.addColorStop(0, 'rgba(72, 38, 28, 0.09)');
    gSide.addColorStop(1, 'rgba(72, 38, 28, 0)');
    ctx.fillStyle = gSide;
    ctx.fillRect(sx - 44, 0, 88, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedLimbSkinTex = tex;
  return tex;
}

// Head physical Y range shared by geometry, UV normalization, hair cap & face texture!
const HEAD_MIN_Y = -0.118;
const HEAD_MAX_Y = 0.124;

function headYToCanvasY(y: number, h: number): number {
  const v = THREE.MathUtils.clamp((y - HEAD_MIN_Y) / (HEAD_MAX_Y - HEAD_MIN_Y), 0, 1);
  return (1 - v) * h;
}

/**
 * High-realism 512x512 face texture painted using EXACT physical head-Y coordinates!
 * Zero white polygon mask seams, zero pale clown ring around mouth, smooth feathered barber fade.
 * UV convention: u=0/1 -> +Z (front face), u=0.25 -> +X (left cheek/ear), u=0.5 -> -Z (nape), u=0.75 -> -X.
 */
function getFaceDetailTexture(
  hairColor: number,
  beardMode: 'CLEAN' | 'STUBBLE' | 'BOXED' | 'GOATEE' | 'MUSTACHE',
  hairFadeLevel: 'LOW' | 'MID' | 'HIGH'
): THREE.CanvasTexture {
  const key = `v3_${hairColor.toString(16)}_${beardMode}_${hairFadeLevel}`;
  const existing = sharedFaceTexCache.get(key);
  if (existing) return existing;

  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32((hairColor & 0xffffff) + beardMode.length * 919);

  // Neutral white base multiplied cleanly by skinColor
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const hCol = new THREE.Color(hairColor);
  const hr = Math.round(hCol.r * 255);
  const hg = Math.round(hCol.g * 255);
  const hb = Math.round(hCol.b * 255);

  const fy = (headY: number) => headYToCanvasY(headY, h);

  // 1. Subtle natural skin subsurface warmth & under-chin AO
  const vAO = ctx.createLinearGradient(0, 0, 0, h);
  vAO.addColorStop(0, 'rgba(245, 224, 212, 0.08)');
  vAO.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  vAO.addColorStop(0.84, 'rgba(68, 38, 28, 0.14)');
  vAO.addColorStop(1, 'rgba(42, 24, 18, 0.34)');
  ctx.fillStyle = vAO;
  ctx.fillRect(0, 0, w, h);

  // 2. Smooth organic skin tone variation across face/neck (very subtle, zero speckle noise)
  for (let i = 0; i < 900; i++) {
    const px = rand() * w;
    const py = fy(0.09) + rand() * (fy(-0.11) - fy(0.09));
    const r = 1.5 + rand() * 3.0;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(210, 122, 98, 0.03)' : 'rgba(82, 48, 36, 0.025)';
    ctx.fillRect(px, py, r, r);
  }

  // 3. Seamless barber scalp fade painted around sides/back/crown — NEVER touches front face!
  // Front face occupies u in [0, 0.145] and [0.855, 1.0] (i.e. x in [0..74] and [438..512]).
  // Sides/back occupy x in [80..432].
  const fadeBotHeadY = hairFadeLevel === 'LOW' ? -0.025 : hairFadeLevel === 'MID' ? 0.005 : 0.03;
  const fadeTopPx = fy(0.095);
  const fadeBotPx = fy(fadeBotHeadY);
  const backGrad = ctx.createLinearGradient(0, fadeTopPx, 0, fadeBotPx);
  backGrad.addColorStop(0, `rgba(${hr},${hg},${hb},0.92)`);
  backGrad.addColorStop(0.45, `rgba(${hr},${hg},${hb},0.68)`);
  backGrad.addColorStop(0.78, `rgba(${hr},${hg},${hb},0.22)`);
  backGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);

  // Paint crown completely from top down to hairline height on sides/back
  ctx.fillStyle = `rgba(${hr},${hg},${hb},0.92)`;
  ctx.fillRect(0, 0, w, fy(0.088));

  // Taper cleanly across sides & back with smooth horizontal feather toward temples (x~78..108 & 404..434)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(74, fy(0.088));
  ctx.quadraticCurveTo(96, fy(0.035), 116, fy(fadeBotHeadY));
  ctx.lineTo(396, fy(fadeBotHeadY));
  ctx.quadraticCurveTo(416, fy(0.035), 438, fy(0.088));
  ctx.closePath();
  ctx.fillStyle = backGrad;
  ctx.fill();
  ctx.restore();

  // Soft feathered stipple dots along the side/nape fade transition
  ctx.fillStyle = `rgba(${hr},${hg},${hb},0.22)`;
  for (let i = 0; i < 650; i++) {
    const sx = 86 + rand() * 340;
    const t = rand();
    const sy = fadeTopPx + t * (fadeBotPx - fadeTopPx);
    if (rand() < (1 - t) * 0.9) {
      ctx.fillRect(sx, sy, 1.5, 2.2);
    }
  }

  // 4. Paint front face anatomy symmetrically across u=0 (x=0) and u=1 (x=w)
  const paintFront = (fx: number) => {
    // Soft feathered front hairline transitioning down from crown onto forehead (y=0.09..0.068)
    const hlGrad = ctx.createLinearGradient(0, fy(0.094), 0, fy(0.066));
    hlGrad.addColorStop(0, `rgba(${hr},${hg},${hb},0.88)`);
    hlGrad.addColorStop(0.45, `rgba(${hr},${hg},${hb},0.35)`);
    hlGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
    ctx.fillStyle = hlGrad;
    ctx.beginPath();
    ctx.moveTo(fx - 84, fy(0.096));
    ctx.lineTo(fx + 84, fy(0.096));
    ctx.lineTo(fx + 88, fy(0.064));
    ctx.quadraticCurveTo(fx, fy(0.072), fx - 88, fy(0.064));
    ctx.closePath();
    ctx.fill();

    // Soft sideburn taper hugging ears cleanly
    for (const side of [-1, 1]) {
      const sbx = fx + side * 86;
      const gSide = ctx.createRadialGradient(sbx, fy(0.02), 4, sbx, fy(0.02), 28);
      gSide.addColorStop(0, `rgba(${hr},${hg},${hb},0.34)`);
      gSide.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
      ctx.fillStyle = gSide;
      ctx.fillRect(sbx - 28, fy(0.06), 56, 90);
    }

    // Gentle forehead highlight
    const gFh = ctx.createRadialGradient(fx, fy(0.056), 4, fx, fy(0.056), 48);
    gFh.addColorStop(0, 'rgba(255, 245, 234, 0.14)');
    gFh.addColorStop(1, 'rgba(255, 245, 234, 0)');
    ctx.fillStyle = gFh;
    ctx.fillRect(fx - 52, fy(0.088), 104, 80);

    // Subtle glabella & upper orbital shadow
    for (const side of [-1, 1]) {
      const ex = fx + side * 24;
      const ey = fy(0.014);
      const gEye = ctx.createRadialGradient(ex, ey, 3, ex, ey, 22);
      gEye.addColorStop(0, 'rgba(56, 32, 24, 0.24)');
      gEye.addColorStop(0.55, 'rgba(72, 42, 32, 0.11)');
      gEye.addColorStop(1, 'rgba(72, 42, 32, 0)');
      ctx.fillStyle = gEye;
      ctx.fillRect(ex - 24, ey - 24, 48, 48);

      // Soft crease above upper eyelid
      ctx.strokeStyle = 'rgba(62, 36, 26, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 12, ey - 7);
      ctx.quadraticCurveTo(ex, ey - 12, ex + side * 13, ey - 6);
      ctx.stroke();

      // Natural warm cheekbone blush
      const cx = fx + side * 42;
      const cy = fy(-0.012);
      const gCheek = ctx.createRadialGradient(cx, cy, 4, cx, cy, 32);
      gCheek.addColorStop(0, 'rgba(216, 98, 78, 0.17)');
      gCheek.addColorStop(1, 'rgba(216, 98, 78, 0)');
      ctx.fillStyle = gCheek;
      ctx.fillRect(cx - 34, cy - 34, 68, 68);

      // Sculpted hollow beneath cheekbone (chiseled athletic jaw!)
      const hx = fx + side * 50;
      const hy = fy(-0.044);
      const gHol = ctx.createRadialGradient(hx, hy, 3, hx, hy, 28);
      gHol.addColorStop(0, 'rgba(68, 40, 28, 0.16)');
      gHol.addColorStop(1, 'rgba(68, 40, 28, 0)');
      ctx.fillStyle = gHol;
      ctx.fillRect(hx - 30, hy - 30, 60, 60);

      // Soft nasolabial contour
      ctx.strokeStyle = 'rgba(72, 42, 30, 0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx + side * 14, fy(-0.016));
      ctx.quadraticCurveTo(fx + side * 26, fy(-0.036), fx + side * 24, fy(-0.058));
      ctx.stroke();

      // Feathered painted eyebrow base matching 3D brow arch above eye
      ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.55)`;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx + side * 11, fy(0.034));
      ctx.quadraticCurveTo(fx + side * 26, fy(0.039), fx + side * 40, fy(0.031));
      ctx.stroke();
    }

    // Subtle nose warmth + under-nose shadow
    const gNoseTip = ctx.createRadialGradient(fx, fy(-0.012), 2, fx, fy(-0.012), 14);
    gNoseTip.addColorStop(0, 'rgba(220, 108, 86, 0.16)');
    gNoseTip.addColorStop(1, 'rgba(220, 108, 86, 0)');
    ctx.fillStyle = gNoseTip;
    ctx.fillRect(fx - 16, fy(-0.012) - 16, 32, 32);

    const gUnderNose = ctx.createRadialGradient(fx, fy(-0.024), 2, fx, fy(-0.024), 12);
    gUnderNose.addColorStop(0, 'rgba(54, 28, 20, 0.28)');
    gUnderNose.addColorStop(1, 'rgba(54, 28, 20, 0)');
    ctx.fillStyle = gUnderNose;
    ctx.fillRect(fx - 14, fy(-0.024) - 12, 28, 24);

    // Painted realistic subtle beard stubble / boxed short beard (NO white cutout ring around lips!)
    if (beardMode !== 'CLEAN') {
      const alpha =
        beardMode === 'STUBBLE' ? 0.26 : beardMode === 'BOXED' ? 0.44 : 0.36;

      if (beardMode === 'STUBBLE' || beardMode === 'BOXED') {
        // Upper lip mustache shadow (ends cleanly above upper lip line at y=-0.044)
        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 4, fx, fy(-0.036), 24);
        gMu.addColorStop(0, `rgba(${hr},${hg},${hb},${alpha * 0.9})`);
        gMu.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 26, fy(-0.028), 52, fy(-0.046) - fy(-0.028));

        // Lower chin & jawline beard wrapping smoothly around jaw, leaving lip area naturally open!
        const gJawBeard = ctx.createRadialGradient(fx, fy(-0.092), 14, fx, fy(-0.088), 86);
        gJawBeard.addColorStop(0, `rgba(${hr},${hg},${hb},${alpha * 0.95})`);
        gJawBeard.addColorStop(0.65, `rgba(${hr},${hg},${hb},${alpha * 0.65})`);
        gJawBeard.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(fx - 86, fy(-0.015));
        ctx.quadraticCurveTo(fx - 56, fy(-0.056), fx - 24, fy(-0.062));
        ctx.quadraticCurveTo(fx, fy(-0.066), fx + 24, fy(-0.062));
        ctx.quadraticCurveTo(fx + 56, fy(-0.056), fx + 86, fy(-0.015));
        ctx.lineTo(fx + 90, fy(-0.072));
        ctx.quadraticCurveTo(fx + 66, fy(-0.118), fx, fy(-0.118));
        ctx.quadraticCurveTo(fx - 66, fy(-0.118), fx - 90, fy(-0.072));
        ctx.closePath();
        ctx.fillStyle = gJawBeard;
        ctx.fill();

        // Fine beard follicle stipples
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},${alpha * 0.85})`;
        ctx.lineWidth = 1.0;
        for (let i = 0; i < 320; i++) {
          const sx = fx + (rand() - 0.5) * 144;
          const sy = fy(-0.058) + rand() * (fy(-0.116) - fy(-0.058));
          const inMouth = Math.abs(sx - fx) < 22 && sy < fy(-0.064);
          if (inMouth) continue;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rand() - 0.5) * 1.2, sy + 2.4);
          ctx.stroke();
        }
        ctx.restore();
      } else if (beardMode === 'GOATEE') {
        const gCh = ctx.createRadialGradient(fx, fy(-0.088), 4, fx, fy(-0.088), 28);
        gCh.addColorStop(0, `rgba(${hr},${hg},${hb},0.48)`);
        gCh.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.fillStyle = gCh;
        ctx.fillRect(fx - 30, fy(-0.064), 60, fy(-0.116) - fy(-0.064));

        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 3, fx, fy(-0.036), 22);
        gMu.addColorStop(0, `rgba(${hr},${hg},${hb},0.44)`);
        gMu.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 24, fy(-0.026), 48, 22);
      } else if (beardMode === 'MUSTACHE') {
        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 3, fx, fy(-0.036), 26);
        gMu.addColorStop(0, `rgba(${hr},${hg},${hb},0.48)`);
        gMu.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 28, fy(-0.026), 56, 22);
      }
    }

    // Soft natural painted lips (realistic muted rosy-brown tint, NO goofy floating capsules!)
    const mouthY = fy(-0.052);
    // Upper lip Cupid's bow
    ctx.fillStyle = 'rgba(154, 78, 72, 0.42)';
    ctx.beginPath();
    ctx.moveTo(fx - 18, mouthY);
    ctx.quadraticCurveTo(fx - 8, mouthY - 6, fx, mouthY - 4);
    ctx.quadraticCurveTo(fx + 8, mouthY - 6, fx + 18, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 2, fx - 18, mouthY);
    ctx.closePath();
    ctx.fill();

    // Lower lip softer pillow shade
    ctx.fillStyle = 'rgba(168, 86, 80, 0.36)';
    ctx.beginPath();
    ctx.moveTo(fx - 16, mouthY + 1);
    ctx.quadraticCurveTo(fx, mouthY + 10, fx + 16, mouthY + 1);
    ctx.quadraticCurveTo(fx, mouthY + 2, fx - 16, mouthY + 1);
    ctx.closePath();
    ctx.fill();

    // Soft parting shadow between lips
    ctx.strokeStyle = 'rgba(58, 24, 20, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx - 17, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 2.2, fx + 17, mouthY);
    ctx.stroke();

    // Under-lip chin shadow crease
    const gLab = ctx.createRadialGradient(fx, fy(-0.068), 2, fx, fy(-0.068), 16);
    gLab.addColorStop(0, 'rgba(58, 30, 22, 0.20)');
    gLab.addColorStop(1, 'rgba(58, 30, 22, 0)');
    ctx.fillStyle = gLab;
    ctx.fillRect(fx - 18, fy(-0.068) - 14, 36, 28);

    // Subtle under-jawline AO
    const gJaw = ctx.createLinearGradient(0, fy(-0.088), 0, fy(-0.118));
    gJaw.addColorStop(0, 'rgba(48, 26, 18, 0)');
    gJaw.addColorStop(1, 'rgba(48, 26, 18, 0.34)');
    ctx.fillStyle = gJaw;
    ctx.fillRect(fx - 86, fy(-0.088), 172, fy(-0.118) - fy(-0.088));
  };
  paintFront(0);
  paintFront(w);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sharedFaceTexCache.set(key, tex);
  return tex;
}

/**
 * Clean tailored athletic shorts texture with crisp side contrast stripe panel + subtle fabric drape shadows.
 */
function getShortsTexture(baseColor: string, stripeColor: string): THREE.CanvasTexture {
  const key = `v2_${baseColor}_${stripeColor}`;
  const cached = sharedShortsTexCache.get(key);
  if (cached) return cached;

  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, s, s);

  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, 'rgba(0,0,0,0.18)');
  grad.addColorStop(0.22, 'rgba(0,0,0,0.02)');
  grad.addColorStop(0.84, 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle vertical tailoring folds
  for (let i = 0; i < 6; i++) {
    const x = 44 + i * 86;
    const gFold = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
    gFold.addColorStop(0, 'rgba(0,0,0,0)');
    gFold.addColorStop(0.5, 'rgba(0,0,0,0.07)');
    gFold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gFold;
    ctx.fillRect(x - 18, 0, 36, s);
  }

  // Crisp contrast side stripe panels (u=0.25 -> x=128, u=0.75 -> x=384)
  ctx.fillStyle = stripeColor;
  ctx.fillRect(112, 0, 32, s);
  ctx.fillRect(368, 0, 32, s);

  // Double-stitched hem line
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, s - 22, s, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, s - 18, s, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sharedShortsTexCache.set(key, tex);
  return tex;
}

/**
 * Ribbed athletic football sock texture with sharp reference-style turnover stripe bands.
 */
function getSockTexture(baseColor: string, accentColor: string): THREE.CanvasTexture {
  const key = `v2_${baseColor}_${accentColor}`;
  const cached = sharedSockTexCache.get(key);
  if (cached) return cached;

  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, s, s);

  for (let x = 0; x < s; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 2, s);
  }

  // Turnover top cuff band (reference crisp blue/white stripes near knee)
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 0, s, 8);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 22, s, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 44, s, 4);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 52, s, 8);

  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, 'rgba(0,0,0,0.10)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sharedSockTexCache.set(key, tex);
  return tex;
}

function getBootDetailTexture(): THREE.CanvasTexture {
  if (sharedBootTex) return sharedBootTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, s, s);

  const rand = mulberry32(9001);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * s, rand() * s, 2, 2);
  }

  const drawLaces = (lx: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(lx - 13, 68, 26, 98);
    ctx.strokeStyle = 'rgba(248,250,252,0.86)';
    ctx.lineWidth = 3;
    for (let y = 78; y < 160; y += 16) {
      ctx.beginPath();
      ctx.moveTo(lx - 11, y);
      ctx.lineTo(lx + 11, y + 7);
      ctx.moveTo(lx + 11, y);
      ctx.lineTo(lx - 11, y + 7);
      ctx.stroke();
    }
  };
  drawLaces(0);
  drawLaces(s);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.moveTo(35, 175);
  ctx.quadraticCurveTo(64, 150, 96, 132);
  ctx.lineTo(96, 145);
  ctx.quadraticCurveTo(64, 165, 35, 188);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(221, 175);
  ctx.quadraticCurveTo(192, 150, 160, 132);
  ctx.lineTo(160, 145);
  ctx.quadraticCurveTo(192, 165, 221, 188);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, s - 24, s, 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedBootTex = tex;
  return tex;
}

function getContactShadowMaterial(): THREE.MeshBasicMaterial {
  if (sharedShadowMat) return sharedShadowMat;
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  g.addColorStop(0.5, 'rgba(0, 0, 0, 0.25)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  sharedShadowTex = new THREE.CanvasTexture(c);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  sharedShadowMat = new THREE.MeshBasicMaterial({
    map: sharedShadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return sharedShadowMat;
}

/**
 * Sleek athletic jersey torso matching the reference silhouette (~1.84m athlete):
 * broad sloped shoulders/traps flowing cleanly into integrated deltoid sleeves,
 * defined pecs, lean athletic waist, crisp untucked hem over shorts, and uniform vertical UVs!
 */
function getTorsoGeo(): THREE.BufferGeometry {
  if (sharedTorsoGeo) return sharedTorsoGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.305),
    new THREE.Vector2(0.184, -0.298), // crisp untucked hem overlapping shorts smoothly
    new THREE.Vector2(0.172, -0.235),
    new THREE.Vector2(0.162, -0.13),  // lean athletic waist
    new THREE.Vector2(0.176, -0.02),  // lower ribcage / obliques
    new THREE.Vector2(0.204, 0.085),  // lats flare
    new THREE.Vector2(0.228, 0.175),  // pectoral chest width
    new THREE.Vector2(0.232, 0.225),  // shoulder/clavicle line matching sleeve pivot (±0.228)
    new THREE.Vector2(0.188, 0.268),  // sloped trapezius
    new THREE.Vector2(0.092, 0.288),  // crisp neck opening
    new THREE.Vector2(0.0, 0.284),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.scale(1.04, 1.0, 0.68);

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const theta = Math.atan2(x, z);

    // Athletic pectoral chest definition (+Z) with subtle sternum dip
    if (z > 0.02 && y > 0.04 && y < 0.24) {
      const pecH = Math.sin(((y - 0.04) / 0.20) * Math.PI);
      const sternum = 1 - Math.exp(-(x * x) / 0.0018);
      z += pecH * sternum * 0.024;
    }

    // Subtle fabric tension ripples around waist/lower torso
    if (y > -0.28 && y < 0.06) {
      const wf = Math.sin(((y + 0.28) / 0.34) * Math.PI);
      const ripple = 1 + Math.sin(y * 32 + theta * 2) * 0.008 * wf;
      x *= ripple;
      z *= ripple;
    }

    // Dorsal spinal groove & scapula contour on back (-Z)
    if (z < -0.02 && y > -0.08 && y < 0.24) {
      const backH = Math.sin(((y + 0.08) / 0.32) * Math.PI);
      const spine = Math.exp(-(x * x) / 0.0014);
      const blade = Math.exp(-((Math.abs(x) - 0.086) ** 2) / 0.0028);
      z += spine * backH * 0.014;
      z -= blade * backH * 0.013;
    }

    // Clean front V-neck neckline scoop hugging the collar trim
    if (y > 0.258 && z > 0.01 && Math.abs(x) < 0.088) {
      const vDip = Math.pow(1 - Math.abs(x) / 0.088, 1.4);
      y -= vDip * 0.044;
    }

    pos.setXYZ(i, x, y, z);
  }

  normalizeVerticalUVs(geo, -0.305, 0.288);
  geo.computeVertexNormals();
  sharedTorsoGeo = geo;
  return geo;
}

/**
 * Tucked-in athletic jersey torso whose lower waist tapers cleanly inside the shorts waistband.
 */
function getTuckedTorsoGeo(): THREE.BufferGeometry {
  if (sharedTuckedTorsoGeo) return sharedTuckedTorsoGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.275),
    new THREE.Vector2(0.138, -0.270), // tucked cleanly inside shorts pelvis
    new THREE.Vector2(0.148, -0.215),
    new THREE.Vector2(0.156, -0.13),  // fitted waist
    new THREE.Vector2(0.175, -0.02),  // lower ribcage
    new THREE.Vector2(0.204, 0.085),  // lats flare
    new THREE.Vector2(0.228, 0.175),  // pectoral chest width
    new THREE.Vector2(0.232, 0.225),  // shoulder/clavicle line
    new THREE.Vector2(0.188, 0.268),  // sloped trapezius
    new THREE.Vector2(0.092, 0.288),  // neck opening
    new THREE.Vector2(0.0, 0.284),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.scale(1.04, 1.0, 0.68);

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const theta = Math.atan2(x, z);

    if (z > 0.02 && y > 0.04 && y < 0.24) {
      const pecH = Math.sin(((y - 0.04) / 0.20) * Math.PI);
      const sternum = 1 - Math.exp(-(x * x) / 0.0018);
      z += pecH * sternum * 0.024;
    }

    if (y > -0.22 && y < 0.06) {
      const wf = Math.sin(((y + 0.22) / 0.28) * Math.PI);
      const ripple = 1 + Math.sin(y * 32 + theta * 2) * 0.006 * wf;
      x *= ripple;
      z *= ripple;
    }

    if (z < -0.02 && y > -0.08 && y < 0.24) {
      const backH = Math.sin(((y + 0.08) / 0.32) * Math.PI);
      const spine = Math.exp(-(x * x) / 0.0014);
      const blade = Math.exp(-((Math.abs(x) - 0.086) ** 2) / 0.0028);
      z += spine * backH * 0.014;
      z -= blade * backH * 0.013;
    }

    if (y > 0.258 && z > 0.01 && Math.abs(x) < 0.088) {
      const vDip = Math.pow(1 - Math.abs(x) / 0.088, 1.4);
      y -= vDip * 0.044;
    }

    pos.setXYZ(i, x, y, z);
  }

  normalizeVerticalUVs(geo, -0.305, 0.288);
  geo.computeVertexNormals();
  sharedTuckedTorsoGeo = geo;
  return geo;
}

/**
 * Crisp V-neck athletic collar hugging the exact neckline curve (NO floating triangle sticker!).
 */
function getCollarTrimGeo(): THREE.BufferGeometry {
  if (sharedCollarGeo) return sharedCollarGeo;
  const collarRing = new THREE.TorusGeometry(0.091, 0.011, 10, 32);
  collarRing.rotateX(Math.PI / 2 + 0.14);
  collarRing.scale(1.04, 1.0, 0.78);
  const pos = collarRing.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.015 && Math.abs(x) < 0.082) {
      const t = 1 - Math.abs(x) / 0.082;
      y -= Math.pow(t, 1.35) * 0.048;
    }
    pos.setXYZ(i, x, y, z);
  }
  collarRing.computeVertexNormals();
  collarRing.translate(0, 0.282, 0.004);
  sharedCollarGeo = collarRing;
  return collarRing;
}

/**
 * Seamless neck + trapezius slope flaring smoothly inside the torso collar and front V-neck!
 */
function getNeckTrapsGeo(): THREE.BufferGeometry {
  if (sharedNeckTrapsGeo) return sharedNeckTrapsGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.072),
    new THREE.Vector2(0.092, -0.068), // seats cleanly inside torso collar & chest (no poke-through)
    new THREE.Vector2(0.070, -0.022), // trapezius slope tucked inside collar rim
    new THREE.Vector2(0.054, 0.028),  // athletic neck base
    new THREE.Vector2(0.050, 0.085),  // mid neck
    new THREE.Vector2(0.052, 0.145),  // seats cleanly inside jaw/cranium
    new THREE.Vector2(0.0, 0.148),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.02, 1.0, 0.78);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Gentle forward throat contour inside the front V-neck dip without protruding through shirt
    if (z > 0.02 && y < -0.01 && Math.abs(x) < 0.054) {
      const f = Math.min(1, (-y - 0.01) / 0.05) * Math.cos((Math.abs(x) / 0.054) * Math.PI * 0.5);
      z += f * 0.008;
    }
    if (z > 0.03 && y > 0.035 && y < 0.075 && Math.abs(x) < 0.016) {
      z += 0.004 * Math.cos((Math.abs(x) / 0.016) * Math.PI * 0.5);
    }
    pos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedNeckTrapsGeo = geo;
  return sharedNeckTrapsGeo;
}

/**
 * Seamless hemispherical-top deltoid sleeve cap centered RIGHT at the shoulder pivot inside the torso!
 * Zero detached sausage bulge at rest, zero exposed gap when arm swings.
 */
function getShoulderSleeveGeo(): THREE.BufferGeometry {
  if (sharedShoulderSleeveGeo) return sharedShoulderSleeveGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.152),
    new THREE.Vector2(0.058, -0.150), // snug sleeve hem opening around bicep
    new THREE.Vector2(0.064, -0.095),
    new THREE.Vector2(0.071, -0.03),
    new THREE.Vector2(0.072, 0.01),   // matches rounded shoulder sphere pivot!
    new THREE.Vector2(0.066, 0.045),
    new THREE.Vector2(0.046, 0.068),
    new THREE.Vector2(0.0, 0.074),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(0.98, 1.0, 1.02);
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedShoulderSleeveGeo = geo;
  return sharedShoulderSleeveGeo;
}

function getShoulderCuffTrimGeo(): THREE.BufferGeometry {
  if (sharedShoulderCuffTrimGeo) return sharedShoulderCuffTrimGeo;
  const trim = new THREE.CylinderGeometry(0.0605, 0.059, 0.022, 24);
  trim.scale(0.98, 1.0, 1.02);
  trim.translate(0, -0.145, 0);
  sharedShoulderCuffTrimGeo = trim;
  return sharedShoulderCuffTrimGeo;
}

function getThighGeo(): THREE.BufferGeometry {
  if (sharedThighGeo) return sharedThighGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.061, -0.215), // sleek knee insertion
    new THREE.Vector2(0.076, -0.115), // teardrop vastus medialis
    new THREE.Vector2(0.089, -0.01),  // muscular mid-quad
    new THREE.Vector2(0.098, 0.11),   // upper thigh
    new THREE.Vector2(0.095, 0.215),
    new THREE.Vector2(0.0, 0.215),
  ];
  const geo = new THREE.LatheGeometry(pts, 26);
  geo.scale(0.95, 1.0, 1.05);

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.01 && y > -0.18 && y < 0.15) {
      const q = Math.sin(((y + 0.18) / 0.33) * Math.PI);
      z += q * 0.012;
    }
    if (z < -0.015 && y > -0.12 && y < 0.16) {
      const h = Math.sin(((y + 0.12) / 0.28) * Math.PI);
      z -= h * 0.009;
    }
    pos.setXYZ(i, x, y, z);
  }

  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedThighGeo = geo;
  return geo;
}

function getKneeCapGeo(): THREE.BufferGeometry {
  if (sharedKneeCapGeo) return sharedKneeCapGeo;
  const joint = new THREE.SphereGeometry(0.062, 18, 14);
  joint.scale(0.94, 0.98, 1.02);

  const patella = new THREE.SphereGeometry(0.022, 10, 8);
  patella.scale(1.02, 1.12, 0.55);
  patella.translate(0, 0.01, 0.049);

  sharedKneeCapGeo = mergeSimpleGeos([joint, patella]);
  return sharedKneeCapGeo;
}

function getCalfGeo(): THREE.BufferGeometry {
  if (sharedCalfGeo) return sharedCalfGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.215),
    new THREE.Vector2(0.039, -0.215), // slim athletic ankle
    new THREE.Vector2(0.046, -0.105), // Achilles taper
    new THREE.Vector2(0.072, 0.048),  // gastrocnemius calf peak
    new THREE.Vector2(0.069, 0.145),  // shin guard zone
    new THREE.Vector2(0.065, 0.205),  // flush with knee joint
    new THREE.Vector2(0.0, 0.205),
  ];
  const geo = new THREE.LatheGeometry(pts, 26);
  geo.scale(0.95, 1.0, 1.06);

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z < -0.012 && y > -0.05 && y < 0.165) {
      const cBell = Math.sin(((y + 0.05) / 0.215) * Math.PI);
      const split = 0.72 + 0.28 * (1 - Math.exp(-(x * x) / 0.0006));
      z -= cBell * split * 0.016;
    }
    if (z > 0.02 && y > -0.12 && y < 0.12) {
      const shin = Math.sin(((y + 0.12) / 0.24) * Math.PI);
      z += shin * Math.exp(-(x * x) / 0.0018) * 0.008;
    }
    pos.setXYZ(i, x, y, z);
  }

  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedCalfGeo = geo;
  return geo;
}

function getUpperArmGeo(): THREE.BufferGeometry {
  if (sharedUpperArmGeo) return sharedUpperArmGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.145),
    new THREE.Vector2(0.043, -0.142), // elbow taper
    new THREE.Vector2(0.052, -0.04),  // biceps peak
    new THREE.Vector2(0.057, 0.055),  // deltoid insertion
    new THREE.Vector2(0.054, 0.125),
    new THREE.Vector2(0.0, 0.13),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y > -0.1 && y < 0.09) {
      const m = Math.sin(((y + 0.1) / 0.19) * Math.PI);
      if (z > 0) z += m * 0.008;
      if (z < 0) z -= m * 0.006;
    }
    pos.setXYZ(i, pos.getX(i), y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedUpperArmGeo = geo;
  return sharedUpperArmGeo;
}

function getElbowCapGeo(): THREE.BufferGeometry {
  if (sharedElbowCapGeo) return sharedElbowCapGeo;
  const cap = new THREE.SphereGeometry(0.043, 14, 10);
  cap.scale(0.95, 1.0, 1.02);
  sharedElbowCapGeo = cap;
  return cap;
}

function getForeArmGeo(): THREE.BufferGeometry {
  if (sharedForeArmGeo) return sharedForeArmGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.132),
    new THREE.Vector2(0.028, -0.13),  // lean wrist
    new THREE.Vector2(0.035, -0.05),
    new THREE.Vector2(0.044, 0.045),  // forearm muscle belly
    new THREE.Vector2(0.042, 0.132),  // flush inside elbow
    new THREE.Vector2(0.0, 0.136),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < 0.02) {
      const wt = Math.min(1, (0.02 - y) / 0.15);
      x *= 1 - wt * 0.2;
      z *= 1 + wt * 0.08;
    }
    pos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedForeArmGeo = geo;
  return sharedForeArmGeo;
}

function getPelvisGeo(): THREE.BufferGeometry {
  if (sharedPelvisGeo) return sharedPelvisGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.105),
    new THREE.Vector2(0.184, -0.10),
    new THREE.Vector2(0.194, -0.01),
    new THREE.Vector2(0.182, 0.095),
    new THREE.Vector2(0.0, 0.105),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(1.02, 1.0, 0.74);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z < -0.02) {
      const gWave = Math.exp(-((Math.abs(x) - 0.082) ** 2) / 0.0044);
      const yBell = Math.cos((y / 0.11) * Math.PI * 0.5);
      z -= gWave * yBell * 0.02;
    }
    pos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedPelvisGeo = geo;
  return sharedPelvisGeo;
}

/**
 * Clean tailored straight-draped soccer shorts legs (no bloated puffy sinusoidal tubes!).
 */
function getShortsLegGeo(): THREE.BufferGeometry {
  if (sharedShortsHemGeo) return sharedShortsHemGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.125),
    new THREE.Vector2(0.102, -0.125), // crisp straight tailored hem
    new THREE.Vector2(0.108, -0.11),
    new THREE.Vector2(0.110, 0.0),
    new THREE.Vector2(0.108, 0.12),
    new THREE.Vector2(0.0, 0.125),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(0.96, 1.0, 1.04);
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedShortsHemGeo = geo;
  return sharedShortsHemGeo;
}

function getBootUpperGeo(): THREE.BufferGeometry {
  if (sharedBootGeo) return sharedBootGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.128),
    new THREE.Vector2(0.041, -0.120),
    new THREE.Vector2(0.050, -0.042),
    new THREE.Vector2(0.049, 0.055),
    new THREE.Vector2(0.038, 0.122),
    new THREE.Vector2(0.0, 0.130),
  ];
  const main = new THREE.LatheGeometry(pts, 22);
  main.rotateX(Math.PI / 2);
  main.scale(0.94, 0.62, 1.08);

  const pos = main.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < -0.014) y = -0.014;
    if (z > 0.072 && y < 0.014) {
      y += (z - 0.072) * 0.10;
    }
    pos.setXYZ(i, x, y, z);
  }
  main.computeVertexNormals();

  const ankleCollar = new THREE.CylinderGeometry(0.041, 0.045, 0.034, 18);
  ankleCollar.translate(0, 0.024, -0.066);

  const heelCounter = new THREE.SphereGeometry(0.039, 12, 8);
  heelCounter.scale(0.92, 0.85, 0.72);
  heelCounter.translate(0, 0.012, -0.102);

  sharedBootGeo = mergeSimpleGeos([main, ankleCollar, heelCounter]);
  return sharedBootGeo;
}

function getBootSoleGeo(): THREE.BufferGeometry {
  if (sharedBootSoleGeo) return sharedBootSoleGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-0.032, -0.120);
  shape.quadraticCurveTo(0, -0.138, 0.032, -0.120);
  shape.lineTo(0.040, 0.052);
  shape.quadraticCurveTo(0.032, 0.128, 0, 0.136);
  shape.quadraticCurveTo(-0.032, 0.128, -0.040, 0.052);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  sharedBootSoleGeo = geo;
  return geo;
}

function getCleatStudsGeo(): THREE.BufferGeometry {
  if (sharedCleatStudsGeo) return sharedCleatStudsGeo;
  const parts: THREE.BufferGeometry[] = [];
  const coords: Array<[number, number]> = [
    [-0.026, -0.092],
    [0.026, -0.092],
    [-0.030, -0.018],
    [0.030, -0.018],
    [-0.031, 0.062],
    [0.031, 0.062],
    [-0.022, 0.114],
    [0.022, 0.114],
  ];
  for (const [sx, sz] of coords) {
    const stud = new THREE.CylinderGeometry(0.007, 0.0055, 0.012, 8);
    stud.translate(sx, 0, sz);
    parts.push(stud);
  }
  sharedCleatStudsGeo = mergeSimpleGeos(parts);
  return sharedCleatStudsGeo;
}

/**
 * Clean cohesive relaxed athletic hand (or padded GK glove) — no skeletal claw gaps!
 */
function buildHandGeo(sideSign: -1 | 1, isGlove: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const s = isGlove ? 1.18 : 0.96;
  const thick = isGlove ? 1.38 : 1.06;

  const wrist = new THREE.CylinderGeometry(0.022 * s, 0.024 * s, 0.024, 12);
  wrist.scale(0.68 * thick, 1.0, 1.08);
  wrist.translate(0, -0.003, 0);
  parts.push(wrist);

  if (isGlove) {
    const cuff = new THREE.CylinderGeometry(0.033, 0.031, 0.032, 14);
    cuff.scale(0.8, 1.0, 1.12);
    cuff.translate(0, 0.009, 0);
    parts.push(cuff);
  }

  const palm = new THREE.CapsuleGeometry(0.026 * s, 0.03 * s, 6, 12);
  palm.scale(0.38 * thick, 1.0, 1.02);
  palm.translate(0, -0.032 * s, 0.001);
  parts.push(palm);

  const fingerSpecs: Array<{ z: number; len: number; r: number; curl: number }> = [
    { z: 0.017 * s, len: 0.036 * s, r: 0.0068 * s, curl: 0.24 },
    { z: 0.0058 * s, len: 0.041 * s, r: 0.0072 * s, curl: 0.28 },
    { z: -0.0058 * s, len: 0.038 * s, r: 0.0068 * s, curl: 0.32 },
    { z: -0.0168 * s, len: 0.031 * s, r: 0.0060 * s, curl: 0.36 },
  ];

  for (const f of fingerSpecs) {
    const finger = new THREE.CapsuleGeometry(f.r, f.len * 0.78, 4, 8);
    finger.scale(thick * 0.94, 1.0, 1.0);
    finger.rotateZ(sideSign * f.curl);
    finger.translate(-sideSign * Math.sin(f.curl) * f.len * 0.45, -0.056 * s - f.len * 0.45, f.z);
    parts.push(finger);
  }

  const thumb = new THREE.CapsuleGeometry(0.0072 * s, 0.026 * s, 4, 8);
  thumb.rotateX(0.45);
  thumb.rotateZ(sideSign * 0.25);
  thumb.translate(-sideSign * 0.009, -0.041 * s, 0.032 * s);
  parts.push(thumb);

  return mergeSimpleGeos(parts);
}

function getHandGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0) {
    if (!sharedLeftHandGeo) sharedLeftHandGeo = buildHandGeo(-1, false);
    return sharedLeftHandGeo;
  }
  if (!sharedRightHandGeo) sharedRightHandGeo = buildHandGeo(1, false);
  return sharedRightHandGeo;
}

function getGkGloveGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0) {
    if (!sharedLeftGloveGeo) sharedLeftGloveGeo = buildHandGeo(-1, true);
    return sharedLeftGloveGeo;
  }
  if (!sharedRightGloveGeo) sharedRightGloveGeo = buildHandGeo(1, true);
  return sharedRightGloveGeo;
}

/**
 * Single-source-of-truth athletic masculine skull surface used by BOTH the head mesh
 * AND every conforming hairstyle cap so there are zero gaps, zero floating rims, and zero clipping!
 * v in [0..1] maps linearly from HEAD_MIN_Y (-0.118 chin) to HEAD_MAX_Y (+0.124 crown).
 * theta = 0 -> +Z (front face), PI/2 -> +X (left cheek/ear), PI -> -Z (back skull).
 */
function sampleHeadPoint(vRaw: number, theta: number): [number, number, number] {
  const v = THREE.MathUtils.clamp(vRaw, 0, 1);
  const y = HEAD_MIN_Y + v * (HEAD_MAX_Y - HEAD_MIN_Y);

  // Smooth athletic base cross-section radius (0 at poles, widest at cheekbones/temples)
  const sinPhi = Math.sin(v * Math.PI);
  const baseR = Math.pow(sinPhi, 0.72);

  // Masculine horizontal width (ear-to-ear ~0.168m) & front-to-back depth (~0.204m)
  let rx = 0.086 * baseR;
  let rz = 0.104 * baseR;

  // Wider jaw angle (lower face tapers cleanly to strong square chin instead of narrow egg)
  if (v < 0.42) {
    const jawT = Math.sin((v / 0.42) * Math.PI);
    rx *= 1 + jawT * 0.12;
  }

  let x = rx * Math.sin(theta);
  let z = rz * Math.cos(theta);

  // Occipital back-of-skull fullness
  if (z < -0.015 && v > 0.35 && v < 0.88) {
    const occ = Math.sin(((v - 0.35) / 0.53) * Math.PI);
    z -= occ * 0.012 * Math.pow(Math.max(0, -Math.cos(theta)), 1.4);
  }

  // Flatter broad forehead above brows
  if (z > 0.04 && v > 0.62 && v < 0.88) {
    const flat = Math.sin(((v - 0.62) / 0.26) * Math.PI);
    z -= flat * 0.005 * Math.pow(Math.max(0, Math.cos(theta)), 1.8);
  }

  // Subtle sculpted orbital eye sockets (y around +0.014 -> v ~ 0.545)
  if (z > 0.035 && y > -0.006 && y < 0.034) {
    for (const sx of [-0.029, 0.029]) {
      const dx = (x - sx) / 0.020;
      const dy = (y - 0.014) / 0.014;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1.3) {
        z -= Math.exp(-d2 * 1.6) * 0.0085;
      }
    }
  }

  // Slight zygomatic cheekbone pop
  if (z > 0.02 && y > -0.03 && y < 0.008) {
    const cf = Math.exp(-((Math.abs(x) - 0.048) ** 2) / 0.0007);
    const yb = Math.sin(((y + 0.03) / 0.038) * Math.PI);
    z += cf * yb * 0.0055;
    x += Math.sign(x) * cf * yb * 0.0035;
  }

  // Masculine brow ridge overhang
  if (z > 0.045 && y > 0.024 && y < 0.048) {
    const bw = Math.exp(-(x * x) / 0.0028);
    const bh = Math.sin(((y - 0.024) / 0.024) * Math.PI);
    z += bw * bh * 0.0065;
  }

  // Strong defined chin projection
  if (z > 0.02 && y < -0.072 && y > -0.114) {
    const cw = Math.exp(-(x * x) / 0.0012);
    const ch = Math.sin(((-0.072 - y) / 0.042) * Math.PI);
    z += cw * ch * 0.010;
  }

  return [x, y, z];
}

function getHumanHeadGeo(): THREE.BufferGeometry {
  if (sharedHeadGeo) return sharedHeadGeo;
  const segsV = 28;
  const segsT = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    for (let it = 0; it <= segsT; it++) {
      const u = it / segsT;
      const theta = u * Math.PI * 2;
      const [x, y, z] = sampleHeadPoint(v, theta);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = segsT + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let it = 0; it < segsT; it++) {
      const a = iv * row + it;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Outward winding for x = sin(theta), z = cos(theta), y increasing with v
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  sharedHeadGeo = geo;
  return geo;
}

function getEarGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0 && sharedLeftEarGeo) return sharedLeftEarGeo;
  if (sideSign > 0 && sharedRightEarGeo) return sharedRightEarGeo;

  const concha = new THREE.SphereGeometry(0.019, 10, 10);
  concha.scale(0.36, 1.24, 0.72);

  const helix = new THREE.TorusGeometry(0.017, 0.0044, 8, 14, Math.PI * 1.48);
  helix.rotateY(Math.PI / 2);
  helix.rotateX(-0.3);
  helix.scale(0.52, 1.26, 0.84);
  helix.translate(sideSign * 0.002, 0.002, -0.0025);

  const lobe = new THREE.SphereGeometry(0.0078, 8, 8);
  lobe.scale(0.6, 1.04, 0.82);
  lobe.translate(0, -0.019, 0.001);

  const merged = mergeSimpleGeos([concha, helix, lobe]);
  if (sideSign < 0) sharedLeftEarGeo = merged;
  else sharedRightEarGeo = merged;
  return merged;
}

function getSculptedNoseGeo(): THREE.BufferGeometry {
  if (sharedNoseGeo) return sharedNoseGeo;
  const bridge = new THREE.CylinderGeometry(0.0072, 0.0102, 0.044, 12);
  bridge.scale(0.92, 1.0, 1.22);
  bridge.rotateX(-0.27);
  bridge.translate(0, 0.003, 0.097);

  const tip = new THREE.SphereGeometry(0.0104, 12, 10);
  tip.scale(1.06, 0.78, 1.0);
  tip.translate(0, -0.0165, 0.109);

  const alaL = new THREE.SphereGeometry(0.0072, 10, 8);
  alaL.scale(0.95, 0.72, 0.9);
  alaL.translate(-0.0085, -0.0205, 0.1015);

  const alaR = new THREE.SphereGeometry(0.0072, 10, 8);
  alaR.scale(0.95, 0.72, 0.9);
  alaR.translate(0.0085, -0.0205, 0.1015);

  sharedNoseGeo = mergeSimpleGeos([bridge, tip, alaL, alaR]);
  return sharedNoseGeo;
}

function getMouthShadowGeo(): THREE.BufferGeometry {
  if (sharedMouthShadowGeo) return sharedMouthShadowGeo;
  const line = new THREE.TorusGeometry(0.022, 0.0011, 6, 14, Math.PI * 0.42);
  line.rotateZ(-Math.PI * 0.71);
  line.scale(1.0, 0.42, 0.55);
  const lp = line.getAttribute('position');
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    const z = lp.getZ(i);
    lp.setZ(i, z - x * x * 8.0);
  }
  line.translate(0, -0.043, 0.0848);
  line.computeVertexNormals();
  sharedMouthShadowGeo = line;
  return line;
}

function getEyebrowGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0 && sharedEyebrowLeftGeo) return sharedEyebrowLeftGeo;
  if (sideSign > 0 && sharedEyebrowRightGeo) return sharedEyebrowRightGeo;

  const inner = new THREE.CapsuleGeometry(0.0028, 0.015, 6, 8);
  inner.rotateZ(Math.PI / 2 - sideSign * 0.06);
  inner.translate(sideSign * 0.022, 0.036, 0.0975);

  const outer = new THREE.CapsuleGeometry(0.0022, 0.011, 6, 8);
  outer.rotateZ(Math.PI / 2 + sideSign * 0.16);
  outer.rotateY(sideSign * -0.28);
  outer.translate(sideSign * 0.037, 0.034, 0.0915);

  const geo = mergeSimpleGeos([inner, outer]);
  if (sideSign < 0) sharedEyebrowLeftGeo = geo;
  else sharedEyebrowRightGeo = geo;
  return geo;
}

/**
 * Generates a perfectly conforming sculpted hair shell directly from sampleHeadPoint(v, theta)!
 * Zero gaps between skull & hair, zero floating rims, natural barber taper-fade thickness.
 */
function buildConformingHairGeo(
  thicknessFn: (v: number, theta: number, y: number, cosT: number, absSinT: number) => number,
  extraParts?: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const segsV = 22;
  const segsT = 40;
  const vMin = 0.36; // starts around ear/nape level; below hairline sinks cleanly inside skull
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const t = iv / segsV;
    const v = vMin + t * (1 - vMin);
    for (let it = 0; it <= segsT; it++) {
      const u = it / segsT;
      const theta = u * Math.PI * 2;
      const [bx, by, bz] = sampleHeadPoint(v, theta);
      const cosT = Math.cos(theta);
      const absSinT = Math.abs(Math.sin(theta));
      const thick = thicknessFn(v, theta, by, cosT, absSinT);

      // Push radially outward from head center (slightly upward on crown for natural lift)
      const len = Math.max(0.001, Math.hypot(bx, by * 0.9, bz));
      const nx = bx / len;
      const ny = (by * 0.9) / len;
      const nz = bz / len;

      positions.push(bx + nx * thick, by + ny * thick, bz + nz * thick);
      uvs.push(u, t);
    }
  }

  const row = segsT + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let it = 0; it < segsT; it++) {
      const a = iv * row + it;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cap.setIndex(indices);
  cap.computeVertexNormals();

  if (extraParts && extraParts.length > 0) {
    return mergeSimpleGeos([cap, ...extraParts]);
  }
  return cap;
}

/**
 * 10 Seamless Conforming Footballer Hairstyles (zero floating blobs, zero bald gaps!).
 * Style 0 matches the exact short textured taper fade in the reference portrait!
 */
function getHairStyleGeos(styleIdx: number): { hairGeo: THREE.BufferGeometry; bandGeo?: THREE.BufferGeometry } {
  const key = styleIdx % 10;
  const cached = sharedHairGeoCache.get(key);
  if (cached) return cached;

  let hairGeo: THREE.BufferGeometry;
  let bandGeo: THREE.BufferGeometry | undefined;

  // Shared helper: smooth mask from hairline height (returns 0..1 above hairline, sinks inside skull below!)
  const hairline = (y: number, cosT: number, frontY: number, sideY: number, backY: number) => {
    const frontFactor = THREE.MathUtils.clamp(cosT, 0, 1);
    const backFactor = THREE.MathUtils.clamp(-cosT, 0, 1);
    const edgeY = sideY + frontFactor * (frontY - sideY) + backFactor * (backY - sideY);
    return THREE.MathUtils.smoothstep(y, edgeY - 0.008, edgeY + 0.022);
  };

  if (key === 0) {
    // 0: Reference Classic Short Textured Taper Fade (flat crisp crown + subtle brushed texture!)
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.072, 0.036, 0.006);
      if (m <= 0.01) return -0.004;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.96);
      const texture = (Math.sin(theta * 14 + v * 12) * 0.0014 + Math.cos(theta * 9) * 0.001) * topBoost;
      const frontQuiff = Math.max(0, cosT) * THREE.MathUtils.smoothstep(v, 0.76, 0.94) * 0.006;
      return -0.003 + m * (0.006 + topBoost * 0.017 + frontQuiff + texture);
    });
  } else if (key === 1) {
    // 1: Crisp Side-Part Fade
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.070, 0.032, 0.004);
      if (m <= 0.01) return -0.004;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.70, 0.95);
      const partDip = Math.exp(-Math.pow(Math.sin(theta) + 0.42, 2) / 0.012) * topBoost * 0.007;
      const sweep = THREE.MathUtils.clamp(Math.sin(theta) * 0.5 + 0.5, 0, 1) * topBoost * 0.008;
      return -0.003 + m * (0.0055 + topBoost * 0.016 + sweep - partDip);
    });
  } else if (key === 2) {
    // 2: Natural Tight Curly Afro Fade
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.068, 0.034, 0.008);
      if (m <= 0.01) return -0.004;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.65, 0.94);
      const curls = (Math.sin(theta * 18) * Math.sin(v * 34) + Math.cos(theta * 11 - v * 26)) * 0.0028 * topBoost;
      return -0.003 + m * (0.008 + topBoost * 0.024 + curls);
    });
  } else if (key === 3) {
    // 3: Modern Sculpted Faux-Hawk Fade (smooth athletic central ridge — zero spiky cone!)
    hairGeo = buildConformingHairGeo((v, theta, y, cosT, absSinT) => {
      const m = hairline(y, cosT, 0.072, 0.044, 0.014);
      if (m <= 0.01) return -0.004;
      const centerRidge = Math.exp(-(absSinT * absSinT) / 0.14) * THREE.MathUtils.smoothstep(v, 0.68, 0.95);
      const frontLift = Math.max(0, cosT) * centerRidge * 0.010;
      return -0.003 + m * (0.0045 + centerRidge * 0.026 + frontLift);
    });
  } else if (key === 4) {
    // 4: Textured Quiff / Executive Pompadour Undercut
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.072, 0.042, 0.010);
      if (m <= 0.01) return -0.004;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.94);
      const frontWave = Math.pow(Math.max(0, cosT), 1.4) * topBoost * 0.018;
      return -0.003 + m * (0.005 + topBoost * 0.019 + frontWave);
    });
  } else if (key === 5) {
    // 5: Swept Back Man-Bun + Tie Band
    const bridge = new THREE.CylinderGeometry(0.018, 0.028, 0.036, 12);
    bridge.rotateX(-0.9);
    bridge.translate(0, 0.088, -0.086);
    const bun = new THREE.SphereGeometry(0.032, 14, 12);
    bun.scale(0.95, 0.9, 1.05);
    bun.translate(0, 0.098, -0.112);

    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.074, 0.030, 0.002);
      if (m <= 0.01) return -0.004;
      const ridges = Math.sin(theta * 20) * 0.0012;
      return -0.003 + m * (0.009 + ridges);
    }, [bridge, bun]);

    const tie = new THREE.TorusGeometry(0.021, 0.0045, 8, 16);
    tie.rotateX(Math.PI / 2 - 0.9);
    tie.translate(0, 0.093, -0.096);
    bandGeo = tie;
  } else if (key === 6) {
    // 6: Medium Layered Wavy Flow
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.068, 0.010, -0.012);
      if (m <= 0.01) return -0.004;
      const waves = Math.sin(theta * 10 + v * 16) * 0.0025 + Math.cos(theta * 6 - v * 10) * 0.002;
      const backBody = Math.max(0, -cosT) * (1 - THREE.MathUtils.smoothstep(v, 0.65, 0.9)) * 0.014;
      return -0.003 + m * (0.011 + waves + backBody);
    });
  } else if (key === 7) {
    // 7: Crisp Cornrows / Short Back Braids
    const locs: THREE.BufferGeometry[] = [];
    const locSpecs: Array<[number, number, number, number, number]> = [
      [-0.064, 0.014, -0.066, 0.011, 0.12],
      [0.064, 0.014, -0.066, 0.011, -0.12],
      [-0.036, 0.006, -0.088, 0.012, 0.06],
      [0.036, 0.006, -0.088, 0.012, -0.06],
      [0, 0.004, -0.096, 0.013, 0],
    ];
    for (const [lx, ly, lz, lr, rz] of locSpecs) {
      const loc = new THREE.CapsuleGeometry(lr, 0.095, 4, 8);
      loc.rotateZ(rz);
      loc.rotateX(0.14);
      loc.translate(lx, ly, lz);
      locs.push(loc);
    }
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.072, 0.034, 0.006);
      if (m <= 0.01) return -0.004;
      const rows = Math.abs(Math.sin(theta * 11)) * 0.004;
      return -0.003 + m * (0.006 + rows);
    }, locs);
  } else if (key === 8) {
    // 8: Athletic Headband + Textured Top
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.066, 0.022, -0.004);
      if (m <= 0.01) return -0.004;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.94);
      const wave = Math.sin(theta * 16 + v * 20) * 0.002 * topBoost;
      return -0.003 + m * (0.008 + topBoost * 0.018 + wave);
    });
    const hb = new THREE.TorusGeometry(0.092, 0.008, 8, 28);
    hb.rotateX(Math.PI / 2 - 0.16);
    hb.scale(0.96, 1.0, 1.12);
    hb.translate(0, 0.064, -0.002);
    bandGeo = hb;
  } else {
    // 9: Clean Athletic Buzzcut Fade
    hairGeo = buildConformingHairGeo((v, _theta, y, cosT) => {
      const m = hairline(y, cosT, 0.070, 0.032, 0.004);
      if (m <= 0.01) return -0.004;
      return -0.003 + m * 0.006;
    });
  }

  const entry = { hairGeo, bandGeo };
  sharedHairGeoCache.set(key, entry);
  return entry;
}

/**
 * High-realism 3D athlete head builder (7.6 heads tall on a 1.84m frame):
 * sculpted masculine skull, height-calibrated painted face/fade/stubble texture,
 * subtle recessed almond eyes (zero torus donuts!), natural nose, tucked ears, and conforming hair.
 */
function buildDetailedFace(params: {
  skinColor: number;
  hairColor: number;
  hairStyle?: number;
  variantIndex: number;
  skinMat: THREE.MeshPhysicalMaterial;
  hairMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}): THREE.Group {
  const { skinColor, hairColor, hairStyle, variantIndex, skinMat, hairMat, bandMat, disposables } = params;
  const headGroup = new THREE.Group();
  // Balanced athlete proportions: chin ~1.582m, crown ~1.824m (7.6 heads tall!)
  headGroup.position.set(0, 1.70, 0.010);

  const facialRoll = (variantIndex * 5 + 2) % 8;
  const beardMode: 'CLEAN' | 'STUBBLE' | 'BOXED' | 'GOATEE' | 'MUSTACHE' =
    facialRoll <= 3 ? 'STUBBLE' : facialRoll <= 5 ? 'CLEAN' : facialRoll === 6 ? 'BOXED' : 'GOATEE';
  const fadeLevels: Array<'LOW' | 'MID' | 'HIGH'> = ['LOW', 'MID', 'HIGH'];
  const hairFade = fadeLevels[(variantIndex * 3) % 3];

  const faceTex = getFaceDetailTexture(hairColor, beardMode, hairFade);
  const headSkinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: faceTex,
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(skinColor).lerp(new THREE.Color(0xffb4a2), 0.28),
  });
  disposables.push(headSkinMat);

  const head = new THREE.Mesh(getHumanHeadGeo(), headSkinMat);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // 1. Tucked Natural Ears aligned closely behind cheekbones
  const earL = new THREE.Mesh(getEarGeo(-1), skinMat);
  earL.position.set(-0.083, 0.002, -0.008);
  earL.rotation.y = 0.26;
  earL.rotation.z = -0.06;
  const earR = new THREE.Mesh(getEarGeo(1), skinMat);
  earR.position.set(0.083, 0.002, -0.008);
  earR.rotation.y = -0.26;
  earR.rotation.z = 0.06;
  headGroup.add(earL, earR);

  // 2. Sculpted Straight Athletic Nose (exact skinMat match!)
  const nose = new THREE.Mesh(getSculptedNoseGeo(), skinMat);
  nose.castShadow = true;
  headGroup.add(nose);

  const nostrilMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(0x28120e), 0.72),
    roughness: 0.9,
  });
  const nostrilGeo = new THREE.SphereGeometry(0.0034, 6, 6);
  for (const sx of [-0.006, 0.006]) {
    const n = new THREE.Mesh(nostrilGeo, nostrilMat);
    n.scale.set(1.1, 0.55, 1.0);
    n.position.set(sx, -0.0235, 0.103);
    headGroup.add(n);
  }
  disposables.push(nostrilMat, nostrilGeo);

  // 3. Subtle mouth parting crease (realistic soft lips are painted directly on faceTex!)
  const mouthLineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(0x3a1814), 0.65),
    roughness: 0.8,
  });
  headGroup.add(new THREE.Mesh(getMouthShadowGeo(), mouthLineMat));
  disposables.push(mouthLineMat);

  // 4. Recessed Almond Eyes (clean natural flat-seated eyeballs + slim upper lash line, zero torus donuts!)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ed, roughness: 0.18 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: IRIS_PALETTE[(variantIndex * 3 + 1) % IRIS_PALETTE.length],
    roughness: 0.16,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1 });
  const lashMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColor).lerp(new THREE.Color(0x111114), 0.55),
    roughness: 0.8,
  });

  const scleraGeo = new THREE.SphereGeometry(0.0112, 12, 10);
  const irisGeo = new THREE.SphereGeometry(0.0068, 10, 8);
  const pupilGeo = new THREE.SphereGeometry(0.0036, 8, 8);
  const shineGeo = new THREE.SphereGeometry(0.0014, 6, 6);
  const lashGeo = new THREE.CapsuleGeometry(0.0015, 0.016, 4, 8);
  lashGeo.rotateZ(Math.PI / 2);

  for (const sx of [-0.029, 0.029]) {
    const inward = -Math.sign(sx) * 0.0006;
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.22, 0.68, 0.42);
    sclera.position.set(sx, 0.014, 0.091);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 0.96, 0.36);
    iris.position.set(sx + inward, 0.014, 0.0942);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(1.0, 1.0, 0.36);
    pupil.position.set(sx + inward, 0.014, 0.0958);

    const shine = new THREE.Mesh(shineGeo, scleraMat);
    shine.position.set(sx + inward + 0.002, 0.0162, 0.0968);

    const lash = new THREE.Mesh(lashGeo, lashMat);
    lash.rotation.z = -Math.sign(sx) * 0.08;
    lash.rotation.y = Math.sign(sx) * -0.18;
    lash.position.set(sx, 0.0185, 0.0952);

    headGroup.add(sclera, iris, pupil, shine, lash);
  }
  disposables.push(scleraMat, irisMat, pupilMat, lashMat, scleraGeo, irisGeo, pupilGeo, shineGeo, lashGeo);

  // 5. Slim Natural Eyebrows flush on brow ridge
  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColor).lerp(new THREE.Color(skinColor), 0.16),
    roughness: 0.88,
  });
  headGroup.add(new THREE.Mesh(getEyebrowGeo(-1), browMat));
  headGroup.add(new THREE.Mesh(getEyebrowGeo(1), browMat));
  disposables.push(browMat);

  // 6. Seamless Conforming Sculpted Hair Cap (generated directly from sampleHeadPoint!)
  const styleIdx = hairStyle !== undefined
    ? ((Math.round(hairStyle) % 10) + 10) % 10
    : (variantIndex * 3) % 10;
  const { hairGeo, bandGeo } = getHairStyleGeos(styleIdx);
  const hairMesh = new THREE.Mesh(hairGeo, hairMat);
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);
  if (bandGeo) {
    headGroup.add(new THREE.Mesh(bandGeo, bandMat));
  }

  return headGroup;
}

/**
 * Ultra-crisp 1024x1024 athlete jersey CanvasTexture.
 * LatheGeometry UV mapping: u=0/1 -> +Z (chest), u=0.5 -> -Z (back surname & number).
 */
function createJerseyTexture(
  kit: TeamKit,
  number: number,
  playerName: string,
  isGK: boolean,
  trainingBibColor?: string
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const primary = isGK ? kit.gkColor : kit.primary;
  const secondary = isGK ? '#0F172A' : kit.secondary;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle top-lit chest highlight + lower hem shadow AO
  const shad = ctx.createLinearGradient(0, 0, 0, h);
  shad.addColorStop(0, 'rgba(255,255,255,0.12)');
  shad.addColorStop(0.26, 'rgba(255,255,255,0.04)');
  shad.addColorStop(0.55, 'rgba(0,0,0,0.02)');
  shad.addColorStop(0.9, 'rgba(0,0,0,0.12)');
  shad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shad;
  ctx.fillRect(0, 0, w, h);

  // Kit pattern stripes (Horizontal, Vertical, Sash, or Solid + side panel stripes)
  if (!isGK && kit.stripe === 'HORIZONTAL') {
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 230, w, 130);
    ctx.fillRect(0, 490, w, 130);
    ctx.fillRect(0, 750, w, 124);
  } else if (!isGK && kit.stripe === 'VERTICAL') {
    ctx.fillStyle = secondary;
    for (let x = 36; x < w; x += 128) {
      ctx.fillRect(x, 0, 56, h);
    }
  } else if (!isGK && kit.stripe === 'SASH') {
    ctx.save();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 80);
    ctx.lineTo(150, 80);
    ctx.lineTo(w, 860);
    ctx.lineTo(w - 150, 860);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Crisp reference-style side athletic accent panels & subtle shoulder trim
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, w, 86);
    ctx.fillRect(236, 180, 40, h - 180);
    ctx.fillRect(748, 180, 40, h - 180);
  }

  // Soft baked cloth fold AO & tension highlights (gives jerseys scanned PES/FIFA depth!)
  for (let i = 0; i < 8; i++) {
    const fx = 60 + i * 130;
    const gFold = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    gFold.addColorStop(0, 'rgba(0,0,0,0)');
    gFold.addColorStop(0.45, 'rgba(0,0,0,0.085)');
    gFold.addColorStop(0.65, 'rgba(255,255,255,0.045)');
    gFold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gFold;
    ctx.beginPath();
    ctx.moveTo(fx - 26, 380);
    ctx.quadraticCurveTo(fx + 22, 660, fx - 12, 990);
    ctx.lineTo(fx + 42, 990);
    ctx.quadraticCurveTo(fx + 62, 660, fx + 28, 380);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle armpit / lateral ribcage AO shading (anchors chest volume cleanly!)
  for (const sx of [256, 768]) {
    const gPit = ctx.createRadialGradient(sx, 260, 12, sx, 340, 150);
    gPit.addColorStop(0, 'rgba(0,0,0,0.22)');
    gPit.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gPit;
    ctx.fillRect(sx - 150, 140, 300, 420);
  }

  // Subtle pectoral underside & sternum shadow on front chest seam (u=0 / u=1)
  const paintChestAO = (cx: number) => {
    for (const side of [-1, 1]) {
      const gPec = ctx.createRadialGradient(cx + side * 88, 365, 10, cx + side * 88, 380, 92);
      gPec.addColorStop(0, 'rgba(0,0,0,0.085)');
      gPec.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gPec;
      ctx.fillRect(cx + side * 88 - 96, 280, 192, 192);
    }
  };
  paintChestAO(0);
  paintChestAO(w);

  // Breathable mesh micro-perforations along flanks
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  for (let y = 260; y < 960; y += 20) {
    for (let x = 224; x < 288; x += 14) ctx.fillRect(x, y, 3, 3);
    for (let x = 736; x < 800; x += 14) ctx.fillRect(x, y, 3, 3);
  }

  // Crisp collar trim & double-stitched hem line
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 58, w, 8);
  ctx.fillRect(0, h - 36, w, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, h - 32, w, 6);

  const upperName = playerName.toUpperCase();
  ctx.font = '800 76px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.strokeText(upperName, 512, 250);
  ctx.fillStyle = isGK ? '#FFFFFF' : kit.numberColor;
  ctx.fillText(upperName, 512, 250);

  ctx.font = '800 370px "Barlow Condensed", Impact, sans-serif';
  ctx.lineWidth = 22;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.strokeText(String(number), 512, 550);
  ctx.fillStyle = isGK ? '#FFFFFF' : kit.numberColor;
  ctx.fillText(String(number), 512, 550);

  ctx.fillStyle = 'rgba(245,196,0,0.85)';
  ctx.fillRect(420, 770, 184, 12);

  const drawFrontMark = (fx: number) => {
    // Embroidered-look club crest shield
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(fx + 70, 238);
    ctx.lineTo(fx + 112, 250);
    ctx.lineTo(fx + 112, 302);
    ctx.quadraticCurveTo(fx + 91, 336, fx + 70, 350);
    ctx.quadraticCurveTo(fx + 49, 336, fx + 28, 302);
    ctx.lineTo(fx + 28, 250);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F5C400';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Inner star/bar crest detail
    ctx.fillStyle = '#F5C400';
    ctx.fillRect(fx + 52, 286, 36, 8);

    // Front chest number
    ctx.font = '800 98px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isGK ? '#FFFFFF' : kit.numberColor;
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 7;
    ctx.strokeText(String(number), fx - 68, 304);
    ctx.fillText(String(number), fx - 68, 304);

    // Subtle sponsor stripe accent bar
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(fx - 122, 448, 244, 8);
  };
  drawFrontMark(0);
  drawFrontMark(w);

  // Sleeveless breathable training vest ("colete") for bench reserves & warm-up players
  if (trainingBibColor) {
    ctx.save();
    ctx.fillStyle = trainingBibColor;
    ctx.fillRect(0, 78, w, 780);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(236, 130, 42, 728);
    ctx.fillRect(746, 130, 42, 728);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    for (let y = 130; y < 835; y += 26) {
      for (let x = 22; x < w; x += 26) {
        ctx.fillRect(x, y, 5, 5);
      }
    }
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 72, w, 16);
    ctx.fillRect(0, 846, w, 18);
    ctx.font = '800 220px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.strokeText(String(number), 512, 495);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(String(number), 512, 495);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPlayerRig3D(
  kit: TeamKit,
  number: number,
  playerName: string,
  isGK: boolean,
  isCaptain: boolean,
  variantIndex: number,
  trainingBibColor?: string,
  appearance?: PlayerAppearanceOverrides
): PlayerRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const shadowGeo = new THREE.PlaneGeometry(1.85, 1.85);
  const shadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);
  disposables.push(shadowGeo);

  // Independent prime-stepped variety so skin, hair, and cleats never lock together
  const skinColor = SKIN_TONES[variantIndex % SKIN_TONES.length];
  const hairColor = appearance?.hairColor !== undefined
    ? new THREE.Color(appearance.hairColor).getHex()
    : HAIR_COLORS[(variantIndex * 5 + 3) % HAIR_COLORS.length];
  const bootColor = appearance?.bootColor !== undefined
    ? new THREE.Color(appearance.bootColor).getHex()
    : BOOT_COLORS[(variantIndex * 7 + 1) % BOOT_COLORS.length];
  const bootSoleColor = appearance?.bootSoleColor !== undefined
    ? new THREE.Color(appearance.bootSoleColor).getHex()
    : 0xf1f5f9;
  const jerseyStyle: StarJerseyStyle = isGK ? 'LONG' : (appearance?.jerseyStyle ?? 'SHORT');

  const primaryHex = isGK ? kit.gkColor : kit.primary;
  const secondaryHex = isGK ? '#0F172A' : kit.secondary;
  const shortsHex = isGK ? '#161A20' : kit.shorts;
  const socksHex = isGK ? kit.gkColor : kit.socks;

  const jerseyTex = createJerseyTexture(kit, number, playerName, isGK, trainingBibColor);
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.80,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(primaryHex).lerp(new THREE.Color(0xffffff), 0.28),
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    roughness: 0.68,
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.80,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(primaryHex).lerp(new THREE.Color(0xffffff), 0.26),
  });
  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    roughness: 0.66,
  });
  const shortsMat = new THREE.MeshPhysicalMaterial({
    map: getShortsTexture(shortsHex, secondaryHex),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.36,
    sheenRoughness: 0.66,
  });
  const sockMat = new THREE.MeshPhysicalMaterial({
    map: getSockTexture(socksHex, secondaryHex),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.24,
    sheenRoughness: 0.75,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(skinColor).lerp(new THREE.Color(0xffb4a2), 0.28),
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: bootColor,
    map: getBootDetailTexture(),
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: bootSoleColor, roughness: 0.42, metalness: 0.1 });
  const studMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.26, metalness: 0.75 });
  const pCol = new THREE.Color(primaryHex);
  const sCol = new THREE.Color(secondaryHex);
  const colDist =
    (pCol.r - sCol.r) ** 2 + (pCol.g - sCol.g) ** 2 + (pCol.b - sCol.b) ** 2;
  const undershirtHex = colDist > 0.08 ? secondaryHex : '#161a24';
  const undershirtMat = new THREE.MeshPhysicalMaterial({
    color: undershirtHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.64,
    metalness: 0.0,
    sheen: 0.36,
    sheenRoughness: 0.65,
  });
  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.44,
    metalness: 0.04,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: isGK ? '#FACC15' : kit.secondary,
    roughness: 0.52,
    metalness: 0.08,
  });
  const captainBandMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.42, metalness: 0.2 });

  disposables.push(
    jerseyTex, jerseyMat, collarMat, sleeveMat, cuffTrimMat, shortsMat, sockMat,
    skinMat, hairMat, bootMat, soleMat, studMat, undershirtMat, gloveMat, bandMat, captainBandMat
  );

  // 1. Sleek Athletic Torso + Form-Fitting V-Neck Collar (untucked or neatly tucked inside shorts!)
  const torso = new THREE.Mesh(
    jerseyStyle === 'TUCKED' ? getTuckedTorsoGeo() : getTorsoGeo(),
    jerseyMat
  );
  torso.position.y = 1.255;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  // 2. Contoured Pelvis & Glutes
  const pelvis = new THREE.Mesh(getPelvisGeo(), shortsMat);
  if (jerseyStyle === 'TUCKED') {
    pelvis.position.y = 0.925;
    pelvis.scale.set(1.01, 1.12, 1.01);
  } else {
    pelvis.position.y = 0.915;
  }
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  // 3. Natural Neck + Trapezius Slope (wide flared base fills front V-neck seamlessly with real skin!)
  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = true;
  bodyGroup.add(neck);

  // 4. High-Realism 3D Athlete Head (7.6 heads tall, height-calibrated face map & conforming hair)
  const headGroup = buildDetailedFace({
    skinColor,
    hairColor,
    hairStyle: appearance?.hairStyle,
    variantIndex,
    skinMat,
    hairMat,
    bandMat,
    disposables,
  });
  bodyGroup.add(headGroup);

  // 5. Integrated Hemispherical-Top Raglan Sleeves, Athletic Arms & Relaxed Hands (or GK Gloves)
  const armbandGeo = new THREE.CylinderGeometry(0.056, 0.054, 0.044, 18);
  const wristCuffGeo = new THREE.CylinderGeometry(0.032, 0.031, 0.022, 18);
  disposables.push(armbandGeo, wristCuffGeo);

  const useLongJerseySleeve = isGK || jerseyStyle === 'LONG';
  const armMat = useLongJerseySleeve
    ? sleeveMat
    : jerseyStyle === 'UNDERSHIRT'
      ? undershirtMat
      : skinMat;

  const makeArm = (sideSign: -1 | 1, hasArmband: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228, 1.468, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = true;
    sleeveShell.receiveShadow = true;
    shoulder.add(sleeveShell);

    if (!isGK && jerseyStyle !== 'LONG') {
      const cuffTrim = new THREE.Mesh(getShoulderCuffTrimGeo(), cuffTrimMat);
      cuffTrim.rotation.z = sideSign * 0.05;
      shoulder.add(cuffTrim);
    }

    const upper = new THREE.Mesh(getUpperArmGeo(), armMat);
    upper.position.y = -0.145;
    upper.castShadow = true;
    upper.receiveShadow = true;
    shoulder.add(upper);

    if (hasArmband) {
      const ab = new THREE.Mesh(armbandGeo, captainBandMat);
      ab.position.y = -0.18;
      shoulder.add(ab);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);

    const elbowCap = new THREE.Mesh(getElbowCapGeo(), armMat);
    elbow.add(elbowCap);

    const fore = new THREE.Mesh(getForeArmGeo(), armMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    fore.receiveShadow = true;
    elbow.add(fore);

    if (!isGK && jerseyStyle === 'LONG') {
      const wristCuff = new THREE.Mesh(wristCuffGeo, cuffTrimMat);
      wristCuff.position.y = -0.228;
      elbow.add(wristCuff);
    }

    const handMesh = new THREE.Mesh(
      isGK ? getGkGloveGeo(sideSign) : getHandGeo(sideSign),
      isGK ? gloveMat : skinMat
    );
    handMesh.position.y = -0.248;
    handMesh.castShadow = true;
    elbow.add(handMesh);

    shoulder.add(elbow);
    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1, isCaptain);
  const rightArm = makeArm(1, false);

  // 6. Athletic Legs (Tailored Shorts + Quad + Smooth Knee + Ribbed Sock + Grounded Boot)
  const makeLeg = (sideSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.104, 0.89, 0);

    const thighSkin = new THREE.Mesh(getThighGeo(), skinMat);
    thighSkin.position.y = -0.21;
    thighSkin.castShadow = true;
    thighSkin.receiveShadow = true;
    hip.add(thighSkin);

    const shortsLeg = new THREE.Mesh(getShortsLegGeo(), shortsMat);
    shortsLeg.position.y = -0.09;
    shortsLeg.castShadow = true;
    shortsLeg.receiveShadow = true;
    hip.add(shortsLeg);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);

    const kCap = new THREE.Mesh(getKneeCapGeo(), skinMat);
    kCap.receiveShadow = true;
    knee.add(kCap);

    const calf = new THREE.Mesh(getCalfGeo(), sockMat);
    calf.position.y = -0.205;
    calf.castShadow = true;
    calf.receiveShadow = true;
    knee.add(calf);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.41, 0);

    const boot = new THREE.Mesh(getBootUpperGeo(), bootMat);
    boot.position.set(0, -0.024, 0.062);
    boot.castShadow = true;
    boot.receiveShadow = true;
    ankle.add(boot);

    const sole = new THREE.Mesh(getBootSoleGeo(), soleMat);
    sole.position.set(0, -0.044, 0.062);
    ankle.add(sole);

    const studs = new THREE.Mesh(getCleatStudsGeo(), studMat);
    studs.position.set(0, -0.056, 0.062);
    ankle.add(studs);

    knee.add(ankle);
    hip.add(knee);
    bodyGroup.add(hip);
    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    bodyGroup,
    headGroup,
    setWetness(wet) {
      skinMat.clearcoat = wet ? 0.45 : 0.06;
      skinMat.roughness = wet ? 0.34 : 0.56;
      jerseyMat.roughness = wet ? 0.56 : 0.80;
      jerseyMat.sheen = wet ? 0.72 : 0.45;
    },
    updateAnim({
      dt,
      speed,
      stridePhase,
      isTackling,
      isDiving,
      diveDir,
      diveHeight = 0.55,
      kickSwing,
      kickKind = 'SHOT',
      isDribbling = false,
      isSprinting = false,
      isGK: isGkFlag = false,
      isHoldingBall = false,
      dribbleTouch = 0,
      celebrating,
      celebrationMotion,
      celebrationTime = 0,
      celebrationSpeed = 1,
      elapsed,
      lookYaw = 0,
      cardProtest = false,
      throwInHold = false,
      sidelinePose,
      sidelinePhase = 0,
    }) {
      const k = Math.min(1, dt * 16);
      shadow.visible = sidelinePose !== 'BENCH_SIT';

      let targetX = 0;
      let targetY = 0;
      let targetRotX = 0;
      let targetRotY = 0;
      let targetRotZ = 0;
      let torsoRotX = 0;
      let torsoRotY = 0;
      let torsoRotZ = 0;
      let pelvisRotY = 0;
      let pelvisRotZ = 0;
      let headRotXOffset = 0;
      let lHipX = 0;
      let rHipX = 0;
      let lHipZ = 0;
      let rHipZ = 0;
      let lKneeX = 0;
      let rKneeX = 0;
      let lAnkX = 0;
      let rAnkX = 0;
      let lAnkY = 0;
      let rAnkY = 0;
      let lShX = 0;
      let rShX = 0;
      let lShY = 0;
      let rShY = 0;
      let lElbX = -0.18;
      let rElbX = -0.18;
      let lShZ = -0.1;
      let rShZ = 0.1;

      if (sidelinePose) {
        const sp = elapsed * 2.4 + sidelinePhase;
        if (sidelinePose === 'BENCH_SIT') {
          const fidget = Math.sin(sp * 0.45) * 0.04;
          const lean = 0.09 + Math.sin(sp * 0.35) * 0.05;
          targetY = -0.17;
          targetRotX = lean;
          targetRotY = Math.sin(sp * 0.28) * 0.06;
          lHipX = -1.16 + fidget * 0.5;
          rHipX = -1.18 - fidget * 0.5;
          lKneeX = 1.12 - fidget * 0.4;
          rKneeX = 1.14 + fidget * 0.4;
          lShX = -0.54 + Math.sin(sp * 0.5) * 0.06;
          rShX = -0.54 - Math.sin(sp * 0.5) * 0.06;
          lElbX = -0.92;
          rElbX = -0.92;
          lShZ = 0.06;
          rShZ = -0.06;
        } else if (sidelinePose === 'WARMUP_JOG') {
          const s = Math.sin(stridePhase);
          const c = Math.cos(stridePhase);
          targetY = Math.abs(s) * 0.075;
          targetRotX = 0.12;
          lHipX = s * 0.68;
          rHipX = -s * 0.68;
          lKneeX = Math.max(0, c * 0.78 + 0.24);
          rKneeX = Math.max(0, -c * 0.78 + 0.24);
          lShX = -s * 0.56 - 0.18;
          rShX = s * 0.56 - 0.18;
          lElbX = -1.15;
          rElbX = -1.15;
          lShZ = -0.12;
          rShZ = 0.12;
        } else if (sidelinePose === 'WARMUP_HIGH_KNEES') {
          const hp = elapsed * 6.8 + sidelinePhase;
          const s = Math.sin(hp);
          targetY = Math.abs(s) * 0.11;
          targetRotX = -0.04;
          lHipX = s > 0 ? -s * 1.42 : -s * 0.28;
          rHipX = s < 0 ? s * 1.42 : s * 0.28;
          lKneeX = s > 0 ? s * 1.42 : 0.25;
          rKneeX = s < 0 ? -s * 1.42 : 0.25;
          lShX = s * 0.85 - 0.35;
          rShX = -s * 0.85 - 0.35;
          lElbX = -1.35;
          rElbX = -1.35;
        } else if (sidelinePose === 'WARMUP_STRETCH_LUNGE') {
          const cyc = Math.sin(elapsed * 1.25 + sidelinePhase);
          const leftLead = cyc >= 0;
          const depth = Math.min(1, Math.abs(cyc) * 1.45);
          targetY = -0.25 * depth;
          targetRotX = 0.14 * depth;
          if (leftLead) {
            lHipX = -1.04 * depth;
            lKneeX = 1.04 * depth;
            rHipX = 0.72 * depth;
            rKneeX = 0.32 * depth;
          } else {
            rHipX = -1.04 * depth;
            rKneeX = 1.04 * depth;
            lHipX = 0.72 * depth;
            lKneeX = 0.32 * depth;
          }
          lShX = -0.45 * depth;
          rShX = -0.45 * depth;
          lShZ = -0.35 * depth - 0.08;
          rShZ = 0.35 * depth + 0.08;
          lElbX = -0.85;
          rElbX = -0.85;
        } else {
          // WARMUP_STRETCH_SIDE: alternating overhead arm reach + torso bend / toe reach
          const cyc = elapsed * 1.65 + sidelinePhase;
          const phaseIdx = Math.floor((cyc / (Math.PI * 2)) % 2);
          const wave = Math.sin(cyc);
          if (phaseIdx === 0) {
            targetRotZ = wave * 0.28;
            targetY = -Math.abs(wave) * 0.04;
            lShX = -1.15 - Math.max(0, -wave) * 1.2;
            rShX = -1.15 - Math.max(0, wave) * 1.2;
            lShZ = -0.45 - Math.max(0, -wave) * 0.45;
            rShZ = 0.45 + Math.max(0, wave) * 0.45;
            lElbX = -0.25;
            rElbX = -0.25;
            lKneeX = 0.12;
            rKneeX = 0.12;
          } else {
            const bend = Math.max(0, wave);
            targetRotX = bend * 0.72;
            targetY = -bend * 0.12;
            lShX = -bend * 1.15;
            rShX = -bend * 1.15;
            lElbX = -0.15;
            rElbX = -0.15;
            lKneeX = 0.08;
            rKneeX = 0.08;
          }
        }
      } else if (celebrating) {
        const t = celebrationTime * celebrationSpeed;
        const m = celebrationMotion ?? 'RUN_ARMS';

        if (m === 'SIUU') {
          if (t < 0.7) {
            targetY = Math.abs(Math.sin(t * 9)) * 0.12;
            lShX = -Math.sin(t * 9) * 0.7;
            rShX = Math.sin(t * 9) * 0.7;
            lHipX = Math.sin(t * 9) * 0.65;
            rHipX = -Math.sin(t * 9) * 0.65;
            lKneeX = 0.35;
            rKneeX = 0.35;
          } else if (t < 1.35) {
            const p = (t - 0.7) / 0.65;
            targetY = Math.sin(p * Math.PI) * 1.15;
            targetRotY = p * Math.PI;
            lShX = -2.2;
            rShX = -2.2;
            lShZ = -0.35;
            rShZ = 0.35;
            lKneeX = 0.45;
            rKneeX = 0.45;
          } else {
            targetY = -0.06;
            targetRotY = Math.PI;
            targetRotX = -0.12;
            lShX = 0.45;
            rShX = 0.45;
            lShZ = -1.05;
            rShZ = 1.05;
            lElbX = -0.15;
            rElbX = -0.15;
            lHipX = -0.18;
            rHipX = -0.18;
            lKneeX = 0.28;
            rKneeX = 0.28;
          }
        } else if (m === 'KNEE_SLIDE') {
          targetY = -0.44;
          targetRotX = -0.32;
          lHipX = -0.3;
          rHipX = -0.3;
          lKneeX = 1.65;
          rKneeX = 1.65;
          lShX = -0.5 + Math.sin(t * 10) * 0.35;
          rShX = -0.5 - Math.sin(t * 10) * 0.35;
          lShZ = -0.55;
          rShZ = 0.55;
          lElbX = -1.1;
          rElbX = -1.1;
        } else if (m === 'AIRPLANE') {
          targetY = Math.abs(Math.sin(t * 9)) * 0.14;
          targetRotX = 0.22;
          targetRotZ = Math.sin(t * 3.5) * 0.26;
          lShX = -0.25;
          rShX = -0.25;
          lShZ = -1.48;
          rShZ = 1.48;
          lElbX = -0.05;
          rElbX = -0.05;
          lHipX = Math.sin(t * 9) * 0.72;
          rHipX = -Math.sin(t * 9) * 0.72;
          lKneeX = 0.32;
          rKneeX = 0.32;
        } else if (m === 'SAMBA') {
          targetY = Math.abs(Math.sin(t * 11)) * 0.18;
          targetRotY = Math.sin(t * 5.5) * 0.45;
          targetRotZ = Math.sin(t * 5.5) * 0.16;
          lHipX = Math.sin(t * 11) * 0.52;
          rHipX = -Math.sin(t * 11) * 0.52;
          lKneeX = 0.38;
          rKneeX = 0.38;
          lShX = -1.2 + Math.sin(t * 11) * 0.45;
          rShX = -1.2 - Math.sin(t * 11) * 0.45;
          lShZ = -0.55;
          rShZ = 0.55;
          lElbX = -1.15;
          rElbX = -1.15;
        } else if (m === 'HEART') {
          targetY = Math.sin(t * 3.2) * 0.04;
          lShX = -1.55;
          rShX = -1.55;
          lShZ = 0.32;
          rShZ = -0.32;
          lElbX = -1.1;
          rElbX = -1.1;
        } else if (m === 'ICE_COLD') {
          targetY = -0.03;
          targetRotX = -0.06;
          lShX = -0.45;
          rShX = -0.45;
          lShZ = 0.18;
          rShZ = -0.18;
          lElbX = -1.2;
          rElbX = -1.2;
          lHipX = -0.08;
          rHipX = 0.08;
        } else if (m === 'STATUE') {
          targetY = 0.0;
          targetRotX = -0.08;
          lShX = -0.15;
          rShX = -2.25;
          lShZ = -0.65;
          rShZ = 0.25;
          lElbX = -0.5;
          rElbX = -0.25;
        } else if (m === 'FLEX') {
          targetY = Math.abs(Math.sin(t * 6)) * 0.06;
          targetRotX = -0.12;
          lShX = -0.35;
          rShX = -0.35;
          lShZ = -1.25;
          rShZ = 1.25;
          lElbX = -1.65;
          rElbX = -1.65;
          lKneeX = 0.2;
          rKneeX = 0.2;
        } else if (m === 'ROBOT') {
          const step = Math.floor(t * 4) % 4;
          targetRotY = step === 1 ? 0.3 : step === 3 ? -0.3 : 0;
          lShX = step % 2 === 0 ? -1.45 : -0.35;
          rShX = step % 2 === 0 ? -0.35 : -1.45;
          lElbX = -1.4;
          rElbX = -1.4;
          lShZ = -0.35;
          rShZ = 0.35;
          lHipX = step === 0 ? -0.3 : 0;
          rHipX = step === 2 ? -0.3 : 0;
        } else if (m === 'BOW') {
          const bend = Math.sin(Math.min(Math.PI, t * 1.4));
          targetRotX = bend * 0.92;
          targetY = -bend * 0.16;
          lShX = -0.15;
          rShX = -0.15;
          lShZ = -0.9;
          rShZ = 0.9;
          lElbX = -0.6;
          rElbX = -0.6;
        } else if (m === 'CRADLE') {
          const sway = Math.sin(t * 5.2);
          targetRotZ = sway * 0.14;
          lShX = -1.15;
          rShX = -1.15;
          lShZ = 0.25 + sway * 0.15;
          rShZ = -0.25 + sway * 0.15;
          lElbX = -1.35;
          rElbX = -1.35;
        } else if (m === 'BOX') {
          const punch = Math.sin(t * 14);
          targetY = Math.abs(Math.sin(t * 7)) * 0.1;
          targetRotY = punch * 0.32;
          lShX = -1.3 - Math.max(0, punch) * 0.85;
          rShX = -1.3 - Math.max(0, -punch) * 0.85;
          lElbX = punch > 0 ? -0.15 : -1.35;
          rElbX = punch < 0 ? -0.15 : -1.35;
          lKneeX = 0.25;
          rKneeX = 0.25;
        } else if (m === 'GOLF') {
          const swing = Math.sin(Math.min(Math.PI * 1.2, Math.max(0, t - 0.5) * 3.8));
          targetRotX = 0.28;
          targetRotY = -0.65 + swing * 1.5;
          lShX = -1.0 - swing * 0.6;
          rShX = -1.0 - swing * 0.6;
          lShZ = 0.2;
          rShZ = -0.2;
          lElbX = -0.45;
          rElbX = -0.45;
        } else if (m === 'BELLY_SLIDE') {
          targetY = -0.58;
          targetRotX = 1.38;
          lShX = -2.5;
          rShX = -2.5;
          lShZ = -0.25;
          rShZ = 0.25;
          lHipX = 0.15;
          rHipX = -0.15;
          lKneeX = 0.35;
          rKneeX = 0.35;
        } else if (m === 'SILENCE') {
          targetY = 0;
          lShX = -0.15;
          rShX = -2.05;
          lShZ = -0.2;
          rShZ = -0.15;
          rElbX = -1.45;
        } else if (m === 'BACKFLIP') {
          const phase = t % 1.4;
          if (phase < 0.3) {
            targetY = -0.18;
            lKneeX = 0.7;
            rKneeX = 0.7;
          } else {
            const p = (phase - 0.3) / 1.1;
            targetY = Math.sin(p * Math.PI) * 1.55;
            targetRotX = -p * Math.PI * 2;
            lKneeX = 1.2;
            rKneeX = 1.2;
            lShX = -2.4;
            rShX = -2.4;
          }
        } else if (m === 'CAPOEIRA') {
          targetY = Math.abs(Math.sin(t * 7)) * 0.32;
          targetRotY = t * 4.2;
          lHipX = -Math.abs(Math.sin(t * 6)) * 1.15;
          rHipX = Math.sin(t * 6) * 0.4;
          lShZ = -1.0;
          rShZ = 1.0;
          lShX = -0.5;
          rShX = -0.5;
        } else if (m === 'MOONWALK') {
          targetY = 0.02;
          targetRotX = -0.08;
          lHipX = -Math.sin(t * 8) * 0.55;
          rHipX = Math.sin(t * 8) * 0.55;
          lKneeX = Math.max(0, Math.sin(t * 8) * 0.65);
          rKneeX = Math.max(0, -Math.sin(t * 8) * 0.65);
          lShX = -0.45;
          rShX = -1.6;
          rElbX = -0.9;
        } else if (m === 'SALUTE') {
          targetY = 0;
          lShX = 0;
          rShX = -2.25;
          rShZ = 0.35;
          rElbX = -1.45;
        } else if (m === 'PRAY') {
          targetY = -0.42;
          targetRotX = -0.22;
          lKneeX = 1.65;
          rKneeX = 1.65;
          lShX = -1.65;
          rShX = -1.65;
          lShZ = 0.2;
          rShZ = -0.2;
          lElbX = -0.7;
          rElbX = -0.7;
        } else if (m === 'ROAR') {
          targetY = Math.abs(Math.sin(t * 10)) * 0.14;
          targetRotX = -0.28;
          lShX = -0.45;
          rShX = -0.45;
          lShZ = -1.15;
          rShZ = 1.15;
          lElbX = -1.35;
          rElbX = -1.35;
        } else if (m === 'SPIN_JUMP') {
          const p = t % 1.0;
          targetY = Math.sin(p * Math.PI) * 0.95;
          targetRotY = p * Math.PI * 2;
          lShX = -2.5;
          rShX = -2.5;
          lShZ = -0.4;
          rShZ = 0.4;
        } else if (m === 'SWIM') {
          targetY = Math.abs(Math.sin(t * 8)) * 0.08;
          targetRotX = 0.38;
          lShX = -t * 7.5;
          rShX = -t * 7.5 + Math.PI;
          lElbX = -0.3;
          rElbX = -0.3;
          lHipX = Math.sin(t * 10) * 0.5;
          rHipX = -Math.sin(t * 10) * 0.5;
        } else if (m === 'CLAP') {
          const clap = Math.sin(t * 16) * 0.25;
          targetY = Math.abs(Math.sin(t * 8)) * 0.08;
          lShX = -1.45;
          rShX = -1.45;
          lShZ = 0.18 + clap;
          rShZ = -0.18 - clap;
          lElbX = -0.9;
          rElbX = -0.9;
        } else {
          targetY = Math.abs(Math.sin(t * 9)) * 0.28;
          lShX = -2.55;
          rShX = -2.55;
          lShZ = -0.35;
          rShZ = 0.35;
          lElbX = -0.15;
          rElbX = -0.15;
          lHipX = Math.sin(t * 9) * 0.55;
          rHipX = -Math.sin(t * 9) * 0.55;
          lKneeX = 0.28;
          rKneeX = 0.28;
        }
      } else if (isDiving) {
        const h = THREE.MathUtils.clamp(diveHeight, 0, 1);
        targetY = 0.36 + h * 0.62;
        targetRotZ = diveDir * (1.28 + h * 0.14);
        targetRotX = 0.14;
        torsoRotZ = diveDir * 0.14;
        torsoRotY = -diveDir * 0.2;
        // Full athletic extension toward top or low corner
        lShX = -2.62 - h * 0.18;
        rShX = -2.62 - h * 0.18;
        lShZ = -0.22 - (diveDir < 0 ? 0.16 : 0);
        rShZ = 0.22 + (diveDir > 0 ? 0.16 : 0);
        lElbX = -0.06;
        rElbX = -0.06;
        // Leading leg stretches, trail leg bends naturally for power off the turf
        if (diveDir > 0) {
          lHipX = 0.16;
          lKneeX = 0.08;
          lHipZ = -0.12;
          rHipX = -0.34;
          rKneeX = 0.56;
          rHipZ = 0.2;
        } else {
          rHipX = 0.16;
          rKneeX = 0.08;
          rHipZ = 0.12;
          lHipX = -0.34;
          lKneeX = 0.56;
          lHipZ = -0.2;
        }
        lAnkX = 0.38;
        rAnkX = 0.38;
      } else if (isTackling) {
        targetY = -0.46;
        targetRotX = -1.16;
        lHipX = -0.35;
        lKneeX = 1.15;
        rHipX = -0.05;
        rKneeX = 0.12;
        rAnkX = 0.42;
        lShX = 0.55;
        rShX = -0.45;
        lShZ = -0.45;
        rShZ = 0.45;
      } else if (cardProtest) {
        const pleads = Math.sin(elapsed * 5.4);
        targetY = 0;
        targetRotX = -0.06;
        lShX = -1.15 + pleads * 0.25;
        rShX = -1.15 - pleads * 0.25;
        lShZ = -0.58;
        rShZ = 0.58;
        lElbX = -0.85;
        rElbX = -0.85;
        lKneeX = 0.12;
        rKneeX = 0.12;
      } else if (throwInHold) {
        const breathe = Math.sin(elapsed * 2.4) * 0.04;
        targetY = 0;
        targetRotX = -0.08 + breathe;
        lShX = -2.62;
        rShX = -2.62;
        lShZ = 0.16;
        rShZ = -0.16;
        lElbX = -1.05;
        rElbX = -1.05;
        lHipX = -0.12;
        rHipX = 0.14;
        lKneeX = 0.16;
        rKneeX = 0.08;
      } else {
        const mf = Math.min(1, speed / 9.8);
        const sprintBoost = isSprinting ? Math.min(1, Math.max(0, (speed - 5.2) / 4.2)) : Math.max(0, (mf - 0.72) / 0.28);
        const s = Math.sin(stridePhase);
        const c = Math.cos(stridePhase);
        const breathe = Math.sin(elapsed * 2.3);

        // Asymmetric running cycle: sharp knee drive forward + deep heel recovery behind glute
        const lDrive = Math.max(0, -s);
        const rDrive = Math.max(0, s);
        const lBack = Math.max(0, s);
        const rBack = Math.max(0, -s);
        const lRecov = Math.pow(Math.max(0, c), 0.75);
        const rRecov = Math.pow(Math.max(0, -c), 0.75);

        if (isHoldingBall && isGkFlag) {
          // Goalkeeper holding the ball cleanly in front of chest while scanning field
          targetY = Math.abs(s) * mf * 0.05 + (1 - mf) * breathe * 0.012;
          targetRotX = 0.06 + mf * 0.08;
          torsoRotY = Math.sin(elapsed * 1.4) * 0.08;
          lHipX = s * (0.04 + mf * 0.56);
          rHipX = -s * (0.04 + mf * 0.56);
          lKneeX = 0.1 + Math.max(0, c * mf * 0.65);
          rKneeX = 0.1 + Math.max(0, -c * mf * 0.65);
          lShX = -1.18;
          rShX = -1.18;
          lShZ = 0.34;
          rShZ = -0.34;
          lShY = 0.25;
          rShY = -0.25;
          lElbX = -1.05;
          rElbX = -1.05;
        } else if (isDribbling && mf > 0.08) {
          // Realistic athletic dribbling crouch: lower CG, tighter choppy strides, lateral sway & wider balance arms
          const dribCadence = stridePhase * 1.16;
          const ds = Math.sin(dribCadence);
          const dc = Math.cos(dribCadence);
          const dDriveL = Math.max(0, -ds);
          const dDriveR = Math.max(0, ds);
          const dRecovL = Math.pow(Math.max(0, dc), 0.8);
          const dRecovR = Math.pow(Math.max(0, -dc), 0.8);
          const sway = Math.sin(dribCadence * 0.5);

          targetY = -0.055 - sprintBoost * 0.018 + Math.abs(Math.sin(dribCadence * 2)) * 0.032 * mf;
          targetX = sway * 0.045 * mf;
          targetRotX = 0.19 + mf * 0.13 + sprintBoost * 0.07;
          targetRotZ = sway * 0.055 * mf;
          pelvisRotY = ds * 0.16 * mf;
          pelvisRotZ = -sway * 0.06 * mf;
          torsoRotY = -ds * 0.22 * mf;
          torsoRotZ = -sway * 0.03 * mf;
          headRotXOffset = 0.14; // Eyes flick subtly forward-down over the ball

          // Shorter, spring-loaded athletic strides for close ball control
          const strideAmp = 0.56 + sprintBoost * 0.24;
          lHipX = (-dDriveL * 0.86 + Math.max(0, ds) * 0.58) * mf * strideAmp;
          rHipX = (-dDriveR * 0.86 + Math.max(0, -ds) * 0.58) * mf * strideAmp;
          lHipZ = -0.045;
          rHipZ = 0.045;
          lKneeX = 0.22 + (dRecovL * 0.72 + dDriveL * 0.26) * mf;
          rKneeX = 0.22 + (dRecovR * 0.72 + dDriveR * 0.26) * mf;
          lAnkX = (dDriveL * -0.18 + Math.max(0, ds) * 0.34) * mf;
          rAnkX = (dDriveR * -0.18 + Math.max(0, -ds) * 0.34) * mf;

          // Wider low-center-of-gravity balancing arms to shield defenders
          lShX = (-ds * 0.44 - 0.14) * mf;
          rShX = (ds * 0.44 - 0.14) * mf;
          lShZ = -0.26 - mf * 0.18;
          rShZ = 0.26 + mf * 0.18;
          lShY = -0.12 * mf;
          rShY = 0.12 * mf;
          lElbX = -0.78 - mf * 0.34;
          rElbX = -0.78 - mf * 0.34;

          // Crisp rhythmic inside/instep push-touch flick synchronized with the ball's "biquinho" tap
          if (dribbleTouch > 0.02) {
            const touchPhase = Math.sin(dribbleTouch * Math.PI);
            rHipX = THREE.MathUtils.lerp(rHipX, -0.52 - sprintBoost * 0.22, touchPhase * 0.85);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.36, touchPhase * 0.75);
            rAnkX = THREE.MathUtils.lerp(rAnkX, 0.32, touchPhase * 0.9);
            rAnkY = -0.32 * touchPhase; // subtle instep/inside turn onto the ball
            targetRotX += 0.05 * touchPhase;
            torsoRotY -= 0.1 * touchPhase;
          }
        } else if (isGkFlag && mf < 0.48) {
          // Spring-loaded goalkeeper ready crouch facing play
          const sway = Math.sin(elapsed * 2.8) * 0.028;
          const sidestep = s * mf * 0.58;
          targetY = -0.1 + Math.abs(Math.sin(stridePhase)) * mf * 0.04;
          targetX = sway * (1 - mf);
          targetRotX = 0.22;
          targetRotZ = sway * 0.4;
          lHipX = -0.34 + sidestep * 0.35;
          rHipX = -0.34 - sidestep * 0.35;
          lHipZ = -0.16;
          rHipZ = 0.16;
          lKneeX = 0.58 + Math.max(0, c * mf * 0.28);
          rKneeX = 0.58 + Math.max(0, -c * mf * 0.28);
          lAnkX = -0.18;
          rAnkX = -0.18;
          lShX = -0.78 + breathe * 0.04;
          rShX = -0.78 - breathe * 0.04;
          lShZ = -0.46;
          rShZ = 0.46;
          lShY = 0.22;
          rShY = -0.22;
          lElbX = -0.92;
          rElbX = -0.92;
        } else {
          // Full realistic biomechanical running & sprinting cycle
          const stridePower = 0.08 + mf * (0.88 + sprintBoost * 0.22);
          const doubleBounce = Math.abs(Math.sin(stridePhase));
          const idleSway = (1 - mf) * Math.sin(elapsed * 1.4) * 0.014;

          targetY =
            doubleBounce * mf * (0.095 + sprintBoost * 0.045) -
            (1 - doubleBounce) * mf * 0.02 +
            (1 - mf) * breathe * 0.014;
          targetX = idleSway + s * mf * 0.022;
          targetRotX = mf * (0.16 + sprintBoost * 0.16);
          targetRotZ = s * mf * (0.028 + sprintBoost * 0.022);

          // Authentic hip-shoulder counter-rotation (pelvis twists opposite to torso!)
          pelvisRotY = s * mf * (0.16 + sprintBoost * 0.08);
          pelvisRotZ = -s * mf * 0.055;
          torsoRotY = -s * mf * (0.22 + sprintBoost * 0.14);
          torsoRotX = mf * 0.05;
          torsoRotZ = -s * mf * 0.03;

          // Asymmetric knee-drive forward + energetic rear extension
          lHipX = (-lDrive * 1.06 + lBack * 0.78) * stridePower;
          rHipX = (-rDrive * 1.06 + rBack * 0.78) * stridePower;
          lHipZ = -0.02;
          rHipZ = 0.02;

          // Deep heel-kick recovery on swing-through, athletic flex at contact
          lKneeX =
            (1 - mf) * 0.07 +
            mf * (lRecov * (0.98 + sprintBoost * 0.42) + lDrive * 0.28 + lBack * 0.12);
          rKneeX =
            (1 - mf) * 0.07 +
            mf * (rRecov * (0.98 + sprintBoost * 0.42) + rDrive * 0.28 + rBack * 0.12);

          // Ankle dorsiflexion before heel-strike, plantarflexion push-off behind body
          lAnkX = mf * (-lDrive * 0.26 + lBack * 0.44);
          rAnkX = mf * (-rDrive * 0.26 + rBack * 0.44);

          // Bent-elbow athletic arm pump crossing slightly inward at sprint
          const armSwing = 0.06 + mf * (0.78 + sprintBoost * 0.24);
          lShX = (lDrive * 0.85 - lBack * 0.92) * armSwing - mf * 0.12;
          rShX = (rDrive * 0.85 - rBack * 0.92) * armSwing - mf * 0.12;
          lElbX = -(0.22 + mf * (0.98 + sprintBoost * 0.38));
          rElbX = -(0.22 + mf * (0.98 + sprintBoost * 0.38));
          lShZ = -0.09 - mf * (0.09 + sprintBoost * 0.04);
          rShZ = 0.09 + mf * (0.09 + sprintBoost * 0.04);
          // Arms pull slightly inward as they swing up in front of chest
          lShY = -lDrive * mf * 0.24;
          rShY = rDrive * mf * 0.24;
        }

        // Dynamic multi-phase kicking animations (Outfield Pass, Shot, GK Goal Kick & GK Punt!)
        if (kickSwing > 0.015) {
          const p = 1 - kickSwing; // 0.0 start -> 1.0 finish
          const isGkPunt = kickKind === 'GK_PUNT';
          const isGkKick = kickKind === 'GK_KICK';
          const isPass = kickKind === 'PASS';

          // Smooth curves for wind-up -> whip strike -> follow-through
          const windup = Math.sin(THREE.MathUtils.clamp(p / 0.34, 0, 1) * Math.PI);
          const strike = THREE.MathUtils.smoothstep(p, 0.2, 0.56);
          const followDecay = 1 - THREE.MathUtils.smoothstep(p, 0.68, 1.0);
          const blend = Math.sin(THREE.MathUtils.clamp(p, 0, 1) * Math.PI);
          const powerW = isGkKick ? 1.24 : isGkPunt ? 1.12 : isPass ? 0.68 : 1.0;

          if (isGkPunt) {
            // Goalkeeper drop-kick / punt from hands: tall step forward, high volley follow-through
            const legArc = -windup * -0.58 + strike * -1.48 * followDecay;
            rHipX = THREE.MathUtils.lerp(rHipX, legArc, Math.min(1, blend * 1.4));
            rKneeX = THREE.MathUtils.lerp(rKneeX, windup * 1.25 + strike * 0.12, Math.min(1, blend * 1.3));
            rAnkX = 0.54 * strike * followDecay;
            lHipX = THREE.MathUtils.lerp(lHipX, 0.26 * strike, Math.min(1, blend * 1.2));
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.16, Math.min(1, blend * 1.2));
            targetRotX = THREE.MathUtils.lerp(targetRotX, -0.26 * strike * followDecay + 0.12 * windup, blend);
            targetRotZ = THREE.MathUtils.lerp(targetRotZ, -0.14 * strike * followDecay, blend);
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, 0.34 * windup - 0.42 * strike * followDecay, blend);
            // Left arm tosses/balances high forward, right sweeps back for torque
            lShX = THREE.MathUtils.lerp(lShX, -1.25 * (1 - strike * 0.45), Math.min(1, blend * 1.3));
            lShZ = THREE.MathUtils.lerp(lShZ, -0.68 * strike, blend);
            rShX = THREE.MathUtils.lerp(rShX, 0.62 * strike - 0.3 * windup, blend);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.52, blend);
            lElbX = -0.36;
            rElbX = -0.45;
            targetY += Math.sin(p * Math.PI) * 0.08;
          } else if (isPass) {
            // Crisp side-foot pass: controlled windup, rotated ankle opening toward target
            rHipX = THREE.MathUtils.lerp(rHipX, windup * 0.38 - strike * 0.86 * followDecay, Math.min(1, blend * 1.4));
            rKneeX = THREE.MathUtils.lerp(rKneeX, windup * 0.72 + strike * 0.22, Math.min(1, blend * 1.3));
            rAnkX = 0.18 * strike * followDecay;
            rAnkY = -0.58 * strike * followDecay; // opened side-foot
            lHipX = THREE.MathUtils.lerp(lHipX, 0.16, blend);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.24, blend);
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.1 * windup - 0.06 * strike, blend);
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, -0.22 * strike + 0.18 * windup, blend);
            lShX = THREE.MathUtils.lerp(lShX, -0.55 * strike, blend);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.42, blend);
            rShX = THREE.MathUtils.lerp(rShX, 0.38 * strike, blend);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.34, blend);
            lElbX = -0.48;
            rElbX = -0.42;
          } else {
            // Full power Shot or thunderous Goal Kick / Clearance!
            rHipX = THREE.MathUtils.lerp(
              rHipX,
              windup * (0.72 * powerW) - strike * (1.26 * powerW) * followDecay,
              Math.min(1, blend * 1.45)
            );
            rKneeX = THREE.MathUtils.lerp(
              rKneeX,
              windup * (1.38 * Math.min(1.1, powerW)) + strike * 0.12 * followDecay,
              Math.min(1, blend * 1.4)
            );
            rAnkX = 0.56 * strike * followDecay; // locked laces instep
            rHipZ = THREE.MathUtils.lerp(rHipZ, strike * 0.12 * followDecay, blend);

            // Solid planted support leg bends to absorb impact force
            lHipX = THREE.MathUtils.lerp(lHipX, 0.28 * strike + 0.08 * windup, blend);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.3 + 0.12 * strike, blend);
            lHipZ = THREE.MathUtils.lerp(lHipZ, -0.1, blend);

            // Dynamic body lean back & sideways opposite kicking leg
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.14 * windup - 0.22 * powerW * strike * followDecay, blend);
            targetRotZ = THREE.MathUtils.lerp(targetRotZ, -0.16 * powerW * strike * followDecay, blend);
            pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, 0.36 * windup - 0.44 * strike * followDecay, blend);
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, -0.26 * windup + 0.32 * strike * followDecay, blend);

            // Counter-balancing arm flare
            lShX = THREE.MathUtils.lerp(lShX, -0.96 * strike * powerW, blend);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.78 * powerW, blend);
            rShX = THREE.MathUtils.lerp(rShX, 0.68 * strike, blend);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.56 * powerW, blend);
            lElbX = -0.34;
            rElbX = -0.52;
            if (isGkKick) targetY += Math.sin(p * Math.PI) * 0.07;
          }
        }
      }

      bodyGroup.position.x = THREE.MathUtils.lerp(bodyGroup.position.x, targetX, k);
      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, targetY, k);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetRotX, k);
      bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, targetRotY, k);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRotZ, k);

      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, torsoRotX, k);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, torsoRotY, k);
      torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, torsoRotZ, k);
      pelvis.rotation.y = THREE.MathUtils.lerp(pelvis.rotation.y, pelvisRotY, k);
      pelvis.rotation.z = THREE.MathUtils.lerp(pelvis.rotation.z, pelvisRotZ, k);

      headGroup.rotation.x = THREE.MathUtils.lerp(
        headGroup.rotation.x,
        -targetRotX * 0.58 + headRotXOffset,
        k
      );
      headGroup.rotation.y = THREE.MathUtils.lerp(
        headGroup.rotation.y,
        THREE.MathUtils.clamp(lookYaw - torsoRotY * 0.5, -0.78, 0.78),
        k * 0.6
      );

      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, k);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, k);
      leftLeg.hip.rotation.z = THREE.MathUtils.lerp(leftLeg.hip.rotation.z, lHipZ, k);
      rightLeg.hip.rotation.z = THREE.MathUtils.lerp(rightLeg.hip.rotation.z, rHipZ, k);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, lKneeX, k);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, rKneeX, k);
      leftLeg.ankle.rotation.x = THREE.MathUtils.lerp(leftLeg.ankle.rotation.x, lAnkX, k);
      rightLeg.ankle.rotation.x = THREE.MathUtils.lerp(rightLeg.ankle.rotation.x, rAnkX, k);
      leftLeg.ankle.rotation.y = THREE.MathUtils.lerp(leftLeg.ankle.rotation.y, lAnkY, k);
      rightLeg.ankle.rotation.y = THREE.MathUtils.lerp(rightLeg.ankle.rotation.y, rAnkY, k);

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lShX, k);
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rShX, k);
      leftArm.shoulder.rotation.y = THREE.MathUtils.lerp(leftArm.shoulder.rotation.y, lShY, k);
      rightArm.shoulder.rotation.y = THREE.MathUtils.lerp(rightArm.shoulder.rotation.y, rShY, k);
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lShZ, k);
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rShZ, k);
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, lElbX, k);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, rElbX, k);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function createOfficialJerseyTexture(kind: 'REF' | 'LINEMAN'): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = kind === 'REF' ? '#171B24' : '#1E2430';
  ctx.fillRect(0, 0, s, s);

  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const accent = kind === 'REF' ? '#EAB308' : '#84CC16';
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, s, 38);
  ctx.fillRect(114, 96, 18, s - 96);
  ctx.fillRect(380, 96, 18, s - 96);

  ctx.fillStyle = accent;
  ctx.font = '800 32px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'REF' ? 'ÁRBITRO' : 'AUXILIAR', 256, 130);

  const drawChest = (fx: number) => {
    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(fx - 46, 135, 34, 42);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(fx - 46, 135, 34, 42);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(fx + 26, 152, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = '800 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIFA', fx + 26, 153);
  };
  drawChest(0);
  drawChest(s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createLinesmanFlagTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(0, 0, s / 2, s / 2);
  ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(s / 2, 0, s / 2, s / 2);
  ctx.fillRect(0, s / 2, s / 2, s / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOfficialRig3D(
  kind: 'REF' | 'LINEMAN',
  variantIndex = 1
): OfficialRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const shadowGeo = new THREE.PlaneGeometry(1.8, 1.8);
  const shadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);
  disposables.push(shadowGeo);

  const skinColor = SKIN_TONES[variantIndex % SKIN_TONES.length];
  const hairColor = HAIR_COLORS[(variantIndex * 3 + 2) % HAIR_COLORS.length];

  const accentHex = kind === 'REF' ? 0xeab308 : 0x84cc16;
  const sleeveHex = kind === 'REF' ? 0x171b24 : 0x1e2430;
  const jerseyTex = createOfficialJerseyTexture(kind);
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.46, 0.46),
    roughness: 0.74,
    sheen: 0.48,
    sheenRoughness: 0.62,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.62,
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: sleeveHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.80,
    sheen: 0.42,
    sheenRoughness: 0.68,
  });
  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.64,
  });
  const accentCss = kind === 'REF' ? '#EAB308' : '#84CC16';
  const shortsMat = new THREE.MeshPhysicalMaterial({
    map: getShortsTexture('#0F141C', accentCss),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.78,
    sheen: 0.36,
  });
  const sockMat = new THREE.MeshPhysicalMaterial({
    map: getSockTexture('#10141A', accentCss),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
    sheen: 0.24,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(skinColor).lerp(new THREE.Color(0xffb4a2), 0.28),
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.1 });
  const studMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.26, metalness: 0.75 });
  const bandMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.52 });

  disposables.push(
    jerseyTex, jerseyMat, collarMat, sleeveMat, cuffTrimMat, shortsMat, sockMat,
    skinMat, hairMat, bootMat, soleMat, studMat, bandMat
  );

  // Sleek Athletic Torso, Form-Fitting V-Collar & Pelvis
  const torso = new THREE.Mesh(getTorsoGeo(), jerseyMat);
  torso.position.y = 1.255;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  const pelvis = new THREE.Mesh(getPelvisGeo(), shortsMat);
  pelvis.position.y = 0.915;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = true;
  bodyGroup.add(neck);

  // High-Realism 3D Face + Ears + Conforming Hairstyles
  const headGroup = buildDetailedFace({
    skinColor,
    hairColor,
    variantIndex: variantIndex + 7,
    skinMat,
    hairMat,
    bandMat,
    disposables,
  });
  bodyGroup.add(headGroup);

  // Referee Whistle on lanyard
  if (kind === 'REF') {
    const whistleGeo = new THREE.CylinderGeometry(0.013, 0.016, 0.038, 8);
    whistleGeo.rotateX(Math.PI / 2);
    const whistleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
    const whistle = new THREE.Mesh(whistleGeo, whistleMat);
    whistle.position.set(0, 1.44, 0.188);
    bodyGroup.add(whistle);
    disposables.push(whistleGeo, whistleMat);
  }

  // Seamless Raglan Sleeves, Athletic Arms & Relaxed Hands
  const makeArm = (sideSign: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228, 1.468, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = true;
    sleeveShell.receiveShadow = true;
    shoulder.add(sleeveShell);

    const cuffTrim = new THREE.Mesh(getShoulderCuffTrimGeo(), cuffTrimMat);
    cuffTrim.rotation.z = sideSign * 0.05;
    shoulder.add(cuffTrim);

    const upper = new THREE.Mesh(getUpperArmGeo(), skinMat);
    upper.position.y = -0.145;
    upper.castShadow = true;
    upper.receiveShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);

    elbow.add(new THREE.Mesh(getElbowCapGeo(), skinMat));

    const fore = new THREE.Mesh(getForeArmGeo(), skinMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    fore.receiveShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(getHandGeo(sideSign), skinMat);
    hand.position.y = -0.248;
    hand.castShadow = true;
    elbow.add(hand);

    shoulder.add(elbow);
    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Referee Yellow & Red Cards gripped in fingers
  let yellowCardMesh: THREE.Mesh | null = null;
  let redCardMesh: THREE.Mesh | null = null;
  if (kind === 'REF') {
    const cardGeo = new THREE.BoxGeometry(0.092, 0.135, 0.01);
    const yMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const rMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.38,
      roughness: 0.3,
    });
    yellowCardMesh = new THREE.Mesh(cardGeo, yMat);
    yellowCardMesh.position.set(0, -0.34, 0.024);
    yellowCardMesh.visible = false;
    redCardMesh = new THREE.Mesh(cardGeo, rMat);
    redCardMesh.position.set(0, -0.34, 0.024);
    redCardMesh.visible = false;
    rightArm.elbow.add(yellowCardMesh, redCardMesh);
    disposables.push(cardGeo, yMat, rMat);
  }

  // Linesman Flag (`Bandeira`) gripped in right hand
  let flagCloth: THREE.Mesh | null = null;
  if (kind === 'LINEMAN') {
    const poleGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.62, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.35 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(0, -0.46, 0.026);
    rightArm.elbow.add(pole);

    const flagTex = createLinesmanFlagTexture();
    const clothGeo = new THREE.PlaneGeometry(0.32, 0.24);
    const clothMat = new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    flagCloth = new THREE.Mesh(clothGeo, clothMat);
    flagCloth.position.set(0.16, -0.64, 0.026);
    rightArm.elbow.add(flagCloth);
    disposables.push(poleGeo, poleMat, flagTex, clothGeo, clothMat);
  }

  // Legs (aligned to exact 7.6-head athletic proportions)
  const makeLeg = (sideSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.104, 0.89, 0);
    const thighSkin = new THREE.Mesh(getThighGeo(), skinMat);
    thighSkin.position.y = -0.21;
    thighSkin.castShadow = true;
    thighSkin.receiveShadow = true;
    hip.add(thighSkin);
    const shortsLeg = new THREE.Mesh(getShortsLegGeo(), shortsMat);
    shortsLeg.position.y = -0.09;
    shortsLeg.castShadow = true;
    shortsLeg.receiveShadow = true;
    hip.add(shortsLeg);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    const kCap = new THREE.Mesh(getKneeCapGeo(), skinMat);
    kCap.receiveShadow = true;
    knee.add(kCap);
    const calf = new THREE.Mesh(getCalfGeo(), sockMat);
    calf.position.y = -0.205;
    calf.castShadow = true;
    calf.receiveShadow = true;
    knee.add(calf);
    const boot = new THREE.Mesh(getBootUpperGeo(), bootMat);
    boot.position.set(0, -0.434, 0.062);
    boot.castShadow = true;
    boot.receiveShadow = true;
    knee.add(boot);
    const sole = new THREE.Mesh(getBootSoleGeo(), soleMat);
    sole.position.set(0, -0.454, 0.062);
    knee.add(sole);
    const studs = new THREE.Mesh(getCleatStudsGeo(), studMat);
    studs.position.set(0, -0.466, 0.062);
    knee.add(studs);

    hip.add(knee);
    bodyGroup.add(hip);
    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    bodyGroup,
    headGroup,
    setWetness(wet) {
      skinMat.clearcoat = wet ? 0.52 : 0.14;
      jerseyMat.roughness = wet ? 0.5 : 0.74;
    },
    updateAnim({
      dt,
      speed,
      stridePhase,
      elapsed,
      lookYaw = 0,
      cardState = 'NONE',
      cardRaise = 1,
      whistleBlow = false,
      flagRaised = false,
    }) {
      const k = Math.min(1, dt * 16);
      const mf = Math.min(1, speed / 9.2);
      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);

      const targetY = Math.abs(s) * mf * 0.1 + (1 - mf) * Math.sin(elapsed * 2.1) * 0.012;
      const targetRotX = cardState !== 'NONE' ? -0.04 : mf * 0.14;

      const lHipX = s * (0.04 + mf * 0.8);
      const rHipX = -s * (0.04 + mf * 0.8);
      const lKneeX = Math.max(0, c * mf * 0.88 + mf * 0.22);
      const rKneeX = Math.max(0, -c * mf * 0.88 + mf * 0.22);

      let lShX = -s * (0.05 + mf * 0.68);
      let rShX = s * (0.05 + mf * 0.68);
      let lElbX = -(0.2 + mf * 0.86);
      let rElbX = -(0.2 + mf * 0.86);
      const lShZ = -0.1 - mf * 0.06;
      let rShZ = 0.1 + mf * 0.06;

      if (yellowCardMesh && redCardMesh) {
        yellowCardMesh.visible = cardState === 'YELLOW';
        redCardMesh.visible = cardState === 'RED';
      }

      if (cardState !== 'NONE') {
        const lift = THREE.MathUtils.clamp(cardRaise, 0, 1);
        rShX = THREE.MathUtils.lerp(-0.4, -2.85, lift);
        rElbX = THREE.MathUtils.lerp(-0.9, -0.12, lift);
        rShZ = 0.08;
        lShX = -0.35;
        lElbX = -1.1;
      } else if (whistleBlow) {
        lShX = -1.55;
        lElbX = -1.55;
      }

      if (kind === 'LINEMAN') {
        if (flagRaised) {
          rShX = -2.92;
          rElbX = -0.08;
          rShZ = 0.08;
          if (flagCloth) {
            flagCloth.rotation.y = Math.sin(elapsed * 9) * 0.25;
          }
        } else {
          rShX = -0.12 + s * mf * 0.25;
          rElbX = -0.18;
          if (flagCloth) {
            flagCloth.rotation.y = Math.sin(elapsed * 4) * 0.12;
          }
        }
      }

      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, targetY, k);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetRotX, k);
      headGroup.rotation.y = THREE.MathUtils.lerp(
        headGroup.rotation.y,
        THREE.MathUtils.clamp(lookYaw, -0.7, 0.7),
        k * 0.65
      );

      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, k);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, k);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, lKneeX, k);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, rKneeX, k);

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lShX, k);
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rShX, k);
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lShZ, k);
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rShZ, k);
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, lElbX, k);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, rElbX, k);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function createCoachOutfitTexture(kit: TeamKit, isSuitStyle: boolean): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const coatColor = isSuitStyle ? '#111827' : '#1E293B';
  ctx.fillStyle = coatColor;
  ctx.fillRect(0, 0, s, s);

  const shade = ctx.createLinearGradient(0, 0, 0, s);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, s, s);

  if (isSuitStyle) {
    // Crisp tailored dress shirt + team-colored tie at front seam (x=0 / x=s seam)
    const drawFrontLapel = (fx: number) => {
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(fx - 38, 22);
      ctx.lineTo(fx + 38, 22);
      ctx.lineTo(fx, 185);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = kit.primary;
      ctx.beginPath();
      ctx.moveTo(fx - 10, 38);
      ctx.lineTo(fx + 10, 38);
      ctx.lineTo(fx + 14, 215);
      ctx.lineTo(fx, 238);
      ctx.lineTo(fx - 14, 215);
      ctx.closePath();
      ctx.fill();

      // Suit lapel edges
      ctx.fillStyle = '#0B1120';
      ctx.beginPath();
      ctx.moveTo(fx - 54, 22);
      ctx.lineTo(fx - 36, 22);
      ctx.lineTo(fx - 12, 186);
      ctx.lineTo(fx - 34, 178);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(fx + 54, 22);
      ctx.lineTo(fx + 36, 22);
      ctx.lineTo(fx + 12, 186);
      ctx.lineTo(fx + 34, 178);
      ctx.closePath();
      ctx.fill();

      // Gold club crest lapel pin
      ctx.fillStyle = '#F5C400';
      ctx.beginPath();
      ctx.arc(fx + 52, 134, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = kit.primary;
      ctx.beginPath();
      ctx.arc(fx + 52, 134, 7, 0, Math.PI * 2);
      ctx.fill();
    };
    drawFrontLapel(0);
    drawFrontLapel(s);
  } else {
    // Athletic Manager Windbreaker / Track Jacket with team-color chest panel & zipper
    ctx.fillStyle = kit.primary;
    ctx.fillRect(0, 120, s, 68);
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(0, 184, s, 14);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, s, 32);

    const drawZipFront = (fx: number) => {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(fx - 5, 28, 10, s - 28);
      ctx.fillStyle = '#F5C400';
      ctx.beginPath();
      ctx.arc(fx + 52, 148, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = kit.secondary;
      ctx.beginPath();
      ctx.arc(fx + 52, 148, 8, 0, Math.PI * 2);
      ctx.fill();
    };
    drawZipFront(0);
    drawZipFront(s);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '800 30px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TÉCNICO', 256, 160);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCoachRig3D(
  kit: TeamKit,
  isSuitStyle: boolean,
  variantIndex: number
): CoachRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const shadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);
  disposables.push(shadowGeo);

  const skinColor = SKIN_TONES[variantIndex % SKIN_TONES.length];
  // Managers tend toward mature darker/silver-ash hair variants
  const managerHairs = [0x121114, 0x261a14, 0x4b2f1f, 0x9ca3af, 0x6b7280, 0x242730];
  const hairColor = managerHairs[variantIndex % managerHairs.length];

  const coatTex = createCoachOutfitTexture(kit, isSuitStyle);
  const coatMat = new THREE.MeshPhysicalMaterial({
    map: coatTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: isSuitStyle ? 0.68 : 0.56,
    sheen: 0.44,
    sheenRoughness: 0.62,
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: isSuitStyle ? 0x111827 : 0x1e293b,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: isSuitStyle ? 0.68 : 0.56,
    sheen: 0.4,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: isSuitStyle ? 0xf8fafc : new THREE.Color(kit.primary).getHex(),
    roughness: 0.6,
  });
  const trousersMat = new THREE.MeshPhysicalMaterial({
    color: isSuitStyle ? 0x0f172a : 0x181c24,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughness: 0.72,
    sheen: 0.36,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(skinColor).lerp(new THREE.Color(0xffb4a2), 0.28),
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: isSuitStyle ? 0x1e293b : 0xf1f5f9,
    roughness: 0.42,
  });
  const bandMat = new THREE.MeshStandardMaterial({ color: kit.primary, roughness: 0.52 });

  disposables.push(
    coatTex, coatMat, sleeveMat, collarMat, trousersMat, skinMat, hairMat, shoeMat, soleMat, bandMat
  );

  const torso = new THREE.Mesh(getTorsoGeo(), coatMat);
  torso.position.y = 1.255;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  const pelvis = new THREE.Mesh(getPelvisGeo(), trousersMat);
  pelvis.position.y = 0.915;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = true;
  bodyGroup.add(neck);

  // Use clean short/mature hair indices (avoid topknots/mohawks on head coaches)
  const coachVariants = [0, 1, 2, 4, 8];
  const headGroup = buildDetailedFace({
    skinColor,
    hairColor,
    variantIndex: coachVariants[variantIndex % coachVariants.length],
    skinMat,
    hairMat,
    bandMat,
    disposables,
  });
  bodyGroup.add(headGroup);

  // Long raglan jacket sleeves down to the wrist + relaxed hands
  const makeArm = (sideSign: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228, 1.468, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = true;
    sleeveShell.receiveShadow = true;
    shoulder.add(sleeveShell);

    const upper = new THREE.Mesh(getUpperArmGeo(), sleeveMat);
    upper.position.y = -0.145;
    upper.castShadow = true;
    upper.receiveShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);

    elbow.add(new THREE.Mesh(getElbowCapGeo(), sleeveMat));

    const fore = new THREE.Mesh(getForeArmGeo(), sleeveMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    fore.receiveShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(getHandGeo(sideSign), skinMat);
    hand.position.y = -0.248;
    hand.castShadow = true;
    elbow.add(hand);

    shoulder.add(elbow);
    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Tactical clipboard ("Prancheta tática") held by left hand
  const boardGeo = new THREE.BoxGeometry(0.22, 0.018, 0.3);
  const sheetGeo = new THREE.PlaneGeometry(0.18, 0.25);
  sheetGeo.rotateX(-Math.PI / 2);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.set(0.03, -0.29, 0.11);
  board.rotation.set(0.4, 0, 0.2);
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  sheet.position.set(0, 0.011, 0);
  board.add(sheet);
  leftArm.elbow.add(board);
  disposables.push(boardGeo, sheetGeo, boardMat, sheetMat);

  // Tailored full-length trousers & touchline shoes (aligned to exact 7.6-head proportions)
  const makeLeg = (sideSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.104, 0.89, 0);

    const thigh = new THREE.Mesh(getThighGeo(), trousersMat);
    thigh.position.y = -0.21;
    thigh.scale.set(1.06, 1.0, 1.06);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const shortsTop = new THREE.Mesh(getShortsLegGeo(), trousersMat);
    shortsTop.position.y = -0.09;
    hip.add(shortsTop);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);

    const kCap = new THREE.Mesh(getKneeCapGeo(), trousersMat);
    knee.add(kCap);

    const calf = new THREE.Mesh(getCalfGeo(), trousersMat);
    calf.position.y = -0.205;
    calf.scale.set(1.12, 1.02, 1.12);
    calf.castShadow = true;
    calf.receiveShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(getBootUpperGeo(), shoeMat);
    shoe.position.set(0, -0.434, 0.062);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    knee.add(shoe);

    const sole = new THREE.Mesh(getBootSoleGeo(), soleMat);
    sole.position.set(0, -0.454, 0.062);
    knee.add(sole);

    hip.add(knee);
    bodyGroup.add(hip);
    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    bodyGroup,
    headGroup,
    setWetness(wet) {
      skinMat.clearcoat = wet ? 0.5 : 0.14;
      coatMat.roughness = wet ? 0.42 : isSuitStyle ? 0.68 : 0.56;
    },
    updateAnim({
      dt,
      speed,
      stridePhase,
      elapsed,
      lookYaw = 0,
      state,
      statePhase = 0,
    }) {
      const k = Math.min(1, dt * 12);
      const mf = Math.min(1, speed / 3.8);
      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);

      let targetY = Math.abs(s) * mf * 0.03 + (1 - mf) * Math.sin(elapsed * 1.9 + statePhase) * 0.008;
      let targetRotX = mf * 0.05;
      let targetRotZ = 0;

      const lHipX = s * (0.02 + mf * 0.45);
      const rHipX = -s * (0.02 + mf * 0.45);
      const lKneeX = Math.max(0, c * mf * 0.48 + mf * 0.12);
      const rKneeX = Math.max(0, -c * mf * 0.48 + mf * 0.12);

      let lShX = -0.25 - s * mf * 0.2;
      let rShX = s * mf * 0.28;
      let lElbX = -0.78;
      let rElbX = -0.25 - mf * 0.25;
      let lShZ = -0.06;
      let rShZ = 0.08;

      if (state === 'ARMS_CROSSED') {
        lShX = -0.68;
        rShX = -0.72;
        lShZ = 0.34;
        rShZ = -0.34;
        lElbX = -1.35;
        rElbX = -1.38;
      } else if (state === 'POINT_TACTICS') {
        const gest = Math.sin(elapsed * 4.5 + statePhase);
        rShX = -1.42 + gest * 0.18;
        rElbX = -0.22 + gest * 0.1;
        rShZ = 0.12;
        lShX = -0.45;
        lElbX = -0.95;
        targetRotX = 0.06;
      } else if (state === 'CLAP') {
        const clap = Math.sin(elapsed * 12 + statePhase) * 0.2;
        lShX = -1.25;
        rShX = -1.25;
        lShZ = 0.22 + clap;
        rShZ = -0.22 - clap;
        lElbX = -0.95;
        rElbX = -0.95;
      } else if (state === 'CELEBRATE') {
        const pump = Math.abs(Math.sin(elapsed * 8.5 + statePhase));
        targetY = pump * 0.14;
        rShX = -2.45 + pump * 0.25;
        lShX = -2.1 + pump * 0.2;
        rElbX = -0.55;
        lElbX = -0.65;
        rShZ = 0.24;
        lShZ = -0.24;
      } else if (state === 'PROTEST') {
        const wave = Math.sin(elapsed * 6.0 + statePhase);
        targetRotX = -0.06;
        targetRotZ = wave * 0.04;
        lShX = -1.25 + wave * 0.2;
        rShX = -1.25 - wave * 0.2;
        lShZ = -0.56;
        rShZ = 0.56;
        lElbX = -0.65;
        rElbX = -0.65;
      }

      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, targetY, k);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetRotX, k);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRotZ, k);
      headGroup.rotation.y = THREE.MathUtils.lerp(
        headGroup.rotation.y,
        THREE.MathUtils.clamp(lookYaw, -0.75, 0.75),
        k * 0.65
      );

      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, k);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, k);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, lKneeX, k);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, rKneeX, k);

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lShX, k);
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rShX, k);
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lShZ, k);
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rShZ, k);
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, lElbX, k);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, rElbX, k);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function createPitchStaffVestTexture(role: PitchStaffRole, accentAlt: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (role === 'CAMERAMAN') {
    // Dark navy broadcast pullover + high-contrast cyan/slate IMPRENSA press bib
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = accentAlt ? '#0284c7' : '#0891b2';
    ctx.fillRect(24, 34, 464, 430);

    // Dark side mesh panels (u = 0.25 & u = 0.75)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(108, 0, 40, 512);
    ctx.fillRect(364, 0, 40, 512);

    // Reflective safety stripes
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(24, 360, 464, 18);
    ctx.fillRect(24, 404, 464, 14);

    // Front V-zip & press accreditation pass card
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 26, 230);
    ctx.fillRect(486, 0, 26, 230);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(18, 128, 32, 46);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(20, 130, 28, 14);

    // Back TV / IMPRENSA stencil (centered at x = 256)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(168, 118, 176, 86);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TV PRESS', 256, 172);
  } else if (role === 'GANDULA') {
    // Dark athletic sweatshirt base + vivid lime or warm tangerine ball-kid bib
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = accentAlt ? '#f59e0b' : '#84cc16';
    ctx.fillRect(16, 46, 480, 405);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(110, 0, 34, 512);
    ctx.fillRect(368, 0, 34, 512);

    // Crisp sporty chest & back band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(0, 330, 512, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GANDULA', 256, 175);
  } else {
    // Stadium steward: dark polo base + fluorescent neon-yellow SEGURANÇA high-vis vest
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(12, 32, 488, 444);

    // Side straps
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(112, 0, 32, 512);
    ctx.fillRect(368, 0, 32, 512);

    // Silver reflective horizontal & vertical stripes
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 290, 512, 24);
    ctx.fillRect(0, 366, 512, 24);
    ctx.fillRect(54, 46, 22, 244);
    ctx.fillRect(436, 46, 22, 244);
    ctx.fillRect(174, 46, 22, 244);
    ctx.fillRect(316, 46, 22, 244);

    // Front radio clip + center zipper
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 8, 512);
    ctx.fillRect(504, 0, 8, 512);
    ctx.fillRect(438, 128, 22, 36);

    // Bold back label
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(160, 122, 192, 58);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SEGURANÇA', 256, 160);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSpareSoccerBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#111827';
  const spots: Array<[number, number, number]> = [
    [32, 32, 11],
    [96, 32, 11],
    [64, 64, 12],
    [32, 96, 11],
    [96, 96, 11],
  ];
  for (const [sx, sy, sr] of spots) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPitchStaffRig3D(
  role: PitchStaffRole,
  variantIndex: number,
  options?: { isTripodOperator?: boolean }
): PitchStaffRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const shadowGeo = new THREE.PlaneGeometry(1.68, 1.68);
  const shadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);
  disposables.push(shadowGeo);

  const skinColor = SKIN_TONES[variantIndex % SKIN_TONES.length];
  const hairColor = HAIR_COLORS[(variantIndex * 3 + 1) % HAIR_COLORS.length];

  const vestTex = createPitchStaffVestTexture(role, variantIndex % 2 === 1);
  const vestMat = new THREE.MeshPhysicalMaterial({
    map: vestTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.54,
    sheen: role === 'SECURITY' ? 0.25 : 0.45,
    sheenRoughness: 0.65,
  });

  const sleeveHex = role === 'CAMERAMAN' ? 0x0f172a : role === 'GANDULA' ? 0x1e293b : 0x111827;
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: sleeveHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.62,
    sheen: 0.34,
  });

  const legGarmentHex = role === 'GANDULA' ? 0x0f172a : 0x131922;
  const legGarmentMat = new THREE.MeshPhysicalMaterial({
    color: legGarmentHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughness: 0.68,
    sheen: 0.32,
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(skinColor).lerp(new THREE.Color(0xffb4a2), 0.28),
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: role === 'GANDULA' ? 0xf8fafc : 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.45,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: role === 'SECURITY' ? 0x1e293b : 0xe2e8f0,
    roughness: 0.45,
  });
  const collarMat = new THREE.MeshStandardMaterial({ color: sleeveHex, roughness: 0.6 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: role === 'CAMERAMAN' ? 0x0284c7 : role === 'GANDULA' ? 0x84cc16 : 0xeab308,
    roughness: 0.5,
  });

  disposables.push(
    vestTex, vestMat, sleeveMat, legGarmentMat, skinMat, hairMat, shoeMat, soleMat, collarMat, bandMat
  );

  const torso = new THREE.Mesh(getTorsoGeo(), vestMat);
  torso.position.y = 1.255;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  const pelvis = new THREE.Mesh(getPelvisGeo(), legGarmentMat);
  pelvis.position.y = 0.915;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = true;
  bodyGroup.add(neck);

  const staffHairVariants = [0, 1, 2, 4, 6, 8];
  const headGroup = buildDetailedFace({
    skinColor,
    hairColor,
    hairStyle: staffHairVariants[variantIndex % staffHairVariants.length],
    variantIndex,
    skinMat,
    hairMat,
    bandMat,
    disposables,
  });
  bodyGroup.add(headGroup);

  // Role-specific headgear (Cameraman headset, Security steward peaked cap, Gandula sporty cap on half variants)
  if (role === 'CAMERAMAN') {
    const hsMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.65 });
    const cupGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.026, 10);
    cupGeo.rotateZ(Math.PI / 2);
    const cupL = new THREE.Mesh(cupGeo, hsMat);
    cupL.position.set(-0.095, 0.004, -0.005);
    const cupR = new THREE.Mesh(cupGeo, hsMat);
    cupR.position.set(0.095, 0.004, -0.005);
    const bandGeo = new THREE.TorusGeometry(0.098, 0.009, 6, 14, Math.PI);
    const band = new THREE.Mesh(bandGeo, hsMat);
    band.position.set(0, 0.015, -0.005);
    const micGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6);
    micGeo.rotateX(Math.PI / 2);
    const mic = new THREE.Mesh(micGeo, hsMat);
    mic.position.set(-0.068, -0.035, 0.055);
    mic.rotation.y = 0.45;
    headGroup.add(cupL, cupR, band, mic);
    disposables.push(hsMat, cupGeo, bandGeo, micGeo);
  } else if (role === 'SECURITY' || (role === 'GANDULA' && variantIndex % 2 === 0)) {
    const capColor = role === 'SECURITY' ? 0x0f172a : variantIndex % 4 === 0 ? 0x1e293b : 0x365314;
    const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.58 });
    const crownGeo = new THREE.SphereGeometry(0.096, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const crown = new THREE.Mesh(crownGeo, capMat);
    crown.position.set(0, 0.032, -0.008);
    crown.scale.set(0.98, 0.85, 1.08);
    const brimGeo = new THREE.CylinderGeometry(0.096, 0.098, 0.012, 12, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
    const brim = new THREE.Mesh(brimGeo, capMat);
    brim.position.set(0, 0.042, 0.048);
    brim.rotation.x = 0.16;
    headGroup.add(crown, brim);
    disposables.push(capMat, crownGeo, brimGeo);

    if (role === 'SECURITY') {
      const badgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 });
      const badgeGeo = new THREE.BoxGeometry(0.024, 0.022, 0.008);
      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.set(0, 0.068, 0.088);
      headGroup.add(badge);
      disposables.push(badgeMat, badgeGeo);
    }
  }

  // Arms & hands
  const makeArm = (sideSign: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228, 1.468, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = true;
    shoulder.add(sleeveShell);

    const upper = new THREE.Mesh(getUpperArmGeo(), sleeveMat);
    upper.position.y = -0.145;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);
    elbow.add(new THREE.Mesh(getElbowCapGeo(), sleeveMat));

    const foreMat = role === 'GANDULA' ? sleeveMat : sleeveMat;
    const fore = new THREE.Mesh(getForeArmGeo(), foreMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(getHandGeo(sideSign), skinMat);
    hand.position.y = -0.248;
    hand.castShadow = true;
    elbow.add(hand);

    shoulder.add(elbow);
    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Role-specific carried gear:
  // - CAMERAMAN (shoulder-cam): Broadcast ENG TV Camera w/ matte box, lens, glowing red REC tally light
  // - GANDULA: Spare patterned soccer ball held against hip/forearm
  let recTallyMat: THREE.MeshBasicMaterial | null = null;
  const isTripodOp = Boolean(options?.isTripodOperator);

  if (role === 'CAMERAMAN' && !isTripodOp) {
    const camBodyMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.34, metalness: 0.72 });
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
    });
    recTallyMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });

    const engCam = new THREE.Group();
    engCam.position.set(0.16, 1.59, 0.05);

    const chassisGeo = new THREE.BoxGeometry(0.16, 0.17, 0.42);
    const chassis = new THREE.Mesh(chassisGeo, camBodyMat);
    chassis.castShadow = true;
    engCam.add(chassis);

    const lensBarrelGeo = new THREE.CylinderGeometry(0.068, 0.075, 0.18, 12);
    lensBarrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(lensBarrelGeo, camBodyMat);
    barrel.position.set(0, 0.0, 0.29);
    engCam.add(barrel);

    const glassGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.02, 12);
    glassGeo.rotateX(Math.PI / 2);
    const glass = new THREE.Mesh(glassGeo, lensGlassMat);
    glass.position.set(0, 0.0, 0.382);
    engCam.add(glass);

    const handleGeo = new THREE.BoxGeometry(0.04, 0.05, 0.22);
    const handle = new THREE.Mesh(handleGeo, camBodyMat);
    handle.position.set(0, 0.105, 0.02);
    engCam.add(handle);

    const tallyGeo = new THREE.SphereGeometry(0.02, 8, 8);
    const tally = new THREE.Mesh(tallyGeo, recTallyMat);
    tally.position.set(0, 0.115, 0.13);
    engCam.add(tally);

    bodyGroup.add(engCam);
    disposables.push(camBodyMat, lensGlassMat, recTallyMat, chassisGeo, lensBarrelGeo, glassGeo, handleGeo, tallyGeo);
  } else if (role === 'GANDULA') {
    const spareBallTex = createSpareSoccerBallTexture();
    const spareBallMat = new THREE.MeshPhysicalMaterial({
      map: spareBallTex,
      roughness: 0.26,
      clearcoat: 0.45,
    });
    const spareBallGeo = new THREE.SphereGeometry(0.145, 16, 12);
    const spareBall = new THREE.Mesh(spareBallGeo, spareBallMat);
    spareBall.position.set(-0.04, -0.25, 0.1);
    spareBall.castShadow = true;
    rightArm.elbow.add(spareBall);
    disposables.push(spareBallTex, spareBallMat, spareBallGeo);
  }

  // Legs (GANDULA wears shorts + long socks; CAMERAMAN & SECURITY wear full-length uniform trousers)
  const makeLeg = (sideSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.104, 0.89, 0);

    const thigh = new THREE.Mesh(getThighGeo(), role === 'GANDULA' ? skinMat : legGarmentMat);
    thigh.position.y = -0.21;
    if (role !== 'GANDULA') thigh.scale.set(1.06, 1.0, 1.06);
    thigh.castShadow = true;
    hip.add(thigh);

    const shortsTop = new THREE.Mesh(getShortsLegGeo(), legGarmentMat);
    shortsTop.position.y = -0.09;
    hip.add(shortsTop);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    knee.add(new THREE.Mesh(getKneeCapGeo(), role === 'GANDULA' ? skinMat : legGarmentMat));

    const calf = new THREE.Mesh(getCalfGeo(), role === 'GANDULA' ? bandMat : legGarmentMat);
    calf.position.y = -0.205;
    if (role !== 'GANDULA') calf.scale.set(1.12, 1.02, 1.12);
    calf.castShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(getBootUpperGeo(), shoeMat);
    shoe.position.set(0, -0.434, 0.062);
    shoe.castShadow = true;
    knee.add(shoe);

    const sole = new THREE.Mesh(getBootSoleGeo(), soleMat);
    sole.position.set(0, -0.454, 0.062);
    knee.add(sole);

    hip.add(knee);
    bodyGroup.add(hip);
    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  if (role === 'GANDULA') {
    root.scale.setScalar(0.91);
  } else if (role === 'SECURITY') {
    bodyGroup.scale.set(1.05, 1.01, 1.05);
  }

  return {
    root,
    bodyGroup,
    headGroup,
    setWetness(wet) {
      skinMat.clearcoat = wet ? 0.45 : 0.08;
      vestMat.roughness = wet ? 0.38 : 0.54;
    },
    updateAnim({ dt, speed, stridePhase, elapsed, lookYaw = 0, scanPhase = 0 }) {
      const k = Math.min(1, dt * 10);
      const mf = Math.min(1, speed / 2.6);
      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);

      let targetY = Math.abs(s) * mf * 0.025 + (1 - mf) * Math.sin(elapsed * 1.8 + scanPhase) * 0.006;
      let targetRotX = mf * 0.04;
      let lHipX = s * (0.02 + mf * 0.42);
      let rHipX = -s * (0.02 + mf * 0.42);
      let lKneeX = Math.max(0, c * mf * 0.42 + mf * 0.1);
      let rKneeX = Math.max(0, -c * mf * 0.42 + mf * 0.1);

      let lShX = s * mf * 0.28;
      let rShX = -s * mf * 0.28;
      let lElbX = -0.22 - mf * 0.2;
      let rElbX = -0.22 - mf * 0.2;
      let lShZ = -0.06;
      let rShZ = 0.06;
      let headYawTarget = THREE.MathUtils.clamp(lookYaw, -0.78, 0.78);

      if (role === 'CAMERAMAN') {
        // Planted tripod / shoulder-cam stance gripping broadcast camera handles
        lHipX = 0.05;
        rHipX = -0.06;
        lKneeX = 0.06;
        rKneeX = 0.06;
        targetRotX = isTripodOp ? 0.08 : 0.04;
        if (isTripodOp) {
          lShX = -0.92;
          rShX = -0.96;
          lElbX = -0.82;
          rElbX = -0.78;
          lShZ = 0.12;
          rShZ = -0.14;
        } else {
          lShX = -1.18;
          rShX = -1.32;
          lElbX = -1.05;
          rElbX = -1.24;
          lShZ = 0.26;
          rShZ = -0.06;
        }
        if (recTallyMat) {
          const blink = Math.sin(elapsed * 4.5 + scanPhase) > -0.35;
          recTallyMat.color.setHex(blink ? 0xff2233 : 0x550810);
        }
      } else if (role === 'GANDULA') {
        // Right arm cradles spare soccer ball snugly at waist while left arm swings or rests calmly
        rShX = -0.34 - s * mf * 0.06;
        rElbX = -1.12;
        rShZ = -0.08;
        lShX = 0.04 + s * mf * 0.34;
        lElbX = -0.25 - mf * 0.18;
        targetY += (1 - mf) * Math.abs(Math.sin(elapsed * 2.4 + scanPhase)) * 0.005;
      } else {
        // SECURITY: Upright authoritative steward posture with hands clasped behind back & rhythmic crowd head-scan
        lShX = 0.26;
        rShX = 0.26;
        lElbX = -0.58;
        rElbX = -0.58;
        lShZ = 0.18;
        rShZ = -0.18;
        headYawTarget = Math.sin(elapsed * 0.72 + scanPhase) * 0.62;
      }

      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, targetY, k);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetRotX, k);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, headYawTarget, k * 0.65);

      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, k);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, k);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, lKneeX, k);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, rKneeX, k);

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lShX, k);
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rShX, k);
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lShZ, k);
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rShZ, k);
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, lElbX, k);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, rElbX, k);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function mergeTaggedCrowdGeos(parts: Array<{ geo: THREE.BufferGeometry; tag: number }>): THREE.BufferGeometry {
  const nonIndexed: Array<{ geo: THREE.BufferGeometry; tag: number }> = [];
  const clones: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const { geo: raw, tag } of parts) {
    let g = raw;
    if (raw.index) {
      g = raw.toNonIndexed();
      clones.push(g);
    }
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    if (pos) {
      totalVerts += pos.count;
      nonIndexed.push({ geo: g, tag });
    }
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const tags = new Float32Array(totalVerts);

  let vOffset = 0;
  for (const { geo: g, tag } of nonIndexed) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;
    for (let i = 0; i < count; i++) {
      const i3 = (vOffset + i) * 3;
      const i2 = (vOffset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);
      if (norm) {
        normals[i3] = norm.getX(i);
        normals[i3 + 1] = norm.getY(i);
        normals[i3 + 2] = norm.getZ(i);
      } else {
        normals[i3 + 1] = 1;
      }
      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
      tags[vOffset + i] = tag;
    }
    vOffset += count;
  }

  for (const c of clones) c.dispose();
  for (const { geo } of parts) geo.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('aPartTag', new THREE.BufferAttribute(tags, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Generates instanced crowd spectator meshes using the EXACT same 1.84m human model
 * proportions and sculpted anatomy as createPlayerRig3D and createPitchStaffRig3D
 * (same torso, V-neck collar, neck/traps, sculpted skull/face/eyes/nose/ears/hair,
 * deltoid sleeves, elbows/forearms/hands, pelvis, thighs, calves, and footwear).
 */
export function createCrowdHumanParts(): {
  bodyGeo: THREE.BufferGeometry;
  lowerGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  armsGeo: THREE.BufferGeometry;
} {
  // 1. Sleek Athletic Jersey Torso + V-Neck Collar (exact match to getTorsoGeo / getCollarTrimGeo)
  const torsoPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.305),
    new THREE.Vector2(0.184, -0.298),
    new THREE.Vector2(0.172, -0.235),
    new THREE.Vector2(0.162, -0.13),
    new THREE.Vector2(0.176, -0.02),
    new THREE.Vector2(0.204, 0.085),
    new THREE.Vector2(0.228, 0.175),
    new THREE.Vector2(0.232, 0.225),
    new THREE.Vector2(0.188, 0.268),
    new THREE.Vector2(0.092, 0.288),
    new THREE.Vector2(0.0, 0.284),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.scale(1.04, 1.0, 0.68);
  const tPos = torsoGeo.getAttribute('position');
  for (let i = 0; i < tPos.count; i++) {
    let x = tPos.getX(i);
    let y = tPos.getY(i);
    let z = tPos.getZ(i);
    if (z > 0.02 && y > 0.04 && y < 0.24) {
      const pecH = Math.sin(((y - 0.04) / 0.20) * Math.PI);
      const sternum = 1 - Math.exp(-(x * x) / 0.0018);
      z += pecH * sternum * 0.024;
    }
    if (z < -0.02 && y > -0.08 && y < 0.24) {
      const backH = Math.sin(((y + 0.08) / 0.32) * Math.PI);
      const spine = Math.exp(-(x * x) / 0.0014);
      const blade = Math.exp(-((Math.abs(x) - 0.086) ** 2) / 0.0028);
      z += spine * backH * 0.014;
      z -= blade * backH * 0.013;
    }
    if (y > 0.258 && z > 0.01 && Math.abs(x) < 0.088) {
      const vDip = Math.pow(1 - Math.abs(x) / 0.088, 1.4);
      y -= vDip * 0.044;
    }
    tPos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(torsoGeo, -0.305, 0.288);
  torsoGeo.computeVertexNormals();
  torsoGeo.translate(0, 1.255, 0);

  const collarGeo = new THREE.TorusGeometry(0.091, 0.011, 5, 16);
  collarGeo.rotateX(Math.PI / 2 + 0.14);
  collarGeo.scale(1.04, 1.0, 0.78);
  const cPos = collarGeo.getAttribute('position');
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    let y = cPos.getY(i);
    const z = cPos.getZ(i);
    if (z > 0.015 && Math.abs(x) < 0.082) {
      const t = 1 - Math.abs(x) / 0.082;
      y -= Math.pow(t, 1.35) * 0.048;
    }
    cPos.setXYZ(i, x, y, z);
  }
  collarGeo.computeVertexNormals();
  collarGeo.translate(0, 1.255 + 0.282, 0.004);

  const bodyGeo = mergeTaggedCrowdGeos([
    { geo: torsoGeo, tag: 0 },
    { geo: collarGeo, tag: 1 },
  ]);

  // 2. Pelvis, Thighs, Knees, Calves & Grounded Athletic Shoes (exact 1.84m leg proportions!)
  const pelvisPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.105),
    new THREE.Vector2(0.184, -0.10),
    new THREE.Vector2(0.194, -0.01),
    new THREE.Vector2(0.182, 0.095),
    new THREE.Vector2(0.0, 0.105),
  ];
  const pelvisGeo = new THREE.LatheGeometry(pelvisPts, 12);
  pelvisGeo.scale(1.02, 1.0, 0.74);
  pelvisGeo.translate(0, 0.915, 0);

  const lowerParts: Array<{ geo: THREE.BufferGeometry; tag: number }> = [{ geo: pelvisGeo, tag: 0 }];
  for (const sideSign of [-1, 1] as const) {
    const hipX = sideSign * 0.104;
    const thighPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.061, -0.215),
      new THREE.Vector2(0.076, -0.115),
      new THREE.Vector2(0.089, -0.01),
      new THREE.Vector2(0.098, 0.11),
      new THREE.Vector2(0.095, 0.215),
      new THREE.Vector2(0.0, 0.215),
    ];
    const thigh = new THREE.LatheGeometry(thighPts, 8);
    thigh.scale(0.95 * 1.05, 1.0, 1.05 * 1.05);
    thigh.translate(hipX, 0.89 - 0.21, 0);

    const knee = new THREE.SphereGeometry(0.062, 7, 5);
    knee.scale(0.94 * 1.05, 0.98, 1.02 * 1.05);
    knee.translate(hipX, 0.47, 0);

    const calfPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.215),
      new THREE.Vector2(0.039, -0.215),
      new THREE.Vector2(0.046, -0.105),
      new THREE.Vector2(0.072, 0.048),
      new THREE.Vector2(0.069, 0.145),
      new THREE.Vector2(0.065, 0.205),
      new THREE.Vector2(0.0, 0.205),
    ];
    const calf = new THREE.LatheGeometry(calfPts, 8);
    calf.scale(0.95 * 1.08, 1.0, 1.06 * 1.08);
    calf.translate(hipX, 0.47 - 0.205, 0);

    const bootMain = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.128),
        new THREE.Vector2(0.041, -0.120),
        new THREE.Vector2(0.050, -0.042),
        new THREE.Vector2(0.049, 0.055),
        new THREE.Vector2(0.038, 0.122),
        new THREE.Vector2(0.0, 0.130),
      ],
      8
    );
    bootMain.rotateX(Math.PI / 2);
    bootMain.scale(0.94, 0.62, 1.08);
    const bp = bootMain.getAttribute('position');
    for (let i = 0; i < bp.count; i++) {
      if (bp.getY(i) < -0.014) bp.setY(i, -0.014);
    }
    bootMain.computeVertexNormals();
    bootMain.translate(hipX, 0.036, 0.062);

    const sole = new THREE.BoxGeometry(0.076, 0.016, 0.268);
    sole.translate(hipX, 0.012, 0.064);

    const ankleCollar = new THREE.CylinderGeometry(0.042, 0.046, 0.042, 8);
    ankleCollar.translate(hipX, 0.056, -0.002);

    lowerParts.push(
      { geo: thigh, tag: 0 },
      { geo: knee, tag: 0 },
      { geo: calf, tag: 0 },
      { geo: bootMain, tag: 2 },
      { geo: ankleCollar, tag: 2 },
      { geo: sole, tag: 1 }
    );
  }
  const lowerGeo = mergeTaggedCrowdGeos(lowerParts);

  // 3. Neck/Traps + Sculpted Head (sampleHeadPoint) + Ears + Nose + Almond Eyes + Brows + Hair Cap
  const neckPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.072),
    new THREE.Vector2(0.092, -0.068),
    new THREE.Vector2(0.070, -0.022),
    new THREE.Vector2(0.054, 0.028),
    new THREE.Vector2(0.050, 0.085),
    new THREE.Vector2(0.052, 0.145),
    new THREE.Vector2(0.0, 0.148),
  ];
  const neckGeo = new THREE.LatheGeometry(neckPts, 10);
  neckGeo.scale(1.02, 1.0, 0.78);
  neckGeo.translate(0, 1.565, 0.005);

  const headSegV = 12;
  const headSegT = 16;
  const hPositions: number[] = [];
  const hUvs: number[] = [];
  const hIndices: number[] = [];
  for (let iv = 0; iv <= headSegV; iv++) {
    const v = iv / headSegV;
    for (let it = 0; it <= headSegT; it++) {
      const u = it / headSegT;
      const theta = u * Math.PI * 2;
      const [x, y, z] = sampleHeadPoint(v, theta);
      hPositions.push(x, y + 1.70, z + 0.010);
      hUvs.push(u, v);
    }
  }
  const hRow = headSegT + 1;
  for (let iv = 0; iv < headSegV; iv++) {
    for (let it = 0; it < headSegT; it++) {
      const a = iv * hRow + it;
      const b = a + 1;
      const c = a + hRow;
      const d = c + 1;
      hIndices.push(a, b, d, a, d, c);
    }
  }
  const skullGeo = new THREE.BufferGeometry();
  skullGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPositions, 3));
  skullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hUvs, 2));
  skullGeo.setIndex(hIndices);
  skullGeo.computeVertexNormals();

  // Conforming Taper-Fade Hair Cap generated directly from sampleHeadPoint!
  const hairSegV = 10;
  const hairSegT = 16;
  const hrPos: number[] = [];
  const hrUvs: number[] = [];
  const hrIdx: number[] = [];
  for (let iv = 0; iv <= hairSegV; iv++) {
    const t = iv / hairSegV;
    const v = 0.36 + t * (1 - 0.36);
    for (let it = 0; it <= hairSegT; it++) {
      const u = it / hairSegT;
      const theta = u * Math.PI * 2;
      const [bx, by, bz] = sampleHeadPoint(v, theta);
      const cosT = Math.cos(theta);
      const frontFactor = THREE.MathUtils.clamp(cosT, 0, 1);
      const backFactor = THREE.MathUtils.clamp(-cosT, 0, 1);
      const edgeY = 0.036 + frontFactor * (0.072 - 0.036) + backFactor * (0.006 - 0.036);
      const m = THREE.MathUtils.smoothstep(by, edgeY - 0.008, edgeY + 0.022);
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.96);
      const frontQuiff = Math.max(0, cosT) * THREE.MathUtils.smoothstep(v, 0.76, 0.94) * 0.006;
      const thick = m <= 0.01 ? -0.004 : -0.003 + m * (0.006 + topBoost * 0.017 + frontQuiff);

      const len = Math.max(0.001, Math.hypot(bx, by * 0.9, bz));
      hrPos.push(
        bx + (bx / len) * thick,
        by + ((by * 0.9) / len) * thick + 1.70,
        bz + (bz / len) * thick + 0.010
      );
      hrUvs.push(u, t);
    }
  }
  const hrRow = hairSegT + 1;
  for (let iv = 0; iv < hairSegV; iv++) {
    for (let it = 0; it < hairSegT; it++) {
      const a = iv * hrRow + it;
      const b = a + 1;
      const c = a + hrRow;
      const d = c + 1;
      hrIdx.push(a, b, d, a, d, c);
    }
  }
  const hairCapGeo = new THREE.BufferGeometry();
  hairCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(hrPos, 3));
  hairCapGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hrUvs, 2));
  hairCapGeo.setIndex(hrIdx);
  hairCapGeo.computeVertexNormals();

  const earL = new THREE.SphereGeometry(0.019, 6, 5);
  earL.scale(0.42, 1.24, 0.76);
  earL.rotateY(0.26);
  earL.rotateZ(-0.06);
  earL.translate(-0.083, 1.702, 0.002);

  const earR = new THREE.SphereGeometry(0.019, 6, 5);
  earR.scale(0.42, 1.24, 0.76);
  earR.rotateY(-0.26);
  earR.rotateZ(0.06);
  earR.translate(0.083, 1.702, 0.002);

  const noseBridge = new THREE.CylinderGeometry(0.0072, 0.0102, 0.044, 6);
  noseBridge.scale(0.92, 1.0, 1.22);
  noseBridge.rotateX(-0.27);
  noseBridge.translate(0, 1.703, 0.107);
  const noseTip = new THREE.SphereGeometry(0.0104, 6, 5);
  noseTip.scale(1.06, 0.78, 1.0);
  noseTip.translate(0, 1.6835, 0.119);

  const mouthCrease = new THREE.CapsuleGeometry(0.0022, 0.026, 2, 4);
  mouthCrease.rotateZ(Math.PI / 2);
  mouthCrease.translate(0, 1.652, 0.095);

  const headParts: Array<{ geo: THREE.BufferGeometry; tag: number }> = [
    { geo: neckGeo, tag: 0 },
    { geo: skullGeo, tag: 0 },
    { geo: hairCapGeo, tag: 1 },
    { geo: earL, tag: 0 },
    { geo: earR, tag: 0 },
    { geo: noseBridge, tag: 0 },
    { geo: noseTip, tag: 0 },
    { geo: mouthCrease, tag: 4 },
  ];

  for (const sideSign of [-1, 1] as const) {
    const sx = sideSign * 0.029;
    const inward = -sideSign * 0.0006;

    const sclera = new THREE.SphereGeometry(0.0112, 6, 5);
    sclera.scale(1.22, 0.68, 0.42);
    sclera.translate(sx, 1.714, 0.101);

    const pupil = new THREE.SphereGeometry(0.0052, 5, 4);
    pupil.scale(1.0, 1.0, 0.4);
    pupil.translate(sx + inward, 1.714, 0.1048);

    const lash = new THREE.CapsuleGeometry(0.0015, 0.016, 2, 4);
    lash.rotateZ(Math.PI / 2 - sideSign * 0.08);
    lash.translate(sx, 1.7185, 0.1052);

    const browInner = new THREE.CapsuleGeometry(0.0028, 0.015, 2, 4);
    browInner.rotateZ(Math.PI / 2 - sideSign * 0.06);
    browInner.translate(sideSign * 0.022, 1.736, 0.1075);

    const browOuter = new THREE.CapsuleGeometry(0.0022, 0.011, 2, 4);
    browOuter.rotateZ(Math.PI / 2 + sideSign * 0.16);
    browOuter.rotateY(sideSign * -0.28);
    browOuter.translate(sideSign * 0.037, 1.734, 0.1015);

    headParts.push(
      { geo: sclera, tag: 3 },
      { geo: pupil, tag: 2 },
      { geo: lash, tag: 2 },
      { geo: browInner, tag: 1 },
      { geo: browOuter, tag: 1 }
    );
  }
  const headGeo = mergeTaggedCrowdGeos(headParts);

  // 4. Articulated Sleeves, Cuff Trims, Upper Arms, Elbows, Forearms & Hands centered at (±0.228, 1.468, 0)
  const armParts: Array<{ geo: THREE.BufferGeometry; tag: number }> = [];
  const _shMat = new THREE.Matrix4();
  const _elbMat = new THREE.Matrix4();
  const _tmpMat = new THREE.Matrix4();
  const _euler = new THREE.Euler();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);

  for (const sideSign of [-1, 1] as const) {
    // Exact player shoulder transform (slight athletic outward hang)
    _pos.set(sideSign * 0.228, 1.468, 0);
    _euler.set(-0.08, 0, sideSign * 0.09);
    _quat.setFromEuler(_euler);
    _shMat.compose(_pos, _quat, _scl);

    // Elbow pivot inside shoulder at (0, -0.285, 0) with natural relaxed bend
    _pos.set(0, -0.285, 0);
    _euler.set(-0.34, 0, 0);
    _quat.setFromEuler(_euler);
    _elbMat.compose(_pos, _quat, _scl);
    _elbMat.premultiply(_shMat);

    const sleeve = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.152),
        new THREE.Vector2(0.058, -0.150),
        new THREE.Vector2(0.064, -0.095),
        new THREE.Vector2(0.071, -0.03),
        new THREE.Vector2(0.072, 0.01),
        new THREE.Vector2(0.066, 0.045),
        new THREE.Vector2(0.046, 0.068),
        new THREE.Vector2(0.0, 0.074),
      ],
      10
    );
    sleeve.scale(0.98, 1.0, 1.02);
    sleeve.rotateZ(sideSign * 0.05);
    sleeve.applyMatrix4(_shMat);

    const cuff = new THREE.CylinderGeometry(0.0605, 0.059, 0.022, 10);
    cuff.scale(0.98, 1.0, 1.02);
    cuff.translate(0, -0.145, 0);
    cuff.rotateZ(sideSign * 0.05);
    cuff.applyMatrix4(_shMat);

    const uArm = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.145),
        new THREE.Vector2(0.043, -0.142),
        new THREE.Vector2(0.052, -0.04),
        new THREE.Vector2(0.057, 0.055),
        new THREE.Vector2(0.054, 0.125),
        new THREE.Vector2(0.0, 0.13),
      ],
      8
    );
    uArm.translate(0, -0.145, 0);
    uArm.applyMatrix4(_shMat);

    const elbowCap = new THREE.SphereGeometry(0.043, 6, 5);
    elbowCap.scale(0.95, 1.0, 1.02);
    _tmpMat.makeTranslation(0, -0.285, 0).premultiply(_shMat);
    elbowCap.applyMatrix4(_tmpMat);

    const fArm = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.132),
        new THREE.Vector2(0.028, -0.13),
        new THREE.Vector2(0.035, -0.05),
        new THREE.Vector2(0.044, 0.045),
        new THREE.Vector2(0.042, 0.132),
        new THREE.Vector2(0.0, 0.136),
      ],
      8
    );
    fArm.translate(0, -0.125, 0);
    fArm.applyMatrix4(_elbMat);

    const palm = new THREE.CapsuleGeometry(0.025, 0.034, 3, 6);
    palm.scale(0.42, 1.0, 1.04);
    palm.translate(0, -0.034, 0.002);
    const fingers = new THREE.CapsuleGeometry(0.018, 0.028, 3, 6);
    fingers.scale(0.55, 1.0, 1.15);
    fingers.rotateZ(sideSign * 0.24);
    fingers.translate(-sideSign * 0.008, -0.072, 0.003);
    const thumb = new THREE.CapsuleGeometry(0.007, 0.024, 2, 4);
    thumb.rotateX(0.45);
    thumb.rotateZ(sideSign * 0.25);
    thumb.translate(-sideSign * 0.008, -0.041, 0.030);
    const hand = mergeSimpleGeos([palm, fingers, thumb]);
    hand.translate(0, -0.248, 0);
    hand.applyMatrix4(_elbMat);

    armParts.push(
      { geo: sleeve, tag: 0 },
      { geo: cuff, tag: 2 },
      { geo: uArm, tag: 1 },
      { geo: elbowCap, tag: 1 },
      { geo: fArm, tag: 1 },
      { geo: hand, tag: 1 }
    );
  }
  const armsGeo = mergeTaggedCrowdGeos(armParts);

  return { bodyGeo, lowerGeo, headGeo, armsGeo };
}

