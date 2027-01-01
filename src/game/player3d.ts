import * as THREE from 'three';
import { heightCanvasToNormalTexture } from './textures3d';
import type { CelebrationMotion } from './celebrations';
import type { PlayerRole, SkillMoveKind, StarBeardStyle, StarJerseyStyle, TeamKit } from './types';

export interface PlayerAppearanceOverrides {
  hairStyle?: number;
  hairColor?: string | number;
  hairFade?: 'LOW' | 'MID' | 'HIGH' | 'BALD';
  beardStyle?: StarBeardStyle;
  beardColor?: string | number;
  skinColor?: string | number;
  eyeColor?: string | number;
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
  setMatchWear?: (wear: number) => void;
  setSweat?: (sweat: number) => void;
  setDetailLevel?: (high: boolean) => void;
  setTravelGear?: (active: boolean) => void;
  updateAnim: (params: {
    dt: number;
    speed: number;
    stridePhase: number;
    isTackling: boolean;
    isDiving: boolean;
    diveDir: number;
    diveHeight?: number;
    kickSwing: number;
    kickKind?: 'SHOT' | 'PASS' | 'GK_KICK' | 'GK_PUNT' | 'VOLLEY' | 'HEADER' | 'CHIP';
    kickFoot?: -1 | 1;
    isDribbling?: boolean;
    isSprinting?: boolean;
    isGK?: boolean;
    isHoldingBall?: boolean;
    dribbleTouch?: number;
    dribbleFoot?: -1 | 1;
    brakeFactor?: number;
    stunFactor?: number;
    firstTouch?: number;
    skillMove?: number;
    skillDir?: -1 | 1;
    skillKind?: SkillMoveKind;
    tackleProgress?: number;
    standTackleProgress?: number;
    gkParryFactor?: number;
    diveProgress?: number;
    jumpY?: number;
    landFactor?: number;
    isShielding?: boolean;
    shieldSide?: -1 | 1;
    turnRate?: number;
    fatigueFactor?: number;
    isJockeying?: boolean;
    throwInSwing?: number;
    lateralSpeed?: number;
    celebrating: boolean;
    celebrationMotion?: CelebrationMotion;
    celebrationTime?: number;
    celebrationSpeed?: number;
    celebrationOffset?: number;
    elapsed: number;
    lookYaw?: number;
    lookPitch?: number;
    cardProtest?: boolean;
    throwInHold?: boolean;
    isWall?: boolean;
    sidelinePose?: SidelinePose;
    sidelinePhase?: number;
    introPose?: 'WALK_WAVE' | 'ANTHEM_STAND' | 'HANDSHAKE';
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
    advantageActive?: boolean;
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

const SKIN_TONES = [0xf0c4a0, 0xe8c68e, 0xb8784c, 0x6b3c20, 0xecc09c, 0x9c613a];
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
let sharedHairRoughness: THREE.CanvasTexture | null = null;
let sharedCurlyAlbedo: THREE.CanvasTexture | null = null;
let sharedCurlyNormal: THREE.CanvasTexture | null = null;
let sharedCurlyRoughness: THREE.CanvasTexture | null = null;
let sharedCurlyEdgeAlpha: THREE.CanvasTexture | null = null;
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
let sharedLeftPointHandGeo: THREE.BufferGeometry | null = null;
let sharedRightPointHandGeo: THREE.BufferGeometry | null = null;
let sharedLeftGloveGeo: THREE.BufferGeometry | null = null;
let sharedRightGloveGeo: THREE.BufferGeometry | null = null;

let sharedLeftEarGeo: THREE.BufferGeometry | null = null;
let sharedRightEarGeo: THREE.BufferGeometry | null = null;
let sharedNoseGeo: THREE.BufferGeometry | null = null;
let sharedMouthShadowGeo: THREE.BufferGeometry | null = null;
let sharedEyebrowLeftGeo: THREE.BufferGeometry | null = null;
let sharedEyebrowRightGeo: THREE.BufferGeometry | null = null;

const sharedHairGeoCache = new Map<
  number,
  {
    hairGeo: THREE.BufferGeometry | null;
    bandGeo?: THREE.BufferGeometry;
    edgeGeo?: THREE.BufferGeometry;
    isCurly?: boolean;
  }
>();
const sharedBeardGeoCache = new Map<StarBeardStyle, THREE.BufferGeometry | null>();

// Shared tiny facial & cuff geometries (eliminates ~400 duplicate BufferGeometries)
let sharedScleraGeo: THREE.BufferGeometry | null = null;
let sharedIrisGeo: THREE.BufferGeometry | null = null;
let sharedPupilGeo: THREE.BufferGeometry | null = null;
let sharedShineGeo: THREE.BufferGeometry | null = null;
let sharedLashGeo: THREE.BufferGeometry | null = null;
let sharedEyelidGeo: THREE.BufferGeometry | null = null;
let sharedNostrilGeo: THREE.BufferGeometry | null = null;
let sharedArmbandGeo: THREE.BufferGeometry | null = null;
let sharedWristCuffGeo: THREE.BufferGeometry | null = null;
let sharedGkWristStrapGeo: THREE.BufferGeometry | null = null;

// Shared immutable PBR materials (never mutated by setWetness/setWear/setSweat)
let sharedScleraMat: THREE.MeshStandardMaterial | null = null;
let sharedPupilMat: THREE.MeshStandardMaterial | null = null;
let sharedGloveMat: THREE.MeshStandardMaterial | null = null;
let sharedCaptainBandMat: THREE.MeshStandardMaterial | null = null;
const sharedColorMatCache = new Map<string, THREE.MeshStandardMaterial>();

function pruneMapCache<K, V extends { dispose: () => void }>(map: Map<K, V>, maxEntries: number) {
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    const entry = map.get(oldestKey);
    entry?.dispose();
    map.delete(oldestKey);
  }
}

function getCachedColorMat(
  key: string,
  createFn: () => THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  const existing = sharedColorMatCache.get(key);
  if (existing) return existing;
  const mat = createFn();
  sharedColorMatCache.set(key, mat);
  return mat;
}

/**
 * Safely trims shared procedural texture/geometry caches after a match disposes its rigs,
 * keeping hot entries cached while preventing unbounded VRAM growth across many clubs.
 */
export function prunePlayerRigCaches(maxFaceTex = 28, maxKitTex = 16, maxHairGeos = 16): void {
  pruneMapCache(sharedFaceTexCache, maxFaceTex);
  pruneMapCache(sharedShortsTexCache, maxKitTex);
  pruneMapCache(sharedSockTexCache, maxKitTex);
  while (sharedHairGeoCache.size > maxHairGeos) {
    const oldestKey = sharedHairGeoCache.keys().next().value;
    if (oldestKey === undefined) break;
    const entry = sharedHairGeoCache.get(oldestKey);
    entry?.hairGeo?.dispose();
    entry?.bandGeo?.dispose();
    entry?.edgeGeo?.dispose();
    sharedHairGeoCache.delete(oldestKey);
  }
}

function normalizeStarKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const STAR_LIKENESS_REGISTRY: Record<string, PlayerAppearanceOverrides> = {
  // ---- BRASIL ----
  neymar: { skinColor: '#b8784c', hairStyle: 12, hairColor: '#2d1e15', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#1b1411', eyeColor: '#4b5d3b', bootColor: '#f59e0b' },
  neymarjr: { skinColor: '#b8784c', hairStyle: 12, hairColor: '#2d1e15', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#1b1411', eyeColor: '#4b5d3b', bootColor: '#f59e0b' },
  vinijr: { skinColor: '#6b3c20', hairStyle: 7, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114', bootColor: '#f8fafc' },
  rodrygo: { skinColor: '#b8784c', hairStyle: 2, hairColor: '#121114', hairFade: 'MID', beardStyle: 'STUBBLE', beardColor: '#121114' },
  raphinha: { skinColor: '#b57448', hairStyle: 2, hairColor: '#181414', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  paqueta: { skinColor: '#bc7d50', hairStyle: 4, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'STUBBLE', beardColor: '#1b1411' },
  brunog: { skinColor: '#c48658', hairStyle: 1, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  alisson: { skinColor: '#f0c4a0', hairStyle: 6, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'FULL_BEARD', beardColor: '#3b2416', eyeColor: '#2d4f6e' },
  marquinhos: { skinColor: '#bc7d50', hairStyle: 0, hairColor: '#121114', hairFade: 'MID', beardStyle: 'STUBBLE', beardColor: '#121114' },
  gabriel: { skinColor: '#7a4526', hairStyle: 9, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },
  militao: { skinColor: '#6b3c20', hairStyle: 2, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  danilo: { skinColor: '#b57548', hairStyle: 9, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },
  arana: { skinColor: '#b8784c', hairStyle: 0, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  endrick: { skinColor: '#7a4526', hairStyle: 2, hairColor: '#121114', hairFade: 'MID', beardStyle: 'NONE' },
  casemiro: { skinColor: '#b8784c', hairStyle: 9, hairColor: '#121114', hairFade: 'LOW', beardStyle: 'NONE' },
  ederson: { skinColor: '#be8054', hairStyle: 0, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },
  martinelli: { skinColor: '#ecc09c', hairStyle: 4, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'NONE' },

  // ---- PORTUGAL ----
  cronaldo: { skinColor: '#b8784c', hairStyle: 4, hairColor: '#1b1411', hairFade: 'HIGH', beardStyle: 'NONE', eyeColor: '#261810', jerseyStyle: 'LONG', bootColor: '#f8fafc' },
  ronaldo: { skinColor: '#b8784c', hairStyle: 4, hairColor: '#1b1411', hairFade: 'HIGH', beardStyle: 'NONE', eyeColor: '#261810', jerseyStyle: 'LONG', bootColor: '#f8fafc' },
  brunof: { skinColor: '#f0c4a0', hairStyle: 0, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  bsilva: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#3b2416' },
  bernardo: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#3b2416' },
  rleao: { skinColor: '#6b3c20', hairStyle: 7, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  vitinha: { skinColor: '#f0c4a0', hairStyle: 6, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'STUBBLE', beardColor: '#261a14' },
  rdias: { skinColor: '#ecc09c', hairStyle: 1, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  dias: { skinColor: '#ecc09c', hairStyle: 1, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  cancelo: { skinColor: '#b8784c', hairStyle: 0, hairColor: '#121114', hairFade: 'MID', beardStyle: 'GOATEE', beardColor: '#121114' },
  nmendes: { skinColor: '#7a4526', hairStyle: 2, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'NONE' },
  ginacio: { skinColor: '#f0c4a0', hairStyle: 10, hairColor: '#4b2f1f', hairFade: 'MID', beardStyle: 'NONE' },
  gramos: { skinColor: '#f0c4a0', hairStyle: 4, hairColor: '#4b2f1f', hairFade: 'MID', beardStyle: 'STUBBLE' },
  dcosta: { skinColor: '#ecc09c', hairStyle: 0, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  jfelix: { skinColor: '#f0c4a0', hairStyle: 10, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'NONE' },

  // ---- ARGENTINA ----
  messi: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#2b1a12', eyeColor: '#3b2618', bootColor: '#f59e0b' },
  lmessi: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#2b1a12', eyeColor: '#3b2618', bootColor: '#f59e0b' },
  lautaro: { skinColor: '#c48658', hairStyle: 0, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'STUBBLE', beardColor: '#121114' },
  jalvarez: { skinColor: '#f0c4a0', hairStyle: 4, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'NONE' },
  alvarez: { skinColor: '#f0c4a0', hairStyle: 4, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'NONE' },
  dimaria: { skinColor: '#e8bc96', hairStyle: 6, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'STUBBLE', beardColor: '#261a14' },
  depaul: { skinColor: '#c88b5d', hairStyle: 8, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#261a14' },
  macallister: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#7d3a20', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#7d3a20', eyeColor: '#2d4f6e' },
  macall: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#7d3a20', hairFade: 'LOW', beardStyle: 'SHORT_BEARD', beardColor: '#7d3a20', eyeColor: '#2d4f6e' },
  enzof: { skinColor: '#c88b5d', hairStyle: 0, hairColor: '#121114', hairFade: 'MID', beardStyle: 'STUBBLE', beardColor: '#121114' },
  romero: { skinColor: '#ecc09c', hairStyle: 1, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'STUBBLE', beardColor: '#261a14' },
  otamendi: { skinColor: '#be8054', hairStyle: 0, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'FULL_BEARD', beardColor: '#181414' },
  molina: { skinColor: '#ecc09c', hairStyle: 0, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'NONE' },
  tagliafico: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'STUBBLE' },
  emartinez: { skinColor: '#e8bc96', hairStyle: 3, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },

  // ---- ESTRELAS MUNDIAIS ----
  mbappe: { skinColor: '#7a4526', hairStyle: 9, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114', bootColor: '#06b6d4' },
  haaland: { skinColor: '#f0c4a0', hairStyle: 5, hairColor: '#b98d44', hairFade: 'LOW', beardStyle: 'NONE', eyeColor: '#2d4f6e' },
  bellingham: { skinColor: '#b8784c', hairStyle: 2, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'STUBBLE' },
  belling: { skinColor: '#b8784c', hairStyle: 2, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'STUBBLE' },
  yamal: { skinColor: '#b8784c', hairStyle: 10, hairColor: '#121114', hairFade: 'MID', beardStyle: 'NONE' },
  kane: { skinColor: '#f0c4a0', hairStyle: 4, hairColor: '#6e4b30', hairFade: 'LOW', beardStyle: 'STUBBLE', beardColor: '#5d3e24', eyeColor: '#2d4f6e' },
  salah: { skinColor: '#b8784c', hairStyle: 2, hairColor: '#121114', hairFade: 'LOW', beardStyle: 'FULL_BEARD', beardColor: '#121114' },
  debruyne: { skinColor: '#f0c4a0', hairStyle: 4, hairColor: '#b98d44', hairFade: 'LOW', beardStyle: 'NONE', eyeColor: '#2d4f6e' },
  modric: { skinColor: '#f0c4a0', hairStyle: 8, hairColor: '#6e4b30', hairFade: 'LOW', beardStyle: 'NONE', eyeColor: '#2d4f6e' },
  griezmann: { skinColor: '#f0c4a0', hairStyle: 8, hairColor: '#6e4b30', hairFade: 'LOW', beardStyle: 'STUBBLE', jerseyStyle: 'LONG' },
  griezm: { skinColor: '#f0c4a0', hairStyle: 8, hairColor: '#6e4b30', hairFade: 'LOW', beardStyle: 'STUBBLE', jerseyStyle: 'LONG' },
  valverde: { skinColor: '#ecc09c', hairStyle: 1, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'STUBBLE' },
  lewandowski: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'STUBBLE' },
  lewandow: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#261a14', hairFade: 'LOW', beardStyle: 'STUBBLE' },
  kounde: { skinColor: '#6b3c20', hairStyle: 7, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  vandijk: { skinColor: '#b8784c', hairStyle: 5, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },
  sonhm: { skinColor: '#e8c68e', hairStyle: 1, hairColor: '#121114', hairFade: 'LOW', beardStyle: 'NONE' },
  lukaku: { skinColor: '#6b3c20', hairStyle: 11, hairColor: '#121114', hairFade: 'BALD', beardStyle: 'FULL_BEARD', beardColor: '#121114' },
  maignan: { skinColor: '#6b3c20', hairStyle: 11, hairColor: '#121114', hairFade: 'BALD', beardStyle: 'SHORT_BEARD', beardColor: '#121114' },
  osimhen: { skinColor: '#6b3c20', hairStyle: 2, hairColor: '#dfd3a5', hairFade: 'HIGH', beardStyle: 'GOATEE', beardColor: '#121114' },
  musiala: { skinColor: '#b8784c', hairStyle: 0, hairColor: '#121114', hairFade: 'MID', beardStyle: 'NONE' },
  courtois: { skinColor: '#f0c4a0', hairStyle: 1, hairColor: '#4b2f1f', hairFade: 'LOW', beardStyle: 'STUBBLE' },
  pedri: { skinColor: '#f0c4a0', hairStyle: 10, hairColor: '#261a14', hairFade: 'MID', beardStyle: 'NONE' },
  palmer: { skinColor: '#f0c4a0', hairStyle: 10, hairColor: '#4b2f1f', hairFade: 'MID', beardStyle: 'NONE' },
  saka: { skinColor: '#6b3c20', hairStyle: 2, hairColor: '#121114', hairFade: 'HIGH', beardStyle: 'STUBBLE' },
  foden: { skinColor: '#f0c4a0', hairStyle: 9, hairColor: '#4b2f1f', hairFade: 'HIGH', beardStyle: 'NONE' },
  odegaard: { skinColor: '#f0c4a0', hairStyle: 6, hairColor: '#b98d44', hairFade: 'LOW', beardStyle: 'STUBBLE', beardColor: '#8d6b34' },
};

function resolveStarLikeness(playerName: string): PlayerAppearanceOverrides | undefined {
  const key = normalizeStarKey(playerName);
  return STAR_LIKENESS_REGISTRY[key];
}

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
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(4242);
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, s, s);
  // Broad soft hair-lock ridges underneath individual fine strands
  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * s;
    const grad = ctx.createLinearGradient(x, 0, x + 14, 0);
    grad.addColorStop(0, 'rgba(38,38,38,0.55)');
    grad.addColorStop(0.5, 'rgba(182,182,182,0.55)');
    grad.addColorStop(1, 'rgba(38,38,38,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 14, s);
  }
  // High-density overlapping fine strands carving real directional fiber relief
  for (let i = 0; i < 2400; i++) {
    const x = rand() * s;
    const drift1 = (rand() - 0.5) * 14;
    const drift2 = (rand() - 0.5) * 10;
    const base = 75 + rand() * 175;
    ctx.strokeStyle = `rgb(${Math.round(base)},${Math.round(base)},${Math.round(base)})`;
    ctx.lineWidth = 0.8 + rand() * 1.9;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + drift1, s * 0.33, x - drift2, s * 0.66, x + (rand() - 0.5) * 6, s);
    ctx.stroke();
  }
  sharedHairNormal = heightCanvasToNormalTexture(c, 4.4, 2);
  sharedHairNormal.wrapS = THREE.RepeatWrapping;
  sharedHairNormal.wrapT = THREE.RepeatWrapping;
  sharedHairNormal.repeat.set(3, 2);
  return sharedHairNormal;
}

function getHairAlbedoTexture(): THREE.CanvasTexture {
  if (sharedHairAlbedo) return sharedHairAlbedo;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(8881);
  // Rich shadowed base between hair locks (zero flat gray plastic look!)
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(0, 0, s, s);
  // Soft lock grouping bands
  for (let i = 0; i < 42; i++) {
    const x = rand() * s;
    const w = 8 + rand() * 14;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, 'rgba(35,35,35,0.42)');
    grad.addColorStop(0.5, 'rgba(185,185,185,0.42)');
    grad.addColorStop(1, 'rgba(35,35,35,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, w, s);
  }
  // Layered dark roots -> mid strands -> bright silky highlight fibers
  for (let i = 0; i < 2600; i++) {
    const x = rand() * s;
    const tier = rand();
    const tone =
      tier < 0.32
        ? Math.round(62 + rand() * 48)
        : tier < 0.78
          ? Math.round(135 + rand() * 68)
          : Math.round(205 + rand() * 50);
    ctx.strokeStyle = `rgb(${tone},${tone},${tone})`;
    ctx.lineWidth = 0.7 + rand() * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 16,
      s * 0.33,
      x + (rand() - 0.5) * 14,
      s * 0.66,
      x + (rand() - 0.5) * 8,
      s
    );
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

function getHairRoughnessTexture(): THREE.CanvasTexture {
  if (sharedHairRoughness) return sharedHairRoughness;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(3197);
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 950; i++) {
    const x = rand() * s;
    const v = rand() > 0.45 ? Math.round(108 + rand() * 48) : Math.round(208 + rand() * 38);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 0.8 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 8, s * 0.5, x + (rand() - 0.5) * 5, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  sharedHairRoughness = tex;
  return tex;
}

function paintCurlyHeightCanvas(seed: number, mode: 'ALBEDO' | 'HEIGHT' | 'ROUGH'): HTMLCanvasElement {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(seed);

  if (mode === 'ALBEDO') ctx.fillStyle = '#2d2d2d';
  else if (mode === 'HEIGHT') ctx.fillStyle = '#262626';
  else ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, s, s);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw dense interlocking micro-curl rings & S-coils tiled seamlessly across wrap boundaries
  const drawCurlAt = (cx: number, cy: number, r: number, a0: number, span: number, stroke: string, lw: number) => {
    for (const ox of [-s, 0, s]) {
      for (const oy of [-s, 0, s]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -r * 2 || px > s + r * 2 || py < -r * 2 || py > s + r * 2) continue;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(px, py, r, a0, a0 + span);
        ctx.stroke();
      }
    }
  };

  // Layer 1: dark recessed base coils (root AO depth)
  for (let i = 0; i < 620; i++) {
    const cx = rand() * s;
    const cy = rand() * s;
    const r = 6 + rand() * 10;
    const a0 = rand() * Math.PI * 2;
    const span = 2.2 + rand() * 3.1;
    const v =
      mode === 'ALBEDO'
        ? Math.round(52 + rand() * 44)
        : mode === 'HEIGHT'
          ? Math.round(58 + rand() * 52)
          : Math.round(215 + rand() * 30);
    drawCurlAt(cx, cy, r, a0, span, `rgb(${v},${v},${v})`, 3.6 + rand() * 2.8);
  }

  // Layer 2: rich mid-body sculpted curls
  for (let i = 0; i < 900; i++) {
    const cx = rand() * s;
    const cy = rand() * s;
    const r = 4.5 + rand() * 8.5;
    const a0 = rand() * Math.PI * 2;
    const span = 1.9 + rand() * 2.9;
    const v =
      mode === 'ALBEDO'
        ? Math.round(115 + rand() * 68)
        : mode === 'HEIGHT'
          ? Math.round(130 + rand() * 68)
          : Math.round(158 + rand() * 48);
    drawCurlAt(cx, cy, r, a0, span, `rgb(${v},${v},${v})`, 2.2 + rand() * 2.1);
  }

  // Layer 3: fine sunlit curl crests & stray crisp loops
  for (let i = 0; i < 820; i++) {
    const cx = rand() * s;
    const cy = rand() * s;
    const r = 3.2 + rand() * 6.5;
    const a0 = rand() * Math.PI * 2;
    const span = 1.4 + rand() * 2.2;
    const v =
      mode === 'ALBEDO'
        ? Math.round(196 + rand() * 59)
        : mode === 'HEIGHT'
          ? Math.round(205 + rand() * 50)
          : Math.round(112 + rand() * 42);
    drawCurlAt(cx, cy, r, a0, span, `rgb(${v},${v},${v})`, 1.1 + rand() * 1.3);
  }

  return c;
}

function getCurlyHairAlbedoTexture(): THREE.CanvasTexture {
  if (sharedCurlyAlbedo) return sharedCurlyAlbedo;
  const c = paintCurlyHeightCanvas(9411, 'ALBEDO');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.4);
  sharedCurlyAlbedo = tex;
  return tex;
}

function getCurlyHairNormalTexture(): THREE.CanvasTexture {
  if (sharedCurlyNormal) return sharedCurlyNormal;
  const c = paintCurlyHeightCanvas(9411, 'HEIGHT');
  sharedCurlyNormal = heightCanvasToNormalTexture(c, 5.6, 2);
  sharedCurlyNormal.wrapS = THREE.RepeatWrapping;
  sharedCurlyNormal.wrapT = THREE.RepeatWrapping;
  sharedCurlyNormal.repeat.set(3.2, 2.4);
  return sharedCurlyNormal;
}

function getCurlyHairRoughnessTexture(): THREE.CanvasTexture {
  if (sharedCurlyRoughness) return sharedCurlyRoughness;
  const c = paintCurlyHeightCanvas(9411, 'ROUGH');
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 2.4);
  sharedCurlyRoughness = tex;
  return tex;
}

/**
 * Alpha-cutout silhouette card texture of dense layered curly hair tufts.
 * Solid base anchors deeply into the hair shell; upper edge dissolves into organic curl wisps.
 */
function getCurlyEdgeCardAlphaTexture(): THREE.CanvasTexture {
  if (sharedCurlyEdgeAlpha) return sharedCurlyEdgeAlpha;
  const w = 512;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(7331);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Solid base anchor embedded into the mohawk shell (bottom 42%)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, Math.round(h * 0.58), w, Math.round(h * 0.44));

  // Softly billowing interlocking curl clusters rising into feathery crisp tips
  ctx.lineCap = 'round';
  for (let x = 0; x < w; x += 7) {
    const peak = h * (0.14 + Math.sin(x * 0.055) * 0.08 + rand() * 0.24);
    const yBase = h * 0.64;
    const rad = 8 + rand() * 11;
    // Main curl tuft mass
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, (yBase + peak) * 0.54, rad * 0.85, (yBase - peak) * 0.52, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Individual tiny outer C-curl wisps & flying coil arcs along top silhouette
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 220; i++) {
    const cx = rand() * w;
    const cy = h * (0.10 + rand() * 0.46);
    const r = 4 + rand() * 9;
    const a0 = rand() * Math.PI * 2;
    ctx.lineWidth = 2.6 + rand() * 3.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + 1.8 + rand() * 2.4);
    ctx.stroke();
  }

  // Punch subtle tiny dark pinholes inside the upper fringe so curls breathe & never read like a solid wall
  ctx.fillStyle = '#000000';
  for (let i = 0; i < 120; i++) {
    const px = rand() * w;
    const py = h * (0.16 + rand() * 0.36);
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + rand() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  sharedCurlyEdgeAlpha = tex;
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
  beardMode: 'CLEAN' | 'STUBBLE' | 'BOXED' | 'GOATEE' | 'MUSTACHE' | 'SHORT_BEARD' | 'FULL_BEARD',
  hairFadeLevel: 'LOW' | 'MID' | 'HIGH' | 'BALD',
  beardColorOverride?: number,
  razorDesign?: 'DOUBLE_WAVE'
): THREE.CanvasTexture {
  const beardColHex = beardColorOverride ?? hairColor;
  const key = `v5_${hairColor.toString(16)}_${beardColHex.toString(16)}_${beardMode}_${hairFadeLevel}_${razorDesign ?? 'none'}`;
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

  const bCol = new THREE.Color(beardColHex);
  const br = Math.round(bCol.r * 255);
  const bg = Math.round(bCol.g * 255);
  const bb = Math.round(bCol.b * 255);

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

  // 3. Seamless barber scalp fade painted around sides/back/crown — skipped when BALD!
  if (hairFadeLevel !== 'BALD') {
    const fadeBotHeadY = hairFadeLevel === 'LOW' ? -0.025 : hairFadeLevel === 'MID' ? 0.005 : 0.03;
    const fadeTopPx = fy(0.095);
    const fadeBotPx = fy(fadeBotHeadY);

    if (razorDesign === 'DOUBLE_WAVE') {
      // Authentic Neymar Jr. Burst-Fade + Full Nape Strip (Moicano Degradê):
      // Deep thick hair down the entire back nape strip + clean arched skin fade above the ears!
      ctx.fillStyle = `rgba(${hr},${hg},${hb},0.94)`;
      ctx.fillRect(0, 0, w, fy(0.088));

      // Continuous thick dark nape mohawk strip descending all the way down to y = -0.056
      const napeGrad = ctx.createLinearGradient(0, fy(-0.030), 0, fy(-0.062));
      napeGrad.addColorStop(0, `rgba(${hr},${hg},${hb},0.94)`);
      napeGrad.addColorStop(0.65, `rgba(${hr},${hg},${hb},0.72)`);
      napeGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
      ctx.fillStyle = napeGrad;
      ctx.beginPath();
      ctx.moveTo(174, fy(0.088));
      ctx.lineTo(338, fy(0.088));
      ctx.quadraticCurveTo(328, fy(-0.015), 302, fy(-0.062));
      ctx.lineTo(210, fy(-0.062));
      ctx.quadraticCurveTo(184, fy(-0.015), 174, fy(0.088));
      ctx.closePath();
      ctx.fill();

      // Smooth burst fade curving cleanly around both ears + sharp temple taper corner
      const drawBurstSide = (mirror: boolean) => {
        const mx = (px: number) => (mirror ? w - px : px);
        ctx.save();

        // Dark temple point dropping vertically behind forehead corner (x=66..98)
        const tGrad = ctx.createLinearGradient(0, fy(0.082), 0, fy(0.016));
        tGrad.addColorStop(0, `rgba(${hr},${hg},${hb},0.88)`);
        tGrad.addColorStop(0.55, `rgba(${hr},${hg},${hb},0.58)`);
        tGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0.0)`);
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.moveTo(mx(66), fy(0.086));
        ctx.lineTo(mx(102), fy(0.086));
        ctx.lineTo(mx(104), fy(0.020));
        ctx.lineTo(mx(68), fy(0.026));
        ctx.closePath();
        ctx.fill();

        // Radial burst fade arching over the ear (dark above/behind -> crisp skin directly above ear)
        const bGrad = ctx.createRadialGradient(mx(130), fy(0.008), 10, mx(130), fy(0.008), 58);
        bGrad.addColorStop(0, `rgba(${hr},${hg},${hb},0.0)`);
        bGrad.addColorStop(0.45, `rgba(${hr},${hg},${hb},0.18)`);
        bGrad.addColorStop(0.75, `rgba(${hr},${hg},${hb},0.62)`);
        bGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0.92)`);
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(mx(94), fy(0.088));
        ctx.lineTo(mx(182), fy(0.088));
        ctx.lineTo(mx(182), fy(0.002));
        ctx.quadraticCurveTo(mx(134), fy(0.036), mx(94), fy(0.018));
        ctx.closePath();
        ctx.fill();

        // Fine stippled barber fade texture blending the burst transition cleanly
        ctx.fillStyle = `rgba(${hr},${hg},${hb},0.26)`;
        for (let i = 0; i < 240; i++) {
          const sx = 68 + rand() * 110;
          const sy = fy(0.078) + rand() * (fy(0.018) - fy(0.078));
          const distEar = Math.hypot((sx - 130) / 48, (sy - fy(0.010)) / 36);
          if (rand() < Math.min(0.95, Math.max(0, distEar - 0.35))) {
            ctx.fillRect(mx(sx), sy, 1.4, 2.0);
          }
        }

        // Bold skin-toned double curved razor wave lines cutting cleanly through the temple & burst fade
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Shadow rim for crisp razor edge contrast
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.42)`;
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(mx(74), fy(0.028));
        ctx.quadraticCurveTo(mx(90), fy(0.044), mx(101), fy(0.068));
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(mx(105), fy(0.042));
        ctx.quadraticCurveTo(mx(128), fy(0.062), mx(162), fy(0.046));
        ctx.stroke();

        // Bright skin cut revealing player's real skin tone cleanly through the fade
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(mx(74), fy(0.028));
        ctx.quadraticCurveTo(mx(90), fy(0.044), mx(101), fy(0.068));
        ctx.stroke();

        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(mx(105), fy(0.042));
        ctx.quadraticCurveTo(mx(128), fy(0.062), mx(162), fy(0.046));
        ctx.stroke();

        ctx.restore();
      };
      drawBurstSide(false);
      drawBurstSide(true);
    } else {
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
    }
  }

  // 4. Paint front face anatomy symmetrically across u=0 (x=0) and u=1 (x=w)
  const paintFront = (fx: number) => {
    if (hairFadeLevel !== 'BALD') {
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

      // Feathered painted eyebrow base aligned with 3D brow tint (avoids blond halo under dark brows)
      const browR = beardColorOverride !== undefined && beardMode !== 'CLEAN' ? br : hr;
      const browG = beardColorOverride !== undefined && beardMode !== 'CLEAN' ? bg : hg;
      const browB = beardColorOverride !== undefined && beardMode !== 'CLEAN' ? bb : hb;
      ctx.strokeStyle = `rgba(${browR},${browG},${browB},0.55)`;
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

    // Painted realistic subtle beard stubble / boxed short beard / full beard using beardColor (br,bg,bb)
    if (beardMode !== 'CLEAN') {
      const alpha =
        beardMode === 'STUBBLE'
          ? 0.27
          : beardMode === 'FULL_BEARD'
            ? 0.62
            : beardMode === 'BOXED' || beardMode === 'SHORT_BEARD'
              ? 0.50
              : 0.40;

      if (
        beardMode === 'STUBBLE' ||
        beardMode === 'BOXED' ||
        beardMode === 'SHORT_BEARD' ||
        beardMode === 'FULL_BEARD'
      ) {
        // Upper lip mustache shadow (ends cleanly above upper lip line at y=-0.044)
        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 4, fx, fy(-0.036), 25);
        gMu.addColorStop(0, `rgba(${br},${bg},${bb},${alpha * 0.92})`);
        gMu.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 28, fy(-0.028), 56, fy(-0.046) - fy(-0.028));

        // Lower chin & jawline beard wrapping smoothly back toward sideburns, leaving lip area open
        const jawSpread = beardMode === 'FULL_BEARD' || beardMode === 'SHORT_BEARD' ? 104 : 86;
        const gJawBeard = ctx.createRadialGradient(fx, fy(-0.092), 14, fx, fy(-0.088), jawSpread + 4);
        gJawBeard.addColorStop(0, `rgba(${br},${bg},${bb},${Math.min(0.82, alpha * 0.98)})`);
        gJawBeard.addColorStop(0.68, `rgba(${br},${bg},${bb},${alpha * 0.68})`);
        gJawBeard.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(fx - jawSpread, fy(-0.006));
        ctx.quadraticCurveTo(fx - 56, fy(-0.054), fx - 24, fy(-0.061));
        ctx.quadraticCurveTo(fx, fy(-0.065), fx + 24, fy(-0.061));
        ctx.quadraticCurveTo(fx + 56, fy(-0.054), fx + jawSpread, fy(-0.006));
        ctx.lineTo(fx + jawSpread + 4, fy(-0.072));
        ctx.quadraticCurveTo(fx + 72, fy(-0.118), fx, fy(-0.118));
        ctx.quadraticCurveTo(fx - 72, fy(-0.118), fx - jawSpread - 4, fy(-0.072));
        ctx.closePath();
        ctx.fillStyle = gJawBeard;
        ctx.fill();

        // Fine beard follicle stipples
        ctx.strokeStyle = `rgba(${br},${bg},${bb},${alpha * 0.85})`;
        ctx.lineWidth = 1.05;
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
        gCh.addColorStop(0, `rgba(${br},${bg},${bb},0.56)`);
        gCh.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.fillStyle = gCh;
        ctx.fillRect(fx - 30, fy(-0.064), 60, fy(-0.116) - fy(-0.064));

        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 3, fx, fy(-0.036), 22);
        gMu.addColorStop(0, `rgba(${br},${bg},${bb},0.50)`);
        gMu.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 24, fy(-0.026), 48, 22);
      } else if (beardMode === 'MUSTACHE') {
        const gMu = ctx.createRadialGradient(fx, fy(-0.036), 3, fx, fy(-0.036), 26);
        gMu.addColorStop(0, `rgba(${br},${bg},${bb},0.52)`);
        gMu.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.fillStyle = gMu;
        ctx.fillRect(fx - 28, fy(-0.026), 56, 22);
      }
    }

    // Soft natural painted lips (realistic muted rosy-brown tint, crisp parting line)
    const mouthY = fy(-0.052);
    // Upper lip Cupid's bow
    ctx.fillStyle = 'rgba(148, 70, 64, 0.54)';
    ctx.beginPath();
    ctx.moveTo(fx - 19, mouthY);
    ctx.quadraticCurveTo(fx - 8, mouthY - 6.5, fx, mouthY - 4.2);
    ctx.quadraticCurveTo(fx + 8, mouthY - 6.5, fx + 19, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 2, fx - 19, mouthY);
    ctx.closePath();
    ctx.fill();

    // Lower lip softer pillow shade
    ctx.fillStyle = 'rgba(164, 82, 76, 0.46)';
    ctx.beginPath();
    ctx.moveTo(fx - 17, mouthY + 1);
    ctx.quadraticCurveTo(fx, mouthY + 10.5, fx + 17, mouthY + 1);
    ctx.quadraticCurveTo(fx, mouthY + 2, fx - 17, mouthY + 1);
    ctx.closePath();
    ctx.fill();

    // Parting shadow between lips
    ctx.strokeStyle = 'rgba(52, 20, 16, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fx - 18, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 2.4, fx + 18, mouthY);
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
  tex.anisotropy = 8;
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
  tex.anisotropy = 8;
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
  tex.anisotropy = 8;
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
 * True double-walled loose athletic football jersey shell (~1.84m athlete):
 * real physical hem lip + dark-shaded inner lining turning upward inside the shirt
 * so it unmistakably hovers off the shorts instead of looking painted onto the body.
 * Also carries vertex attribute `aClothAo` (1.0 outer fabric, ~0.28..0.42 inside lining).
 */
function getTorsoGeo(): THREE.BufferGeometry {
  if (sharedTorsoGeo) return sharedTorsoGeo;
  const pts: THREE.Vector2[] = [
    // Inner lining (runs downward on the inside so LatheGeometry normals face inward!)
    new THREE.Vector2(0.180, -0.195), // inner lining upper anchor inside torso
    new THREE.Vector2(0.190, -0.252),
    new THREE.Vector2(0.200, -0.298),
    // Rounded thick fabric hem lip curving smoothly underneath
    new THREE.Vector2(0.206, -0.312),
    new THREE.Vector2(0.215, -0.312),
    // Outer jersey shell (runs upward so normals face outward!)
    new THREE.Vector2(0.218, -0.302), // loose flared untucked hem clearing shorts pelvis by ~3.8cm!
    new THREE.Vector2(0.212, -0.260),
    new THREE.Vector2(0.202, -0.208),
    new THREE.Vector2(0.192, -0.156),
    new THREE.Vector2(0.184, -0.108), // tailored athletic waist (still clears pelvis cleanly)
    new THREE.Vector2(0.186, -0.056),
    new THREE.Vector2(0.190, -0.008), // lower ribcage / obliques
    new THREE.Vector2(0.210, 0.088),  // lats V-taper flare
    new THREE.Vector2(0.232, 0.176),  // athletic pectoral chest width
    new THREE.Vector2(0.236, 0.226),  // shoulder/clavicle line matching sleeve pivot (±0.228)
    new THREE.Vector2(0.192, 0.269),  // sloped trapezius
    new THREE.Vector2(0.095, 0.289),  // crisp neck opening edge
    // Inner neck lip (adds real garment collar thickness!)
    new THREE.Vector2(0.086, 0.284),
    new THREE.Vector2(0.084, 0.242),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.scale(1.04, 1.0, 0.70);

  const pos = geo.getAttribute('position');
  const clothAo = new Float32Array(pos.count);
  const ringStride = pts.length;
  for (let i = 0; i < pos.count; i++) {
    const pIdx = i % ringStride;
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const theta = Math.atan2(x, z);
    const isInnerBottom = pIdx <= 3;
    const isInnerNeck = pIdx >= 17;

    // Inner hem & neck lining get natural ambient cavity darkening
    if (isInnerBottom) {
      clothAo[i] = pIdx === 3 ? 0.58 : pIdx === 2 ? 0.34 : 0.22;
    } else if (isInnerNeck) {
      clothAo[i] = pIdx === 17 ? 0.62 : 0.28;
    } else {
      // Subtle ambient shadow darkening near lower hem underside lip
      clothAo[i] = pIdx === 4 ? 0.80 : 1.0;
    }

    // Athletic pectoral chest definition (+Z) with subtle sternum dip
    if (!isInnerBottom && !isInnerNeck && z > 0.02 && y > 0.04 && y < 0.24) {
      const pecH = Math.sin(((y - 0.04) / 0.20) * Math.PI);
      const sternum = 1 - Math.exp(-(x * x) / 0.0018);
      z += pecH * sternum * 0.026;
    }

    // Clearer sculpted vertical woven drape folds toward the free lower hem
    if (y < 0.08 && !isInnerNeck) {
      const hemT = THREE.MathUtils.clamp((0.08 - y) / 0.39, 0, 1);
      const foldAmp = 0.0068 * Math.pow(hemT, 1.35);
      const fold =
        Math.sin(theta * 5 + y * 5.0 + 0.4) * 0.52 +
        Math.cos(theta * 8 - y * 8.0 - 0.7) * 0.32 +
        Math.sin(theta * 3 + 1.1) * 0.16;
      const r = Math.hypot(x, z);
      if (r > 0.04) {
        const s = 1 + (fold * foldAmp) / r;
        x *= s;
        z *= s;
      }
    }

    // Dorsal spinal groove & scapula contour on back (-Z)
    if (!isInnerBottom && !isInnerNeck && z < -0.02 && y > -0.08 && y < 0.24) {
      const backH = Math.sin(((y + 0.08) / 0.32) * Math.PI);
      const spine = Math.exp(-(x * x) / 0.0014);
      const blade = Math.exp(-((Math.abs(x) - 0.088) ** 2) / 0.0028);
      z += spine * backH * 0.015;
      z -= blade * backH * 0.014;
    }

    // Clean front V-neck neckline scoop hugging the ribbed collar trim
    if (y > 0.236 && z > 0.008 && Math.abs(x) < 0.092) {
      const vDip = Math.pow(1 - Math.abs(x) / 0.092, 1.38);
      const neckWeight = THREE.MathUtils.clamp((y - 0.236) / 0.052, 0, 1);
      y -= vDip * 0.048 * neckWeight;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute('aClothAo', new THREE.BufferAttribute(clothAo, 1));
  normalizeVerticalUVs(geo, -0.312, 0.289);
  geo.computeVertexNormals();
  sharedTorsoGeo = geo;
  return geo;
}

/**
 * Tucked-in athletic jersey torso with subtle blouson fabric puff above the shorts waistband
 * and a recessed thick collar opening.
 */
function getTuckedTorsoGeo(): THREE.BufferGeometry {
  if (sharedTuckedTorsoGeo) return sharedTuckedTorsoGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.136, -0.275), // tucked inside shorts waistband
    new THREE.Vector2(0.148, -0.225),
    new THREE.Vector2(0.172, -0.178), // subtle realistic blouson puff right above waistband
    new THREE.Vector2(0.176, -0.125),
    new THREE.Vector2(0.184, -0.02),  // lower ribcage
    new THREE.Vector2(0.208, 0.088),  // lats flare
    new THREE.Vector2(0.232, 0.176),  // pectoral chest width
    new THREE.Vector2(0.236, 0.226),  // shoulder/clavicle line
    new THREE.Vector2(0.192, 0.269),  // sloped trapezius
    new THREE.Vector2(0.095, 0.289),  // neck opening outer edge
    new THREE.Vector2(0.086, 0.284),  // inner neck lip
    new THREE.Vector2(0.084, 0.242),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.scale(1.04, 1.0, 0.70);

  const pos = geo.getAttribute('position');
  const clothAo = new Float32Array(pos.count);
  const ringStride = pts.length;
  for (let i = 0; i < pos.count; i++) {
    const pIdx = i % ringStride;
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const theta = Math.atan2(x, z);
    const isInnerNeck = pIdx >= 10;
    clothAo[i] = isInnerNeck ? (pIdx === 10 ? 0.62 : 0.28) : pIdx === 0 ? 0.72 : 1.0;

    if (!isInnerNeck && z > 0.02 && y > 0.04 && y < 0.24) {
      const pecH = Math.sin(((y - 0.04) / 0.20) * Math.PI);
      const sternum = 1 - Math.exp(-(x * x) / 0.0018);
      z += pecH * sternum * 0.026;
    }

    if (!isInnerNeck && y > -0.22 && y < 0.06) {
      const wf = Math.sin(((y + 0.22) / 0.28) * Math.PI);
      const ripple = 1 + Math.sin(y * 34 + theta * 3) * 0.014 * wf;
      x *= ripple;
      z *= ripple;
    }

    if (!isInnerNeck && z < -0.02 && y > -0.08 && y < 0.24) {
      const backH = Math.sin(((y + 0.08) / 0.32) * Math.PI);
      const spine = Math.exp(-(x * x) / 0.0014);
      const blade = Math.exp(-((Math.abs(x) - 0.088) ** 2) / 0.0028);
      z += spine * backH * 0.015;
      z -= blade * backH * 0.014;
    }

    if (y > 0.236 && z > 0.008 && Math.abs(x) < 0.092) {
      const vDip = Math.pow(1 - Math.abs(x) / 0.092, 1.38);
      const neckWeight = THREE.MathUtils.clamp((y - 0.236) / 0.052, 0, 1);
      y -= vDip * 0.048 * neckWeight;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.setAttribute('aClothAo', new THREE.BufferAttribute(clothAo, 1));
  normalizeVerticalUVs(geo, -0.312, 0.289);
  geo.computeVertexNormals();
  sharedTuckedTorsoGeo = geo;
  return geo;
}

/**
 * Crisp sculpted ribbed V-neck athletic collar hugging the hollow neckline curve.
 */
function getCollarTrimGeo(): THREE.BufferGeometry {
  if (sharedCollarGeo) return sharedCollarGeo;
  const collarRing = new THREE.TorusGeometry(0.094, 0.0145, 12, 34);
  collarRing.rotateX(Math.PI / 2 + 0.14);
  collarRing.scale(1.04, 1.0, 0.79);
  const pos = collarRing.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.014 && Math.abs(x) < 0.088) {
      const t = 1 - Math.abs(x) / 0.088;
      y -= Math.pow(t, 1.35) * 0.051;
    }
    pos.setXYZ(i, x, y, z);
  }
  collarRing.computeVertexNormals();
  collarRing.translate(0, 0.284, 0.004);
  sharedCollarGeo = collarRing;
  return collarRing;
}

/**
 * Seamless neck + trapezius slope flaring smoothly inside the recessed torso collar and front V-neck.
 */
function getNeckTrapsGeo(): THREE.BufferGeometry {
  if (sharedNeckTrapsGeo) return sharedNeckTrapsGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.072),
    new THREE.Vector2(0.092, -0.068), // seats cleanly inside torso collar & chest
    new THREE.Vector2(0.071, -0.022), // trapezius slope tucked inside collar rim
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
    if (z > 0.02 && y < -0.01 && Math.abs(x) < 0.054) {
      const f = Math.min(1, (-y - 0.01) / 0.05) * Math.cos((Math.abs(x) / 0.054) * Math.PI * 0.5);
      z += f * 0.009;
    }
    if (z > 0.03 && y > 0.035 && y < 0.075 && Math.abs(x) < 0.016) {
      z += 0.0045 * Math.cos((Math.abs(x) / 0.016) * Math.PI * 0.5);
    }
    pos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedNeckTrapsGeo = geo;
  return sharedNeckTrapsGeo;
}

/**
 * True double-walled hollow deltoid jersey sleeve clearing the bicep by ~2cm!
 * Turns inward up inside the arm with dark cavity AO so it reads as loose cloth, never painted skin.
 */
function getShoulderSleeveGeo(): THREE.BufferGeometry {
  if (sharedShoulderSleeveGeo) return sharedShoulderSleeveGeo;
  const pts: THREE.Vector2[] = [
    // Inner cuff lining (normals face inward around the bicep)
    new THREE.Vector2(0.055, -0.072),
    new THREE.Vector2(0.062, -0.142),
    // Rounded hem lip
    new THREE.Vector2(0.067, -0.155),
    new THREE.Vector2(0.072, -0.155),
    // Outer loose athletic sleeve shell (normals face outward!)
    new THREE.Vector2(0.074, -0.145),
    new THREE.Vector2(0.075, -0.095),
    new THREE.Vector2(0.076, -0.030),
    new THREE.Vector2(0.075, 0.012),
    new THREE.Vector2(0.069, 0.048),
    new THREE.Vector2(0.048, 0.070),
    new THREE.Vector2(0.0, 0.076),
  ];
  const geo = new THREE.LatheGeometry(pts, 30);
  geo.scale(0.98, 1.0, 1.02);

  const pos = geo.getAttribute('position');
  const clothAo = new Float32Array(pos.count);
  const ringStride = pts.length;
  for (let i = 0; i < pos.count; i++) {
    const pIdx = i % ringStride;
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    clothAo[i] = pIdx <= 2 ? (pIdx === 2 ? 0.56 : pIdx === 1 ? 0.30 : 0.18) : pIdx === 3 ? 0.80 : 1.0;
    // Gentle woven sleeve folds near the open lower cuff
    if (y < -0.04) {
      const ang = Math.atan2(x, z);
      const t = THREE.MathUtils.clamp((-0.04 - y) / 0.115, 0, 1);
      const fold = (Math.sin(ang * 4 + 0.3) * 0.6 + Math.cos(ang * 7 - 0.5) * 0.4) * 0.0028 * t;
      const r = Math.hypot(x, z);
      if (r > 0.02) {
        const s = 1 + fold / r;
        x *= s;
        z *= s;
        pos.setXYZ(i, x, y, z);
      }
    }
  }
  geo.setAttribute('aClothAo', new THREE.BufferAttribute(clothAo, 1));
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedShoulderSleeveGeo = geo;
  return sharedShoulderSleeveGeo;
}

function getShoulderCuffTrimGeo(): THREE.BufferGeometry {
  if (sharedShoulderCuffTrimGeo) return sharedShoulderCuffTrimGeo;
  const trim = new THREE.CylinderGeometry(0.0755, 0.0745, 0.022, 26, 1, true);
  trim.scale(0.98, 1.0, 1.02);
  trim.translate(0, -0.144, 0);
  const count = trim.getAttribute('position').count;
  const clothAo = new Float32Array(count).fill(1.0);
  trim.setAttribute('aClothAo', new THREE.BufferAttribute(clothAo, 1));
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
    new THREE.Vector2(0.037, -0.215), // slim athletic Achilles ankle taper
    new THREE.Vector2(0.046, -0.105),
    new THREE.Vector2(0.074, 0.048),  // defined gastrocnemius calf peak
    new THREE.Vector2(0.071, 0.145),  // shin guard zone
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
      const split = 0.68 + 0.32 * (1 - Math.exp(-(x * x) / 0.00055));
      z -= cBell * split * 0.019;
    }
    // Realistic anatomical shin guard contour tucked beneath the ribbed sock
    if (z > 0.018 && y > -0.09 && y < 0.138) {
      const sgY = THREE.MathUtils.clamp((y + 0.09) / 0.228, 0, 1);
      const sgArch = Math.sin(sgY * Math.PI);
      const sgEdge = Math.exp(-Math.pow(x / 0.036, 4));
      z += Math.pow(sgArch, 0.65) * sgEdge * 0.011;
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
    new THREE.Vector2(0.178, -0.098),
    new THREE.Vector2(0.184, -0.012),
    new THREE.Vector2(0.176, 0.075), // slimmer hip beneath untucked loose jersey hem
    new THREE.Vector2(0.182, 0.092), // subtle elastic athletic waistband ridge
    new THREE.Vector2(0.170, 0.108),
    new THREE.Vector2(0.162, 0.155), // extends well inside loose jersey so wind billow never reveals a hollow gap!
    new THREE.Vector2(0.0, 0.158),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(1.01, 1.0, 0.70);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z < -0.02 && y < 0.03) {
      const gWave = Math.exp(-((Math.abs(x) - 0.082) ** 2) / 0.0044);
      const yBell = Math.sin(THREE.MathUtils.clamp((0.03 - y) / 0.13, 0, 1) * Math.PI);
      z -= gWave * yBell * 0.018;
    }
    pos.setXYZ(i, x, y, z);
  }
  normalizeVerticalUVs(geo);
  geo.computeVertexNormals();
  sharedPelvisGeo = geo;
  return sharedPelvisGeo;
}

/**
 * True double-walled hollow loose athletic soccer shorts leg!
 * Wide flared cuff (~4.8cm air gap over thigh) + dark-shaded inner lining turning upward inside
 * + authentic outer side-hem vent notch + woven drape folds.
 */
function getShortsLegGeo(): THREE.BufferGeometry {
  if (sharedShortsHemGeo) return sharedShortsHemGeo;
  const pts: THREE.Vector2[] = [
    // Inner cuff lining (runs downward on the inside so normals face inward!)
    new THREE.Vector2(0.098, 0.022),
    new THREE.Vector2(0.114, -0.056),
    new THREE.Vector2(0.124, -0.118),
    // Rounded hem lip edge
    new THREE.Vector2(0.130, -0.131),
    new THREE.Vector2(0.139, -0.131),
    // Outer loose flared shorts fabric (runs upward so normals face outward!)
    new THREE.Vector2(0.142, -0.122), // clears thigh cleanly (~4.8cm gap!)
    new THREE.Vector2(0.137, -0.084),
    new THREE.Vector2(0.131, -0.042),
    new THREE.Vector2(0.125, 0.004),
    new THREE.Vector2(0.121, 0.052),
    new THREE.Vector2(0.118, 0.096),
    new THREE.Vector2(0.114, 0.126),
    new THREE.Vector2(0.0, 0.130),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.scale(0.98, 1.0, 1.08);

  const pos = geo.getAttribute('position');
  const clothAo = new Float32Array(pos.count);
  const ringStride = pts.length;
  for (let i = 0; i < pos.count; i++) {
    const pIdx = i % ringStride;
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (pIdx <= 3) {
      clothAo[i] = pIdx === 3 ? 0.56 : pIdx === 2 ? 0.34 : pIdx === 1 ? 0.24 : 0.16;
    } else {
      clothAo[i] = pIdx === 4 ? 0.78 : 1.0;
    }

    if (r > 0.035) {
      const theta = Math.atan2(x, z);
      const hemT = THREE.MathUtils.clamp((0.065 - y) / 0.196, 0, 1);
      // Clearer natural woven drape folds intensifying toward the open lower cuff
      const fold =
        (Math.sin(theta * 5 + 0.55) * 0.52 +
          Math.cos(theta * 8 - 0.85) * 0.34 +
          Math.sin(theta * 3 + 1.4) * 0.14) *
        0.0085 *
        hemT *
        hemT;
      const scale = 1 + fold / Math.max(0.06, r);
      x *= scale;
      z *= scale;

      // Subtle athletic side-seam hem notch / vent on left & right outer edge
      if (y < -0.092 && Math.abs(z) < 0.044) {
        const vent = Math.pow(1 - Math.abs(z) / 0.044, 1.8) * THREE.MathUtils.clamp((-0.092 - y) / 0.04, 0, 1);
        y += vent * 0.020;
      }

      pos.setXYZ(i, x, y, z);
    }
  }

  geo.setAttribute('aClothAo', new THREE.BufferAttribute(clothAo, 1));
  normalizeVerticalUVs(geo, -0.131, 0.130);
  geo.computeVertexNormals();
  sharedShortsHemGeo = geo;
  return sharedShortsHemGeo;
}

/**
 * Sculpted aerodynamic modern football boot upper (tapered toe spring, arched instep,
 * cupped heel counter, anatomical low-cut collar dip — zero boxy/square silhouette).
 */
function getBootUpperGeo(): THREE.BufferGeometry {
  if (sharedBootGeo) return sharedBootGeo;

  const segsZ = 24;
  const segsT = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segsZ; iz++) {
    const t = iz / segsZ; // 0 = heel (-0.128), 1 = toe tip (+0.136)
    const z = -0.128 + t * 0.264;

    // Anatomical sole bottom line with subtle midfoot arch & sleek upward toe spring
    const archLift = Math.exp(-Math.pow((t - 0.44) / 0.13, 2)) * 0.0045;
    const toeSpring = Math.pow(THREE.MathUtils.clamp((t - 0.72) / 0.28, 0, 1), 2.1) * 0.017;
    const heelBevel = Math.pow(THREE.MathUtils.clamp((0.10 - t) / 0.10, 0, 1), 2.0) * 0.009;
    const yBot = -0.020 + archLift + toeSpring + heelBevel;

    // Sleek sculpted top profile (cupped heel -> ankle collar -> arched instep -> low tapered toe box)
    let yTop: number;
    if (t < 0.12) {
      yTop = 0.006 + Math.pow(t / 0.12, 0.52) * 0.035;
    } else if (t < 0.30) {
      const k = (t - 0.12) / 0.18;
      // Subtle collar cradle (back Achilles peak down to low side opening)
      yTop = 0.041 - Math.sin(k * Math.PI) * 0.007;
    } else if (t < 0.70) {
      const k = (t - 0.30) / 0.40;
      yTop = THREE.MathUtils.lerp(0.040, 0.017, Math.pow(k, 0.92));
    } else {
      const k = (t - 0.70) / 0.30;
      yTop = THREE.MathUtils.lerp(0.017, -0.001, Math.pow(k, 1.35));
    }

    // Anatomical width: narrow cupped heel -> tight midfoot waist -> wider forefoot ball -> sleek tapered toe
    let halfW: number;
    if (t < 0.12) {
      halfW = 0.006 + Math.pow(t / 0.12, 0.58) * 0.030;
    } else if (t < 0.46) {
      const k = (t - 0.12) / 0.34;
      halfW = 0.036 - Math.sin(k * Math.PI) * 0.0035;
    } else if (t < 0.74) {
      const k = (t - 0.46) / 0.28;
      halfW = 0.036 + Math.sin(k * Math.PI * 0.5) * 0.009;
    } else {
      const k = (t - 0.74) / 0.26;
      halfW = 0.045 * Math.pow(Math.max(0.02, 1 - k * 0.96), 0.72);
    }

    // Pin the very heel & toe pole radii softly closed
    const endPin =
      t === 0 || t === 1
        ? 0.0015
        : 1.0;

    const yCenter = (yBot + yTop) * 0.5;
    const halfH = Math.max(0.0015, (yTop - yBot) * 0.5);

    for (let it = 0; it <= segsT; it++) {
      const u = it / segsT;
      const theta = u * Math.PI * 2; // 0 = top instep, PI/2 = side, PI = sole bottom
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Slightly squarer-grounded lower side walls + rounded athletic upper instep
      const widthPow = cosT < 0 ? 0.78 : 0.92;
      const rx = halfW * endPin * Math.sign(sinT) * Math.pow(Math.abs(sinT), widthPow);

      let y = yCenter + halfH * endPin * (cosT < 0 ? -Math.pow(-cosT, 0.65) : Math.pow(cosT, 0.88));

      // Subtle anatomical low-cut dip on the ankle collar sides (keeps heel & tongue high!)
      if (t > 0.12 && t < 0.36 && cosT > 0.2) {
        const collarT = Math.sin(((t - 0.12) / 0.24) * Math.PI);
        const sideMask = Math.pow(Math.abs(sinT), 1.4);
        y -= collarT * sideMask * 0.009 * cosT;
      }

      // Crisp sculpted tongue & lacing spine bulge along the arched top instep
      if (t > 0.28 && t < 0.70 && cosT > 0.65) {
        const spineT = Math.sin(((t - 0.28) / 0.42) * Math.PI);
        const centerMask = Math.exp(-(sinT * sinT) / 0.10);
        y += spineT * centerMask * 0.0045;
      }

      positions.push(rx, y, z);
      // v aligns laces cleanly on the arched instep (0.37..0.70 in boot detail texture)
      uvs.push(u, t);
    }
  }

  const row = segsT + 1;
  for (let iz = 0; iz < segsZ; iz++) {
    for (let it = 0; it < segsT; it++) {
      const a = iz * row + it;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const upper = new THREE.BufferGeometry();
  upper.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  upper.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  upper.setIndex(indices);
  upper.computeVertexNormals();

  // Contoured seamless knit ankle collar rim cradling the bottom of the sock
  const collar = new THREE.CylinderGeometry(0.036, 0.041, 0.032, 20, 2, false);
  const cPos = collar.getAttribute('position');
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    let y = cPos.getY(i);
    const z = cPos.getZ(i);
    const sideAmt = Math.abs(x) / Math.max(0.001, Math.hypot(x, z));
    if (y > 0) {
      // Anatomical low dip below ankle bones + higher Achilles heel tab & front tongue
      y -= sideAmt * sideAmt * 0.008;
      if (z < -0.015) y += 0.0045 * (-z / 0.041);
      if (z > 0.015) y += 0.005 * (z / 0.041);
    }
    cPos.setXYZ(i, x * 0.88, y, z * 1.04);
  }
  collar.translate(0, 0.034, -0.064);
  collar.computeVertexNormals();

  // Subtle sleek external heel counter wrap hugging the back (-Z) of the boot
  const heelCup = new THREE.SphereGeometry(0.036, 14, 10, Math.PI, Math.PI, Math.PI * 0.18, Math.PI * 0.62);
  heelCup.scale(0.95, 0.86, 0.92);
  heelCup.translate(0, 0.008, -0.092);

  sharedBootGeo = mergeSimpleGeos([upper, collar, heelCup]);
  return sharedBootGeo;
}

function getBootSoleGeo(): THREE.BufferGeometry {
  if (sharedBootSoleGeo) return sharedBootSoleGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-0.029, -0.118);
  shape.quadraticCurveTo(0, -0.136, 0.029, -0.118);
  shape.bezierCurveTo(0.034, -0.072, 0.030, -0.022, 0.034, 0.018);
  shape.quadraticCurveTo(0.044, 0.064, 0.034, 0.112);
  shape.quadraticCurveTo(0.018, 0.134, 0, 0.136);
  shape.quadraticCurveTo(-0.018, 0.134, -0.034, 0.112);
  shape.quadraticCurveTo(-0.044, 0.064, -0.034, 0.018);
  shape.bezierCurveTo(-0.030, -0.022, -0.034, -0.072, -0.029, -0.118);
  shape.closePath();
  const sole = new THREE.ExtrudeGeometry(shape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  sole.rotateX(Math.PI / 2);

  // Match the subtle midfoot arch & upward toe spring of the upper
  const pos = sole.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((z + 0.136) / 0.272, 0, 1);
    const archLift = Math.exp(-Math.pow((t - 0.44) / 0.13, 2)) * 0.004;
    const toeSpring = Math.pow(THREE.MathUtils.clamp((t - 0.72) / 0.28, 0, 1), 2.1) * 0.015;
    y += archLift + toeSpring;
    pos.setXYZ(i, x, y, z);
  }
  sole.computeVertexNormals();

  // Merge bladed FG studs directly into outsole with dark vertex color (eliminates 44+ draw calls per match!)
  const soleVertCount = sole.index ? sole.index.count : sole.getAttribute('position').count;
  const studs = getCleatStudsGeo().clone();
  studs.translate(0, -0.012, 0);
  const studVertCount = studs.index ? studs.index.count : studs.getAttribute('position').count;

  const merged = mergeSimpleGeos([sole, studs], true);
  const totalCount = soleVertCount + studVertCount;
  const colors = new Float32Array(totalCount * 3);
  for (let i = 0; i < soleVertCount; i++) {
    colors[i * 3] = 1.0;
    colors[i * 3 + 1] = 1.0;
    colors[i * 3 + 2] = 1.0;
  }
  for (let i = soleVertCount; i < totalCount; i++) {
    colors[i * 3] = 0.22;
    colors[i * 3 + 1] = 0.26;
    colors[i * 3 + 2] = 0.34;
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  sharedBootSoleGeo = merged;
  return merged;
}

function getCleatStudsGeo(): THREE.BufferGeometry {
  if (sharedCleatStudsGeo) return sharedCleatStudsGeo;
  const parts: THREE.BufferGeometry[] = [];
  const coords: Array<[number, number, number]> = [
    [-0.024, -0.104, 0.001],
    [0.024, -0.104, 0.001],
    [-0.026, -0.068, 0.000],
    [0.026, -0.068, 0.000],
    [-0.033, 0.044, 0.000],
    [0.033, 0.044, 0.000],
    [-0.032, 0.082, 0.002],
    [0.032, 0.082, 0.002],
    [-0.019, 0.114, 0.008],
    [0.019, 0.114, 0.008],
  ];
  for (const [sx, sz, sy] of coords) {
    // Sleek tapered bladed FG studs
    const stud = new THREE.CylinderGeometry(0.0068, 0.0036, 0.013, 6);
    stud.scale(0.88, 1.0, 1.25);
    stud.translate(sx, sy, sz);
    parts.push(stud);
  }
  sharedCleatStudsGeo = mergeSimpleGeos(parts);
  return sharedCleatStudsGeo;
}

/**
 * Clean cohesive relaxed athletic hand (or padded GK glove) — no skeletal claw gaps!
 */
function buildHandGeo(sideSign: -1 | 1, isGlove: boolean, pointingIndex = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const s = isGlove ? 1.22 : 0.96;
  const thick = isGlove ? 1.48 : 1.06;

  const wrist = new THREE.CylinderGeometry(0.022 * s, 0.024 * s, 0.024, 12);
  wrist.scale(0.68 * thick, 1.0, 1.08);
  wrist.translate(0, -0.003, 0);
  parts.push(wrist);

  if (isGlove) {
    // Wide ergonomic neoprene glove cuff + dorsal cuff ridge
    const cuff = new THREE.CylinderGeometry(0.036, 0.034, 0.038, 14);
    cuff.scale(0.84, 1.0, 1.15);
    cuff.translate(0, 0.011, 0);
    parts.push(cuff);
  }

  // Flat-cut latex palm cushion (wider + thicker dorsal padding on GK gloves)
  const palm = new THREE.CapsuleGeometry(0.026 * s, 0.03 * s, 6, 12);
  palm.scale(0.41 * thick, 1.0, isGlove ? 1.12 : 1.02);
  palm.translate(0, -0.032 * s, 0.001);
  parts.push(palm);

  if (isGlove) {
    // Dorsal punch/knuckle guard pad on back of glove
    const knucklePad = new THREE.CapsuleGeometry(0.014, 0.036, 4, 8);
    knucklePad.rotateX(Math.PI / 2);
    knucklePad.scale(0.62, 1.0, 1.0);
    knucklePad.translate(sideSign * 0.012, -0.044 * s, 0.001);
    parts.push(knucklePad);
  }

  const fingerSpecs: Array<{ z: number; len: number; r: number; curl: number }> = [
    { z: 0.017 * s, len: 0.036 * s, r: (isGlove ? 0.0079 : 0.0068) * s, curl: isGlove ? 0.16 : 0.24 },
    { z: 0.0058 * s, len: 0.041 * s, r: (isGlove ? 0.0083 : 0.0072) * s, curl: isGlove ? 0.18 : 0.28 },
    { z: -0.0058 * s, len: 0.038 * s, r: (isGlove ? 0.0079 : 0.0068) * s, curl: isGlove ? 0.21 : 0.32 },
    { z: -0.0168 * s, len: 0.031 * s, r: (isGlove ? 0.0071 : 0.0060) * s, curl: isGlove ? 0.24 : 0.36 },
  ];

  fingerSpecs.forEach((f, idx) => {
    const isExtendedIndex = pointingIndex && idx === 0;
    const isTuckedOther = pointingIndex && idx > 0;
    const len = isExtendedIndex ? f.len * 1.24 : f.len;
    const curl = isExtendedIndex ? 0.03 : isTuckedOther ? 1.24 : f.curl;
    const finger = new THREE.CapsuleGeometry(f.r, len * 0.78, 4, 8);
    finger.scale(thick * (isGlove ? 0.98 : 0.94), 1.0, isGlove ? 1.08 : 1.0);
    finger.rotateZ(-sideSign * curl);
    if (isTuckedOther) {
      finger.translate(-sideSign * 0.013 * s, -0.052 * s, f.z);
    } else {
      finger.translate(-sideSign * Math.sin(curl) * len * 0.35, -0.056 * s - len * 0.42, f.z);
    }
    parts.push(finger);
  });

  const thumb = new THREE.CapsuleGeometry((isGlove ? 0.0088 : 0.0072) * s, 0.025 * s, 4, 8);
  if (pointingIndex) {
    thumb.rotateX(-0.35);
    thumb.rotateZ(-sideSign * 0.55);
    thumb.translate(-sideSign * 0.009 * s, -0.036 * s, 0.020 * s);
  } else {
    thumb.rotateX(isGlove ? -0.82 : -0.92);
    thumb.rotateZ(-sideSign * 0.14);
    thumb.translate(-sideSign * 0.005 * s, -0.029 * s, 0.028 * s);
  }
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

function getPointingHandGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0) {
    if (!sharedLeftPointHandGeo) sharedLeftPointHandGeo = buildHandGeo(-1, false, true);
    return sharedLeftPointHandGeo;
  }
  if (!sharedRightPointHandGeo) sharedRightPointHandGeo = buildHandGeo(1, false, true);
  return sharedRightPointHandGeo;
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
  // Sculpted natural athletic lips (subtle upper lip arc + fuller lower lip + center crease)
  const upperLip = new THREE.CapsuleGeometry(0.0028, 0.026, 4, 10);
  upperLip.rotateZ(Math.PI / 2);
  upperLip.scale(1.0, 0.72, 0.76);
  const upPos = upperLip.getAttribute('position');
  for (let i = 0; i < upPos.count; i++) {
    const x = upPos.getX(i);
    const y = upPos.getY(i);
    const z = upPos.getZ(i);
    upPos.setXYZ(
      i,
      x,
      y + Math.exp(-(x * x) / 0.00018) * 0.0014 - Math.abs(x) * 0.05,
      z - x * x * 6.5
    );
  }
  upperLip.translate(0, -0.0488, 0.0908);
  upperLip.computeVertexNormals();

  const lowerLip = new THREE.CapsuleGeometry(0.0036, 0.022, 4, 10);
  lowerLip.rotateZ(Math.PI / 2);
  lowerLip.scale(1.0, 0.82, 0.85);
  const lwPos = lowerLip.getAttribute('position');
  for (let i = 0; i < lwPos.count; i++) {
    const x = lwPos.getX(i);
    lwPos.setZ(i, lwPos.getZ(i) - x * x * 6.5);
  }
  lowerLip.translate(0, -0.0548, 0.0906);
  lowerLip.computeVertexNormals();

  const crease = new THREE.TorusGeometry(0.021, 0.0012, 6, 14, Math.PI * 0.46);
  crease.rotateZ(-Math.PI * 0.73);
  crease.scale(1.0, 0.40, 0.65);
  const lp = crease.getAttribute('position');
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    lp.setZ(i, lp.getZ(i) - x * x * 6.2);
  }
  crease.translate(0, -0.0518, 0.0914);
  crease.computeVertexNormals();

  sharedMouthShadowGeo = mergeSimpleGeos([upperLip, lowerLip, crease]);
  return sharedMouthShadowGeo;
}

function getEyebrowGeo(sideSign: -1 | 1): THREE.BufferGeometry {
  if (sideSign < 0 && sharedEyebrowLeftGeo) return sharedEyebrowLeftGeo;
  if (sideSign > 0 && sharedEyebrowRightGeo) return sharedEyebrowRightGeo;

  const inner = new THREE.CapsuleGeometry(0.0028, 0.015, 6, 8);
  inner.rotateZ(Math.PI / 2 - sideSign * 0.06);
  inner.translate(-sideSign * 0.007, 0.001, 0.0025);

  const outer = new THREE.CapsuleGeometry(0.0022, 0.011, 6, 8);
  outer.rotateZ(Math.PI / 2 + sideSign * 0.16);
  outer.rotateY(sideSign * -0.28);
  outer.translate(sideSign * 0.008, -0.001, -0.0035);

  const geo = mergeSimpleGeos([inner, outer]);
  if (sideSign < 0) sharedEyebrowLeftGeo = geo;
  else sharedEyebrowRightGeo = geo;
  return geo;
}

/**
 * Generates a clean conforming sculpted hair shell directly from sampleHeadPoint(v, theta).
 * Culls hidden below-hairline quads and feathers the rim flush onto the skull (zero negative-thickness
 * skull-plunging cliffs, zero z-fighting holes, crisp outward normals!).
 */
function buildConformingHairGeo(
  thicknessFn: (v: number, theta: number, y: number, cosT: number, absSinT: number) => number,
  extraParts?: THREE.BufferGeometry[],
  opts?: { segsV?: number; segsT?: number; vMin?: number }
): THREE.BufferGeometry {
  const segsV = opts?.segsV ?? 26;
  const segsT = opts?.segsT ?? 48;
  const vMin = opts?.vMin ?? 0.34;
  const positions: number[] = [];
  const uvs: number[] = [];
  const activeMask: boolean[] = [];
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
      const rawThick = thicknessFn(v, theta, by, cosT, absSinT);
      const isActive = rawThick > 0.0005;
      // Feather rim smoothly flush just outside skull instead of plunging inside at -0.004
      const thick = isActive ? rawThick : 0.00025;

      const len = Math.max(0.001, Math.hypot(bx, by * 0.9, bz));
      const nx = bx / len;
      const ny = (by * 0.9) / len;
      const nz = bz / len;

      positions.push(bx + nx * thick, by + ny * thick, bz + nz * thick);
      uvs.push(u, t);
      activeMask.push(isActive);
    }
  }

  const row = segsT + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let it = 0; it < segsT; it++) {
      const a = iv * row + it;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Only emit quads that have at least one active above-hairline vertex
      if (!activeMask[a] && !activeMask[b] && !activeMask[c] && !activeMask[d]) continue;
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

const HAIR_STYLE_COUNT = 13;

/**
 * 13 Seamless Conforming Footballer Hairstyles (zero floating blobs, zero bald gaps!).
 * Styles 0..9 preserve existing saves; 10 = Modern Textured Fringe, 11 = Clean Shaved Bald,
 * 12 = Moicano Degradê (Neymar Jr. curly burst-fade mohawk with nape crest).
 */
function getHairStyleGeos(styleIdx: number): {
  hairGeo: THREE.BufferGeometry | null;
  bandGeo?: THREE.BufferGeometry;
  edgeGeo?: THREE.BufferGeometry;
  isCurly?: boolean;
} {
  const key = ((Math.round(styleIdx) % HAIR_STYLE_COUNT) + HAIR_STYLE_COUNT) % HAIR_STYLE_COUNT;
  const cached = sharedHairGeoCache.get(key);
  if (cached) return cached;

  let hairGeo: THREE.BufferGeometry | null = null;
  let bandGeo: THREE.BufferGeometry | undefined;
  let edgeGeo: THREE.BufferGeometry | undefined;
  let isCurly = false;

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
      if (m <= 0.01) return 0;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.96);
      const texture = (Math.sin(theta * 14 + v * 12) * 0.0016 + Math.cos(theta * 9) * 0.0011) * topBoost;
      const frontQuiff = Math.max(0, cosT) * THREE.MathUtils.smoothstep(v, 0.76, 0.94) * 0.007;
      return m * (0.0045 + topBoost * 0.019 + frontQuiff + texture);
    });
  } else if (key === 1) {
    // 1: Crisp Side-Part Fade
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.070, 0.032, 0.004);
      if (m <= 0.01) return 0;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.70, 0.95);
      const partDip = Math.exp(-Math.pow(Math.sin(theta) + 0.42, 2) / 0.012) * topBoost * 0.0065;
      const sweep = THREE.MathUtils.clamp(Math.sin(theta) * 0.5 + 0.5, 0, 1) * topBoost * 0.009;
      return m * (0.0042 + topBoost * 0.018 + sweep - partDip);
    });
  } else if (key === 2) {
    // 2: Natural Tight Curly Afro Fade (high-res shell + curly PBR relief + subtle crest edge cards)
    isCurly = true;
    hairGeo = buildConformingHairGeo(
      (v, theta, y, cosT) => {
        const m = hairline(y, cosT, 0.068, 0.034, 0.008);
        if (m <= 0.01) return 0;
        const topBoost = THREE.MathUtils.smoothstep(v, 0.64, 0.94);
        const curls =
          (Math.sin(theta * 20 + v * 32) * 0.52 + Math.cos(theta * 14 - v * 26) * 0.48) *
          0.0026 *
          topBoost;
        return m * (0.0062 + topBoost * 0.025 + curls);
      },
      undefined,
      { segsV: 32, segsT: 56 }
    );
  } else if (key === 3) {
    // 3: Modern Sculpted Faux-Hawk Fade (smooth athletic central ridge — Moicano Clássico!)
    hairGeo = buildConformingHairGeo(
      (v, theta, y, cosT, absSinT) => {
        const m = hairline(y, cosT, 0.072, 0.044, 0.014);
        if (m <= 0.01) return 0;
        const centerRidge = Math.exp(-(absSinT * absSinT) / 0.14) * THREE.MathUtils.smoothstep(v, 0.68, 0.95);
        const frontLift = Math.max(0, cosT) * centerRidge * 0.013;
        const fineLocks = Math.sin(theta * 22 + v * 10) * 0.0014 * centerRidge;
        return m * (0.0038 + centerRidge * 0.028 + frontLift + fineLocks);
      },
      undefined,
      { segsV: 32, segsT: 56 }
    );
  } else if (key === 4) {
    // 4: Textured Quiff / Executive Pompadour Undercut
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.072, 0.042, 0.010);
      if (m <= 0.01) return 0;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.94);
      const frontWave = Math.pow(Math.max(0, cosT), 1.4) * topBoost * 0.020;
      return m * (0.0038 + topBoost * 0.020 + frontWave);
    });
  } else if (key === 5) {
    // 5: Swept Back Man-Bun + Tie Band (seated cleanly into occipital curve with zero seam gap)
    const bridge = new THREE.CylinderGeometry(0.019, 0.032, 0.046, 14);
    bridge.rotateX(-1.02);
    bridge.translate(0, 0.082, -0.074);
    const bun = new THREE.SphereGeometry(0.033, 14, 12);
    bun.scale(0.95, 0.92, 1.06);
    bun.translate(0, 0.094, -0.106);

    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.074, 0.030, 0.002);
      if (m <= 0.01) return 0;
      const ridges = Math.sin(theta * 20) * 0.0012;
      const gather = Math.max(0, -cosT) * THREE.MathUtils.smoothstep(v, 0.62, 0.92) * 0.005;
      return m * (0.0072 + gather + ridges);
    }, [bridge, bun]);

    const tie = new THREE.TorusGeometry(0.020, 0.0046, 8, 18);
    tie.rotateX(Math.PI / 2 - 1.02);
    tie.translate(0, 0.089, -0.091);
    bandGeo = tie;
  } else if (key === 6) {
    // 6: Medium Layered Wavy Flow (fuller flowing locks that respond visibly to sprint & wind sway!)
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.068, 0.006, -0.018);
      if (m <= 0.01) return 0;
      const waves = Math.sin(theta * 11 + v * 16) * 0.0028 + Math.cos(theta * 7 - v * 11) * 0.0024;
      const backBody = Math.max(0, -cosT) * (1 - THREE.MathUtils.smoothstep(v, 0.60, 0.90)) * 0.020;
      const sideFlow = Math.abs(Math.sin(theta)) * (1 - THREE.MathUtils.smoothstep(v, 0.56, 0.85)) * 0.009;
      return m * (0.0095 + waves + backBody + sideFlow);
    });
  } else if (key === 7) {
    // 7: Crisp Cornrows / Curved Back Braids (smooth CatmullRomCurve3 hugging the nape cleanly)
    const locs: THREE.BufferGeometry[] = [];
    const braidSpecs: Array<{ x: number; yStart: number; zStart: number; zMid: number; zEnd: number; r: number }> = [
      { x: -0.058, yStart: 0.048, zStart: -0.072, zMid: -0.088, zEnd: -0.094, r: 0.010 },
      { x: 0.058, yStart: 0.048, zStart: -0.072, zMid: -0.088, zEnd: -0.094, r: 0.010 },
      { x: -0.036, yStart: 0.056, zStart: -0.082, zMid: -0.104, zEnd: -0.112, r: 0.011 },
      { x: 0.036, yStart: 0.056, zStart: -0.082, zMid: -0.104, zEnd: -0.112, r: 0.011 },
      { x: -0.014, yStart: 0.060, zStart: -0.086, zMid: -0.111, zEnd: -0.120, r: 0.011 },
      { x: 0.014, yStart: 0.060, zStart: -0.086, zMid: -0.111, zEnd: -0.120, r: 0.011 },
    ];
    for (const spec of braidSpecs) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(spec.x * 0.88, spec.yStart, spec.zStart),
        new THREE.Vector3(spec.x, spec.yStart - 0.042, spec.zMid),
        new THREE.Vector3(spec.x * 1.04, spec.yStart - 0.092, spec.zEnd),
        new THREE.Vector3(spec.x * 1.06, spec.yStart - 0.132, spec.zEnd + 0.008),
      ]);
      const tube = new THREE.TubeGeometry(curve, 8, spec.r, 7, false);
      locs.push(tube);
      const tip = new THREE.SphereGeometry(spec.r * 0.95, 6, 5);
      tip.translate(spec.x * 1.06, spec.yStart - 0.132, spec.zEnd + 0.008);
      locs.push(tip);
    }
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.072, 0.034, 0.006);
      if (m <= 0.01) return 0;
      const rows = Math.abs(Math.sin(theta * 11)) * 0.0038;
      return m * (0.0052 + rows);
    }, locs);
  } else if (key === 8) {
    // 8: Athletic Headband + Textured Top
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.066, 0.022, -0.004);
      if (m <= 0.01) return 0;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.72, 0.94);
      const wave = Math.sin(theta * 16 + v * 20) * 0.0022 * topBoost;
      return m * (0.0068 + topBoost * 0.020 + wave);
    });
    const hb = new THREE.TorusGeometry(0.092, 0.008, 8, 28);
    hb.rotateX(Math.PI / 2 - 0.16);
    hb.scale(0.96, 1.0, 1.12);
    hb.translate(0, 0.064, -0.002);
    bandGeo = hb;
  } else if (key === 9) {
    // 9: Clean Athletic Buzzcut Fade
    hairGeo = buildConformingHairGeo((_v, _theta, y, cosT) => {
      const m = hairline(y, cosT, 0.070, 0.032, 0.004);
      if (m <= 0.01) return 0;
      return m * 0.0042;
    });
  } else if (key === 10) {
    // 10: Modern Youth Textured Fringe (Franja Jovem — Yamal / Pedri / G. Inácio)
    hairGeo = buildConformingHairGeo((v, theta, y, cosT) => {
      const m = hairline(y, cosT, 0.054, 0.026, 0.004);
      if (m <= 0.01) return 0;
      const topBoost = THREE.MathUtils.smoothstep(v, 0.68, 0.95);
      const bangs = Math.max(0, cosT) * THREE.MathUtils.smoothstep(y, 0.050, 0.088) * 0.018;
      const strands = Math.sin(theta * 17 + v * 10) * 0.0025;
      return m * (0.0058 + topBoost * 0.018 + bangs + strands);
    });
  } else if (key === 11) {
    // 11: Clean Shaved Bald (Careca — Maignan / Lukaku)
    hairGeo = null;
  } else {
    // 12: Moicano Degradê (Neymar Jr. — true high burst-fade curly mohawk sweeping tall from
    // sharp forehead hairline straight over the crown and ALL THE WAY DOWN to the nape,
    // with shaved side quads completely culled so the burst fade + double razor lines pop!)
    isCurly = true;

    const mohawkHeightAt = (v: number, theta: number, y: number, cosT: number, absSinT: number) => {
      // Lower rear hairline (-0.054) drops the curly strip visibly behind the ears to the nape!
      const frontFactor = THREE.MathUtils.clamp(cosT, 0, 1);
      const backFactor = THREE.MathUtils.clamp(-cosT, 0, 1);
      const edgeY = 0.064 + frontFactor * 0.002 + backFactor * -0.118; // side=0.064, front=0.066, nape=-0.054
      const vMask = THREE.MathUtils.smoothstep(y, edgeY - 0.006, edgeY + 0.016);
      if (vMask <= 0.01) return 0;

      // Distinct lateral mohawk width mask — culls shaved sides cleanly to ZERO above the ears!
      // Wider lush curly top on front/crown, tapering cleanly into a bold nape strip behind the ears
      const topDome = THREE.MathUtils.smoothstep(v, 0.78, 0.96);
      const maxHalfSin = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.68, 0.56, backFactor),
        0.96,
        topDome
      );
      const edgeSide = 1 - THREE.MathUtils.smoothstep(absSinT, maxHalfSin - 0.14, maxHalfSin + 0.02);
      // Combine vertical & lateral boundary so shaved temples/ears remain 100% uncovered!
      const shapeMask = vMask * Math.max(edgeSide, THREE.MathUtils.smoothstep(v, 0.87, 0.97));
      if (shapeMask <= 0.03) return 0;

      // Full rounded bold plateau (NOT a thin sharp classic mohawk triangle!)
      const plateau = Math.pow(Math.min(1, shapeMask), 0.58);
      // Strong tall curly lift right from the sharp forehead hairline all the way down the back skull
      const frontBoost = frontFactor * THREE.MathUtils.smoothstep(v, 0.74, 0.90) * 0.013;
      const crownHeight = THREE.MathUtils.lerp(0.034, 0.042, topDome);
      // Taper gently right at the very bottom tip of the nape so it rounds cleanly behind the neck
      const napeEndTaper = 1 - backFactor * (1 - THREE.MathUtils.smoothstep(y, -0.056, -0.020)) * 0.55;
      const curlWave =
        (Math.sin(theta * 24 + v * 40) * 0.44 +
          Math.cos(theta * 17 - v * 31) * 0.34 +
          Math.sin(theta * 10 + v * 17) * 0.22) *
        0.0032 *
        plateau;

      const h = (plateau * (crownHeight + frontBoost) * napeEndTaper + curlWave) * THREE.MathUtils.smoothstep(shapeMask, 0.03, 0.22);
      return h > 0.0012 ? h : 0;
    };

    hairGeo = buildConformingHairGeo(mohawkHeightAt, undefined, { segsV: 42, segsT: 68, vMin: 0.24 });

    // Build curved alpha-cutout curly fringe ribbon fins sweeping from sharp forehead to bottom nape!
    const buildCurlFin = (
      xOffset: number,
      finHeight: number,
      uStart: number,
      uEnd: number,
      segs = 28
    ): THREE.BufferGeometry => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const arcT = THREE.MathUtils.lerp(uStart, uEnd, s); // 0 = forehead, 0.44 = crown, 1 = bottom nape
        const isBack = arcT > 0.44;
        const v = isBack
          ? THREE.MathUtils.lerp(0.99, 0.26, (arcT - 0.44) / 0.56)
          : THREE.MathUtils.lerp(0.76, 0.99, arcT / 0.44);
        const thetaBase = isBack ? Math.PI : 0;
        const lateralAng = xOffset * (isBack ? -0.78 : 0.96);
        const theta = thetaBase + lateralAng;
        const [bx, by, bz] = sampleHeadPoint(v, theta);
        const shellH = mohawkHeightAt(v, theta, by, Math.cos(theta), Math.abs(Math.sin(theta)));

        const len = Math.max(0.001, Math.hypot(bx, by * 0.9, bz));
        const nx = bx / len;
        const ny = (by * 0.9) / len;
        const nz = bz / len;

        const rBot = Math.max(0.001, shellH - 0.010);
        const taper = 0.55 + 0.45 * Math.sin(s * Math.PI);
        const rTop = shellH + finHeight * taper;

        positions.push(bx + nx * rBot, by + ny * rBot, bz + nz * rBot);
        uvs.push(s * 2.8, 0.04);
        positions.push(bx + nx * rTop, by + ny * rTop, bz + nz * rTop);
        uvs.push(s * 2.8, 0.98);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        indices.push(a, a + 2, a + 3);
        indices.push(a, a + 3, a + 1);
      }
      const fin = new THREE.BufferGeometry();
      fin.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      fin.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      fin.setIndex(indices);
      fin.computeVertexNormals();
      return fin;
    };

    const fins: THREE.BufferGeometry[] = [
      // 5 wide longitudinal curly mohawk crest fins (forehead -> tall crown -> full back nape!)
      buildCurlFin(0.0, 0.020, 0.01, 0.99, 30),
      buildCurlFin(-0.22, 0.018, 0.03, 0.96, 26),
      buildCurlFin(0.22, 0.018, 0.03, 0.96, 26),
      buildCurlFin(-0.42, 0.014, 0.07, 0.90, 22),
      buildCurlFin(0.42, 0.014, 0.07, 0.90, 22),
    ];

    // 6 transverse cross-fins framing the front curly edge, full crown, and thick nape curve
    const crossVs: Array<{ v: number; isBack: boolean; h: number; span: number }> = [
      { v: 0.78, isBack: false, h: 0.017, span: 0.48 },
      { v: 0.88, isBack: false, h: 0.018, span: 0.52 },
      { v: 0.92, isBack: true, h: 0.017, span: 0.46 },
      { v: 0.74, isBack: true, h: 0.016, span: 0.44 },
      { v: 0.54, isBack: true, h: 0.015, span: 0.38 },
      { v: 0.36, isBack: true, h: 0.013, span: 0.30 },
    ];
    for (const cv of crossVs) {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const segs = 12;
      const baseT = cv.isBack ? Math.PI : 0;
      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const theta = baseT + (s - 0.5) * 2 * cv.span;
        const [bx, by, bz] = sampleHeadPoint(cv.v, theta);
        const shellH = mohawkHeightAt(cv.v, theta, by, Math.cos(theta), Math.abs(Math.sin(theta)));
        const len = Math.max(0.001, Math.hypot(bx, by * 0.9, bz));
        const nx = bx / len;
        const ny = (by * 0.9) / len;
        const nz = bz / len;
        const rBot = Math.max(0.001, shellH - 0.009);
        const rTop = shellH + cv.h * (0.48 + 0.52 * Math.sin(s * Math.PI));
        positions.push(bx + nx * rBot, by + ny * rBot, bz + nz * rBot);
        uvs.push(s * 1.15, 0.04);
        positions.push(bx + nx * rTop, by + ny * rTop, bz + nz * rTop);
        uvs.push(s * 1.15, 0.98);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        indices.push(a, a + 2, a + 3);
        indices.push(a, a + 3, a + 1);
      }
      const cf = new THREE.BufferGeometry();
      cf.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      cf.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      cf.setIndex(indices);
      cf.computeVertexNormals();
      fins.push(cf);
    }

    edgeGeo = mergeSimpleGeos(fins);
  }

  const entry = { hairGeo, bandGeo, edgeGeo, isCurly };
  sharedHairGeoCache.set(key, entry);
  return entry;
}

// Falling edge helper (returns 1 below `low`, smoothly drops to 0 above `high`; always low < high!)
const smoothFall = (x: number, low: number, high: number): number =>
  1 - THREE.MathUtils.smoothstep(x, low, high);

/**
 * Generates clean conforming 3D facial hair patches directly from sampleHeadPoint(v, theta),
 * culling inactive quads so zero stray geometry exists around the lips, eyes, or ears.
 */
function buildConformingBeardPatch(
  sampleFn: (y: number, theta: number, absTheta: number) => {
    mask: number;
    thick: number;
    dropY?: number;
  },
  opts: {
    vMin: number;
    vMax: number;
    thetaLimit: number;
    segsV?: number;
    segsT?: number;
    capBottomChin?: boolean;
  }
): THREE.BufferGeometry {
  const segsV = opts.segsV ?? 26;
  const segsT = opts.segsT ?? 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const masks: number[] = [];
  const indices: number[] = [];
  let sumBottomDrop = 0;
  let bottomDropCount = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const t = iv / segsV;
    const v = opts.vMin + t * (opts.vMax - opts.vMin);
    for (let it = 0; it <= segsT; it++) {
      const u = it / segsT;
      const theta = -opts.thetaLimit + u * (opts.thetaLimit * 2);
      const absTheta = Math.abs(theta);
      const [bx, by, bz] = sampleHeadPoint(v, theta);
      const { mask, thick, dropY = 0 } = sampleFn(by, theta, absTheta);

      const len = Math.max(0.001, Math.hypot(bx, (by + 0.035) * 0.65, bz));
      const nx = bx / len;
      const ny = ((by + 0.035) * 0.35) / len;
      const nz = bz / len;

      // Inactive rim vertices tuck cleanly 1.1mm inside the skull surface for seamless feathered borders
      const disp = mask > 0.015 ? thick : -0.0011;
      positions.push(bx + nx * disp, by + ny * disp + (mask > 0.015 ? dropY : 0), bz + nz * disp);
      uvs.push(u, t);
      masks.push(mask);

      if (iv === 0 && mask > 0.2 && absTheta < 0.8) {
        sumBottomDrop += dropY;
        bottomDropCount++;
      }
    }
  }

  const row = segsT + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let it = 0; it < segsT; it++) {
      const a = iv * row + it;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      if (Math.max(masks[a], masks[b], masks[c], masks[d]) <= 0.015) continue;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (opts.capBottomChin) {
    const avgDrop = bottomDropCount > 0 ? sumBottomDrop / bottomDropCount : 0;
    const centerIdx = positions.length / 3;
    positions.push(0, HEAD_MIN_Y + 0.002 + avgDrop, 0.012);
    uvs.push(0.5, 0);
    for (let it = 0; it < segsT; it++) {
      const a = it;
      const b = it + 1;
      if (Math.max(masks[a], masks[b]) <= 0.015) continue;
      // (center, b, a) keeps downward outward normal under the chin
      indices.push(centerIdx, b, a);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function getBeardGeo(style: StarBeardStyle): THREE.BufferGeometry | null {
  if (style === 'NONE' || style === 'STUBBLE') return null;
  const cached = sharedBeardGeoCache.get(style);
  if (cached !== undefined) return cached;

  let geo: THREE.BufferGeometry | null = null;

  if (style === 'GOATEE') {
    // 1. Clean Chin Goatee + Soul Patch right below lower lip (y <= -0.059)
    const chinGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const soulPeak = smoothFall(absTheta, 0.04, 0.11) * 0.005;
        const topY = -0.064 + soulPeak;
        const widthMask = smoothFall(absTheta, 0.16, 0.36);
        const topMask = smoothFall(y, topY - 0.007, topY);
        const mask = widthMask * topMask;
        const tex = Math.sin(theta * 24 + y * 90) * 0.0004;
        return {
          mask,
          thick: -0.0008 + mask * (0.0052 + tex),
          dropY: -mask * 0.0014,
        };
      },
      { vMin: 0.025, vMax: 0.28, thetaLimit: 0.42, segsV: 22, segsT: 28, capBottomChin: true }
    );

    // 2. Crisp Upper-Lip Mustache cleanly above lips (y in [-0.040, -0.026])
    const stacheGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const widthMask = smoothFall(absTheta, 0.14, 0.34);
        const vertMask =
          THREE.MathUtils.smoothstep(y, -0.041, -0.036) *
          smoothFall(y, -0.030, -0.025);
        const philtrum = 1 - 0.14 * Math.exp(-(theta * theta) / 0.0036);
        const mask = widthMask * vertMask * philtrum;
        const tex = Math.sin(theta * 28 + y * 100) * 0.0003;
        return {
          mask,
          thick: -0.0008 + mask * (0.0046 + tex),
        };
      },
      { vMin: 0.31, vMax: 0.395, thetaLimit: 0.38, segsV: 14, segsT: 24 }
    );

    geo = mergeSimpleGeos([chinGeo, stacheGeo]);
  } else if (style === 'SHORT_BEARD') {
    // 1. Trimmed Boxed Jaw & Chin Beard tapering cleanly in front of ears (|theta| <= 1.38)
    const jawGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const soulPeak = smoothFall(absTheta, 0.04, 0.12) * 0.004;
        const frontLipClear = -0.064 + soulPeak;
        const jawCheekLine =
          frontLipClear + THREE.MathUtils.smoothstep(absTheta, 0.26, 1.28) * 0.062;
        const topMask = smoothFall(y, jawCheekLine - 0.012, jawCheekLine + 0.004);
        const earSideburnMask = smoothFall(absTheta, 1.24, 1.40);
        const mask = topMask * earSideburnMask;
        const chinFull = smoothFall(absTheta, 0.15, 0.72) * smoothFall(y, -0.095, -0.062);
        const tex = Math.sin(theta * 22 + y * 85) * 0.0005;
        return {
          mask,
          thick: -0.0009 + mask * (0.0056 + chinFull * 0.0020 + tex),
          dropY: -chinFull * 0.0020,
        };
      },
      { vMin: 0.025, vMax: 0.54, thetaLimit: 1.44, segsV: 26, segsT: 42, capBottomChin: true }
    );

    // 2. Sculpted Mustache + Side Mouth Connectors (lips |theta| < 0.23 stay 100% open!)
    const stacheGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const upperStache =
          smoothFall(absTheta, 0.22, 0.40) *
          THREE.MathUtils.smoothstep(y, -0.041, -0.036) *
          smoothFall(y, -0.030, -0.025) *
          (1 - 0.12 * Math.exp(-(theta * theta) / 0.0036));
        const cornerLink =
          THREE.MathUtils.smoothstep(absTheta, 0.23, 0.29) *
          smoothFall(absTheta, 0.36, 0.43) *
          THREE.MathUtils.smoothstep(y, -0.072, -0.062) *
          smoothFall(y, -0.034, -0.027);
        const mask = Math.max(upperStache, cornerLink);
        const tex = Math.sin(theta * 26 + y * 95) * 0.0004;
        return {
          mask,
          thick: -0.0008 + mask * (0.0052 + tex),
        };
      },
      { vMin: 0.18, vMax: 0.395, thetaLimit: 0.46, segsV: 18, segsT: 28 }
    );

    geo = mergeSimpleGeos([jawGeo, stacheGeo]);
  } else if (style === 'FULL_BEARD') {
    // 1. Full Dense Beard with fuller lower chin & higher sculpted cheek fade
    const jawGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const soulPeak = smoothFall(absTheta, 0.05, 0.14) * 0.005;
        const frontLipClear = -0.063 + soulPeak;
        const jawCheekLine =
          frontLipClear + THREE.MathUtils.smoothstep(absTheta, 0.24, 1.30) * 0.082;
        const topMask = smoothFall(y, jawCheekLine - 0.015, jawCheekLine + 0.005);
        const earSideburnMask = smoothFall(absTheta, 1.28, 1.44);
        const mask = topMask * earSideburnMask;
        const chinFull = smoothFall(absTheta, 0.18, 0.86) * smoothFall(y, -0.105, -0.058);
        const tex = Math.sin(theta * 18 + y * 70) * 0.0009;
        return {
          mask,
          thick: -0.0010 + mask * (0.0082 + chinFull * 0.0048 + tex),
          dropY: -chinFull * 0.0060,
        };
      },
      { vMin: 0.025, vMax: 0.60, thetaLimit: 1.48, segsV: 28, segsT: 44, capBottomChin: true }
    );

    // 2. Full Mustache + Cheek Connectors
    const stacheGeo = buildConformingBeardPatch(
      (y, theta, absTheta) => {
        const upperStache =
          smoothFall(absTheta, 0.24, 0.43) *
          THREE.MathUtils.smoothstep(y, -0.042, -0.036) *
          smoothFall(y, -0.029, -0.024) *
          (1 - 0.10 * Math.exp(-(theta * theta) / 0.0036));
        const cornerLink =
          THREE.MathUtils.smoothstep(absTheta, 0.23, 0.29) *
          smoothFall(absTheta, 0.38, 0.46) *
          THREE.MathUtils.smoothstep(y, -0.072, -0.060) *
          smoothFall(y, -0.033, -0.026);
        const mask = Math.max(upperStache, cornerLink);
        const tex = Math.sin(theta * 22 + y * 82) * 0.0006;
        return {
          mask,
          thick: -0.0009 + mask * (0.0068 + tex),
        };
      },
      { vMin: 0.18, vMax: 0.40, thetaLimit: 0.48, segsV: 18, segsT: 28 }
    );

    geo = mergeSimpleGeos([jawGeo, stacheGeo]);
  }

  sharedBeardGeoCache.set(style, geo);
  return geo;
}

/**
 * High-realism 3D athlete head builder (7.6 heads tall on a 1.84m frame):
 * sculpted masculine skull, height-calibrated painted face/fade/stubble texture,
 * subtle recessed almond eyes (zero torus donuts!), natural nose, tucked ears, conforming hair & 3D beard.
 */
interface JerseyClothUniforms {
  uClothTime: { value: number };
  uClothSpeed: { value: number };
  uClothSway: { value: number };
  uClothFlutter: { value: number };
  uClothBounce: { value: number };
  uClothAmp: { value: number };
  uClothPhase: { value: number };
  uJerseySweat: { value: number };
}

interface ShortsClothUniforms {
  uShortsTime: { value: number };
  uShortsSpeed: { value: number };
  uShortsSway: { value: number };
  uShortsLegSwing: { value: number };
  uShortsBounce: { value: number };
  uShortsPhase: { value: number };
}

interface HairSwayUniforms {
  uHairTime: { value: number };
  uHairSpeed: { value: number };
  uHairSway: { value: number };
  uHairBounce: { value: number };
  uHairFlex: { value: number };
  uHairPhase: { value: number };
}

interface SkinSssUniforms {
  uSkinSweat: { value: number };
  uSkinWet: { value: number };
}

function attachSkinSssSweatShader(
  mat: THREE.MeshStandardMaterial,
  sharedUniforms?: SkinSssUniforms
): SkinSssUniforms {
  const uniforms: SkinSssUniforms =
    sharedUniforms ?? {
      uSkinSweat: { value: 0 },
      uSkinWet: { value: 0 },
    };
  mat.customProgramCacheKey = () => 'golaco_skin_sss_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinSweat = uniforms.uSkinSweat;
    shader.uniforms.uSkinWet = uniforms.uSkinWet;
    shader.fragmentShader =
      `uniform float uSkinSweat;
uniform float uSkinWet;
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      float _sweatMix = clamp(uSkinSweat * 0.82 + uSkinWet * 0.45, 0.0, 1.0);
      roughnessFactor = clamp(mix(roughnessFactor, 0.30, _sweatMix), 0.24, 0.85);`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      vec3 _skV = normalize(vViewPosition);
      vec3 _skN = normalize(normal);
      float _skNdotV = max(dot(_skN, _skV), 0.0);
      // Natural warm subsurface blood-tint in shaded midtones/grazing ear & cheek edges
      float _sssWrap = smoothstep(0.0, 0.72, 1.0 - _skNdotV) * 0.65 + 0.35;
      float _diffLum = clamp(dot(reflectedLight.directDiffuse, vec3(0.3, 0.6, 0.1)), 0.0, 1.2);
      reflectedLight.indirectDiffuse += vec3(0.11, 0.036, 0.022) * diffuseColor.rgb * _sssWrap * (0.45 + 0.55 * _diffLum);
      // Crisp natural sweat specular highlight on brow, cheekbones & shoulders (zero halo!)
      float _sweatPow = pow(clamp(dot(_skN, normalize(_skV + vec3(0.28, 0.72, 0.32))), 0.0, 1.0), mix(26.0, 44.0, uSkinSweat));
      reflectedLight.directSpecular += vec3(0.16, 0.145, 0.13) * _sweatPow * clamp(uSkinSweat * 1.15 + uSkinWet * 0.65, 0.0, 1.3);`
    );
  };
  return uniforms;
}

const HAIR_STYLE_FLEX: readonly number[] = [
  0.28, // 0: Classic short textured fade
  0.36, // 1: Crisp side-part fade
  0.32, // 2: Curly afro fade
  0.34, // 3: Sculpted faux-hawk
  0.50, // 4: Textured quiff / pompadour
  0.82, // 5: Swept back man-bun
  1.05, // 6: Medium layered wavy flow
  1.22, // 7: Cornrows / curved back braids
  0.58, // 8: Headband + textured top
  0.06, // 9: Clean buzzcut fade
  0.76, // 10: Modern textured fringe
  0.0,  // 11: Bald
  0.68, // 12: Moicano Degradê (curly burst-fade mohawk)
];

function attachJerseyClothShader(
  mat: THREE.MeshStandardMaterial,
  amp: number,
  phase: number
): JerseyClothUniforms {
  const uniforms: JerseyClothUniforms = {
    uClothTime: { value: 0 },
    uClothSpeed: { value: 0 },
    uClothSway: { value: 0 },
    uClothFlutter: { value: 0 },
    uClothBounce: { value: 0 },
    uClothAmp: { value: amp },
    uClothPhase: { value: phase },
    uJerseySweat: { value: 0 },
  };
  mat.customProgramCacheKey = () => 'golaco_jersey_cloth_v3';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = uniforms.uClothTime;
    shader.uniforms.uClothSpeed = uniforms.uClothSpeed;
    shader.uniforms.uClothSway = uniforms.uClothSway;
    shader.uniforms.uClothFlutter = uniforms.uClothFlutter;
    shader.uniforms.uClothBounce = uniforms.uClothBounce;
    shader.uniforms.uClothAmp = uniforms.uClothAmp;
    shader.uniforms.uClothPhase = uniforms.uClothPhase;
    shader.uniforms.uJerseySweat = uniforms.uJerseySweat;
    shader.vertexShader =
      `attribute float aClothAo;
uniform float uClothTime;
uniform float uClothSpeed;
uniform float uClothSway;
uniform float uClothFlutter;
uniform float uClothBounce;
uniform float uClothAmp;
uniform float uClothPhase;
varying float vClothAo;
varying float vClothFold;
varying float vClothHemW;
varying vec3 vClothLocalPos;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vClothAo = aClothAo;
      vClothLocalPos = position;
      float _rLen = length(vec2(position.x, position.z));
      float _rMask = smoothstep(0.0, 0.03, _rLen);
      vec2 _rad = _rLen > 0.0001 ? vec2(position.x, position.z) / _rLen : vec2(0.0, 1.0);
      float _hem = smoothstep(0.11, -0.312, position.y);
      float _hemW = _hem * _hem * uClothAmp;
      vClothHemW = _hemW;
      float _ang = atan(position.x, position.z);
      float _t = uClothTime + uClothPhase;
      float _wave = sin(_ang * 4.0 + _t * 8.2 + position.y * 13.0) * 0.50
                  + sin(_ang * 7.0 - _t * 12.6 + position.y * 20.0) * 0.32
                  + cos(_ang * 2.0 + _t * 3.6) * 0.18;
      vClothFold = _wave * _hemW;
      float _billow = (0.011 + uClothSpeed * 0.024 + _wave * (0.013 + uClothFlutter * 0.026)) * _hemW * _rMask;
      transformed.x += _rad.x * _billow;
      transformed.z += _rad.y * _billow;
      float _backMask = 0.58 + 0.42 * smoothstep(0.20, -0.82, _rad.y);
      transformed.z -= uClothSpeed * 0.064 * _hemW * _backMask;
      transformed.x += uClothSway * 0.052 * _hemW;
      transformed.y += (uClothBounce * 0.024 + sin(_t * 5.8 + _ang * 2.0) * 0.007 * (0.45 + uClothSpeed)) * _hemW;`
    );
    shader.fragmentShader =
      `uniform float uJerseySweat;
varying float vClothAo;
varying float vClothFold;
varying float vClothHemW;
varying vec3 vClothLocalPos;
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float _foldShade = 1.0 + vClothFold * 0.24;
      float _hemSep = 1.0 - smoothstep(0.55, 1.0, vClothHemW) * 0.10;
      float _chestSweat = smoothstep(-0.08, 0.18, vClothLocalPos.y) * smoothstep(0.20, 0.02, abs(vClothLocalPos.x));
      float _sweatDamp = 1.0 - _chestSweat * uJerseySweat * 0.11;
      diffuseColor.rgb *= vClothAo * _foldShade * _hemSep * _sweatDamp;`
    );
  };
  return uniforms;
}

function attachSleeveClothShader(
  mat: THREE.MeshStandardMaterial,
  sharedJersey: JerseyClothUniforms
): void {
  mat.customProgramCacheKey = () => 'golaco_sleeve_cloth_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = sharedJersey.uClothTime;
    shader.uniforms.uClothSpeed = sharedJersey.uClothSpeed;
    shader.uniforms.uClothSway = sharedJersey.uClothSway;
    shader.uniforms.uClothFlutter = sharedJersey.uClothFlutter;
    shader.uniforms.uClothPhase = sharedJersey.uClothPhase;
    shader.vertexShader =
      `attribute float aClothAo;
uniform float uClothTime;
uniform float uClothSpeed;
uniform float uClothSway;
uniform float uClothFlutter;
uniform float uClothPhase;
varying float vSleeveAo;
varying float vSleeveWave;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSleeveAo = aClothAo;
      float _slH = smoothstep(-0.02, -0.155, position.y);
      float _slW = _slH * _slH;
      float _slAng = atan(position.x, position.z);
      float _slT = uClothTime + uClothPhase * 1.3;
      float _slWave = sin(_slAng * 4.0 + _slT * 9.0) * 0.6 + cos(_slAng * 6.0 - _slT * 13.0) * 0.4;
      vSleeveWave = _slWave * _slW;
      float _slLen = length(vec2(position.x, position.z));
      vec2 _slDir = _slLen > 0.0001 ? vec2(position.x, position.z) / _slLen : vec2(0.0, 1.0);
      float _slFlare = (0.003 + uClothSpeed * 0.007 + _slWave * (0.004 + uClothFlutter * 0.009)) * _slW;
      transformed.x += _slDir.x * _slFlare + uClothSway * 0.015 * _slW;
      transformed.z += _slDir.y * _slFlare - uClothSpeed * 0.018 * _slW;`
    );
    shader.fragmentShader = `varying float vSleeveAo;\nvarying float vSleeveWave;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= vSleeveAo * (1.0 + vSleeveWave * 0.16);`
    );
  };
}

function attachShortsClothShader(
  mat: THREE.MeshStandardMaterial,
  phase: number,
  sideSign: -1 | 1 = 1
): ShortsClothUniforms {
  const uniforms: ShortsClothUniforms = {
    uShortsTime: { value: 0 },
    uShortsSpeed: { value: 0 },
    uShortsSway: { value: 0 },
    uShortsLegSwing: { value: 0 },
    uShortsBounce: { value: 0 },
    uShortsPhase: { value: phase },
  };
  mat.customProgramCacheKey = () => (sideSign < 0 ? 'golaco_shorts_cloth_v2_L' : 'golaco_shorts_cloth_v2_R');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShortsTime = uniforms.uShortsTime;
    shader.uniforms.uShortsSpeed = uniforms.uShortsSpeed;
    shader.uniforms.uShortsSway = uniforms.uShortsSway;
    shader.uniforms.uShortsLegSwing = uniforms.uShortsLegSwing;
    shader.uniforms.uShortsBounce = uniforms.uShortsBounce;
    shader.uniforms.uShortsPhase = uniforms.uShortsPhase;
    shader.uniforms.uSideSign = { value: sideSign };
    shader.vertexShader =
      `attribute float aClothAo;
uniform float uShortsTime;
uniform float uShortsSpeed;
uniform float uShortsSway;
uniform float uShortsLegSwing;
uniform float uShortsBounce;
uniform float uShortsPhase;
uniform float uSideSign;
varying float vShortsAo;
varying float vShortsFold;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vShortsAo = aClothAo;
      float _srLen = length(vec2(position.x, position.z));
      float _srMask = smoothstep(0.0, 0.03, _srLen);
      vec2 _srad = _srLen > 0.0001 ? vec2(position.x, position.z) / _srLen : vec2(0.0, 1.0);
      float _shem = smoothstep(0.095, -0.131, position.y);
      float _shemW = _shem * _shem;
      float _sang = atan(position.x, position.z);
      float _st = uShortsTime + uShortsPhase;
      float _swave = sin(_sang * 5.0 + _st * 9.0 + position.y * 17.0) * 0.52
                   + sin(_sang * 8.0 - _st * 13.4 + position.y * 25.0) * 0.30
                   + cos(_sang * 2.0 + _st * 3.9) * 0.18;
      vShortsFold = _swave * _shemW;
      float _swingMag = abs(uShortsLegSwing);
      // Dampen inner crotch flare so left & right loose shorts cuffs never clip into each other
      float _innerSide = smoothstep(-0.02, 0.08, -position.x * uSideSign);
      float _outerSafe = mix(1.0, 0.25, _innerSide);
      float _sbillow = (0.008 + uShortsSpeed * 0.017 + _swingMag * 0.020 + _swave * (0.010 + uShortsSpeed * 0.018 + _swingMag * 0.016)) * _shemW * _srMask * _outerSafe;
      transformed.x += _srad.x * _sbillow;
      transformed.z += _srad.y * _sbillow;
      transformed.z -= (uShortsLegSwing * 0.056 + uShortsSpeed * 0.034) * _shemW;
      transformed.x += uShortsSway * 0.036 * _shemW * _outerSafe;
      transformed.y += uShortsBounce * 0.018 * _shemW;`
    );
    shader.fragmentShader =
      `varying float vShortsAo;
varying float vShortsFold;
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= vShortsAo * (1.0 + vShortsFold * 0.22);`
    );
  };
  return uniforms;
}

function attachHairSwayShader(
  mat: THREE.MeshStandardMaterial,
  flex: number,
  phase: number,
  sharedUniforms?: HairSwayUniforms
): HairSwayUniforms {
  const uniforms: HairSwayUniforms =
    sharedUniforms ?? {
      uHairTime: { value: 0 },
      uHairSpeed: { value: 0 },
      uHairSway: { value: 0 },
      uHairBounce: { value: 0 },
      uHairFlex: { value: flex },
      uHairPhase: { value: phase },
    };
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -1;
  mat.customProgramCacheKey = () => 'golaco_hair_sway_v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHairTime = uniforms.uHairTime;
    shader.uniforms.uHairSpeed = uniforms.uHairSpeed;
    shader.uniforms.uHairSway = uniforms.uHairSway;
    shader.uniforms.uHairBounce = uniforms.uHairBounce;
    shader.uniforms.uHairFlex = uniforms.uHairFlex;
    shader.uniforms.uHairPhase = uniforms.uHairPhase;
    shader.vertexShader =
      `uniform float uHairTime;
uniform float uHairSpeed;
uniform float uHairSway;
uniform float uHairBounce;
uniform float uHairFlex;
uniform float uHairPhase;
varying vec3 vHairLocalPos;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vHairLocalPos = position;
      float _hDist = max(0.0, length(position) - 0.086);
      float _hCrown = smoothstep(0.048, 0.132, position.y);
      float _hBack = smoothstep(-0.045, -0.115, position.z);
      float _hFront = smoothstep(0.055, 0.115, position.z) * smoothstep(0.040, 0.092, position.y);
      float _hLocs = _hBack * smoothstep(0.050, -0.075, position.y);
      float _hWeight = clamp(_hLocs * 1.15 + _hBack * smoothstep(0.04, 0.11, position.y) * 0.72 + _hFront * 0.65 + _hCrown * 0.35 + _hDist * 4.0, 0.0, 1.35) * uHairFlex;
      float _ht = uHairTime + uHairPhase;
      float _hWave = sin(_ht * 7.2 + position.x * 22.0 + position.y * 14.0) * 0.6
                   + sin(_ht * 12.1 + position.z * 28.0) * 0.4;
      transformed.z -= (uHairSpeed * 0.017 + _hWave * (0.0024 + uHairSpeed * 0.0048)) * _hWeight;
      transformed.x += (uHairSway * 0.019 + sin(_ht * 5.8 + position.y * 16.0) * (0.002 + uHairSpeed * 0.0042)) * _hWeight;
      transformed.y += uHairBounce * 0.014 * _hWeight;`
    );
    shader.fragmentShader = `varying vec3 vHairLocalPos;\n` + shader.fragmentShader;
    // Root-to-tip depth AO + warm sunlit curl/fiber tips
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float _hTip = clamp((length(vHairLocalPos) - 0.096) * 20.0 + smoothstep(0.06, 0.145, vHairLocalPos.y) * 0.35, 0.0, 1.0);
      diffuseColor.rgb *= mix(vec3(0.76), vec3(1.24, 1.09, 0.94), _hTip);`
    );
    // Subtle natural overhead fiber highlight (avoid artificial glowing rims)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      vec3 _hView = normalize(vViewPosition);
      float _hFresnel = pow(1.0 - max(dot(normalize(normal), _hView), 0.0), 3.4);
      float _hUp = 0.35 + 0.65 * clamp(normal.y * 0.5 + 0.5, 0.0, 1.0);
      reflectedLight.directSpecular += diffuseColor.rgb * _hFresnel * _hUp * 0.12 + vec3(0.025, 0.022, 0.018) * _hFresnel * _hUp;`
    );
  };
  return uniforms;
}

interface DetailedFaceResult {
  headGroup: THREE.Group;
  eyelids: THREE.Mesh[];
  browL?: THREE.Mesh;
  browR?: THREE.Mesh;
  hairUniforms?: HairSwayUniforms;
  headSkinMat: THREE.MeshStandardMaterial;
}

function buildDetailedFace(params: {
  skinColor: number;
  hairColor: number;
  hairStyle?: number;
  hairFade?: 'LOW' | 'MID' | 'HIGH' | 'BALD';
  beardStyle?: StarBeardStyle;
  beardColor?: number;
  eyeColor?: number;
  variantIndex: number;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
  skinUniforms?: SkinSssUniforms;
  castShadows?: boolean;
  disposables: Array<{ dispose: () => void }>;
}): DetailedFaceResult {
  const {
    skinColor,
    hairColor,
    hairStyle,
    hairFade,
    beardStyle,
    beardColor,
    eyeColor,
    variantIndex,
    skinMat,
    hairMat,
    bandMat,
    skinUniforms,
    castShadows = true,
    disposables,
  } = params;
  const headGroup = new THREE.Group();
  // Balanced athlete proportions: chin ~1.582m, crown ~1.824m (7.6 heads tall!)
  headGroup.position.set(0, 1.70, 0.010);

  const styleIdx = hairStyle !== undefined
    ? ((Math.round(hairStyle) % HAIR_STYLE_COUNT) + HAIR_STYLE_COUNT) % HAIR_STYLE_COUNT
    : (variantIndex * 3) % 10;

  const facialRoll = (variantIndex * 5 + 2) % 8;
  const resolvedBeardStyle: StarBeardStyle =
    beardStyle ??
    (facialRoll <= 3
      ? 'STUBBLE'
      : facialRoll <= 5
        ? 'NONE'
        : facialRoll === 6
          ? 'SHORT_BEARD'
          : 'GOATEE');
  const texBeardMode =
    resolvedBeardStyle === 'NONE'
      ? 'CLEAN'
      : resolvedBeardStyle;
  const fadeLevels: Array<'LOW' | 'MID' | 'HIGH'> = ['LOW', 'MID', 'HIGH'];
  const resolvedHairFade: 'LOW' | 'MID' | 'HIGH' | 'BALD' =
    styleIdx === 11
      ? 'BALD'
      : styleIdx === 12
        ? 'HIGH'
        : (hairFade ?? fadeLevels[(variantIndex * 3) % 3]);
  const resolvedBeardColor = beardColor ?? hairColor;

  const faceTex = getFaceDetailTexture(
    hairColor,
    texBeardMode,
    resolvedHairFade,
    resolvedBeardColor,
    styleIdx === 12 ? 'DOUBLE_WAVE' : undefined
  );
  const headSkinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: faceTex,
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  attachSkinSssSweatShader(headSkinMat, skinUniforms);
  disposables.push(headSkinMat);

  const head = new THREE.Mesh(getHumanHeadGeo(), headSkinMat);
  head.castShadow = castShadows;
  head.receiveShadow = true;
  headGroup.add(head);

  const useSimpleFace = !castShadows;
  const eyelids: THREE.Mesh[] = [];
  let browL: THREE.Mesh | undefined;
  let browR: THREE.Mesh | undefined;

  // Core facial features (eyes, brows, nose, mouth) ALWAYS stay visible so players never look faceless!
  // Only tiny micro-accents (ears, nostrils, eye shine, eyelashes, eyelids) scale with LOD / shadow tier.
  const nose = new THREE.Mesh(getSculptedNoseGeo(), skinMat);
  headGroup.add(nose);

  const mouthColHex = new THREE.Color(skinColor).lerp(new THREE.Color(0x3a1814), 0.72).getHexString();
  const mouthLineMat = getCachedColorMat(`mouth_${mouthColHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${mouthColHex}`,
      roughness: 0.78,
    })
  );
  const mouthLine = new THREE.Mesh(getMouthShadowGeo(), mouthLineMat);
  headGroup.add(mouthLine);

  const scleraMat =
    sharedScleraMat ?? (sharedScleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.18 }));
  const irisHex = new THREE.Color(
    eyeColor ?? IRIS_PALETTE[(variantIndex * 3 + 1) % IRIS_PALETTE.length]
  ).getHexString();
  const irisMat = getCachedColorMat(`iris_${irisHex}`, () =>
    new THREE.MeshStandardMaterial({ color: `#${irisHex}`, roughness: 0.16 })
  );
  const pupilMat =
    sharedPupilMat ?? (sharedPupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1 }));

  const scleraGeo = sharedScleraGeo ?? (sharedScleraGeo = new THREE.SphereGeometry(0.0112, 12, 10));
  const irisGeo = sharedIrisGeo ?? (sharedIrisGeo = new THREE.SphereGeometry(0.0068, 10, 8));
  const pupilGeo = sharedPupilGeo ?? (sharedPupilGeo = new THREE.SphereGeometry(0.0036, 8, 8));

  const lashHex = !useSimpleFace
    ? new THREE.Color(hairColor).lerp(new THREE.Color(0x111114), 0.55).getHexString()
    : '';
  const lashMat = !useSimpleFace
    ? getCachedColorMat(`lash_${lashHex}`, () =>
        new THREE.MeshStandardMaterial({ color: `#${lashHex}`, roughness: 0.8 })
      )
    : null;
  const shineGeo = !useSimpleFace
    ? sharedShineGeo ?? (sharedShineGeo = new THREE.SphereGeometry(0.0014, 6, 6))
    : null;
  const lashGeo = !useSimpleFace
    ? sharedLashGeo ??
      (() => {
        const g = new THREE.CapsuleGeometry(0.0015, 0.016, 4, 8);
        g.rotateZ(Math.PI / 2);
        sharedLashGeo = g;
        return g;
      })()
    : null;
  const eyelidGeo = !useSimpleFace
    ? sharedEyelidGeo ??
      (sharedEyelidGeo = new THREE.SphereGeometry(0.0124, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52))
    : null;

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

    headGroup.add(sclera, iris, pupil);

    if (!useSimpleFace && shineGeo && lashGeo && lashMat && eyelidGeo) {
      const shine = new THREE.Mesh(shineGeo, scleraMat);
      shine.position.set(sx + inward + 0.002, 0.0162, 0.0968);

      const lash = new THREE.Mesh(lashGeo, lashMat);
      lash.rotation.z = -Math.sign(sx) * 0.08;
      lash.rotation.y = Math.sign(sx) * -0.18;
      lash.position.set(sx, 0.0185, 0.0952);

      const eyelid = new THREE.Mesh(eyelidGeo, skinMat);
      eyelid.scale.set(1.22, 0.92, 0.72);
      eyelid.position.set(sx, 0.0148, 0.0928);
      eyelid.rotation.x = -0.95;

      shine.userData.lodMicro = true;
      lash.userData.lodMicro = true;
      eyelid.userData.lodMicro = true;
      eyelids.push(eyelid);
      headGroup.add(shine, lash, eyelid);
    }
  }

  // Slim Natural Eyebrows centered at local origin so expressions pivot cleanly
  const browColor = resolvedBeardStyle !== 'NONE' && beardColor !== undefined ? beardColor : hairColor;
  const browHex = new THREE.Color(browColor).lerp(new THREE.Color(skinColor), 0.16).getHexString();
  const browMat = getCachedColorMat(`brow_${browHex}`, () =>
    new THREE.MeshStandardMaterial({ color: `#${browHex}`, roughness: 0.88 })
  );
  browL = new THREE.Mesh(getEyebrowGeo(-1), browMat);
  browL.position.set(-0.029, 0.035, 0.095);
  browR = new THREE.Mesh(getEyebrowGeo(1), browMat);
  browR.position.set(0.029, 0.035, 0.095);
  headGroup.add(browL, browR);

  if (!useSimpleFace) {
    // Tucked Natural Ears aligned closely behind cheekbones + fine nostril openings
    const earL = new THREE.Mesh(getEarGeo(-1), skinMat);
    earL.position.set(-0.083, 0.002, -0.008);
    earL.rotation.y = 0.26;
    earL.rotation.z = -0.06;
    const earR = new THREE.Mesh(getEarGeo(1), skinMat);
    earR.position.set(0.083, 0.002, -0.008);
    earR.rotation.y = -0.26;
    earR.rotation.z = 0.06;
    earL.userData.lodMicro = true;
    earR.userData.lodMicro = true;
    headGroup.add(earL, earR);

    const nostrilHex = new THREE.Color(skinColor).lerp(new THREE.Color(0x28120e), 0.72).getHexString();
    const nostrilMat = getCachedColorMat(`nostril_${nostrilHex}`, () =>
      new THREE.MeshStandardMaterial({ color: `#${nostrilHex}`, roughness: 0.9 })
    );
    const nostrilGeo = sharedNostrilGeo ?? (sharedNostrilGeo = new THREE.SphereGeometry(0.0034, 6, 6));
    for (const sx of [-0.006, 0.006]) {
      const n = new THREE.Mesh(nostrilGeo, nostrilMat);
      n.scale.set(1.1, 0.55, 1.0);
      n.position.set(sx, -0.0235, 0.103);
      n.userData.lodMicro = true;
      headGroup.add(n);
    }
  }

  // 6. Seamless Conforming Sculpted Hair Cap + Fiber PBR Maps + Optional Feathered Curl Fins
  let hairUniforms: HairSwayUniforms | undefined;
  const { hairGeo, bandGeo, edgeGeo, isCurly } = getHairStyleGeos(styleIdx);
  if (hairGeo) {
    const hairSwayMat = hairMat.clone();
    if (isCurly) {
      hairSwayMat.map = getCurlyHairAlbedoTexture();
      hairSwayMat.normalMap = getCurlyHairNormalTexture();
      hairSwayMat.roughnessMap = getCurlyHairRoughnessTexture();
      hairSwayMat.normalScale = new THREE.Vector2(1.55, 1.55);
      hairSwayMat.roughness = 0.92;
    } else {
      hairSwayMat.map = getHairAlbedoTexture();
      hairSwayMat.normalMap = getHairNormalTexture();
      hairSwayMat.roughnessMap = getHairRoughnessTexture();
      hairSwayMat.normalScale = new THREE.Vector2(1.35, 1.35);
      hairSwayMat.roughness = 0.88;
    }
    hairSwayMat.envMapIntensity = 0.48;
    const hairFlex = HAIR_STYLE_FLEX[styleIdx] ?? 0.35;
    hairUniforms = attachHairSwayShader(hairSwayMat, hairFlex, variantIndex * 1.73);
    disposables.push(hairSwayMat);
    const hairMesh = new THREE.Mesh(hairGeo, hairSwayMat);
    headGroup.add(hairMesh);

    if (edgeGeo && hairUniforms) {
      const edgeMat = hairSwayMat.clone();
      edgeMat.alphaMap = getCurlyEdgeCardAlphaTexture();
      edgeMat.alphaTest = 0.42;
      edgeMat.side = THREE.DoubleSide;
      edgeMat.depthWrite = true;
      attachHairSwayShader(edgeMat, hairFlex, variantIndex * 1.73, hairUniforms);
      disposables.push(edgeMat);
      const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      headGroup.add(edgeMesh);
    }
  }
  if (bandGeo) {
    headGroup.add(new THREE.Mesh(bandGeo, bandMat));
  }

  // 7. Conforming 3D Sculpted Beard & Mustache (cached shared geometry, stays pinned to jaw!)
  const beardGeo = getBeardGeo(resolvedBeardStyle);
  if (beardGeo) {
    const beardHex = new THREE.Color(resolvedBeardColor).getHexString();
    const beardMat = getCachedColorMat(`beard_${beardHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: `#${beardHex}`,
        map: getCurlyHairAlbedoTexture(),
        normalMap: getCurlyHairNormalTexture(),
        roughnessMap: getCurlyHairRoughnessTexture(),
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.92,
        metalness: 0.01,
        envMapIntensity: 0.42,
      })
    );
    const beardMesh = new THREE.Mesh(beardGeo, beardMat);
    headGroup.add(beardMesh);
  }

  return { headGroup, eyelids, browL, browR, hairUniforms, headSkinMat };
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
  trainingBibColor?: string,
  texSize = 1024
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const scale = texSize / 1024;
  const c = document.createElement('canvas');
  c.width = texSize;
  c.height = texSize;
  const ctx = c.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);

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
  tex.anisotropy = texSize >= 1024 ? 8 : 2;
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
  appearance?: PlayerAppearanceOverrides,
  options?: { castShadows?: boolean; role?: PlayerRole }
): PlayerRig3D {
  const castShadows = options?.castShadows ?? true;
  const role = options?.role ?? (isGK ? 'GK' : undefined);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Role-based athlete body builds + subtle deterministic height variation (±1.5%)
  const varSeed = (((variantIndex * 2654435761) >>> 0) % 1000) / 1000 - 0.5;
  let hScale = 1.0 + varSeed * 0.03;
  let frameWidth = 1.0 + varSeed * 0.018;
  let shoulderWidth = 1.0;
  if (role === 'GK') {
    hScale += 0.042;
    frameWidth += 0.032;
    shoulderWidth = 1.055;
  } else if (role === 'LCB' || role === 'RCB') {
    hScale += 0.030;
    frameWidth += 0.028;
    shoulderWidth = 1.045;
  } else if (role === 'CDM') {
    hScale -= 0.004;
    frameWidth += 0.032;
    shoulderWidth = 1.048;
  } else if (role === 'ST') {
    hScale += 0.014;
    frameWidth += 0.014;
    shoulderWidth = 1.035;
  } else if (role === 'LW' || role === 'RW' || role === 'LB' || role === 'RB') {
    hScale -= 0.022;
    frameWidth -= 0.032;
    shoulderWidth = 0.968;
  } else if (role === 'LCM' || role === 'RCM') {
    hScale -= 0.008;
    frameWidth -= 0.012;
    shoulderWidth = 0.992;
  }
  bodyGroup.scale.set(frameWidth, hScale, frameWidth);

  const disposables: Array<{ dispose: () => void }> = [];

  const shadowGeo = new THREE.PlaneGeometry(1.85, 1.85);
  const shadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);
  disposables.push(shadowGeo);

  // Resolve dedicated star likeness (Neymar, Messi, C. Ronaldo, Vini Jr, etc.) under explicit overrides
  const likeness = resolveStarLikeness(playerName);
  const resolvedAppearance: PlayerAppearanceOverrides | undefined =
    likeness || appearance
      ? { ...likeness, ...appearance }
      : undefined;

  // Independent prime-stepped variety so skin, hair, and cleats never lock together
  const skinColor = resolvedAppearance?.skinColor !== undefined
    ? new THREE.Color(resolvedAppearance.skinColor).getHex()
    : SKIN_TONES[variantIndex % SKIN_TONES.length];
  const hairColor = resolvedAppearance?.hairColor !== undefined
    ? new THREE.Color(resolvedAppearance.hairColor).getHex()
    : HAIR_COLORS[(variantIndex * 5 + 3) % HAIR_COLORS.length];
  const beardColor = resolvedAppearance?.beardColor !== undefined
    ? new THREE.Color(resolvedAppearance.beardColor).getHex()
    : undefined;
  const eyeColor = resolvedAppearance?.eyeColor !== undefined
    ? new THREE.Color(resolvedAppearance.eyeColor).getHex()
    : undefined;
  const bootColor = resolvedAppearance?.bootColor !== undefined
    ? new THREE.Color(resolvedAppearance.bootColor).getHex()
    : BOOT_COLORS[(variantIndex * 7 + 1) % BOOT_COLORS.length];
  const bootSoleColor = resolvedAppearance?.bootSoleColor !== undefined
    ? new THREE.Color(resolvedAppearance.bootSoleColor).getHex()
    : 0xf1f5f9;
  const jerseyStyle: StarJerseyStyle = isGK ? 'LONG' : (resolvedAppearance?.jerseyStyle ?? 'SHORT');

  const primaryHex = isGK ? kit.gkColor : kit.primary;
  const secondaryHex = isGK ? '#0F172A' : kit.secondary;
  const shortsHex = isGK ? '#161A20' : kit.shorts;
  const socksHex = isGK ? kit.gkColor : kit.socks;

  const jerseyTex = createJerseyTexture(
    kit,
    number,
    playerName,
    isGK,
    trainingBibColor,
    castShadows ? 1024 : 512
  );
  const clothPhase = variantIndex * 1.91;
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.78,
    metalness: 0.02,
  });
  const jerseyClothUniforms = attachJerseyClothShader(
    jerseyMat,
    jerseyStyle === 'TUCKED' ? 0.16 : 1.0,
    clothPhase
  );
  const collarHex = new THREE.Color(secondaryHex).getHexString();
  const collarMat = getCachedColorMat(`collar_${collarHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${collarHex}`,
      roughness: 0.68,
    })
  );
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.78,
    metalness: 0.02,
  });
  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    roughness: 0.66,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    map: getShortsTexture(shortsHex, secondaryHex),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.78,
    metalness: 0.0,
  });
  const shortsLegMatL = shortsMat.clone();
  const shortsLegMatR = shortsMat.clone();
  const shortsUniformsL = attachShortsClothShader(shortsLegMatL, clothPhase + 0.4, -1);
  const shortsUniformsR = attachShortsClothShader(shortsLegMatR, clothPhase + 2.1, 1);
  disposables.push(shortsLegMatL, shortsLegMatR);
  const sockMat = new THREE.MeshStandardMaterial({
    map: getSockTexture(socksHex, secondaryHex),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
    metalness: 0.0,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const skinUniforms = attachSkinSssSweatShader(skinMat);
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    roughnessMap: getHairRoughnessTexture(),
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughness: 0.89,
    metalness: 0.01,
    envMapIntensity: 0.48,
  });
  const bootHexKey = new THREE.Color(bootColor).getHexString();
  const bootMat = getCachedColorMat(`boot_${bootHexKey}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${bootHexKey}`,
      map: getBootDetailTexture(),
      roughness: 0.24,
      metalness: 0.18,
      envMapIntensity: 1.05,
    })
  );
  const soleHexKey = new THREE.Color(bootSoleColor).getHexString();
  const soleMat = getCachedColorMat(`sole_${soleHexKey}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${soleHexKey}`,
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.22,
    })
  );
  const pCol = new THREE.Color(primaryHex);
  const sCol = new THREE.Color(secondaryHex);
  const colDist =
    (pCol.r - sCol.r) ** 2 + (pCol.g - sCol.g) ** 2 + (pCol.b - sCol.b) ** 2;
  const undershirtHex = colDist > 0.08 ? secondaryHex : '#161a24';
  const undershirtKey = new THREE.Color(undershirtHex).getHexString();
  const undershirtMat = getCachedColorMat(`undershirt_${undershirtKey}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${undershirtKey}`,
      normalMap: getFabricNormalTexture(),
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.64,
      metalness: 0.0,
    })
  );
  const gloveMat =
    sharedGloveMat ??
    (sharedGloveMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.38,
      metalness: 0.06,
    }));
  const bandHexKey = new THREE.Color(isGK ? '#FACC15' : kit.secondary).getHexString();
  const bandMat = getCachedColorMat(`band_${bandHexKey}`, () =>
    new THREE.MeshStandardMaterial({
      color: `#${bandHexKey}`,
      roughness: 0.52,
      metalness: 0.08,
    })
  );
  const captainBandMat =
    sharedCaptainBandMat ??
    (sharedCaptainBandMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.42, metalness: 0.2 }));

  disposables.push(
    jerseyTex, jerseyMat, sleeveMat, cuffTrimMat, shortsMat, sockMat,
    skinMat, hairMat
  );

  // 1. Sleek Athletic Torso + Form-Fitting V-Neck Collar (untucked or neatly tucked inside shorts!)
  const torso = new THREE.Mesh(
    jerseyStyle === 'TUCKED' ? getTuckedTorsoGeo() : getTorsoGeo(),
    jerseyMat
  );
  torso.position.y = 1.255;
  torso.scale.set(shoulderWidth, 1, 1 + (shoulderWidth - 1) * 0.52);
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  collar.scale.set(shoulderWidth, 1, 1 + (shoulderWidth - 1) * 0.35);
  bodyGroup.add(collar);

  // 2. Contoured Pelvis & Glutes
  const pelvis = new THREE.Mesh(getPelvisGeo(), shortsMat);
  if (jerseyStyle === 'TUCKED') {
    pelvis.position.y = 0.925;
    pelvis.scale.set(1.01, 1.12, 1.01);
  } else {
    pelvis.position.y = 0.915;
  }
  pelvis.castShadow = castShadows;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  // 3. Natural Neck + Trapezius Slope (wide flared base fills front V-neck seamlessly with real skin!)
  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = castShadows;
  bodyGroup.add(neck);

  // 4. High-Realism 3D Athlete Head (7.6 heads tall, dedicated likeness/hair/3D beard + blinking eyelids)
  const { headGroup, eyelids, browL, browR, hairUniforms, headSkinMat } = buildDetailedFace({
    skinColor,
    hairColor,
    hairStyle: resolvedAppearance?.hairStyle,
    hairFade: resolvedAppearance?.hairFade,
    beardStyle: resolvedAppearance?.beardStyle,
    beardColor,
    eyeColor,
    variantIndex,
    skinMat,
    hairMat,
    bandMat,
    skinUniforms,
    castShadows,
    disposables,
  });
  bodyGroup.add(headGroup);

  // 5. Integrated Hemispherical-Top Raglan Sleeves, Athletic Arms & Relaxed Hands (or two-tone GK Gloves)
  const armbandGeo = sharedArmbandGeo ?? (sharedArmbandGeo = new THREE.CylinderGeometry(0.056, 0.054, 0.044, 18));
  const wristCuffGeo = sharedWristCuffGeo ?? (sharedWristCuffGeo = new THREE.CylinderGeometry(0.032, 0.031, 0.022, 18));
  const gkWristStrapGeo =
    sharedGkWristStrapGeo ?? (sharedGkWristStrapGeo = new THREE.CylinderGeometry(0.037, 0.036, 0.018, 14));

  const useLongJerseySleeve = isGK || jerseyStyle === 'LONG';
  if (!useLongJerseySleeve) {
    attachSleeveClothShader(sleeveMat, jerseyClothUniforms);
    attachSleeveClothShader(cuffTrimMat, jerseyClothUniforms);
  }
  const armMat = useLongJerseySleeve
    ? sleeveMat
    : jerseyStyle === 'UNDERSHIRT'
      ? undershirtMat
      : skinMat;
  const shoulderBaseY = 1.468;

  const makeArm = (sideSign: -1 | 1, hasArmband: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228 * shoulderWidth, shoulderBaseY, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = castShadows;
    shoulder.add(sleeveShell);

    if (!isGK && jerseyStyle !== 'LONG') {
      const cuffTrim = new THREE.Mesh(getShoulderCuffTrimGeo(), cuffTrimMat);
      cuffTrim.rotation.z = sideSign * 0.05;
      shoulder.add(cuffTrim);
    }

    const upper = new THREE.Mesh(getUpperArmGeo(), armMat);
    upper.position.y = -0.145;
    upper.castShadow = castShadows;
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
    fore.castShadow = castShadows;
    elbow.add(fore);

    if (!isGK && jerseyStyle === 'LONG') {
      const wristCuff = new THREE.Mesh(wristCuffGeo, cuffTrimMat);
      wristCuff.position.y = -0.228;
      elbow.add(wristCuff);
    }

    if (isGK) {
      const strap = new THREE.Mesh(gkWristStrapGeo, bandMat);
      strap.scale.set(0.84, 1.0, 1.16);
      strap.position.y = -0.238;
      elbow.add(strap);
    }

    const handMesh = new THREE.Mesh(
      isGK ? getGkGloveGeo(sideSign) : getHandGeo(sideSign),
      isGK ? gloveMat : skinMat
    );
    handMesh.position.y = -0.248;
    elbow.add(handMesh);

    shoulder.add(elbow);
    bodyGroup.add(shoulder);
    return { shoulder, elbow, handMesh };
  };

  const leftArm = makeArm(-1, isCaptain);
  const rightArm = makeArm(1, false);

  // 6. Athletic Legs (Tailored Shorts + Quad + Smooth Knee + Ribbed Sock + Grounded Boot)
  const makeLeg = (sideSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.104, 0.89, 0);

    const thighSkin = new THREE.Mesh(getThighGeo(), skinMat);
    thighSkin.position.y = -0.21;
    thighSkin.castShadow = castShadows;
    thighSkin.receiveShadow = true;
    hip.add(thighSkin);

    const shortsLeg = new THREE.Mesh(
      getShortsLegGeo(),
      sideSign < 0 ? shortsLegMatL : shortsLegMatR
    );
    shortsLeg.position.y = -0.09;
    shortsLeg.castShadow = castShadows;
    shortsLeg.receiveShadow = true;
    hip.add(shortsLeg);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);

    const kCap = new THREE.Mesh(getKneeCapGeo(), skinMat);
    knee.add(kCap);

    const calf = new THREE.Mesh(getCalfGeo(), sockMat);
    calf.position.y = -0.205;
    calf.castShadow = castShadows;
    calf.receiveShadow = true;
    knee.add(calf);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.41, 0);

    const boot = new THREE.Mesh(getBootUpperGeo(), bootMat);
    boot.position.set(0, -0.024, 0.062);
    boot.castShadow = castShadows;
    ankle.add(boot);

    const sole = new THREE.Mesh(getBootSoleGeo(), soleMat);
    sole.position.set(0, -0.044, 0.062);
    ankle.add(sole);

    knee.add(ankle);
    hip.add(knee);
    bodyGroup.add(hip);
    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Collect micro-detail meshes (ears, nose, nostrils, eyes, brows, boot studs) for distance-based LOD
  const microDetailMeshes: THREE.Object3D[] = [];
  let detailLevelHigh = true;
  let postActionTimer = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      // Rig-level frustum culling in engine3d handles off-screen skipping safely without close-up pop-out
      obj.frustumCulled = false;
      if (obj.userData.lodMicro) {
        microDetailMeshes.push(obj);
      }
    }
  });

  let isWetFlag = false;
  let lastAppliedWear = 0;
  let lastAppliedSweat = 0;
  const wearCleanColor = new THREE.Color(0xffffff);
  const wearMudColor = new THREE.Color(0xa69473);
  // Smooth cloth & hair secondary-motion physics state (GPU uniforms only, zero CPU vertex loops!)
  let clothSpeedSm = 0;
  let clothSwaySm = 0;
  let clothFlutterSm = 0.15;
  let clothBounceSm = 0;
  let legVelLSm = 0;
  let legVelRSm = 0;
  let prevBodyY = 0;
  let prevLHipX = 0;
  let prevRHipX = 0;

  // Lazy-created travel outfit (team track jacket, sport backpack, over-ear headphones) for pre-match bus arrival
  let travelBuilt = false;
  let travelVisible = false;
  const travelParts: THREE.Object3D[] = [];
  const ensureTravelGear = () => {
    if (travelBuilt) return;
    travelBuilt = true;

    // Team-colored track jacket ("agasalho") matching club primary & secondary palette
    const jacketPrimaryMat = new THREE.MeshStandardMaterial({
      color: primaryHex,
      normalMap: getFabricNormalTexture(),
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.62,
      metalness: 0.06,
    });
    const jacketAccentMat = new THREE.MeshStandardMaterial({
      color: secondaryHex,
      roughness: 0.56,
      metalness: 0.08,
    });
    const zipMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.65,
    });
    const packMainMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      normalMap: getFabricNormalTexture(),
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.74,
      metalness: 0.06,
    });
    const phoneCushionMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.85,
      metalness: 0.02,
    });
    const phoneShellMat = new THREE.MeshStandardMaterial({
      color: colDist > 0.08 ? secondaryHex : '#e2e8f0',
      roughness: 0.34,
      metalness: 0.42,
    });
    disposables.push(
      jacketPrimaryMat,
      jacketAccentMat,
      zipMat,
      packMainMat,
      phoneCushionMat,
      phoneShellMat
    );

    const registerTravel = (obj: THREE.Object3D, targetParent: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh) obj.frustumCulled = false;
      obj.visible = travelVisible;
      travelParts.push(obj);
      targetParent.add(obj);
    };

    // 1. Track Jacket torso shell + stand collar + center zipper + chest band
    const torsoZScale = 1 + (shoulderWidth - 1) * 0.52;
    const jacketTorso = new THREE.Mesh(torso.geometry, jacketPrimaryMat);
    jacketTorso.position.copy(torso.position);
    jacketTorso.scale.set(shoulderWidth * 1.07, 1.03, torsoZScale * 1.08);
    jacketTorso.castShadow = castShadows;
    jacketTorso.receiveShadow = true;
    registerTravel(jacketTorso, bodyGroup);

    const jacketCollarGeo = new THREE.CylinderGeometry(0.088, 0.098, 0.072, 18);
    const jacketCollar = new THREE.Mesh(jacketCollarGeo, jacketAccentMat);
    jacketCollar.position.set(0, 1.545, 0.006);
    jacketCollar.scale.set(shoulderWidth * 1.02, 1, 1);
    registerTravel(jacketCollar, bodyGroup);

    const chestBandGeo = new THREE.CylinderGeometry(0.184, 0.178, 0.052, 20);
    const chestBand = new THREE.Mesh(chestBandGeo, jacketAccentMat);
    chestBand.position.set(0, 1.385, 0.008);
    chestBand.scale.set(shoulderWidth * 1.05, 1, torsoZScale * 0.78);
    registerTravel(chestBand, bodyGroup);

    const zipGeo = new THREE.BoxGeometry(0.014, 0.54, 0.022);
    const zipLine = new THREE.Mesh(zipGeo, zipMat);
    zipLine.position.set(0, 1.27, 0.136);
    registerTravel(zipLine, bodyGroup);

    const hemGeo = new THREE.CylinderGeometry(0.168, 0.172, 0.036, 18);
    const jacketHem = new THREE.Mesh(hemGeo, jacketAccentMat);
    jacketHem.position.set(0, 0.995, 0.005);
    jacketHem.scale.set(shoulderWidth * 1.05, 1, 0.80);
    registerTravel(jacketHem, bodyGroup);

    // Track jacket full sleeves mounted onto articulated arm pivots so arms swing freely
    const jacketUpperGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.258, 14);
    const jacketForeGeo = new THREE.CylinderGeometry(0.050, 0.039, 0.238, 14);
    const jacketElbowGeo = new THREE.SphereGeometry(0.051, 12, 10);
    const jacketArmStripeGeo = new THREE.BoxGeometry(0.016, 0.235, 0.022);
    const jacketCuffGeo = new THREE.CylinderGeometry(0.041, 0.038, 0.028, 14);
    disposables.push(
      jacketCollarGeo,
      chestBandGeo,
      zipGeo,
      hemGeo,
      jacketUpperGeo,
      jacketForeGeo,
      jacketElbowGeo,
      jacketArmStripeGeo,
      jacketCuffGeo
    );

    for (const [armObj, side] of [
      [leftArm, -1] as const,
      [rightArm, 1] as const,
    ]) {
      const shCap = new THREE.Mesh(getShoulderSleeveGeo(), jacketPrimaryMat);
      shCap.rotation.z = side * 0.05;
      shCap.scale.set(1.12, 1.08, 1.12);
      shCap.castShadow = castShadows;
      registerTravel(shCap, armObj.shoulder);

      const upperSl = new THREE.Mesh(jacketUpperGeo, jacketPrimaryMat);
      upperSl.position.y = -0.145;
      upperSl.castShadow = castShadows;
      registerTravel(upperSl, armObj.shoulder);

      const upperStripe = new THREE.Mesh(jacketArmStripeGeo, jacketAccentMat);
      upperStripe.position.set(side * 0.051, -0.138, 0);
      registerTravel(upperStripe, armObj.shoulder);

      const elbCap = new THREE.Mesh(jacketElbowGeo, jacketPrimaryMat);
      registerTravel(elbCap, armObj.elbow);

      const foreSl = new THREE.Mesh(jacketForeGeo, jacketPrimaryMat);
      foreSl.position.y = -0.125;
      foreSl.castShadow = castShadows;
      registerTravel(foreSl, armObj.elbow);

      const cuff = new THREE.Mesh(jacketCuffGeo, jacketAccentMat);
      cuff.position.y = -0.228;
      registerTravel(cuff, armObj.elbow);
    }

    // 2. Contoured Sport Backpack ("mochila") with team-colored front pocket & shoulder straps
    const packGroup = new THREE.Group();
    const packBodyGeo = new THREE.BoxGeometry(0.255, 0.355, 0.135);
    const packPocketGeo = new THREE.BoxGeometry(0.21, 0.165, 0.048);
    const packFlapGeo = new THREE.BoxGeometry(0.235, 0.052, 0.145);
    const packCrestGeo = new THREE.BoxGeometry(0.055, 0.055, 0.012);
    const packStrapGeo = new THREE.BoxGeometry(0.038, 0.34, 0.024);
    const packTopStrapGeo = new THREE.BoxGeometry(0.038, 0.032, 0.165);
    disposables.push(
      packBodyGeo,
      packPocketGeo,
      packFlapGeo,
      packCrestGeo,
      packStrapGeo,
      packTopStrapGeo
    );

    const packBody = new THREE.Mesh(packBodyGeo, packMainMat);
    packBody.position.set(0, 1.275, -0.175);
    packBody.rotation.x = 0.06;
    packBody.castShadow = castShadows;
    packGroup.add(packBody);

    const packPocket = new THREE.Mesh(packPocketGeo, jacketAccentMat);
    packPocket.position.set(0, 1.205, -0.242);
    packPocket.rotation.x = 0.06;
    packGroup.add(packPocket);

    const packFlap = new THREE.Mesh(packFlapGeo, jacketAccentMat);
    packFlap.position.set(0, 1.445, -0.172);
    packFlap.rotation.x = 0.08;
    packGroup.add(packFlap);

    const packCrest = new THREE.Mesh(packCrestGeo, zipMat);
    packCrest.position.set(0, 1.215, -0.268);
    packCrest.rotation.x = 0.06;
    packGroup.add(packCrest);

    for (const sx of [-0.105, 0.105]) {
      const frontStrap = new THREE.Mesh(packStrapGeo, packMainMat);
      frontStrap.position.set(sx * shoulderWidth, 1.32, 0.112);
      frontStrap.rotation.x = -0.12;
      packGroup.add(frontStrap);

      const topStrap = new THREE.Mesh(packTopStrapGeo, packMainMat);
      topStrap.position.set(sx * shoulderWidth, 1.495, 0.02);
      packGroup.add(topStrap);
    }
    registerTravel(packGroup, bodyGroup);

    // 3. Over-Ear Headphones ("fones"): worn over ears or casually around neck (1 in 3 players)
    const earCupGeo = new THREE.CylinderGeometry(0.029, 0.029, 0.022, 16);
    earCupGeo.rotateZ(Math.PI / 2);
    const earPadGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.014, 16);
    earPadGeo.rotateZ(Math.PI / 2);
    const headbandGeo = new THREE.TorusGeometry(0.097, 0.0085, 8, 18, Math.PI);
    disposables.push(earCupGeo, earPadGeo, headbandGeo);

    const phonesAroundNeck = variantIndex % 3 === 2;
    const phonesGroup = new THREE.Group();
    if (phonesAroundNeck) {
      const neckArc = new THREE.Mesh(headbandGeo, phoneCushionMat);
      neckArc.position.set(0, 1.54, 0.018);
      neckArc.rotation.x = Math.PI * 0.44;
      neckArc.rotation.z = Math.PI;
      phonesGroup.add(neckArc);
      for (const sx of [-0.078, 0.078]) {
        const cup = new THREE.Mesh(earCupGeo, phoneShellMat);
        cup.position.set(sx, 1.525, 0.092);
        cup.rotation.y = sx * 4.5;
        cup.rotation.x = 0.35;
        phonesGroup.add(cup);
      }
      registerTravel(phonesGroup, bodyGroup);
    } else {
      const arc = new THREE.Mesh(headbandGeo, phoneCushionMat);
      arc.position.set(0, 0.018, -0.004);
      arc.rotation.x = -0.14;
      phonesGroup.add(arc);
      for (const sx of [-0.096, 0.096]) {
        const pad = new THREE.Mesh(earPadGeo, phoneCushionMat);
        pad.position.set(sx, 0.005, -0.005);
        const shell = new THREE.Mesh(earCupGeo, phoneShellMat);
        shell.position.set(sx + Math.sign(sx) * 0.008, 0.005, -0.005);
        phonesGroup.add(pad, shell);
      }
      registerTravel(phonesGroup, headGroup);
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    setWetness(wet) {
      isWetFlag = wet;
      skinUniforms.uSkinWet.value = wet ? 1.0 : 0.0;
      skinMat.roughness = wet ? 0.34 : 0.56;
      skinMat.envMapIntensity = wet ? 0.78 : 0.42;
      headSkinMat.roughness = wet ? 0.34 : 0.56;
      headSkinMat.envMapIntensity = wet ? 0.78 : 0.42;
      jerseyMat.roughness = wet ? 0.54 : 0.78;
      const sRough = wet ? 0.58 : Math.min(0.95, 0.78 + lastAppliedWear * 0.14);
      shortsMat.roughness = sRough;
      shortsLegMatL.roughness = sRough;
      shortsLegMatR.roughness = sRough;
      sockMat.roughness = wet ? 0.66 : Math.min(0.96, 0.86 + lastAppliedWear * 0.09);
    },
    setSweat(sweat) {
      const s = Math.max(0, Math.min(1, sweat));
      if (Math.abs(s - lastAppliedSweat) < 0.02 && !(s === 0 && lastAppliedSweat !== 0)) return;
      lastAppliedSweat = s;
      skinUniforms.uSkinSweat.value = s;
      jerseyClothUniforms.uJerseySweat.value = s;
    },
    setMatchWear(wear) {
      const w = Math.max(0, Math.min(1, wear));
      if (Math.abs(w - lastAppliedWear) < 0.02 && !(w === 0 && lastAppliedWear !== 0)) return;
      lastAppliedWear = w;
      shortsMat.color.copy(wearCleanColor).lerp(wearMudColor, w * 0.44);
      shortsLegMatL.color.copy(shortsMat.color);
      shortsLegMatR.color.copy(shortsMat.color);
      sockMat.color.copy(wearCleanColor).lerp(wearMudColor, w * 0.56);
      if (!isWetFlag) {
        const sRough = Math.min(0.95, 0.78 + w * 0.14);
        shortsMat.roughness = sRough;
        shortsLegMatL.roughness = sRough;
        shortsLegMatR.roughness = sRough;
        sockMat.roughness = Math.min(0.96, 0.86 + w * 0.09);
      }
    },
    setDetailLevel(high) {
      if (high === detailLevelHigh) return;
      detailLevelHigh = high;
      for (let i = 0; i < microDetailMeshes.length; i++) {
        microDetailMeshes[i].visible = high;
      }
    },
    setTravelGear(active) {
      if (active === travelVisible && (!active || travelBuilt)) return;
      travelVisible = active;
      if (active) {
        ensureTravelGear();
      }
      for (let i = 0; i < travelParts.length; i++) {
        travelParts[i].visible = active;
      }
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
      kickFoot = 1,
      isDribbling = false,
      isSprinting = false,
      isGK: isGkFlag = false,
      isHoldingBall = false,
      dribbleTouch = 0,
      dribbleFoot = 1,
      brakeFactor = 0,
      stunFactor = 0,
      firstTouch = 0,
      skillMove = 0,
      skillDir = 1,
      skillKind = 'STEPOVER_RIGHT',
      tackleProgress = 0,
      standTackleProgress = 0,
      gkParryFactor = 0,
      diveProgress = 0,
      jumpY = 0,
      landFactor = 0,
      isShielding = false,
      shieldSide = 1,
      turnRate = 0,
      fatigueFactor = 0,
      isJockeying = false,
      throwInSwing = 0,
      lateralSpeed = 0,
      celebrating,
      celebrationMotion,
      celebrationTime = 0,
      celebrationSpeed = 1,
      celebrationOffset = 0,
      elapsed,
      lookYaw = 0,
      lookPitch = 0,
      cardProtest = false,
      throwInHold = false,
      isWall = false,
      sidelinePose,
      sidelinePhase = 0,
      introPose,
    }) {
      // Frame-rate-independent per-joint exponential damping + smooth post-action recovery blend
      const activeSnap =
        kickSwing > 0.05 ||
        skillMove > 0.05 ||
        isTackling ||
        standTackleProgress > 0.02 ||
        isDiving ||
        throwInSwing > 0.05;
      if (activeSnap) {
        postActionTimer = 0.24;
      } else if (postActionTimer > 0) {
        postActionTimer = Math.max(0, postActionTimer - dt);
      }
      const snapBlend = activeSnap ? 1 : THREE.MathUtils.clamp(postActionTimer / 0.24, 0, 1);
      const dampK = (lambda: number) => 1 - Math.exp(-lambda * dt);
      const kRoot = dampK(THREE.MathUtils.lerp(14, 20, snapBlend));
      const kTorso = dampK(THREE.MathUtils.lerp(12.5, 19, snapBlend));
      const kLeg = dampK(THREE.MathUtils.lerp(20, 28, snapBlend));
      const kAnkle = dampK(THREE.MathUtils.lerp(26, 34, snapBlend));
      const kArm = dampK(THREE.MathUtils.lerp(16, 22, snapBlend));
      const kHead = dampK(10.5);
      shadow.visible = sidelinePose !== 'BENCH_SIT';

      let targetX = 0;
      let targetY = jumpY;
      let targetRotX = 0;
      let targetRotY = 0;
      let targetRotZ = 0;
      let torsoRotX = 0;
      let torsoRotY = 0;
      let torsoRotZ = 0;
      let pelvisRotY = 0;
      let pelvisRotZ = 0;
      let headRotXOffset = 0;
      let headRotYOffset = 0;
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
      } else if (introPose) {
        if (introPose === 'WALK_WAVE') {
          const s = Math.sin(stridePhase);
          const c = Math.cos(stridePhase);
          const walkW = THREE.MathUtils.clamp(speed / 2.2, 0, 1);
          targetY = Math.abs(s) * 0.042 * walkW;
          targetRotX = 0.04 * walkW;
          torsoRotY = -s * 0.08 * walkW;
          lHipX = s * 0.46 * walkW;
          rHipX = -s * 0.46 * walkW;
          lKneeX = Math.max(0, c * 0.52 + 0.12) * walkW;
          rKneeX = Math.max(0, -c * 0.52 + 0.12) * walkW;
          lShX = -s * 0.36 * walkW;
          lElbX = -0.32;
          lShZ = -0.14;
          const waveMix = Math.max(0, Math.sin(elapsed * 1.45 + variantIndex * 1.1));
          const waveSwing = Math.sin(elapsed * 6.4 + variantIndex) * 0.24;
          rShX = THREE.MathUtils.lerp(s * 0.36 * walkW, -1.78 + waveSwing * 0.3, waveMix);
          rShZ = THREE.MathUtils.lerp(0.14, 0.58 + waveSwing * 0.45, waveMix);
          rElbX = THREE.MathUtils.lerp(-0.32, -0.58 + waveSwing * 0.2, waveMix);
        } else if (introPose === 'ANTHEM_STAND') {
          // Dignified side-by-side pre-match lineup posture (no anthem audio, calm composed stance)
          const breath = Math.sin(elapsed * 2.1 + variantIndex * 0.7);
          const glance = Math.sin(elapsed * 1.15 + variantIndex * 1.3);
          targetY = breath * 0.005;
          targetRotX = -0.025;
          lHipZ = -0.04;
          rHipZ = 0.04;
          lKneeX = 0.04;
          rKneeX = 0.04;
          if (variantIndex % 3 === 0) {
            // Hands clasped proudly behind lower back
            lShX = 0.22;
            rShX = 0.22;
            lShZ = 0.14;
            rShZ = -0.14;
            lElbX = -1.08;
            rElbX = -1.08;
          } else if (variantIndex % 3 === 1) {
            // Hands clasped calmly in front of waist
            lShX = -0.26;
            rShX = -0.26;
            lShZ = 0.18;
            rShZ = -0.18;
            lElbX = -0.78;
            rElbX = -0.78;
          } else {
            // Composed upright stance with arms relaxed at sides
            lShX = 0.06;
            rShX = 0.06;
            lShZ = -0.09;
            rShZ = 0.09;
            lElbX = -0.18;
            rElbX = -0.18;
          }
          headRotXOffset = -0.035 + breath * 0.015;
          headRotYOffset = glance * 0.045;
        } else {
          // HANDSHAKE: supports both stationary reception (HOME) and walking fair-play line (AWAY)
          const s = Math.sin(stridePhase);
          const c = Math.cos(stridePhase);
          const walkW = THREE.MathUtils.clamp(speed / 2.2, 0, 1);
          const nod = Math.sin(elapsed * 5.0 + variantIndex * 0.6);

          targetY = Math.abs(s) * 0.038 * walkW;
          targetRotX = 0.045;
          torsoRotY = walkW > 0.25 ? -0.14 : 0.08;
          lHipX = s * 0.44 * walkW;
          rHipX = -s * 0.44 * walkW;
          lHipZ = -0.04 * (1 - walkW);
          rHipZ = 0.04 * (1 - walkW);
          lKneeX = Math.max(0, c * 0.48 + 0.10) * walkW + 0.04 * (1 - walkW);
          rKneeX = Math.max(0, -c * 0.48 + 0.10) * walkW + 0.04 * (1 - walkW);

          lShX = THREE.MathUtils.lerp(0.08, -s * 0.30, walkW);
          lShZ = -0.12;
          lElbX = -0.28;

          // Reach right hand forward when standing in reception line, or outward-right (+rShZ) when walking past
          rShX = THREE.MathUtils.lerp(-0.92, -0.68, walkW) + nod * 0.12;
          rShZ = THREE.MathUtils.lerp(-0.10, 0.50, walkW);
          rElbX = THREE.MathUtils.lerp(-0.62, -0.42, walkW) + nod * 0.10;

          headRotXOffset = 0.07 * Math.max(0, nod);
          headRotYOffset = walkW > 0.25 ? -0.28 : 0.06 * nod;
        }
      } else if (celebrating) {
        const t = (celebrationTime + celebrationOffset) * celebrationSpeed;
        const m = celebrationMotion ?? 'RUN_ARMS';

        if (!isGK) {
          const wantPointing = m === 'MESSI_SKY' && t >= 0.52;
          const targetL = wantPointing ? getPointingHandGeo(-1) : getHandGeo(-1);
          const targetR = wantPointing ? getPointingHandGeo(1) : getHandGeo(1);
          if (leftArm.handMesh.geometry !== targetL) leftArm.handMesh.geometry = targetL;
          if (rightArm.handMesh.geometry !== targetR) rightArm.handMesh.geometry = targetR;
        }

        if (m === 'SIUU') {
          if (t < 0.65) {
            targetY = Math.abs(Math.sin(t * 10)) * 0.13;
            lShX = -Math.sin(t * 10) * 0.72;
            rShX = Math.sin(t * 10) * 0.72;
            lHipX = Math.sin(t * 10) * 0.65;
            rHipX = -Math.sin(t * 10) * 0.65;
            lKneeX = 0.35;
            rKneeX = 0.35;
          } else if (t < 1.30) {
            const p = (t - 0.65) / 0.65;
            targetY = Math.sin(p * Math.PI) * 1.18;
            targetRotY = THREE.MathUtils.smoothstep(p, 0.12, 0.92) * Math.PI;
            lShX = -2.25;
            rShX = -2.25;
            lShZ = -0.35;
            rShZ = 0.35;
            lKneeX = 0.45;
            rKneeX = 0.45;
          } else {
            targetY = -0.08;
            targetRotY = Math.PI;
            targetRotX = -0.14;
            headRotXOffset = 0.10;
            lShX = 0.52;
            rShX = 0.52;
            lShZ = -1.08;
            rShZ = 1.08;
            lElbX = -0.14;
            rElbX = -0.14;
            lHipX = -0.18;
            rHipX = -0.18;
            lHipZ = -0.18;
            rHipZ = 0.18;
            lKneeX = 0.34;
            rKneeX = 0.34;
          }
        } else if (m === 'PUNCH_AIR') {
          // Neymar signature: sprint + soaring vertical air punch + rhythmic fist pumps!
          if (t < 0.65) {
            targetY = Math.abs(Math.sin(t * 10)) * 0.12;
            targetRotX = 0.14;
            lShX = -Math.sin(t * 10) * 0.72 - 0.25;
            rShX = Math.sin(t * 10) * 0.72 - 0.25;
            lElbX = -1.1;
            rElbX = -1.1;
            lHipX = Math.sin(t * 10) * 0.68;
            rHipX = -Math.sin(t * 10) * 0.68;
            lKneeX = 0.35;
            rKneeX = 0.35;
          } else if (t < 1.45) {
            const p = (t - 0.65) / 0.80;
            targetY = Math.sin(p * Math.PI) * 0.78;
            targetRotX = -0.10;
            torsoRotY = 0.22;
            headRotXOffset = -0.18;
            // Right fist punches straight upward high in the air!
            rShX = -2.92;
            rShZ = 0.16;
            rElbX = -0.16;
            // Left arm tucked back/side dynamically
            lShX = 0.32;
            lShZ = -0.52;
            lElbX = -0.95;
            // Iconic bent knee tuck in mid-air
            rHipX = -0.72;
            rKneeX = 1.24;
            lHipX = 0.18;
            lKneeX = 0.34;
          } else {
            const pump = Math.abs(Math.sin((t - 1.45) * 7.2));
            targetY = pump * 0.14;
            targetRotX = -0.08;
            headRotXOffset = -0.16;
            rShX = -2.76 - pump * 0.24;
            rShZ = 0.18;
            rElbX = -0.22;
            lShX = -0.25;
            lShZ = -0.45;
            lElbX = -0.85;
            lHipX = -0.10;
            rHipX = 0.10;
            lKneeX = 0.16;
            rKneeX = 0.16;
          }
        } else if (m === 'MESSI_SKY') {
          // Messi signature: brief proud jog then stops tall, both index fingers pointing to sky, head tilted up!
          if (t < 0.62) {
            const jog = Math.sin(t * 9);
            targetY = Math.abs(jog) * 0.08;
            lShX = -jog * 0.45 - 0.15;
            rShX = jog * 0.45 - 0.15;
            lElbX = -0.85;
            rElbX = -0.85;
            lHipX = jog * 0.48;
            rHipX = -jog * 0.48;
            lKneeX = 0.24;
            rKneeX = 0.24;
          } else {
            const rise = THREE.MathUtils.smoothstep(t, 0.62, 1.05);
            targetY = Math.sin(t * 2.2) * 0.015;
            targetRotX = -0.12 * rise;
            headRotXOffset = -0.64 * rise;
            lShX = THREE.MathUtils.lerp(-0.35, -2.78, rise);
            rShX = THREE.MathUtils.lerp(-0.35, -2.78, rise);
            lShZ = THREE.MathUtils.lerp(-0.15, -0.26, rise);
            rShZ = THREE.MathUtils.lerp(0.15, 0.26, rise);
            lElbX = THREE.MathUtils.lerp(-0.7, -0.20, rise);
            rElbX = THREE.MathUtils.lerp(-0.7, -0.20, rise);
            lHipX = -0.12 * rise;
            rHipX = 0.12 * rise;
            lHipZ = -0.06 * rise;
            rHipZ = 0.06 * rise;
            lKneeX = 0.12 * rise;
            rKneeX = 0.12 * rise;
          }
        } else if (m === 'KNEE_SLIDE') {
          const entry = THREE.MathUtils.smoothstep(t, 0.0, 0.28);
          targetY = -0.36 * entry;
          targetRotX = -0.28 * entry;
          lHipX = -0.3 * entry;
          rHipX = -0.3 * entry;
          lKneeX = 1.65 * entry;
          rKneeX = 1.65 * entry;
          lShX = (-0.5 + Math.sin(t * 10) * 0.35) * entry;
          rShX = (-0.5 - Math.sin(t * 10) * 0.35) * entry;
          lShZ = -0.55 * entry;
          rShZ = 0.55 * entry;
          lElbX = -1.1 * entry;
          rElbX = -1.1 * entry;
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
          // Lift pivot above turf so horizontal body slides cleanly ON TOP of the grass!
          targetY = 0.16;
          targetRotX = 1.32;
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
            targetY = -0.16;
            lKneeX = 0.7;
            rKneeX = 0.7;
          } else {
            const p = (phase - 0.3) / 1.1;
            // Compensate feet-pivot rotation so head stays well above the pitch mid-flip!
            const rot = -p * Math.PI * 2;
            const flipLift = (1 - Math.cos(rot)) * 0.55;
            targetY = 0.12 + Math.sin(p * Math.PI) * 0.78 + flipLift;
            targetRotX = rot;
            lKneeX = 1.2;
            rKneeX = 1.2;
            lShX = -2.4;
            rShX = -2.4;
          }
        } else if (m === 'CAPOEIRA') {
          const entry = THREE.MathUtils.smoothstep(t, 0.0, 0.26);
          targetY = Math.abs(Math.sin(t * 7)) * 0.32 * entry;
          targetRotY = (t * 4.2) % (Math.PI * 2);
          lHipX = -Math.abs(Math.sin(t * 6)) * 1.15 * entry;
          rHipX = Math.sin(t * 6) * 0.4 * entry;
          lShZ = -1.0 * entry;
          rShZ = 1.0 * entry;
          lShX = -0.5 * entry;
          rShX = -0.5 * entry;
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
          const entry = THREE.MathUtils.smoothstep(t, 0.0, 0.32);
          targetY = -0.34 * entry;
          targetRotX = -0.2 * entry;
          lKneeX = 1.65 * entry;
          rKneeX = 1.65 * entry;
          lShX = -1.65 * entry;
          rShX = -1.65 * entry;
          lShZ = 0.2 * entry;
          rShZ = -0.2 * entry;
          lElbX = -0.7 * entry;
          rElbX = -0.7 * entry;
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
        const dp = diveProgress > 0 ? THREE.MathUtils.clamp(diveProgress, 0, 1) : 0.45;
        // Multi-phase dive arc: explosive launch -> peak extension -> turf slide -> roll/rise recovery
        const launch = THREE.MathUtils.smoothstep(dp, 0.0, 0.2);
        const dropBack = 1 - THREE.MathUtils.smoothstep(dp, 0.68, 1.0);
        const arc = Math.sin(THREE.MathUtils.clamp(dp / 0.85, 0, 1) * Math.PI);
        const rollRise = THREE.MathUtils.smoothstep(dp, 0.72, 1.0);

        targetY = 0.08 + arc * (0.42 + h * 0.56) * (1 - rollRise * 0.65);
        targetRotZ = diveDir * (1.26 + h * 0.18) * launch * dropBack;
        targetRotX = 0.16 * launch + rollRise * 0.35;
        torsoRotZ = diveDir * 0.14 * launch * dropBack;
        torsoRotY = -diveDir * 0.2 * launch * dropBack;
        // Full athletic extension toward top or low corner
        lShX = THREE.MathUtils.lerp(-0.9, -2.62 - h * 0.18, launch * dropBack);
        rShX = THREE.MathUtils.lerp(-0.9, -2.62 - h * 0.18, launch * dropBack);
        lShZ = -0.22 - (diveDir < 0 ? 0.16 : 0) * dropBack;
        rShZ = 0.22 + (diveDir > 0 ? 0.16 : 0) * dropBack;
        lElbX = THREE.MathUtils.lerp(-0.85, -0.06, launch * dropBack);
        rElbX = THREE.MathUtils.lerp(-0.85, -0.06, launch * dropBack);
        // Leading leg stretches, trail leg bends naturally for power off the turf
        if (diveDir > 0) {
          lHipX = 0.16 * dropBack - rollRise * 0.55;
          lKneeX = 0.08 + rollRise * 0.9;
          lHipZ = -0.12 * dropBack;
          rHipX = -0.34 * dropBack - rollRise * 0.45;
          rKneeX = 0.56 + rollRise * 0.5;
          rHipZ = 0.2 * dropBack;
        } else {
          rHipX = 0.16 * dropBack - rollRise * 0.55;
          rKneeX = 0.08 + rollRise * 0.9;
          rHipZ = 0.12 * dropBack;
          lHipX = -0.34 * dropBack - rollRise * 0.45;
          lKneeX = 0.56 + rollRise * 0.5;
          lHipZ = -0.2 * dropBack;
        }
        lAnkX = 0.38 * dropBack;
        rAnkX = 0.38 * dropBack;
      } else if (isTackling) {
        const tp = tackleProgress > 0 ? THREE.MathUtils.clamp(tackleProgress, 0, 1) : 0.42;
        const tSide = kickFoot < 0 ? -1 : 1;
        // Multi-phase slide tackle mirrored by leading foot (kickFoot): drop lunge -> extended slide -> push-up recovery
        const dropIn = THREE.MathUtils.smoothstep(tp, 0.0, 0.22);
        const riseOut = THREE.MathUtils.smoothstep(tp, 0.72, 1.0);
        const slideHold = dropIn * (1 - riseOut);
        targetY = -0.48 * slideHold - 0.18 * riseOut * (1 - riseOut) * 2;
        targetRotX = -1.16 * slideHold + 0.35 * riseOut * (1 - riseOut);
        targetRotZ = tSide * 0.16 * slideHold;
        const tuckHipX = -0.35 * slideHold - 0.55 * riseOut;
        const tuckKneeX = 1.15 * slideHold + 0.75 * riseOut;
        const extHipX = -0.05 * slideHold - 0.25 * (1 - slideHold);
        const extKneeX = 0.12 * slideHold + 0.35 * riseOut;
        const extAnkX = 0.44 * slideHold;
        if (tSide > 0) {
          lHipX = tuckHipX;
          lKneeX = tuckKneeX;
          rHipX = extHipX;
          rKneeX = extKneeX;
          rAnkX = extAnkX;
          lShX = 0.55 * slideHold - 0.6 * riseOut;
          rShX = -0.45 * slideHold - 0.2 * riseOut;
        } else {
          rHipX = tuckHipX;
          rKneeX = tuckKneeX;
          lHipX = extHipX;
          lKneeX = extKneeX;
          lAnkX = extAnkX;
          rShX = 0.55 * slideHold - 0.6 * riseOut;
          lShX = -0.45 * slideHold - 0.2 * riseOut;
        }
        lShZ = -0.45 * slideHold - 0.18 * riseOut;
        rShZ = 0.45 * slideHold + 0.18 * riseOut;
        lElbX = -0.55;
        rElbX = -0.45;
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
      } else if (throwInHold || throwInSwing > 0.02) {
        const breathe = Math.sin(elapsed * 2.4) * 0.04;
        if (throwInSwing > 0.02) {
          const sp = 1 - throwInSwing; // 0 cock back -> 1 forward release
          const cock = Math.sin(THREE.MathUtils.clamp(sp / 0.35, 0, 1) * Math.PI * 0.5) * (1 - THREE.MathUtils.smoothstep(sp, 0.35, 0.65));
          const whip = THREE.MathUtils.smoothstep(sp, 0.25, 0.72) * (1 - THREE.MathUtils.smoothstep(sp, 0.85, 1.0));
          targetY = Math.sin(sp * Math.PI) * 0.04;
          targetRotX = -0.26 * cock + 0.34 * whip;
          lShX = THREE.MathUtils.lerp(-2.78, -1.32, whip);
          rShX = THREE.MathUtils.lerp(-2.78, -1.32, whip);
          lShZ = 0.18 - whip * 0.08;
          rShZ = -0.18 + whip * 0.08;
          lElbX = THREE.MathUtils.lerp(-1.25, -0.12, whip);
          rElbX = THREE.MathUtils.lerp(-1.25, -0.12, whip);
          lHipX = -0.22 - whip * 0.14;
          rHipX = 0.24 + whip * 0.16;
          lKneeX = 0.2;
          rKneeX = 0.1;
        } else {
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
        }
      } else if (isWall) {
        // Free-kick defensive wall: compact crossed-arm protection + tucked mid-air jump shield
        const sway = Math.sin(elapsed * 3.1 + variantIndex) * 0.018;
        const airborne = THREE.MathUtils.smoothstep(jumpY, 0.04, 0.35);
        targetY = jumpY - (1 - airborne) * 0.028;
        targetRotX = 0.05 + airborne * 0.04;
        targetRotZ = sway * (1 - airborne);
        torsoRotX = 0.06;
        lHipZ = -0.05 * (1 - airborne);
        rHipZ = 0.05 * (1 - airborne);
        lHipX = -0.14 * airborne;
        rHipX = -0.14 * airborne;
        lKneeX = 0.16 + airborne * 0.28;
        rKneeX = 0.16 + airborne * 0.28;
        lAnkX = 0.22 * airborne;
        rAnkX = 0.22 * airborne;
        lShX = THREE.MathUtils.lerp(-0.58, -1.16, airborne);
        rShX = THREE.MathUtils.lerp(-0.62, -1.16, airborne);
        lShZ = 0.30;
        rShZ = -0.30;
        lShY = THREE.MathUtils.lerp(0.42, 0.34, airborne);
        rShY = THREE.MathUtils.lerp(-0.42, -0.34, airborne);
        lElbX = THREE.MathUtils.lerp(-1.32, -1.48, airborne);
        rElbX = THREE.MathUtils.lerp(-1.32, -1.48, airborne);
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
          // Realistic athletic dribbling crouch using unified stridePhase (no abrupt phase jump on ball pickup!)
          const ds = s;
          const dc = c;
          const dDriveL = lDrive;
          const dDriveR = rDrive;
          const dRecovL = lRecov;
          const dRecovR = rRecov;
          const sway = Math.sin(stridePhase * 0.5);

          const bankTilt = THREE.MathUtils.clamp(turnRate * (0.042 + mf * 0.048), -0.22, 0.22);
          targetY += -0.055 - sprintBoost * 0.018 + Math.abs(Math.sin(stridePhase * 2)) * 0.032 * mf;
          targetX = sway * 0.045 * mf;
          targetRotX = 0.19 + mf * 0.13 + sprintBoost * 0.07;
          targetRotZ = sway * 0.055 * mf + THREE.MathUtils.clamp(lateralSpeed * -0.032, -0.16, 0.16) + bankTilt;
          pelvisRotY = ds * 0.16 * mf;
          pelvisRotZ = -sway * 0.06 * mf - bankTilt * 0.32;
          torsoRotY = -ds * 0.22 * mf;
          torsoRotZ = -sway * 0.03 * mf + bankTilt * 0.48;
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

          // Athletic ball-shielding stance when tightly pressed while holding possession
          if (isShielding) {
            const shSide = shieldSide < 0 ? -1 : 1;
            targetY -= 0.055;
            targetRotX += 0.12;
            torsoRotY += shSide * 0.26;
            lKneeX += 0.28;
            rKneeX += 0.28;
            lHipZ = -0.14;
            rHipZ = 0.14;
            if (shSide > 0) {
              rShZ = 0.86;
              rShX = -0.44;
              rElbX = -0.82;
              lShZ = -0.34;
              lElbX = -0.92;
            } else {
              lShZ = -0.86;
              lShX = -0.44;
              lElbX = -0.82;
              rShZ = 0.34;
              rElbX = -0.92;
            }
          }

          // Alternating left/right inside/instep push-touch flick synced with the ball's "biquinho" tap
          if (dribbleTouch > 0.02) {
            const touchPhase = Math.sin(dribbleTouch * Math.PI);
            if (dribbleFoot < 0) {
              lHipX = THREE.MathUtils.lerp(lHipX, -0.52 - sprintBoost * 0.22, touchPhase * 0.85);
              lKneeX = THREE.MathUtils.lerp(lKneeX, 0.36, touchPhase * 0.75);
              lAnkX = THREE.MathUtils.lerp(lAnkX, 0.32, touchPhase * 0.9);
              lAnkY = 0.32 * touchPhase;
              torsoRotY += 0.1 * touchPhase;
            } else {
              rHipX = THREE.MathUtils.lerp(rHipX, -0.52 - sprintBoost * 0.22, touchPhase * 0.85);
              rKneeX = THREE.MathUtils.lerp(rKneeX, 0.36, touchPhase * 0.75);
              rAnkX = THREE.MathUtils.lerp(rAnkX, 0.32, touchPhase * 0.9);
              rAnkY = -0.32 * touchPhase;
              torsoRotY -= 0.1 * touchPhase;
            }
            targetRotX += 0.05 * touchPhase;
          }
        } else {
          // Full realistic biomechanical running & sprinting cycle
          const stridePower = 0.08 + mf * (0.88 + sprintBoost * 0.22);
          const doubleBounce = Math.abs(Math.sin(stridePhase));
          const idleSway = (1 - mf) * Math.sin(elapsed * 1.4) * 0.014;
          const bankTilt = THREE.MathUtils.clamp(turnRate * (0.036 + mf * 0.055), -0.24, 0.24);
          const dribbleIdleW = isDribbling ? 1 - THREE.MathUtils.smoothstep(mf, 0.02, 0.14) : 0;

          targetY +=
            doubleBounce * mf * (0.095 + sprintBoost * 0.045) -
            (1 - doubleBounce) * mf * 0.02 +
            (1 - mf) * breathe * 0.014 -
            dribbleIdleW * 0.045;
          targetX = idleSway + s * mf * 0.022;
          targetRotX = mf * (0.16 + sprintBoost * 0.16) + dribbleIdleW * 0.12;
          targetRotZ = s * mf * (0.028 + sprintBoost * 0.022) + THREE.MathUtils.clamp(lateralSpeed * -0.028, -0.14, 0.14) + bankTilt;
          if (dribbleIdleW > 0.01) {
            headRotXOffset += 0.14 * dribbleIdleW;
          }

          // Authentic hip-shoulder counter-rotation (pelvis twists opposite to torso!)
          pelvisRotY = s * mf * (0.16 + sprintBoost * 0.08);
          pelvisRotZ = -s * mf * 0.055 - bankTilt * 0.28;
          torsoRotY = -s * mf * (0.22 + sprintBoost * 0.14);
          torsoRotX = mf * 0.05;
          torsoRotZ = -s * mf * 0.03 + bankTilt * 0.44;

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
          lShX = (lDrive * 0.85 - lBack * 0.92) * armSwing - mf * 0.12 - dribbleIdleW * 0.20;
          rShX = (rDrive * 0.85 - rBack * 0.92) * armSwing - mf * 0.12 - dribbleIdleW * 0.20;
          lElbX = -(0.22 + mf * (0.98 + sprintBoost * 0.38)) - dribbleIdleW * 0.48;
          rElbX = -(0.22 + mf * (0.98 + sprintBoost * 0.38)) - dribbleIdleW * 0.48;
          lShZ = -0.09 - mf * (0.09 + sprintBoost * 0.04) - dribbleIdleW * 0.18;
          rShZ = 0.09 + mf * (0.09 + sprintBoost * 0.04) + dribbleIdleW * 0.18;
          // Arms pull slightly inward as they swing up in front of chest
          lShY = -lDrive * mf * 0.24;
          rShY = rDrive * mf * 0.24;
          if (dribbleIdleW > 0.01) {
            lKneeX += 0.22 * dribbleIdleW;
            rKneeX += 0.20 * dribbleIdleW;
            lHipX -= 0.12 * dribbleIdleW;
            rHipX -= 0.10 * dribbleIdleW;
          }

          // Smoothly blend goalkeeper ready-crouch <-> lateral shuffle <-> sprint
          if (isGkFlag) {
            const gkReadyW = 1 - THREE.MathUtils.smoothstep(mf, 0.30, 0.72);
            if (gkReadyW > 0.01) {
              const latAmt = Math.min(1, Math.abs(lateralSpeed) / 3.8);
              const sway = Math.sin(elapsed * 2.8) * 0.024;
              const shuffleStep = Math.sin(elapsed * 10.5 + stridePhase * 0.5) * latAmt;
              const sidestep = s * mf * 0.52 + shuffleStep * 0.28;
              targetY = THREE.MathUtils.lerp(targetY, -0.1 + jumpY + Math.abs(sidestep) * 0.045, gkReadyW);
              targetX = THREE.MathUtils.lerp(targetX, sway * (1 - mf), gkReadyW);
              targetRotX = THREE.MathUtils.lerp(targetRotX, 0.23, gkReadyW);
              targetRotZ = THREE.MathUtils.lerp(targetRotZ, sway * 0.4 + THREE.MathUtils.clamp(lateralSpeed * -0.036, -0.14, 0.14), gkReadyW);
              lHipX = THREE.MathUtils.lerp(lHipX, -0.36 + sidestep * 0.35, gkReadyW);
              rHipX = THREE.MathUtils.lerp(rHipX, -0.36 - sidestep * 0.35, gkReadyW);
              lHipZ = THREE.MathUtils.lerp(lHipZ, -0.18 - Math.max(0, -shuffleStep) * 0.16, gkReadyW);
              rHipZ = THREE.MathUtils.lerp(rHipZ, 0.18 + Math.max(0, shuffleStep) * 0.16, gkReadyW);
              lKneeX = THREE.MathUtils.lerp(lKneeX, 0.60 + Math.abs(shuffleStep) * 0.28 + Math.max(0, c * mf * 0.24), gkReadyW);
              rKneeX = THREE.MathUtils.lerp(rKneeX, 0.60 + Math.abs(shuffleStep) * 0.28 + Math.max(0, -c * mf * 0.24), gkReadyW);
              lAnkX = THREE.MathUtils.lerp(lAnkX, -0.18, gkReadyW);
              rAnkX = THREE.MathUtils.lerp(rAnkX, -0.18, gkReadyW);
              lShX = THREE.MathUtils.lerp(lShX, -0.78 + breathe * 0.04, gkReadyW);
              rShX = THREE.MathUtils.lerp(rShX, -0.78 - breathe * 0.04, gkReadyW);
              lShZ = THREE.MathUtils.lerp(lShZ, -0.48, gkReadyW);
              rShZ = THREE.MathUtils.lerp(rShZ, 0.48, gkReadyW);
              lShY = THREE.MathUtils.lerp(lShY, 0.22, gkReadyW);
              rShY = THREE.MathUtils.lerp(rShY, -0.22, gkReadyW);
              lElbX = THREE.MathUtils.lerp(lElbX, -0.94, gkReadyW);
              rElbX = THREE.MathUtils.lerp(rElbX, -0.94, gkReadyW);
            }
          }

          // Defensive jockey / side-shuffle stance when marking near the ball carrier
          if (isJockeying && !isGkFlag) {
            const jw = 0.72;
            const shuffle = Math.sin(elapsed * 8.5 + stridePhase * 0.35);
            targetY = THREE.MathUtils.lerp(targetY, -0.095 + jumpY + Math.abs(shuffle) * 0.03, jw);
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.26, jw);
            targetRotZ = THREE.MathUtils.lerp(targetRotZ, THREE.MathUtils.clamp(lateralSpeed * -0.04, -0.15, 0.15), jw);
            lHipX = THREE.MathUtils.lerp(lHipX, -0.38 + shuffle * 0.14, jw);
            rHipX = THREE.MathUtils.lerp(rHipX, -0.38 - shuffle * 0.14, jw);
            lHipZ = THREE.MathUtils.lerp(lHipZ, -0.16, jw);
            rHipZ = THREE.MathUtils.lerp(rHipZ, 0.16, jw);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.56, jw);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.56, jw);
            lShX = THREE.MathUtils.lerp(lShX, -0.52, jw);
            rShX = THREE.MathUtils.lerp(rShX, -0.52, jw);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.56, jw);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.56, jw);
            lElbX = THREE.MathUtils.lerp(lElbX, -0.95, jw);
            rElbX = THREE.MathUtils.lerp(rElbX, -0.95, jw);
          }

          // Visible low-stamina fatigue posture (heavy breathing + slight shoulder slump when jogging/idle)
          if (fatigueFactor > 0.05 && mf < 0.62 && !isShielding) {
            const ff = THREE.MathUtils.clamp(fatigueFactor, 0, 1) * (1 - mf * 0.65);
            const pant = Math.sin(elapsed * 4.8);
            torsoRotX += (0.09 + pant * 0.04) * ff;
            headRotXOffset += (0.16 + pant * 0.03) * ff;
            lElbX = THREE.MathUtils.lerp(lElbX, -0.45, ff * 0.45);
            rElbX = THREE.MathUtils.lerp(rElbX, -0.45, ff * 0.45);
          }
        }

        // Landing shock-absorption crouch after headers or aerial leaps
        if (landFactor > 0.02) {
          const lf = Math.sin(THREE.MathUtils.clamp(landFactor, 0, 1) * Math.PI);
          targetY -= 0.13 * lf;
          targetRotX += 0.15 * lf;
          lHipX = THREE.MathUtils.lerp(lHipX, -0.34, lf * 0.72);
          rHipX = THREE.MathUtils.lerp(rHipX, -0.34, lf * 0.72);
          lKneeX = THREE.MathUtils.lerp(lKneeX, 0.66, lf * 0.78);
          rKneeX = THREE.MathUtils.lerp(rKneeX, 0.66, lf * 0.78);
          lShZ = THREE.MathUtils.lerp(lShZ, -0.68, lf * 0.65);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.68, lf * 0.65);
        }

        // Plant-foot braking / sharp cut lean-back overlay
        if (brakeFactor > 0.02) {
          const bf = THREE.MathUtils.clamp(brakeFactor, 0, 1);
          targetY -= 0.08 * bf;
          targetRotX = THREE.MathUtils.lerp(targetRotX, -0.22, bf * 0.85);
          targetRotZ = THREE.MathUtils.lerp(targetRotZ, THREE.MathUtils.clamp(lateralSpeed * -0.05, -0.22, 0.22), bf * 0.6);
          lHipX = THREE.MathUtils.lerp(lHipX, -0.44, bf * 0.7);
          rHipX = THREE.MathUtils.lerp(rHipX, 0.34, bf * 0.7);
          lKneeX = THREE.MathUtils.lerp(lKneeX, 0.62, bf * 0.8);
          rKneeX = THREE.MathUtils.lerp(rKneeX, 0.42, bf * 0.7);
          lShZ = THREE.MathUtils.lerp(lShZ, -0.62, bf * 0.8);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.62, bf * 0.8);
          lElbX = THREE.MathUtils.lerp(lElbX, -0.82, bf * 0.7);
          rElbX = THREE.MathUtils.lerp(rElbX, -0.82, bf * 0.7);
        }

        // Cushioned first-touch reception overlay
        if (firstTouch > 0.02) {
          const ft = Math.sin(THREE.MathUtils.clamp(firstTouch, 0, 1) * Math.PI);
          const fSign = dribbleFoot < 0 ? -1 : 1;
          targetY -= 0.04 * ft;
          targetRotX += 0.08 * ft;
          if (fSign < 0) {
            lHipX = THREE.MathUtils.lerp(lHipX, -0.48, ft * 0.75);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.68, ft * 0.75);
            lAnkY = 0.42 * ft;
          } else {
            rHipX = THREE.MathUtils.lerp(rHipX, -0.48, ft * 0.75);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.68, ft * 0.75);
            rAnkY = -0.42 * ft;
          }
          lShZ = THREE.MathUtils.lerp(lShZ, -0.48, ft * 0.55);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.48, ft * 0.55);
        }

        // 4 Distinct Directional Skill Move Animations (merged with Acelerar!)
        if (skillMove > 0.02) {
          const sm = THREE.MathUtils.clamp(skillMove, 0, 1);
          const p = 1 - sm;
          const wave = Math.sin(p * Math.PI);
          const cutS = Math.sin(p * Math.PI * 2);

          if (skillKind === 'RAINBOW') {
            // Carretilha / Lambreta (3 stages):
            // 1) Drop & pinch ball between ankles -> 2) Duck torso forward + snap heel high up behind back + hop -> 3) Sprint landing
            const tPinch = THREE.MathUtils.smoothstep(p, 0.0, 0.20) * (1 - THREE.MathUtils.smoothstep(p, 0.34, 0.56));
            const tRoll = THREE.MathUtils.smoothstep(p, 0.14, 0.42) * (1 - THREE.MathUtils.smoothstep(p, 0.60, 0.88));
            const tFlick = THREE.MathUtils.smoothstep(p, 0.26, 0.46) * (1 - THREE.MathUtils.smoothstep(p, 0.62, 0.94));
            const tHop = Math.sin(THREE.MathUtils.clamp((p - 0.24) / 0.54, 0, 1) * Math.PI);
            const activeW = THREE.MathUtils.smoothstep(p, 0.0, 0.12) * (1 - THREE.MathUtils.smoothstep(p, 0.82, 1.0));

            targetY = Math.max(-0.14, targetY - 0.10 * tPinch + 0.26 * tHop);
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.18 * tPinch + 0.54 * tFlick, activeW);
            torsoRotX = THREE.MathUtils.lerp(torsoRotX, 0.12 * tPinch + 0.32 * tFlick, activeW);
            const rbSign = kickFoot < 0 ? -1 : 1;
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, (-0.22 * tFlick + 0.14 * tPinch) * rbSign, activeW);
            pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, 0.18 * tFlick * rbSign, activeW);
            headRotXOffset += 0.26 * tFlick;

            const plantHipX = -0.34 * tPinch - 0.56 * tFlick;
            const plantKneeX = 0.52 * tPinch + 0.38 * tHop;
            const plantAnkX = 0.48 * tFlick;
            const flickHipX = 0.30 * tPinch + 1.24 * tFlick + 0.35 * tRoll;
            const flickKneeX = 0.78 * tPinch + 1.98 * tFlick + 0.45 * tRoll;
            const flickAnkX = 0.34 * tPinch - 0.62 * tFlick;
            if (rbSign > 0) {
              lHipX = THREE.MathUtils.lerp(lHipX, plantHipX, activeW);
              lHipZ = THREE.MathUtils.lerp(lHipZ, -0.08 * tPinch, activeW);
              lKneeX = THREE.MathUtils.lerp(lKneeX, plantKneeX, activeW);
              lAnkY = THREE.MathUtils.lerp(lAnkY, -0.45 * tPinch, activeW);
              lAnkX = THREE.MathUtils.lerp(lAnkX, plantAnkX, activeW);
              rHipX = THREE.MathUtils.lerp(rHipX, flickHipX, Math.min(1, activeW * 1.35));
              rHipZ = THREE.MathUtils.lerp(rHipZ, -0.10 * tPinch, activeW);
              rKneeX = THREE.MathUtils.lerp(rKneeX, flickKneeX, Math.min(1, activeW * 1.35));
              rAnkY = THREE.MathUtils.lerp(rAnkY, 0.36 * tPinch, activeW);
              rAnkX = THREE.MathUtils.lerp(rAnkX, flickAnkX, activeW);
            } else {
              rHipX = THREE.MathUtils.lerp(rHipX, plantHipX, activeW);
              rHipZ = THREE.MathUtils.lerp(rHipZ, 0.08 * tPinch, activeW);
              rKneeX = THREE.MathUtils.lerp(rKneeX, plantKneeX, activeW);
              rAnkY = THREE.MathUtils.lerp(rAnkY, 0.45 * tPinch, activeW);
              rAnkX = THREE.MathUtils.lerp(rAnkX, plantAnkX, activeW);
              lHipX = THREE.MathUtils.lerp(lHipX, flickHipX, Math.min(1, activeW * 1.35));
              lHipZ = THREE.MathUtils.lerp(lHipZ, 0.10 * tPinch, activeW);
              lKneeX = THREE.MathUtils.lerp(lKneeX, flickKneeX, Math.min(1, activeW * 1.35));
              lAnkY = THREE.MathUtils.lerp(lAnkY, -0.36 * tPinch, activeW);
              lAnkX = THREE.MathUtils.lerp(lAnkX, flickAnkX, activeW);
            }

            // Arms flare wide & slightly forward for balance while ducking under the ball
            lShX = THREE.MathUtils.lerp(lShX, -0.35 * tPinch - 0.85 * tFlick, activeW);
            rShX = THREE.MathUtils.lerp(rShX, -0.35 * tPinch - 0.85 * tFlick, activeW);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.48 * tPinch - 1.08 * tFlick, activeW);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.48 * tPinch + 1.08 * tFlick, activeW);
            lElbX = THREE.MathUtils.lerp(lElbX, -0.68, activeW);
            rElbX = THREE.MathUtils.lerp(rElbX, -0.68, activeW);
          } else if (skillKind === 'PULLBACK') {
            // Puxada / Corte seco (Cruyff turn): reach sole back, drag ball, whip torso around!
            const reach = Math.sin(THREE.MathUtils.clamp(p / 0.52, 0, 1) * Math.PI);
            const twist = THREE.MathUtils.smoothstep(p, 0.18, 0.68) * (1 - THREE.MathUtils.smoothstep(p, 0.78, 1.0));
            targetY -= 0.085 * wave;
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.24 * wave, 0.8);
            targetRotY = THREE.MathUtils.lerp(targetRotY, skillDir * 0.62 * twist, 0.85);
            targetRotZ = THREE.MathUtils.lerp(targetRotZ, -skillDir * 0.22 * wave, 0.8);
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, skillDir * 0.68 * twist, 0.88);
            pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, -skillDir * 0.34 * reach, 0.82);
            // Dragging foot sweeps behind body with toe angled down
            rHipX = THREE.MathUtils.lerp(rHipX, -0.58 * reach + 0.78 * twist, Math.min(1, wave * 1.2));
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.64 * reach + 0.92 * twist, Math.min(1, wave * 1.2));
            rAnkX = THREE.MathUtils.lerp(rAnkX, 0.58 * twist, wave);
            lHipX = THREE.MathUtils.lerp(lHipX, -0.32 * wave, 0.75);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.48 * wave, 0.75);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.78, wave * 0.85);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.78, wave * 0.85);
            lShX = THREE.MathUtils.lerp(lShX, -0.68 * twist, wave * 0.8);
            rShX = THREE.MathUtils.lerp(rShX, 0.42 * twist, wave * 0.8);
          } else {
            // STEPOVER_LEFT / STEPOVER_RIGHT (Pedalada): sharp shoulder drop + outside-in circular leg sweep
            const sSign = skillKind === 'STEPOVER_LEFT' ? -1 : 1;
            const sweepPhase = THREE.MathUtils.clamp(p / 0.72, 0, 1);
            const legLift = Math.sin(sweepPhase * Math.PI);
            const legArc = Math.sin(sweepPhase * Math.PI * 2);
            targetY -= 0.08 * wave;
            targetRotZ = THREE.MathUtils.lerp(targetRotZ, sSign * 0.32 * wave, 0.9);
            targetRotX = THREE.MathUtils.lerp(targetRotX, 0.30, wave * 0.75);
            torsoRotY = THREE.MathUtils.lerp(torsoRotY, -sSign * 0.58 * wave, 0.88);
            pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, sSign * 0.34 * wave, 0.82);
            if (sSign > 0) {
              // Step over with left leg sweeping right, then burst right
              lHipX = THREE.MathUtils.lerp(lHipX, -0.78 * legLift, 0.88);
              lHipZ = THREE.MathUtils.lerp(lHipZ, -0.44 * legArc, 0.92);
              lKneeX = THREE.MathUtils.lerp(lKneeX, 0.88 * legLift, 0.82);
              rHipX = THREE.MathUtils.lerp(rHipX, -0.22 * wave, 0.7);
              rKneeX = THREE.MathUtils.lerp(rKneeX, 0.45 * wave, 0.7);
            } else {
              // Step over with right leg sweeping left, then burst left
              rHipX = THREE.MathUtils.lerp(rHipX, -0.78 * legLift, 0.88);
              rHipZ = THREE.MathUtils.lerp(rHipZ, 0.44 * legArc, 0.92);
              rKneeX = THREE.MathUtils.lerp(rKneeX, 0.88 * legLift, 0.82);
              lHipX = THREE.MathUtils.lerp(lHipX, -0.22 * wave, 0.7);
              lKneeX = THREE.MathUtils.lerp(lKneeX, 0.45 * wave, 0.7);
            }
            lShZ = THREE.MathUtils.lerp(lShZ, -0.66 - (sSign < 0 ? 0.22 * cutS : 0), wave * 0.8);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.66 + (sSign > 0 ? 0.22 * cutS : 0), wave * 0.8);
            lElbX = THREE.MathUtils.lerp(lElbX, -0.72, wave * 0.7);
            rElbX = THREE.MathUtils.lerp(rElbX, -0.72, wave * 0.7);
          }
        }

        // Dynamic multi-phase kicking & aerial animations (supports LEFT & RIGHT foot!)
        if (kickSwing > 0.015) {
          const p = 1 - kickSwing; // 0.0 start -> 1.0 finish
          const isHeader = kickKind === 'HEADER';
          const isVolley = kickKind === 'VOLLEY';
          const isGkPunt = kickKind === 'GK_PUNT';
          const isGkKick = kickKind === 'GK_KICK';
          const isPass = kickKind === 'PASS';
          const isChip = kickKind === 'CHIP';
          const f = kickFoot < 0 ? -1 : 1; // 1 = right leg kicks, -1 = left leg kicks

          // Smooth curves for wind-up -> whip strike -> follow-through
          const windup = Math.sin(THREE.MathUtils.clamp(p / 0.32, 0, 1) * Math.PI);
          const strike = THREE.MathUtils.smoothstep(p, 0.16, 0.52);
          const followDecay = 1 - THREE.MathUtils.smoothstep(p, 0.68, 1.0);
          const blend = Math.sin(THREE.MathUtils.clamp(p, 0, 1) * Math.PI);
          const powerW = isVolley ? 1.2 : isGkKick ? 1.24 : isGkPunt ? 1.12 : isChip ? 0.78 : isPass ? 0.68 : 1.0;

          if (isHeader) {
            // Explosive jumping header: arch spine back -> snap forehead down through ball
            const archBack = Math.sin(THREE.MathUtils.clamp(p / 0.32, 0, 1) * Math.PI);
            const snapFwd = THREE.MathUtils.smoothstep(p, 0.18, 0.54) * followDecay;
            targetRotX = THREE.MathUtils.lerp(targetRotX, -0.34 * archBack + 0.44 * snapFwd, Math.min(1, blend * 1.4));
            torsoRotX = THREE.MathUtils.lerp(torsoRotX, -0.22 * archBack + 0.32 * snapFwd, Math.min(1, blend * 1.4));
            headRotXOffset = -0.28 * archBack + 0.46 * snapFwd;
            lHipX = THREE.MathUtils.lerp(lHipX, 0.36 * archBack - 0.18 * snapFwd, blend);
            rHipX = THREE.MathUtils.lerp(rHipX, 0.36 * archBack - 0.18 * snapFwd, blend);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.68 * archBack + 0.25 * snapFwd, blend);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.68 * archBack + 0.25 * snapFwd, blend);
            lShX = THREE.MathUtils.lerp(lShX, -0.55 * archBack + 0.45 * snapFwd, blend);
            rShX = THREE.MathUtils.lerp(rShX, -0.55 * archBack + 0.45 * snapFwd, blend);
            lShZ = THREE.MathUtils.lerp(lShZ, -0.95, blend);
            rShZ = THREE.MathUtils.lerp(rShZ, 0.95, blend);
            lElbX = THREE.MathUtils.lerp(lElbX, -0.75, blend);
            rElbX = THREE.MathUtils.lerp(rElbX, -0.75, blend);
          } else {
            // Compute kick leg & plant leg values in canonical space, then assign to R or L based on kickFoot!
            let kHipX = 0;
            let kKneeX = 0;
            let kAnkX = 0;
            let kAnkY = 0;
            let kHipZ = 0;
            let pHipX = 0;
            let pKneeX = 0;
            let pHipZ = 0;
            let kShX = 0;
            let kShZ = 0;
            let kElbX = -0.45;
            let pShX = 0;
            let pShZ = 0;
            let pElbX = -0.36;

            if (isVolley) {
              kHipX = windup * 0.85 - strike * 1.62 * followDecay;
              kKneeX = windup * 1.32 + strike * 0.08 * followDecay;
              kAnkX = 0.62 * strike * followDecay;
              kHipZ = f * 0.28 * strike * followDecay;
              pHipX = 0.18 * strike;
              pKneeX = 0.42 * strike;
              targetRotX = THREE.MathUtils.lerp(targetRotX, -0.42 * strike * followDecay + 0.14 * windup, blend);
              targetRotZ = THREE.MathUtils.lerp(targetRotZ, -f * 0.46 * strike * followDecay, blend);
              pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, f * 0.48 * windup - f * 0.56 * strike * followDecay, blend);
              torsoRotY = THREE.MathUtils.lerp(torsoRotY, -f * 0.34 * windup + f * 0.44 * strike * followDecay, blend);
              pShX = -1.15 * strike;
              pShZ = -f * 0.92;
              kShX = 0.72 * strike;
              kShZ = f * 0.68;
              targetY += Math.sin(p * Math.PI) * 0.22;
            } else if (isGkPunt) {
              kHipX = windup * 0.58 - strike * 1.48 * followDecay;
              kKneeX = windup * 1.25 + strike * 0.12;
              kAnkX = 0.54 * strike * followDecay;
              pHipX = 0.26 * strike;
              pKneeX = 0.16;
              targetRotX = THREE.MathUtils.lerp(targetRotX, -0.26 * strike * followDecay + 0.12 * windup, blend);
              targetRotZ = THREE.MathUtils.lerp(targetRotZ, -f * 0.14 * strike * followDecay, blend);
              torsoRotY = THREE.MathUtils.lerp(torsoRotY, f * (0.34 * windup - 0.42 * strike * followDecay), blend);
              pShX = -1.25 * (1 - strike * 0.45);
              pShZ = -f * 0.68 * strike;
              kShX = 0.62 * strike - 0.3 * windup;
              kShZ = f * 0.52;
              targetY += Math.sin(p * Math.PI) * 0.08;
            } else if (isChip) {
              // Cavadinha: sharp short back-swing, toe scoops underneath ball with upright chest & short stab follow-through
              kHipX = windup * 0.34 - strike * 0.72 * followDecay;
              kKneeX = windup * 0.88 + strike * 0.36;
              kAnkX = -0.26 * strike * followDecay; // toe dorsiflexed to scoop underneath
              pHipX = 0.22;
              pKneeX = 0.34;
              targetRotX = THREE.MathUtils.lerp(targetRotX, 0.06 * windup - 0.18 * strike, blend);
              torsoRotY = THREE.MathUtils.lerp(torsoRotY, f * (-0.18 * strike + 0.14 * windup), blend);
              pShX = -0.68 * strike;
              pShZ = -f * 0.54;
              kShX = 0.44 * strike;
              kShZ = f * 0.42;
              pElbX = -0.52;
              kElbX = -0.46;
            } else if (isPass) {
              kHipX = windup * 0.38 - strike * 0.86 * followDecay;
              kKneeX = windup * 0.72 + strike * 0.22;
              kAnkX = 0.18 * strike * followDecay;
              kAnkY = -f * 0.58 * strike * followDecay; // opened side-foot
              pHipX = 0.16;
              pKneeX = 0.24;
              targetRotX = THREE.MathUtils.lerp(targetRotX, 0.1 * windup - 0.06 * strike, blend);
              torsoRotY = THREE.MathUtils.lerp(torsoRotY, f * (-0.22 * strike + 0.18 * windup), blend);
              pShX = -0.55 * strike;
              pShZ = -f * 0.42;
              kShX = 0.38 * strike;
              kShZ = f * 0.34;
              pElbX = -0.48;
              kElbX = -0.42;
            } else {
              // Full power Shot or thunderous Goal Kick / Clearance!
              kHipX = windup * (0.72 * powerW) - strike * (1.26 * powerW) * followDecay;
              kKneeX = windup * (1.38 * Math.min(1.1, powerW)) + strike * 0.12 * followDecay;
              kAnkX = 0.56 * strike * followDecay; // locked laces instep
              kHipZ = f * strike * 0.12 * followDecay;
              pHipX = 0.28 * strike + 0.08 * windup;
              pKneeX = 0.3 + 0.12 * strike;
              pHipZ = -f * 0.1;
              targetRotX = THREE.MathUtils.lerp(targetRotX, 0.14 * windup - 0.22 * powerW * strike * followDecay, blend);
              targetRotZ = THREE.MathUtils.lerp(targetRotZ, -f * 0.16 * powerW * strike * followDecay, blend);
              pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, f * (0.36 * windup - 0.44 * strike * followDecay), blend);
              torsoRotY = THREE.MathUtils.lerp(torsoRotY, f * (-0.26 * windup + 0.32 * strike * followDecay), blend);
              pShX = -0.96 * strike * powerW;
              pShZ = -f * 0.78 * powerW;
              kShX = 0.68 * strike;
              kShZ = f * 0.56 * powerW;
              pElbX = -0.34;
              kElbX = -0.52;
              if (isGkKick) targetY += Math.sin(p * Math.PI) * 0.07;
            }

            const wLeg = Math.min(1, blend * 1.45);
            const wKnee = Math.min(1, blend * 1.4);
            const wAnk = Math.min(1, blend * 1.35);
            const wArm = Math.min(1, blend * 1.3);
            if (f > 0) {
              rHipX = THREE.MathUtils.lerp(rHipX, kHipX, wLeg);
              rKneeX = THREE.MathUtils.lerp(rKneeX, kKneeX, wKnee);
              rAnkX = THREE.MathUtils.lerp(rAnkX, kAnkX, wAnk);
              rAnkY = THREE.MathUtils.lerp(rAnkY, kAnkY, wAnk);
              rHipZ = THREE.MathUtils.lerp(rHipZ, kHipZ, blend);
              lHipX = THREE.MathUtils.lerp(lHipX, pHipX, Math.min(1, blend * 1.2));
              lKneeX = THREE.MathUtils.lerp(lKneeX, pKneeX, Math.min(1, blend * 1.2));
              lHipZ = THREE.MathUtils.lerp(lHipZ, pHipZ, blend);
              lShX = THREE.MathUtils.lerp(lShX, pShX, wArm);
              lShZ = THREE.MathUtils.lerp(lShZ, pShZ, blend);
              lElbX = THREE.MathUtils.lerp(lElbX, pElbX, wArm);
              rShX = THREE.MathUtils.lerp(rShX, kShX, blend);
              rShZ = THREE.MathUtils.lerp(rShZ, kShZ, blend);
              rElbX = THREE.MathUtils.lerp(rElbX, kElbX, blend);
            } else {
              lHipX = THREE.MathUtils.lerp(lHipX, kHipX, wLeg);
              lKneeX = THREE.MathUtils.lerp(lKneeX, kKneeX, wKnee);
              lAnkX = THREE.MathUtils.lerp(lAnkX, kAnkX, wAnk);
              lAnkY = THREE.MathUtils.lerp(lAnkY, kAnkY, wAnk);
              lHipZ = THREE.MathUtils.lerp(lHipZ, kHipZ, blend);
              rHipX = THREE.MathUtils.lerp(rHipX, pHipX, Math.min(1, blend * 1.2));
              rKneeX = THREE.MathUtils.lerp(rKneeX, pKneeX, Math.min(1, blend * 1.2));
              rHipZ = THREE.MathUtils.lerp(rHipZ, pHipZ, blend);
              rShX = THREE.MathUtils.lerp(rShX, pShX, wArm);
              rShZ = THREE.MathUtils.lerp(rShZ, pShZ, blend);
              rElbX = THREE.MathUtils.lerp(rElbX, pElbX, wArm);
              lShX = THREE.MathUtils.lerp(lShX, kShX, blend);
              lShZ = THREE.MathUtils.lerp(lShZ, kShZ, blend);
              lElbX = THREE.MathUtils.lerp(lElbX, kElbX, blend);
            }
          }
        }

        // Standing tackle / poke lunge animation (Bote em pé!)
        if (standTackleProgress > 0.02) {
          const stp = THREE.MathUtils.clamp(standTackleProgress, 0, 1);
          const lunge = Math.sin(Math.min(1, stp / 0.78) * Math.PI);
          const f = kickFoot < 0 ? -1 : 1;
          targetY -= 0.14 * lunge;
          targetRotX = THREE.MathUtils.lerp(targetRotX, 0.24 * lunge, 0.85);
          torsoRotY = THREE.MathUtils.lerp(torsoRotY, -f * 0.38 * lunge, 0.88);
          pelvisRotY = THREE.MathUtils.lerp(pelvisRotY, f * 0.28 * lunge, 0.85);
          if (f > 0) {
            rHipX = THREE.MathUtils.lerp(rHipX, -1.08 * lunge, 0.92);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.14 * lunge, 0.9);
            rAnkX = THREE.MathUtils.lerp(rAnkX, 0.28 * lunge, lunge);
            lHipX = THREE.MathUtils.lerp(lHipX, 0.42 * lunge, 0.85);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.62 * lunge, 0.85);
          } else {
            lHipX = THREE.MathUtils.lerp(lHipX, -1.08 * lunge, 0.92);
            lKneeX = THREE.MathUtils.lerp(lKneeX, 0.14 * lunge, 0.9);
            lAnkX = THREE.MathUtils.lerp(lAnkX, 0.28 * lunge, lunge);
            rHipX = THREE.MathUtils.lerp(rHipX, 0.42 * lunge, 0.85);
            rKneeX = THREE.MathUtils.lerp(rKneeX, 0.62 * lunge, 0.85);
          }
          lShZ = THREE.MathUtils.lerp(lShZ, -0.78, lunge * 0.85);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.78, lunge * 0.85);
          lShX = THREE.MathUtils.lerp(lShX, -0.52 * lunge, 0.75);
          rShX = THREE.MathUtils.lerp(rShX, -0.52 * lunge, 0.75);
        }

        // Goalkeeper parry-and-recover crouch (replaces outfield stun wobble!)
        if (gkParryFactor > 0.02 && isGkFlag) {
          const pf = Math.sin(THREE.MathUtils.clamp(gkParryFactor, 0, 1) * Math.PI);
          targetY -= 0.16 * pf;
          targetRotX = THREE.MathUtils.lerp(targetRotX, 0.28, pf * 0.85);
          lHipX = THREE.MathUtils.lerp(lHipX, -0.45, pf * 0.8);
          rHipX = THREE.MathUtils.lerp(rHipX, -0.45, pf * 0.8);
          lKneeX = THREE.MathUtils.lerp(lKneeX, 0.72, pf * 0.85);
          rKneeX = THREE.MathUtils.lerp(rKneeX, 0.72, pf * 0.85);
          lShX = THREE.MathUtils.lerp(lShX, -1.05, pf * 0.85);
          rShX = THREE.MathUtils.lerp(rShX, -1.05, pf * 0.85);
          lShZ = THREE.MathUtils.lerp(lShZ, -0.48, pf * 0.8);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.48, pf * 0.8);
          lElbX = THREE.MathUtils.lerp(lElbX, -0.68, pf * 0.85);
          rElbX = THREE.MathUtils.lerp(rElbX, -0.68, pf * 0.85);
        }

        // Stumble / collision hit-reaction overlay (renders stunTimer visibly!)
        if (stunFactor > 0.02) {
          const sf = THREE.MathUtils.clamp(stunFactor, 0, 1);
          const wobble = Math.sin(elapsed * 22 + stridePhase);
          targetY -= 0.16 * sf;
          targetRotX = THREE.MathUtils.lerp(targetRotX, -0.34 + wobble * 0.08, sf * 0.9);
          targetRotZ = THREE.MathUtils.lerp(targetRotZ, wobble * 0.24, sf * 0.85);
          torsoRotY += wobble * 0.26 * sf;
          lHipX = THREE.MathUtils.lerp(lHipX, -0.25 + wobble * 0.28, sf * 0.8);
          rHipX = THREE.MathUtils.lerp(rHipX, 0.22 - wobble * 0.28, sf * 0.8);
          lKneeX = THREE.MathUtils.lerp(lKneeX, 0.45, sf * 0.75);
          rKneeX = THREE.MathUtils.lerp(rKneeX, 0.35, sf * 0.75);
          lShX = THREE.MathUtils.lerp(lShX, -0.95 + wobble * 0.45, sf * 0.85);
          rShX = THREE.MathUtils.lerp(rShX, -0.75 - wobble * 0.45, sf * 0.85);
          lShZ = THREE.MathUtils.lerp(lShZ, -0.82, sf * 0.85);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.82, sf * 0.85);
          lElbX = THREE.MathUtils.lerp(lElbX, -0.45, sf * 0.85);
          rElbX = THREE.MathUtils.lerp(rElbX, -0.45, sf * 0.85);
        }
      }

      const sX = Number.isFinite(targetX) ? targetX : 0;
      const sY = Number.isFinite(targetY) ? THREE.MathUtils.clamp(targetY, -0.6, 2.4) : 0;
      const sRX = Number.isFinite(targetRotX) ? targetRotX : 0;
      const sRY = Number.isFinite(targetRotY) ? targetRotY : 0;
      const sRZ = Number.isFinite(targetRotZ) ? targetRotZ : 0;
      // Keep multi-turn celebration spins wrapped nicely once returning to live play
      if (!celebrating) {
        if (!isGK) {
          if (leftArm.handMesh.geometry !== getHandGeo(-1)) {
            leftArm.handMesh.geometry = getHandGeo(-1);
          }
          if (rightArm.handMesh.geometry !== getHandGeo(1)) {
            rightArm.handMesh.geometry = getHandGeo(1);
          }
        }
        if (Math.abs(bodyGroup.rotation.x) > Math.PI * 1.1) {
          bodyGroup.rotation.x = Math.atan2(Math.sin(bodyGroup.rotation.x), Math.cos(bodyGroup.rotation.x));
        }
        if (Math.abs(bodyGroup.rotation.y) > Math.PI * 1.1) {
          bodyGroup.rotation.y = Math.atan2(Math.sin(bodyGroup.rotation.y), Math.cos(bodyGroup.rotation.y));
        }
        if (Math.abs(leftArm.shoulder.rotation.x) > Math.PI * 1.1) {
          leftArm.shoulder.rotation.x = Math.atan2(
            Math.sin(leftArm.shoulder.rotation.x),
            Math.cos(leftArm.shoulder.rotation.x)
          );
        }
        if (Math.abs(rightArm.shoulder.rotation.x) > Math.PI * 1.1) {
          rightArm.shoulder.rotation.x = Math.atan2(
            Math.sin(rightArm.shoulder.rotation.x),
            Math.cos(rightArm.shoulder.rotation.x)
          );
        }
      }
      bodyGroup.position.x = THREE.MathUtils.lerp(bodyGroup.position.x, sX, kRoot);
      bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, sY, kRoot);
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, sRX, kRoot);
      bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, sRY, kRoot);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, sRZ, kRoot);

      // Subtle breathing chest/shoulder heave & fatigue depth
      const breatheFreq = 2.4 + fatigueFactor * 2.1;
      const breatheAmt = Math.sin(elapsed * breatheFreq + variantIndex * 0.9) * (0.005 + fatigueFactor * 0.009);
      const shoulderLift = !isDiving && !isTackling ? breatheAmt * 0.75 : 0;
      leftArm.shoulder.position.y = shoulderBaseY + shoulderLift;
      rightArm.shoulder.position.y = shoulderBaseY + shoulderLift;

      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, torsoRotX + breatheAmt * 0.9, kTorso);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, torsoRotY, kTorso);
      torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, torsoRotZ, kTorso);
      pelvis.rotation.y = THREE.MathUtils.lerp(pelvis.rotation.y, pelvisRotY, kTorso);
      pelvis.rotation.z = THREE.MathUtils.lerp(pelvis.rotation.z, pelvisRotZ, kTorso);

      headGroup.rotation.x = THREE.MathUtils.lerp(
        headGroup.rotation.x,
        -targetRotX * 0.58 - torsoRotX * 0.45 - lookPitch + headRotXOffset,
        kHead
      );
      headGroup.rotation.y = THREE.MathUtils.lerp(
        headGroup.rotation.y,
        THREE.MathUtils.clamp(lookYaw - torsoRotY * 0.5 + headRotYOffset, -0.78, 0.78),
        kHead * 0.78
      );
      // Horizon counter-tilt stabilization during sharp banked turns
      headGroup.rotation.z = THREE.MathUtils.lerp(
        headGroup.rotation.z,
        THREE.MathUtils.clamp(-sRZ * 0.46 - torsoRotZ * 0.34, -0.22, 0.22),
        kHead
      );

      // Natural blinking & dynamic facial brow expressions (only when close-up LOD micro details are visible)
      if (detailLevelHigh && eyelids.length > 0) {
        const blinkCycle = (elapsed + (variantIndex * 1.47) % 3.6) % 3.6;
        let blinkAmt = blinkCycle < 0.16 ? Math.sin((blinkCycle / 0.16) * Math.PI) : 0;
        if (stunFactor > 0.15 || isDiving) blinkAmt = Math.max(blinkAmt, 0.62);
        const lidRotX = THREE.MathUtils.lerp(-0.95, 0.38, blinkAmt);
        for (let i = 0; i < eyelids.length; i++) {
          eyelids[i].rotation.x = lidRotX;
        }
        if (browL && browR) {
          const effort =
            isSprinting || isTackling || kickSwing > 0.08 || stunFactor > 0.1 || isJockeying || isWall
              ? 1
              : THREE.MathUtils.clamp(fatigueFactor * 0.9, 0, 1);
          const expressRaise = celebrating || cardProtest ? 1 : 0;
          const browTargetTilt = effort * 0.22 - expressRaise * 0.12;
          const browTargetY = 0.035 - effort * 0.0028 + expressRaise * 0.0026;
          browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, -browTargetTilt, kHead);
          browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, browTargetTilt, kHead);
          browL.position.y = THREE.MathUtils.lerp(browL.position.y, browTargetY, kHead);
          browR.position.y = THREE.MathUtils.lerp(browR.position.y, browTargetY, kHead);
        }
      }

      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, kLeg);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, kLeg);
      leftLeg.hip.rotation.z = THREE.MathUtils.lerp(leftLeg.hip.rotation.z, lHipZ, kLeg);
      rightLeg.hip.rotation.z = THREE.MathUtils.lerp(rightLeg.hip.rotation.z, rHipZ, kLeg);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, lKneeX, kLeg);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, rKneeX, kLeg);
      leftLeg.ankle.rotation.x = THREE.MathUtils.lerp(leftLeg.ankle.rotation.x, lAnkX, kAnkle);
      rightLeg.ankle.rotation.x = THREE.MathUtils.lerp(rightLeg.ankle.rotation.x, rAnkX, kAnkle);
      leftLeg.ankle.rotation.y = THREE.MathUtils.lerp(leftLeg.ankle.rotation.y, lAnkY, kAnkle);
      rightLeg.ankle.rotation.y = THREE.MathUtils.lerp(rightLeg.ankle.rotation.y, rAnkY, kAnkle);

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lShX, kArm);
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rShX, kArm);
      leftArm.shoulder.rotation.y = THREE.MathUtils.lerp(leftArm.shoulder.rotation.y, lShY, kArm);
      rightArm.shoulder.rotation.y = THREE.MathUtils.lerp(rightArm.shoulder.rotation.y, rShY, kArm);
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lShZ, kArm);
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rShZ, kArm);
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, lElbX, kArm);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, rElbX, kArm);

      // Lightweight GPU secondary-motion cloth (jersey + loose shorts) & hair sway updates
      if (sidelinePose === 'BENCH_SIT') {
        jerseyClothUniforms.uClothTime.value = elapsed;
        jerseyClothUniforms.uClothSpeed.value = 0;
        jerseyClothUniforms.uClothFlutter.value = 0.12;
        shortsUniformsL.uShortsTime.value = elapsed;
        shortsUniformsL.uShortsSpeed.value = 0;
        shortsUniformsR.uShortsTime.value = elapsed;
        shortsUniformsR.uShortsSpeed.value = 0;
        return;
      }

      const safeDt = Math.max(0.001, Math.min(0.1, dt));
      const speedNorm = THREE.MathUtils.clamp(speed / 9.2, 0, 1.35);
      const windGust =
        0.65 +
        0.38 * Math.sin(elapsed * 1.15 + clothPhase * 0.4) +
        0.22 * Math.sin(elapsed * 2.65 - clothPhase * 0.7);
      const targetSway = THREE.MathUtils.clamp(
        -lateralSpeed * 0.24 - turnRate * 0.19 + Math.sin(elapsed * 1.45 + clothPhase) * 0.16 * windGust,
        -1.35,
        1.35
      );
      const targetFlutter = THREE.MathUtils.clamp(
        0.28 + windGust * 0.34 + speedNorm * 0.85 + (isSprinting ? 0.28 : 0) + kickSwing * 0.42 + brakeFactor * 0.32,
        0,
        1.65
      );
      const bodyVelY = THREE.MathUtils.clamp((bodyGroup.position.y - prevBodyY) / safeDt, -5, 5);
      prevBodyY = bodyGroup.position.y;
      const targetBounce = THREE.MathUtils.clamp(
        -bodyVelY * 0.18 - landFactor * 0.45 + Math.cos(stridePhase * 2) * speedNorm * 0.22,
        -1.1,
        1.1
      );
      const rawLegVelL = THREE.MathUtils.clamp((leftLeg.hip.rotation.x - prevLHipX) / safeDt, -12, 12);
      const rawLegVelR = THREE.MathUtils.clamp((rightLeg.hip.rotation.x - prevRHipX) / safeDt, -12, 12);
      prevLHipX = leftLeg.hip.rotation.x;
      prevRHipX = rightLeg.hip.rotation.x;

      const kCloth = dampK(9.5);
      clothSpeedSm = THREE.MathUtils.lerp(clothSpeedSm, speedNorm + brakeFactor * 0.25, kCloth);
      clothSwaySm = THREE.MathUtils.lerp(clothSwaySm, targetSway, kCloth);
      clothFlutterSm = THREE.MathUtils.lerp(clothFlutterSm, targetFlutter, kCloth);
      clothBounceSm = THREE.MathUtils.lerp(clothBounceSm, targetBounce, dampK(12));
      legVelLSm = THREE.MathUtils.lerp(legVelLSm, -rawLegVelL * 0.11, dampK(14));
      legVelRSm = THREE.MathUtils.lerp(legVelRSm, -rawLegVelR * 0.11, dampK(14));

      jerseyClothUniforms.uClothTime.value = elapsed;
      jerseyClothUniforms.uClothSpeed.value = clothSpeedSm;
      jerseyClothUniforms.uClothSway.value = clothSwaySm;
      jerseyClothUniforms.uClothFlutter.value = clothFlutterSm;
      jerseyClothUniforms.uClothBounce.value = clothBounceSm;

      shortsUniformsL.uShortsTime.value = elapsed;
      shortsUniformsL.uShortsSpeed.value = clothSpeedSm;
      shortsUniformsL.uShortsSway.value = clothSwaySm;
      shortsUniformsL.uShortsLegSwing.value = legVelLSm;
      shortsUniformsL.uShortsBounce.value = clothBounceSm;

      shortsUniformsR.uShortsTime.value = elapsed;
      shortsUniformsR.uShortsSpeed.value = clothSpeedSm;
      shortsUniformsR.uShortsSway.value = clothSwaySm;
      shortsUniformsR.uShortsLegSwing.value = legVelRSm;
      shortsUniformsR.uShortsBounce.value = clothBounceSm;

      if (hairUniforms) {
        hairUniforms.uHairTime.value = elapsed;
        hairUniforms.uHairSpeed.value = clothSpeedSm + windGust * 0.16;
        hairUniforms.uHairSway.value = clothSwaySm * 1.1;
        hairUniforms.uHairBounce.value = clothBounceSm * 1.15;
      }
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
  tex.anisotropy = 8;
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
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.46, 0.46),
    roughness: 0.74,
    metalness: 0.02,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.62,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.78,
    metalness: 0.02,
  });
  const cuffTrimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.64,
  });
  const accentCss = kind === 'REF' ? '#EAB308' : '#84CC16';
  const shortsMat = new THREE.MeshStandardMaterial({
    map: getShortsTexture('#0F141C', accentCss),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.78,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    map: getSockTexture('#10141A', accentCss),
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.54,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.24,
    metalness: 0.18,
    envMapIntensity: 1.25,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.22,
  });
  const bandMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.52 });

  disposables.push(
    jerseyTex, jerseyMat, collarMat, sleeveMat, cuffTrimMat, shortsMat, sockMat,
    skinMat, hairMat, bootMat, soleMat, bandMat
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
  const { headGroup } = buildDetailedFace({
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
      skinMat.roughness = wet ? 0.3 : 0.54;
      skinMat.envMapIntensity = wet ? 1.35 : 1.0;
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
      advantageActive = false,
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
      let lShZ = -0.1 - mf * 0.06;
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
      } else if (advantageActive && kind === 'REF') {
        // Iconic two-arm forward Advantage Rule signal
        lShX = -1.48;
        rShX = -1.48;
        lElbX = -0.08;
        rElbX = -0.08;
        lShZ = -0.18;
        rShZ = 0.18;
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
  tex.anisotropy = 8;
  return tex;
}

export function createCoachRig3D(
  kit: TeamKit,
  isSuitStyle: boolean,
  variantIndex: number,
  options?: { castShadows?: boolean }
): CoachRig3D {
  const castShadows = options?.castShadows ?? false;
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
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: isSuitStyle ? 0.68 : 0.56,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: isSuitStyle ? 0x111827 : 0x1e293b,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: isSuitStyle ? 0.68 : 0.56,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: isSuitStyle ? 0xf8fafc : new THREE.Color(kit.primary).getHex(),
    roughness: 0.6,
  });
  const trousersMat = new THREE.MeshStandardMaterial({
    color: isSuitStyle ? 0x0f172a : 0x181c24,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.54,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.26,
    metalness: 0.16,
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
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  const pelvis = new THREE.Mesh(getPelvisGeo(), trousersMat);
  pelvis.position.y = 0.915;
  pelvis.castShadow = castShadows;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = castShadows;
  bodyGroup.add(neck);

  // Use clean short/mature hair indices (avoid topknots/mohawks on head coaches)
  const coachVariants = [0, 1, 2, 4, 8];
  const { headGroup } = buildDetailedFace({
    skinColor,
    hairColor,
    variantIndex: coachVariants[variantIndex % coachVariants.length],
    skinMat,
    hairMat,
    bandMat,
    castShadows,
    disposables,
  });
  bodyGroup.add(headGroup);

  // Long raglan jacket sleeves down to the wrist + relaxed hands
  const makeArm = (sideSign: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.228, 1.468, 0);

    const sleeveShell = new THREE.Mesh(getShoulderSleeveGeo(), sleeveMat);
    sleeveShell.rotation.z = sideSign * 0.05;
    sleeveShell.castShadow = castShadows;
    shoulder.add(sleeveShell);

    const upper = new THREE.Mesh(getUpperArmGeo(), sleeveMat);
    upper.position.y = -0.145;
    upper.castShadow = castShadows;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);

    elbow.add(new THREE.Mesh(getElbowCapGeo(), sleeveMat));

    const fore = new THREE.Mesh(getForeArmGeo(), sleeveMat);
    fore.position.y = -0.125;
    fore.castShadow = castShadows;
    elbow.add(fore);

    const hand = new THREE.Mesh(getHandGeo(sideSign), skinMat);
    hand.position.y = -0.248;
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
    thigh.castShadow = castShadows;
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
    calf.castShadow = castShadows;
    calf.receiveShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(getBootUpperGeo(), shoeMat);
    shoe.position.set(0, -0.434, 0.062);
    shoe.castShadow = castShadows;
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
      skinMat.roughness = wet ? 0.3 : 0.54;
      skinMat.envMapIntensity = wet ? 1.35 : 1.0;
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
  tex.anisotropy = 8;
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
  options?: { isTripodOperator?: boolean; castShadows?: boolean }
): PitchStaffRig3D {
  const castShadows = options?.castShadows ?? false;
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
  const vestMat = new THREE.MeshStandardMaterial({
    map: vestTex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.56,
  });

  const sleeveHex = role === 'CAMERAMAN' ? 0x0f172a : role === 'GANDULA' ? 0x1e293b : 0x111827;
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.64,
  });

  const legGarmentHex = role === 'GANDULA' ? 0x0f172a : 0x131922;
  const legGarmentMat = new THREE.MeshStandardMaterial({
    color: legGarmentHex,
    normalMap: getFabricNormalTexture(),
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughness: 0.68,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: getLimbSkinTexture(),
    normalMap: getSkinNormalTexture(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.54,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    map: getHairAlbedoTexture(),
    normalMap: getHairNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: role === 'GANDULA' ? 0xf8fafc : 0x0f172a,
    map: getBootDetailTexture(),
    roughness: 0.32,
    metalness: 0.1,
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
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(getCollarTrimGeo(), collarMat);
  collar.position.y = 1.255;
  bodyGroup.add(collar);

  const pelvis = new THREE.Mesh(getPelvisGeo(), legGarmentMat);
  pelvis.position.y = 0.915;
  pelvis.castShadow = castShadows;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const neck = new THREE.Mesh(getNeckTrapsGeo(), skinMat);
  neck.position.set(0, 1.565, 0.005);
  neck.castShadow = castShadows;
  bodyGroup.add(neck);

  const staffHairVariants = [0, 1, 2, 4, 6, 8];
  const { headGroup } = buildDetailedFace({
    skinColor,
    hairColor,
    hairStyle: staffHairVariants[variantIndex % staffHairVariants.length],
    variantIndex,
    skinMat,
    hairMat,
    bandMat,
    castShadows,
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
    sleeveShell.castShadow = castShadows;
    shoulder.add(sleeveShell);

    const upper = new THREE.Mesh(getUpperArmGeo(), sleeveMat);
    upper.position.y = -0.145;
    upper.castShadow = castShadows;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);
    elbow.add(new THREE.Mesh(getElbowCapGeo(), sleeveMat));

    const foreMat = role === 'GANDULA' ? sleeveMat : sleeveMat;
    const fore = new THREE.Mesh(getForeArmGeo(), foreMat);
    fore.position.y = -0.125;
    fore.castShadow = castShadows;
    elbow.add(fore);

    const hand = new THREE.Mesh(getHandGeo(sideSign), skinMat);
    hand.position.y = -0.248;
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
    const lensGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.08,
      metalness: 0.55,
    });
    recTallyMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });

    const engCam = new THREE.Group();
    engCam.position.set(0.16, 1.59, 0.05);

    const chassisGeo = new THREE.BoxGeometry(0.16, 0.17, 0.42);
    const chassis = new THREE.Mesh(chassisGeo, camBodyMat);
    chassis.castShadow = castShadows;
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
    const spareBallMat = new THREE.MeshStandardMaterial({
      map: spareBallTex,
      roughness: 0.24,
      metalness: 0.08,
    });
    const spareBallGeo = new THREE.SphereGeometry(0.145, 16, 12);
    const spareBall = new THREE.Mesh(spareBallGeo, spareBallMat);
    spareBall.position.set(-0.04, -0.25, 0.1);
    spareBall.castShadow = castShadows;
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
    thigh.castShadow = castShadows;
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
    calf.castShadow = castShadows;
    knee.add(calf);

    const shoe = new THREE.Mesh(getBootUpperGeo(), shoeMat);
    shoe.position.set(0, -0.434, 0.062);
    shoe.castShadow = castShadows;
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
      skinMat.roughness = wet ? 0.32 : 0.54;
      skinMat.envMapIntensity = wet ? 1.3 : 1.0;
      vestMat.roughness = wet ? 0.38 : 0.56;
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
  // Streamlined low-poly crowd human parts (~260 tris/fan vs ~2,400 tris/fan — ~9x lighter on GPU!)
  // Preserves exact 1.84m proportions, jersey UVs, aPartTag coloring & shoulder-wave vertex pivots.

  // 1. Athletic Jersey Torso + Collar Ring
  const torsoPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.305),
    new THREE.Vector2(0.175, -0.29),
    new THREE.Vector2(0.168, -0.05),
    new THREE.Vector2(0.228, 0.19),
    new THREE.Vector2(0.105, 0.285),
    new THREE.Vector2(0.0, 0.284),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 8);
  torsoGeo.scale(1.04, 1.0, 0.68);
  normalizeVerticalUVs(torsoGeo, -0.305, 0.288);
  torsoGeo.computeVertexNormals();
  torsoGeo.translate(0, 1.255, 0);

  const collarGeo = new THREE.TorusGeometry(0.09, 0.014, 3, 8);
  collarGeo.rotateX(Math.PI / 2 + 0.14);
  collarGeo.scale(1.04, 1.0, 0.78);
  collarGeo.translate(0, 1.535, 0.004);

  const bodyGeo = mergeTaggedCrowdGeos([
    { geo: torsoGeo, tag: 0 },
    { geo: collarGeo, tag: 1 },
  ]);

  // 2. Pelvis + Tapered Legs + Shoes
  const pelvisGeo = new THREE.CylinderGeometry(0.18, 0.175, 0.20, 6);
  pelvisGeo.scale(1.02, 1.0, 0.74);
  pelvisGeo.translate(0, 0.915, 0);

  const lowerParts: Array<{ geo: THREE.BufferGeometry; tag: number }> = [{ geo: pelvisGeo, tag: 0 }];
  for (const sideSign of [-1, 1] as const) {
    const hipX = sideSign * 0.104;
    const thigh = new THREE.CylinderGeometry(0.095, 0.068, 0.43, 5);
    thigh.scale(1.0, 1.0, 1.08);
    thigh.translate(hipX, 0.68, 0);

    const calf = new THREE.CylinderGeometry(0.068, 0.044, 0.43, 5);
    calf.scale(1.02, 1.0, 1.08);
    calf.translate(hipX, 0.265, 0);

    const shoe = new THREE.BoxGeometry(0.088, 0.052, 0.24);
    shoe.translate(hipX, 0.032, 0.055);

    lowerParts.push(
      { geo: thigh, tag: 0 },
      { geo: calf, tag: 0 },
      { geo: shoe, tag: 2 }
    );
  }
  const lowerGeo = mergeTaggedCrowdGeos(lowerParts);

  // 3. Neck + Smooth Head + Hair Cap (zero invisible micro eye/ear/lash geometry at 40m-80m!)
  const neckGeo = new THREE.CylinderGeometry(0.052, 0.072, 0.18, 6);
  neckGeo.translate(0, 1.565, 0.005);

  const skullGeo = new THREE.SphereGeometry(0.102, 8, 5);
  skullGeo.scale(0.86, 1.18, 0.98);
  skullGeo.translate(0, 1.70, 0.010);

  const hairCapGeo = new THREE.SphereGeometry(0.106, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hairCapGeo.scale(0.89, 1.16, 1.02);
  hairCapGeo.rotateX(-0.18);
  hairCapGeo.translate(0, 1.712, 0.002);

  const headGeo = mergeTaggedCrowdGeos([
    { geo: neckGeo, tag: 0 },
    { geo: skullGeo, tag: 0 },
    { geo: hairCapGeo, tag: 1 },
  ]);

  // 4. Clean Sleeves + Arms centered at (±0.228, 1.468, 0) for GPU waving shader
  const armParts: Array<{ geo: THREE.BufferGeometry; tag: number }> = [];
  const _shMat = new THREE.Matrix4();
  const _elbMat = new THREE.Matrix4();
  const _euler = new THREE.Euler();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);

  for (const sideSign of [-1, 1] as const) {
    _pos.set(sideSign * 0.228, 1.468, 0);
    _euler.set(-0.08, 0, sideSign * 0.09);
    _quat.setFromEuler(_euler);
    _shMat.compose(_pos, _quat, _scl);

    _pos.set(0, -0.285, 0);
    _euler.set(-0.34, 0, 0);
    _quat.setFromEuler(_euler);
    _elbMat.compose(_pos, _quat, _scl);
    _elbMat.premultiply(_shMat);

    const sleeve = new THREE.CylinderGeometry(0.064, 0.058, 0.19, 5);
    sleeve.translate(0, -0.04, 0);
    sleeve.applyMatrix4(_shMat);

    const uArm = new THREE.CylinderGeometry(0.052, 0.042, 0.24, 5);
    uArm.translate(0, -0.175, 0);
    uArm.applyMatrix4(_shMat);

    const fArm = new THREE.CylinderGeometry(0.042, 0.030, 0.26, 5);
    fArm.translate(0, -0.125, 0);
    fArm.applyMatrix4(_elbMat);

    armParts.push(
      { geo: sleeve, tag: 0 },
      { geo: uArm, tag: 1 },
      { geo: fArm, tag: 1 }
    );
  }
  const armsGeo = mergeTaggedCrowdGeos(armParts);

  return { bodyGeo, lowerGeo, headGeo, armsGeo };
}

