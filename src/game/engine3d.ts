import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { sound } from './audio';
import { type GoalCelebration, pickRandomCelebration } from './celebrations';
import {
  createCoachRig3D,
  createOfficialRig3D,
  createPitchStaffRig3D,
  createPlayerRig3D,
  type CoachAnimState,
  type CoachRig3D,
  type OfficialRig3D,
  type PitchStaffRig3D,
  type PitchStaffRole,
  type PlayerAppearanceOverrides,
  type PlayerRig3D,
  type SidelinePose,
} from './player3d';
import { createStadium, type StadiumRig } from './stadium3d';
import { heightCanvasToNormalTexture } from './textures3d';
import {
  type CameraPreset,
  type Difficulty,
  FIELD,
  getStarBootOption,
  type GraphicsQuality,
  type HudSnapshot,
  type InputState,
  type MatchDuration,
  type MatchPhase,
  type MatchStats,
  type PlayerRole,
  type ReplayCameraMode,
  type ReplayStateSnapshot,
  type StadiumStyle,
  type StarPlayerSave,
  type TeamKit,
  type TeamSide,
  type TimeOfDay,
  type Weather,
} from './types';

const REPLAY_SAMPLE_DT = 1 / 30;
const REPLAY_MAX_FRAMES = 420; // 14s rolling clip buffer

interface ReplayPlayerFrame {
  x: number;
  z: number;
  angle: number;
  speed: number;
  stridePhase: number;
  isTackling: boolean;
  isDiving: boolean;
  diveDir: number;
  diveHeight: number;
  kickSwing: number;
  kickKind: 'SHOT' | 'PASS' | 'GK_KICK' | 'GK_PUNT';
  isDribbling: boolean;
  isSprinting: boolean;
  isHoldingBall: boolean;
  dribbleTouch: number;
  celebrating: boolean;
  celebrationMotion?: GoalCelebration['motion'];
  celebrationTime: number;
  celebrationSpeed: number;
  redCardHidden: boolean;
}

interface ReplayFrame {
  elapsed: number;
  phase: MatchPhase;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballQuat: [number, number, number, number];
  players: ReplayPlayerFrame[];
  ref?: {
    x: number;
    z: number;
    angle: number;
    speed: number;
    stridePhase: number;
    cardState: 'NONE' | 'YELLOW' | 'RED';
  };
}

const _repQuatA = new THREE.Quaternion();
const _repQuatB = new THREE.Quaternion();
const _repSmoothPos = new THREE.Vector3();
const _repSmoothLook = new THREE.Vector3();

// Reusable module-scope math objects (zero GC churn inside render loop)
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _smoothLook = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

interface SimPlayer {
  id: number;
  side: TeamSide;
  role: PlayerRole;
  name: string;
  number: number;
  isStar: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  homeX: number;
  homeZ: number;
  stamina: number;
  stridePhase: number;
  kickCooldown: number;
  dribbleCooldown: number;
  brakeTimer: number;
  kickSwing: number;
  kickKind: 'SHOT' | 'PASS' | 'GK_KICK' | 'GK_PUNT';
  tackleTimer: number;
  tackleCooldown: number;
  stunTimer: number;
  diveTimer: number;
  diveDir: number;
  diveHeight: number;
  diveTargetX: number;
  diveTargetZ: number;
  dribbleTouchPulse: number;
  lastStrideHalf: number;
  runActiveTimer: number;
  runCooldown: number;
  runTargetX: number;
  runTargetZ: number;
  speedMult: number;
  shotMult: number;
  yellowCards: number;
  redCard: boolean;
  tackledCleanBall: boolean;
  rig: PlayerRig3D;
}

interface RefSim {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  stridePhase: number;
  cardState: 'NONE' | 'YELLOW' | 'RED';
  whistleTimer: number;
  rig: OfficialRig3D;
}

interface LinesmanSim {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  stridePhase: number;
  flagRaised: boolean;
  halfSide: 'RIGHT' | 'LEFT';
  rig: OfficialRig3D;
}

interface SidelineReserveSim {
  side: TeamSide;
  kind: 'BENCH' | 'WARMUP_RUN' | 'WARMUP_LUNGE' | 'WARMUP_DYNAMIC';
  pose: SidelinePose;
  x: number;
  z: number;
  vx: number;
  angle: number;
  stridePhase: number;
  phaseOffset: number;
  shuttleMinX: number;
  shuttleMaxX: number;
  optionalOnLow: boolean;
  rig: PlayerRig3D;
}

interface CoachSim {
  side: TeamSide;
  baseX: number;
  x: number;
  z: number;
  vx: number;
  angle: number;
  stridePhase: number;
  phaseOffset: number;
  state: CoachAnimState;
  rig: CoachRig3D;
}

interface PitchStaffSim {
  role: PitchStaffRole;
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  walkAxis: 'NONE' | 'X' | 'Z';
  walkMin: number;
  walkMax: number;
  speed: number;
  dir: number;
  angle: number;
  baseAngle: number;
  stridePhase: number;
  phaseOffset: number;
  trackBall: boolean;
  showOnHigh: boolean;
  hideInTraining?: boolean;
  rig: PitchStaffRig3D;
}

interface PendingOffside {
  attackSide: TeamSide;
  passer: SimPlayer;
  offsidePlayerIds: Set<number>;
  lineDefenderX: number;
  passMomentBallX: number;
  passMomentBallY: number;
  passMomentBallZ: number;
  snapshot: Array<{ id: number; x: number; z: number; angle: number }>;
}

interface ActiveOffsideReplay {
  attackSide: TeamSide;
  attacker: SimPlayer;
  lineDefenderX: number;
  lineAttackerX: number;
  passMomentBallX: number;
  passMomentBallY: number;
  passMomentBallZ: number;
  snapshot: Array<{ id: number; x: number; z: number; angle: number }>;
  restorePositions: Array<{ id: number; x: number; z: number; angle: number }>;
  linesmanIdx: number;
}

interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;    // sidespin (rad/s) for Magnus curve
  topSpin: number; // vertical dip / backspin check
  owner: SimPlayer | null; // GK catch hold only, or short read-only reference for UI/AI
  gkHeld: boolean; // ONLY true when a GK physically catches the ball in their hands
  carrierTimer: number;
  lastTouchSide: TeamSide | null;
  lastTouchPlayer: SimPlayer | null;
  lastPasser: SimPlayer | null;
  stealLock: number;
  shotActive: boolean;
  shotSide: TeamSide | null;
}

interface TurfParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface DiffCfg {
  aiSpeed: number;
  gkSpeed: number;
  gkReaction: number;
  passFreq: number;
  pressAggression: number;
}

const DIFF_CONFIG: Record<Difficulty, DiffCfg> = {
  EASY: { aiSpeed: 5.45, gkSpeed: 4.5, gkReaction: 0.34, passFreq: 0.34, pressAggression: 0.40 },
  MEDIUM: { aiSpeed: 5.95, gkSpeed: 5.3, gkReaction: 0.50, passFreq: 0.48, pressAggression: 0.68 },
  HARD: { aiSpeed: 6.32, gkSpeed: 6.0, gkReaction: 0.66, passFreq: 0.62, pressAggression: 0.92 },
};

// Full authentic 11v11 4-3-3 tactical formation (strictly in own half for clean kickoff!)
const FORMATION_433: Array<{ role: PlayerRole; num: number; x: number; z: number }> = [
  { role: 'GK',  num: 1,  x: -FIELD.halfLength + 2.4, z: 0 },
  { role: 'RB',  num: 2,  x: -34.0, z: 18.0 },
  { role: 'RCB', num: 3,  x: -37.0, z: 6.5 },
  { role: 'LCB', num: 4,  x: -37.0, z: -6.5 },
  { role: 'LB',  num: 5,  x: -34.0, z: -18.0 },
  { role: 'CDM', num: 6,  x: -24.5, z: 0 },
  { role: 'RCM', num: 8,  x: -16.5, z: 12.0 },
  { role: 'LCM', num: 10, x: -16.5, z: -12.0 },
  { role: 'RW',  num: 7,  x: -10.5, z: 20.5 },
  { role: 'ST',  num: 9,  x: -1.1,  z: 0 },
  { role: 'LW',  num: 11, x: -10.5, z: -20.5 },
];

const PARTICLE_POOL_SIZE = 120;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBallMaps(maxAnisotropy: number): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#EAEFF5';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#D4D4D4';
  bCtx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(20, 30, 42, 0.14)';
  ctx.lineWidth = 4;
  bCtx.strokeStyle = '#606060';
  bCtx.lineWidth = 8;
  for (let x = 0; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, h);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x + 64, h);
    bCtx.stroke();
  }

  const spots: Array<[number, number, number]> = [
    [128, 128, 56], [384, 128, 56], [640, 128, 56], [896, 128, 56],
    [256, 256, 60], [512, 256, 60], [768, 256, 60],
    [128, 384, 56], [384, 384, 56], [640, 384, 56], [896, 384, 56],
    [0, 256, 56], [1024, 256, 56],
  ];

  spots.forEach(([sx, sy, r]) => {
    const drawPoly = (t: CanvasRenderingContext2D) => {
      t.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = sx + Math.cos(a) * r;
        const py = sy + Math.sin(a) * r;
        if (i === 0) t.moveTo(px, py);
        else t.lineTo(px, py);
      }
      t.closePath();
    };
    drawPoly(ctx);
    ctx.fillStyle = '#141922';
    ctx.fill();
    ctx.strokeStyle = '#D9A300';
    ctx.lineWidth = 5;
    ctx.stroke();

    drawPoly(bCtx);
    bCtx.fillStyle = '#9E9E9E';
    bCtx.fill();
    bCtx.strokeStyle = '#2B2B2B';
    bCtx.lineWidth = 10;
    bCtx.stroke();
  });

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;
  const normal = heightCanvasToNormalTexture(b, 1.8, maxAnisotropy);
  return { albedo, normal };
}

// Flagship High-FPS Screen-Space Ray Tracing Pass (SSR + SSGI Indirect Bounce + Tight Contact AO + Single-Pass HDR Floodlight Bloom)
// Uses 1-px full-res depth gradients (zero edge halos), scalar View-Z unprojection, and linear View-Z bilateral upsampling.
class SSRTRayTracePass extends Pass {
  public uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    tDepth: { value: THREE.Texture | null };
    uProjParams: { value: THREE.Vector4 };
    uCamWorldMatrix: { value: THREE.Matrix4 };
    uTexelSize: { value: THREE.Vector2 };
    uDepthTexelSize: { value: THREE.Vector2 };
    uSunUv: { value: THREE.Vector2 };
    uSunVisible: { value: number };
    uQualityTier: { value: number };
    uWetness: { value: number };
    uIsDay: { value: number };
    uSkyColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
  };
  private upsampleUniforms: {
    tDiffuse: { value: THREE.Texture | null };
    tDepth: { value: THREE.Texture | null };
    tRayLight: { value: THREE.Texture | null };
    uHalfTexel: { value: THREE.Vector2 };
    uProjParams: { value: THREE.Vector4 };
  };
  private rtHalf: THREE.WebGLRenderTarget;
  private rayMaterial: THREE.ShaderMaterial;
  private upsampleMaterial: THREE.ShaderMaterial;
  private rayQuad: FullScreenQuad;
  private upsampleQuad: FullScreenQuad;
  private logicalW = 1280;
  private logicalH = 720;

  constructor() {
    super();
    this.needsSwap = true;
    const sharedProjParams = new THREE.Vector4(0.8, 0.45, -1.001, -1.0);
    this.uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uProjParams: { value: sharedProjParams },
      uCamWorldMatrix: { value: new THREE.Matrix4() },
      uTexelSize: { value: new THREE.Vector2(1 / 832, 1 / 468) },
      uDepthTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uSunUv: { value: new THREE.Vector2(0.5, 0.8) },
      uSunVisible: { value: 0 },
      uQualityTier: { value: 2 },
      uWetness: { value: 0 },
      uIsDay: { value: 0 },
      uSkyColor: { value: new THREE.Color(0x0d1f33) },
      uSunColor: { value: new THREE.Color(0xfff4df) },
      uTime: { value: 0 },
    };

    this.rtHalf = new THREE.WebGLRenderTarget(832, 468, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.rayMaterial = new THREE.ShaderMaterial({
      name: 'SSRTRayTraceHalfPass',
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec4 uProjParams;
        uniform mat4 uCamWorldMatrix;
        uniform vec2 uTexelSize;
        uniform vec2 uDepthTexelSize;
        uniform vec2 uSunUv;
        uniform float uSunVisible;
        uniform float uQualityTier;
        uniform float uWetness;
        uniform float uIsDay;
        uniform vec3 uSkyColor;
        uniform vec3 uSunColor;
        uniform float uTime;
        varying vec2 vUv;

        float interleavedNoise(vec2 p) {
          return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
        }

        float puddleHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float puddleNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(puddleHash(i), puddleHash(i + vec2(1.0, 0.0)), u.x),
            mix(puddleHash(i + vec2(0.0, 1.0)), puddleHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Ultra-fast scalar view-position unprojection (2 ops instead of mat4*vec4)
        vec3 reconstructViewPos(vec2 uv, float depth) {
          vec2 ndcXY = uv * 2.0 - 1.0;
          float ndcZ = depth * 2.0 - 1.0;
          float vz = -uProjParams.w / (ndcZ + uProjParams.z);
          return vec3(ndcXY * (-vz) * uProjParams.xy, vz);
        }

        vec2 projectToUv(vec3 viewPos, out float ndcZ) {
          float invW = 1.0 / max(-viewPos.z, 1e-4);
          vec2 ndcXY = (viewPos.xy * invW) / uProjParams.xy;
          ndcZ = ((uProjParams.z * viewPos.z + uProjParams.w) * invW) * 0.5 + 0.5;
          return ndcXY * 0.5 + 0.5;
        }

        // Single-pass wide HDR bloom kernel (replaces 11-pass UnrealBloomPass FBO switching!)
        vec3 sampleHdrBloom(vec2 uv, vec2 stepUv, float thresh) {
          vec3 acc = vec3(0.0);
          vec2 offs[8];
          offs[0] = vec2(-2.2, -2.2);
          offs[1] = vec2( 2.2, -2.2);
          offs[2] = vec2(-2.2,  2.2);
          offs[3] = vec2( 2.2,  2.2);
          offs[4] = vec2(-4.4,  0.0);
          offs[5] = vec2( 4.4,  0.0);
          offs[6] = vec2( 0.0, -4.4);
          offs[7] = vec2( 0.0,  4.4);
          for (int i = 0; i < 8; i++) {
            vec2 sUv = clamp(uv + offs[i] * stepUv, vec2(0.002), vec2(0.998));
            vec3 c = texture2D(tDiffuse, sUv).rgb;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            float excess = max(0.0, l - thresh) / max(l, 0.001);
            acc += min(c, vec3(4.0)) * excess;
          }
          return acc * 0.125;
        }

        void main() {
          float dC = texture2D(tDepth, vUv).r;
          bool isUltra = uQualityTier > 1.5;

          // Integrated HDR Floodlight/Stadium Bloom + Subtle Occluded Light Shafts
          float bloomThresh = isUltra ? 0.96 : 1.06;
          float bloomGain = isUltra ? (uIsDay > 0.5 ? 0.22 : 0.30) : (uIsDay > 0.5 ? 0.12 : 0.18);
          vec3 hdrBloom = sampleHdrBloom(vUv, uDepthTexelSize * 2.2, bloomThresh) * bloomGain;

          vec3 shaftAccum = vec3(0.0);
          if (uSunVisible > 0.01) {
            vec2 deltaUv = (uSunUv - vUv) * 0.125;
            vec2 sUv = vUv + deltaUv * interleavedNoise(gl_FragCoord.xy) * 0.65;
            float occ = 0.0;
            for (int k = 0; k < 4; k++) {
              sUv += deltaUv;
              if (sUv.x >= 0.0 && sUv.x <= 1.0 && sUv.y >= 0.0 && sUv.y <= 1.0) {
                occ += step(0.9985, texture2D(tDepth, sUv).r);
              }
            }
            float distSun = length((vUv - uSunUv) * vec2(1.45, 1.0));
            float radial = exp(-distSun * 2.9) * uSunVisible;
            shaftAccum = uSunColor * ((occ * 0.25) * radial * (isUltra ? 0.13 : 0.08));
          }

          if (dC >= 0.99985) {
            gl_FragColor = vec4(shaftAccum + hdrBloom, 1.0);
            return;
          }

          vec3 pC = reconstructViewPos(vUv, dC);
          float camDist = -pC.z;
          float detailFade = 1.0 - smoothstep(78.0, 178.0, camDist);
          if (detailFade <= 0.005) {
            gl_FragColor = vec4(shaftAccum + hdrBloom, 1.0);
            return;
          }

          // Edge-preserving 5-tap 1-px full-resolution depth normal reconstruction (zero blurred outlines!)
          float dL = texture2D(tDepth, vUv - vec2(uDepthTexelSize.x, 0.0)).r;
          float dR = texture2D(tDepth, vUv + vec2(uDepthTexelSize.x, 0.0)).r;
          float dD = texture2D(tDepth, vUv - vec2(0.0, uDepthTexelSize.y)).r;
          float dU = texture2D(tDepth, vUv + vec2(0.0, uDepthTexelSize.y)).r;

          vec3 dx = (abs(dR - dC) < abs(dC - dL))
            ? (reconstructViewPos(vUv + vec2(uDepthTexelSize.x, 0.0), dR) - pC)
            : (pC - reconstructViewPos(vUv - vec2(uDepthTexelSize.x, 0.0), dL));
          vec3 dy = (abs(dU - dC) < abs(dC - dD))
            ? (reconstructViewPos(vUv + vec2(0.0, uDepthTexelSize.y), dU) - pC)
            : (pC - reconstructViewPos(vUv - vec2(0.0, uDepthTexelSize.y), dD));

          vec3 viewN = normalize(cross(dx, dy));
          if (dot(viewN, -pC) < 0.0) viewN = -viewN;

          vec3 worldPos = (uCamWorldMatrix * vec4(pC, 1.0)).xyz;
          vec3 worldN = normalize((uCamWorldMatrix * vec4(viewN, 0.0)).xyz);
          vec3 viewDir = normalize(-pC);
          float nDotV = max(0.001, dot(viewN, viewDir));
          float noise = interleavedNoise(gl_FragCoord.xy);

          // 1. Tight Contact GTAO + Vibrant SSGI Color Bounce (uses uDepthTexelSize for accurate world radii!)
          float aoAccum = 0.0;
          float aoWeight = 0.0;
          vec3 giBounce = vec3(0.0);
          float giWeightSum = 0.0;

          int rayCount = isUltra ? 6 : 4;
          float aoWorldRadius = isUltra ? 0.88 : 0.78;
          float giWorldRadius = isUltra ? 4.8 : 3.8;
          float pxScale = (isUltra ? 620.0 : 500.0) / max(-pC.z, 1.5);

          for (int i = 0; i < 6; i++) {
            if (i >= rayCount) break;
            float angle = (float(i) + noise) * 2.3999632;
            vec2 dir2 = vec2(cos(angle), sin(angle));

            float aoStepPx = clamp(aoWorldRadius * (0.45 + 0.55 * fract(float(i) * 0.618 + noise)) * pxScale, 2.0, 20.0);
            vec2 aoUv = vUv + dir2 * aoStepPx * uDepthTexelSize;
            if (aoUv.x > 0.01 && aoUv.x < 0.99 && aoUv.y > 0.01 && aoUv.y < 0.99) {
              float dS = texture2D(tDepth, aoUv).r;
              if (dS < 0.9998) {
                vec3 pS = reconstructViewPos(aoUv, dS);
                vec3 diff = pS - pC;
                float dist = length(diff);
                if (dist > 0.035 && dist < aoWorldRadius * 1.4) {
                  float horizon = max(0.0, dot(viewN, diff / dist) - 0.16);
                  float atten = 1.0 - smoothstep(0.12, aoWorldRadius * 1.4, dist);
                  aoAccum += horizon * atten;
                  aoWeight += 1.0;
                }
              }
            }

            float giStepPx = clamp(giWorldRadius * (0.38 + 0.62 * fract(float(i) * 0.3819 + noise)) * pxScale, 5.0, 56.0);
            vec2 giUv = vUv + dir2 * giStepPx * uDepthTexelSize;
            if (giUv.x > 0.01 && giUv.x < 0.99 && giUv.y > 0.01 && giUv.y < 0.99) {
              float dG = texture2D(tDepth, giUv).r;
              if (dG < 0.9998) {
                vec3 pG = reconstructViewPos(giUv, dG);
                vec3 diffG = pG - pC;
                float distG = length(diffG);
                if (distG > 0.12 && distG < giWorldRadius * 1.35) {
                  vec3 sampleCol = texture2D(tDiffuse, giUv).rgb;
                  float cosInc = clamp(dot(viewN, diffG / distG) * 0.85 + 0.22, 0.0, 1.0);
                  float distFall = 1.0 / (1.0 + distG * distG * 0.18);
                  giBounce += min(sampleCol, vec3(2.2)) * cosInc * distFall;
                  giWeightSum += distFall;
                }
              }
            }
          }

          float aoFactor = 1.0 - clamp((aoAccum / max(aoWeight, 1.0)) * (isUltra ? 1.02 : 0.82), 0.0, isUltra ? 0.34 : 0.24) * detailFade;
          vec3 indirectGi = (giBounce / max(giWeightSum, 0.001)) * (isUltra ? 0.34 : 0.22) * detailFade;

          // 2. Crisp Screen-Space Ray-Traced Reflections (SSR)
          bool isGroundPlane = worldPos.y < 0.32 && worldN.y > 0.72;
          float puddleMask = 0.0;
          if (isGroundPlane && uWetness > 0.05) {
            float p1 = puddleNoise(worldPos.xz * 0.11 + vec2(1.7, 3.2));
            float p2 = puddleNoise(worldPos.xz * 0.26 - vec2(2.4, 0.9));
            puddleMask = smoothstep(0.44, 0.68, p1 * 0.7 + p2 * 0.3) * uWetness;
          }

          float fresnel = pow(1.0 - nDotV, isGroundPlane ? 2.6 : 3.0);
          float reflMask = 0.0;
          if (isGroundPlane) {
            float drySheen = isUltra ? 0.24 : 0.14;
            float wetSheen = mix(0.30, 0.78, puddleMask);
            reflMask = mix(drySheen * fresnel, wetSheen * mix(0.44, 1.0, fresnel), uWetness);
          } else {
            float surfGain = isUltra ? 0.36 : 0.24;
            reflMask = surfGain * (0.14 + 0.86 * fresnel) * (1.0 + uWetness * 0.45);
          }
          reflMask *= detailFade;

          vec3 reflColor = vec3(0.0);
          float reflWeight = 0.0;

          if (reflMask > 0.022) {
            vec3 reflDir = normalize(reflect(-viewDir, viewN));
            vec3 rayPos = pC + viewN * 0.045;
            int maxSteps = isUltra ? 12 : 7;
            float baseStep = isUltra ? 0.68 : 1.02;
            vec2 hitUv = vec2(0.0);
            float hitFound = 0.0;
            vec3 prevRay = rayPos;
            rayPos += reflDir * (baseStep * noise * 0.5);

            for (int s = 0; s < 12; s++) {
              if (s >= maxSteps) break;
              float stepLen = baseStep * (1.0 + float(s) * 0.16);
              prevRay = rayPos;
              rayPos += reflDir * stepLen;

              float rayNdcZ = 0.0;
              vec2 rUv = projectToUv(rayPos, rayNdcZ);
              if (rUv.x <= 0.005 || rUv.x >= 0.995 || rUv.y <= 0.005 || rUv.y >= 0.995 || rayNdcZ <= 0.0 || rayNdcZ >= 1.0) {
                break;
              }

              float sceneDepth = texture2D(tDepth, rUv).r;
              if (sceneDepth < 0.9997) {
                vec3 sceneViewPos = reconstructViewPos(rUv, sceneDepth);
                float zDiff = sceneViewPos.z - rayPos.z;
                float thickness = 0.38 + stepLen * 0.7;
                if (zDiff > 0.01 && zDiff < thickness) {
                  vec3 a = prevRay;
                  vec3 b = rayPos;
                  int binSteps = isUltra ? 2 : 1;
                  for (int bi = 0; bi < 2; bi++) {
                    if (bi >= binSteps) break;
                    vec3 mid = 0.5 * (a + b);
                    float mNdc = 0.0;
                    vec2 mUv = projectToUv(mid, mNdc);
                    float mD = texture2D(tDepth, clamp(mUv, vec2(0.002), vec2(0.998))).r;
                    vec3 mView = reconstructViewPos(mUv, mD);
                    if (mView.z - mid.z > 0.0) b = mid;
                    else a = mid;
                  }
                  float fNdc = 0.0;
                  hitUv = projectToUv(b, fNdc);
                  hitFound = 1.0;
                  break;
                }
              }
            }

            vec3 worldRefl = normalize((uCamWorldMatrix * vec4(reflDir, 0.0)).xyz);
            float skyElev = clamp(worldRefl.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 envFallback = mix(uSkyColor * 0.55, uSkyColor * 1.45 + uSunColor * 0.28, smoothstep(0.45, 0.95, skyElev));
            float lightLobe = pow(max(0.0, worldRefl.y), 5.5) * (uIsDay > 0.5 ? 0.62 : 0.78);
            envFallback += uSunColor * lightLobe;

            if (hitFound > 0.5) {
              vec3 ssrCol = texture2D(tDiffuse, hitUv).rgb;
              float edgeX = smoothstep(0.0, 0.09, hitUv.x) * smoothstep(1.0, 0.91, hitUv.x);
              float edgeY = smoothstep(0.0, 0.09, hitUv.y) * smoothstep(1.0, 0.91, hitUv.y);
              float edgeFade = clamp(edgeX * edgeY, 0.0, 1.0);
              reflColor = mix(envFallback, ssrCol, edgeFade);
              reflWeight = reflMask * mix(0.35, 1.0, edgeFade);
            } else {
              reflColor = envFallback;
              reflWeight = reflMask * (isGroundPlane ? (uWetness > 0.1 ? 0.44 : 0.20) : 0.30);
            }
          }

          reflWeight = clamp(reflWeight, 0.0, 0.65);
          float mulGain = aoFactor * (1.0 - reflWeight);
          vec3 addLight = indirectGi * (0.4 + 0.6 * aoFactor) * (1.0 - reflWeight) + reflColor * reflWeight + shaftAccum + hdrBloom;

          gl_FragColor = vec4(max(vec3(0.0), addLight), mulGain);
        }
      `,
    });

    this.upsampleUniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      tRayLight: { value: this.rtHalf.texture },
      uHalfTexel: { value: new THREE.Vector2(1 / 832, 1 / 468) },
      uProjParams: { value: sharedProjParams },
    };
    this.upsampleMaterial = new THREE.ShaderMaterial({
      name: 'SSRTBilateralUpsample',
      uniforms: this.upsampleUniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tRayLight;
        uniform vec2 uHalfTexel;
        uniform vec4 uProjParams;
        varying vec2 vUv;

        // Linear View-Z in meters (cuts off background bleeding cleanly around player silhouettes!)
        float getLinearViewZ(float depth) {
          float ndcZ = depth * 2.0 - 1.0;
          return -uProjParams.w / (ndcZ + uProjParams.z);
        }

        void main() {
          vec4 base = texture2D(tDiffuse, vUv);
          float zC = getLinearViewZ(texture2D(tDepth, vUv).r);
          vec2 off = uHalfTexel * 0.65;

          vec4 r0 = texture2D(tRayLight, vUv + vec2(-off.x, -off.y));
          vec4 r1 = texture2D(tRayLight, vUv + vec2( off.x, -off.y));
          vec4 r2 = texture2D(tRayLight, vUv + vec2(-off.x,  off.y));
          vec4 r3 = texture2D(tRayLight, vUv + vec2( off.x,  off.y));

          float z0 = getLinearViewZ(texture2D(tDepth, vUv + vec2(-off.x, -off.y)).r);
          float z1 = getLinearViewZ(texture2D(tDepth, vUv + vec2( off.x, -off.y)).r);
          float z2 = getLinearViewZ(texture2D(tDepth, vUv + vec2(-off.x,  off.y)).r);
          float z3 = getLinearViewZ(texture2D(tDepth, vUv + vec2( off.x,  off.y)).r);

          float w0 = exp(-abs(z0 - zC) * 2.15);
          float w1 = exp(-abs(z1 - zC) * 2.15);
          float w2 = exp(-abs(z2 - zC) * 2.15);
          float w3 = exp(-abs(z3 - zC) * 2.15);
          float wSum = w0 + w1 + w2 + w3;
          vec4 raySample = (wSum > 0.001)
            ? (r0 * w0 + r1 * w1 + r2 * w2 + r3 * w3) / wSum
            : texture2D(tRayLight, vUv);

          vec3 litCol = max(vec3(0.0), base.rgb * raySample.a + raySample.rgb);
          gl_FragColor = vec4(litCol, base.a);
        }
      `,
    });

    this.rayQuad = new FullScreenQuad(this.rayMaterial);
    this.upsampleQuad = new FullScreenQuad(this.upsampleMaterial);
  }

  private syncHalfTargetSize() {
    const scale = this.uniforms.uQualityTier.value > 1.5 ? 0.65 : 0.46;
    const hw = Math.max(192, Math.floor(this.logicalW * scale));
    const hh = Math.max(108, Math.floor(this.logicalH * scale));
    if (this.rtHalf.width !== hw || this.rtHalf.height !== hh) {
      this.rtHalf.setSize(hw, hh);
    }
    this.uniforms.uTexelSize.value.set(1 / hw, 1 / hh);
    this.uniforms.uDepthTexelSize.value.set(1 / this.logicalW, 1 / this.logicalH);
    this.upsampleUniforms.uHalfTexel.value.set(1 / hw, 1 / hh);
  }

  public setSize(width: number, height: number) {
    this.logicalW = Math.max(1, width);
    this.logicalH = Math.max(1, height);
    this.syncHalfTargetSize();
  }

  public render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    this.syncHalfTargetSize();
    const depthTex = readBuffer.depthTexture ?? readBuffer.texture;

    // Sub-pass A: Half-Res Ray Tracing (SSR + SSGI + GTAO + Volumetric Shafts)
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = depthTex;
    renderer.setRenderTarget(this.rtHalf);
    this.rayQuad.render(renderer);

    // Sub-pass B: Fast Full-Res Depth-Aware Bilateral Composite
    this.upsampleUniforms.tDiffuse.value = readBuffer.texture;
    this.upsampleUniforms.tDepth.value = depthTex;
    this.upsampleUniforms.tRayLight.value = this.rtHalf.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.upsampleQuad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear(renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil);
      this.upsampleQuad.render(renderer);
    }
  }

  public dispose() {
    this.rtHalf.dispose();
    this.rayMaterial.dispose();
    this.upsampleMaterial.dispose();
    this.rayQuad.dispose();
    this.upsampleQuad.dispose();
  }
}

// Broadcast HD filmic grading + FXAA 3.11 edge smoothing + CAS-style adaptive micro-sharpening
const CINEMA_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.22 },
    uWarmth: { value: 0.0 },
    uSaturation: { value: 1.1 },
    uContrast: { value: 1.07 },
    uSharpness: { value: 0.36 },
    uFxaa: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uVignette;
    uniform float uWarmth;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uSharpness;
    uniform float uFxaa;
    varying vec2 vUv;

    float getLuma(vec3 rgb) {
      return dot(rgb, vec3(0.299, 0.587, 0.114));
    }

    vec3 applyFxaa(vec2 uv, vec2 texel, vec3 center) {
      vec3 rgbNW = texture2D(tDiffuse, uv + vec2(-texel.x, -texel.y)).rgb;
      vec3 rgbNE = texture2D(tDiffuse, uv + vec2(texel.x, -texel.y)).rgb;
      vec3 rgbSW = texture2D(tDiffuse, uv + vec2(-texel.x, texel.y)).rgb;
      vec3 rgbSE = texture2D(tDiffuse, uv + vec2(texel.x, texel.y)).rgb;

      float lumaNW = getLuma(rgbNW);
      float lumaNE = getLuma(rgbNE);
      float lumaSW = getLuma(rgbSW);
      float lumaSE = getLuma(rgbSE);
      float lumaM  = getLuma(center);

      float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
      float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
      float lumaRange = lumaMax - lumaMin;
      if (lumaRange < max(0.0312, lumaMax * 0.125)) return center;

      vec2 dir;
      dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
      dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

      float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 1.0 / 128.0);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * texel;

      vec3 rgbA = 0.5 * (
        texture2D(tDiffuse, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(tDiffuse, uv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(tDiffuse, uv + dir * -0.5).rgb +
        texture2D(tDiffuse, uv + dir * 0.5).rgb
      );
      float lumaB = getLuma(rgbB);
      if (lumaB < lumaMin || lumaB > lumaMax) return rgbA;
      return rgbB;
    }

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(vec3(0.0), tex.rgb);

      if (uFxaa > 0.5) {
        col = applyFxaa(vUv, texel, col);
      }

      // Lightweight 4-tap adaptive micro-sharpening for broadcast HD turf & jersey clarity
      if (uSharpness > 0.001) {
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
        vec3 mn = min(col, min(min(n, s), min(e, w)));
        vec3 mx = max(col, max(max(n, s), max(e, w)));
        vec3 avg = (n + s + e + w) * 0.25;
        vec3 highPass = col - avg;
        float localContrast = dot(mx - mn, vec3(0.299, 0.587, 0.114));
        float adaptive = uSharpness * clamp(1.0 - localContrast * 0.9, 0.18, 1.0);
        col = clamp(col + highPass * adaptive, vec3(0.0), vec3(4.0));
      }

      // Gentle filmic S-curve contrast (deep lush shadows, clean crisp highlights)
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle warm-key / cool-shadow split toning
      float shadowMask = 1.0 - smoothstep(0.0, 0.55, luma);
      col.r *= (1.0 + uWarmth * 0.055 - shadowMask * 0.015);
      col.b *= (1.0 - uWarmth * 0.055 + shadowMask * 0.025);

      // Soft cinema edge vignette keeping pitch center vibrant
      float d = length(vUv - 0.5) * 1.414;
      float vig = 1.0 - smoothstep(0.72, 1.44, d) * uVignette;
      col *= vig;
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

function formatClockSimple(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export interface Engine3DCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchOver: (stats: MatchStats, homeScore: number, awayScore: number) => void;
}

export class SoccerEngine3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private ssrtPass: SSRTRayTracePass | null = null;
  private cinemaPass: ShaderPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private stadium: StadiumRig;
  private isSoftwareGl: boolean;

  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballMaps: { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture };
  private ballShadowTex: THREE.CanvasTexture;

  private selectionGroup: THREE.Group;
  private selectionArrow: THREE.Mesh;
  private selectionArrowMat: THREE.MeshBasicMaterial;
  private floatingMarker: THREE.Mesh;
  private passTargetRing: THREE.Mesh;

  private particleMesh: THREE.InstancedMesh;
  private particles: TurfParticle[] = [];

  private homeKit: TeamKit;
  private awayKit: TeamKit;
  private difficulty: Difficulty;
  private duration: MatchDuration;
  private isCupMode: boolean;
  private cameraPreset: CameraPreset;
  private timeOfDay: TimeOfDay;
  private weather: Weather;
  private graphicsQuality: GraphicsQuality = 'HIGH';
  private stadiumStyle: StadiumStyle = 'CLASSIC';
  private starConfig: StarPlayerSave | null;
  private callbacks: Engine3DCallbacks;

  private players: SimPlayer[] = [];
  private refSim!: RefSim;
  private linesmen: LinesmanSim[] = [];
  private sidelineReserves: SidelineReserveSim[] = [];
  private coaches: CoachSim[] = [];
  private pitchStaff: PitchStaffSim[] = [];
  private offsideLinesGroup!: THREE.Group;
  private offsideDefLine!: THREE.Mesh;
  private offsideAtkLine!: THREE.Mesh;
  private offsideDefCurtain!: THREE.Mesh;
  private offsideAtkCurtain!: THREE.Mesh;
  private offsideCorridorMesh!: THREE.Mesh;

  private controlledPlayer: SimPlayer | null = null;
  private starPlayer: SimPlayer | null = null;
  private homeChaserId = -1;
  private homeCoverId = -1;
  private awayChaserId = -1;
  private awayCoverId = -1;
  private ball: BallState = this.createBallState();

  private phase: MatchPhase = 'INTRO';
  private phaseTimer = 0;
  private introElapsed = 0;
  private kickoffSide: TeamSide = 'HOME';
  private half: 1 | 2 = 1;
  private timeLeft = 120;
  private elapsed = 0;
  private isOvertime = false;
  private paused = false;
  private disposed = false;
  private running = false;
  private frameId = 0;
  private lastTs = 0;
  private hudEmitAccum = 0;
  private possessionAccum = 0;
  private lastJumboKey = '';
  private webglError = false;

  // PES-style Replay Mode rolling buffer & playback state
  private replayFrames: ReplayFrame[] = [];
  private replaySampleAccum = 0;
  private replayActive = false;
  private replayPlaying = false;
  private replaySpeed = 1;
  private replayCursor = 0; // frame float index (0 .. replayFrames.length - 1)
  private replayCameraMode: ReplayCameraMode = 'ORBIT';
  private replayFocusIndex = -1; // -1 = Ball, 0..N-1 = players index
  private replayOrbitYaw = 0.52;
  private replayOrbitPitch = 0.34;
  private replayOrbitDist = 11.5;
  private replayEmitAccum = 0;
  private replayOnUpdate: ((snap: ReplayStateSnapshot) => void) | null = null;
  private savedReplayRestore: {
    cameraPos: THREE.Vector3;
    cameraLook: THREE.Vector3;
    ballPos: THREE.Vector3;
    ballQuat: THREE.Quaternion;
    ballShadowPos: THREE.Vector3;
    ballShadowScale: THREE.Vector3;
    selectionVisible: boolean;
    passTargetVisible: boolean;
    players: Array<{ x: number; z: number; angle: number; visible: boolean }>;
    ref?: { x: number; z: number; angle: number };
  } | null = null;

  private shakeIntensity = 0;
  private goalCrowdBoost = 0;
  private foulCooldown = 0;
  private shotCharge = 0;
  private chargingShot = false;
  private isFinesseShot = false;
  private chargeKind: 'SHOT' | 'PASS' | 'LOB' | null = null;
  private lastChargeBucket = -1;
  private phaseHint: string | null = null;
  private goalBanner: HudSnapshot['goalBanner'] = null;
  private cardBanner: HudSnapshot['cardBanner'] = null;
  private cardCutsceneElapsed = 0;
  private cardOffender: SimPlayer | null = null;
  private offsideBanner: HudSnapshot['offsideBanner'] = null;
  private replayElapsed = 0;
  private pendingOffside: PendingOffside | null = null;
  private activeOffsideReplay: ActiveOffsideReplay | null = null;
  private pendingSetPiece: {
    side: TeamSide;
    x: number;
    z: number;
    kind: 'FREE_KICK' | 'PENALTY' | 'OFFSIDE_KICK' | 'THROW_IN' | 'CORNER' | 'GOAL_KICK';
  } | null = null;
  private setPieceSide: TeamSide | null = null;
  private setPieceKind: 'FREE_KICK' | 'PENALTY' | 'OFFSIDE_KICK' | 'THROW_IN' | 'CORNER' | 'GOAL_KICK' | null = null;
  private setPieceSpotX = 0;
  private setPieceSpotZ = 0;
  private setPieceTaker: SimPlayer | null = null;
  private activeCelebration: GoalCelebration | null = null;
  private celebrationElapsed = 0;
  private goalScorer: SimPlayer | null = null;
  private stats: MatchStats = this.emptyStats();

  private input: InputState = {
    moveX: 0,
    moveY: 0,
    shootHeld: false,
    shootJustPressed: false,
    shootJustReleased: false,
    passJustPressed: false,
    passHeld: false,
    passJustReleased: false,
    lobJustPressed: false,
    lobHeld: false,
    lobJustReleased: false,
    sprintHeld: false,
    tackleJustPressed: false,
  };

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    homeKit: TeamKit,
    awayKit: TeamKit,
    difficulty: Difficulty,
    duration: MatchDuration,
    isCupMode: boolean,
    cameraPreset: CameraPreset,
    timeOfDay: TimeOfDay,
    weather: Weather,
    starConfig: StarPlayerSave | null,
    callbacks: Engine3DCallbacks,
    graphicsQuality: GraphicsQuality = 'HIGH',
    stadiumStyle: StadiumStyle = 'CLASSIC'
  ) {
    this.graphicsQuality = graphicsQuality;
    this.stadiumStyle = stadiumStyle;
    this.container = container;
    this.homeKit = homeKit;
    this.awayKit = awayKit;
    this.difficulty = difficulty;
    this.duration = duration;
    this.isCupMode = isCupMode;
    this.cameraPreset = starConfig ? 'PLAYER' : cameraPreset;
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.starConfig = starConfig;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglError = true;
      this.emitHud(true);
    };
    this.onContextRestoredBound = () => {
      this.webglError = false;
      this.emitHud(true);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1a28);
    this.scene.fog = new THREE.FogExp2(0x0c1a28, 0.0038);

    // Environment map will be tailored to stadium sky, lush green pitch bounce & floodlights in applyAtmosphere
    this.scene.environmentIntensity = 0.72;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(320, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 780);
    this.camera.position.set(0, 22, 42);
    _smoothLook.set(0, 0.6, 0);
    this.camera.lookAt(_smoothLook);

    // High-definition broadcast 4-point stadium lighting (key + sky/turf hemi + rim + cross-fill)
    this.hemiLight = new THREE.HemisphereLight(0x9ac6fa, 0x1e4d28, 0.62);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.25);
    this.keyLight.position.set(24, 42, 28);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 115;
    this.keyLight.shadow.camera.left = -36;
    this.keyLight.shadow.camera.right = 36;
    this.keyLight.shadow.camera.top = 26;
    this.keyLight.shadow.camera.bottom = -26;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.022;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cb8ff, 0.78);
    this.rimLight.position.set(-34, 24, -38);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xffecd0, 0.42);
    this.fillLight.position.set(-32, 20, 34);
    this.scene.add(this.fillLight);

    // Stadium
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = createStadium(maxAniso, this.stadiumStyle);
    this.scene.add(this.stadium.group);

    // PBR Clearcoat HD Soccer Ball + high-relief stitched Sobel normalMap
    this.ballMaps = createBallMaps(maxAniso);
    const ballGeo = new THREE.SphereGeometry(FIELD.ballRadius, 32, 24);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: this.ballMaps.albedo,
      normalMap: this.ballMaps.normal,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.52,
      clearcoatRoughness: 0.24,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(0, FIELD.ballRadius, 0);
    this.scene.add(this.ballMesh);

    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const sctx = sc.getContext('2d')!;
    const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    sg.addColorStop(0, 'rgba(0,0,0,0.72)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    this.ballShadowTex = new THREE.CanvasTexture(sc);
    const bShadowGeo = new THREE.PlaneGeometry(FIELD.ballRadius * 3.25, FIELD.ballRadius * 3.25);
    const bShadowMat = new THREE.MeshBasicMaterial({
      map: this.ballShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.ballShadow = new THREE.Mesh(bShadowGeo, bShadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);

    // Directional chevron arrow cursor ONLY (>) on the turf under the controlled player — no round circle!
    this.selectionGroup = new THREE.Group();
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(0, 0.88);
    chevronShape.lineTo(0.62, -0.34);
    chevronShape.lineTo(0.32, -0.44);
    chevronShape.lineTo(0, 0.24);
    chevronShape.lineTo(-0.32, -0.44);
    chevronShape.lineTo(-0.62, -0.34);
    chevronShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevronShape);
    chevronGeo.rotateX(Math.PI / 2);

    this.selectionArrowMat = new THREE.MeshBasicMaterial({
      color: starConfig ? 0x38bdf8 : 0xf5b700,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.selectionArrow = new THREE.Mesh(chevronGeo, this.selectionArrowMat);
    this.selectionArrow.position.set(0, 0.045, 0.72);
    this.selectionGroup.add(this.selectionArrow);

    const markerGeo = new THREE.ConeGeometry(0.18, 0.34, 4);
    markerGeo.rotateX(Math.PI);
    const markerMat = new THREE.MeshBasicMaterial({ color: starConfig ? 0x38bdf8 : 0xf5b700 });
    this.floatingMarker = new THREE.Mesh(markerGeo, markerMat);
    this.floatingMarker.position.y = 2.48;
    this.selectionGroup.add(this.floatingMarker);
    this.scene.add(this.selectionGroup);

    // Minimal pass target chevron (no circle)
    const pChevShape = new THREE.Shape();
    pChevShape.moveTo(0, 0.42);
    pChevShape.lineTo(0.34, -0.18);
    pChevShape.lineTo(0.16, -0.24);
    pChevShape.lineTo(0, 0.08);
    pChevShape.lineTo(-0.16, -0.24);
    pChevShape.lineTo(-0.34, -0.18);
    pChevShape.closePath();
    const pRingGeo = new THREE.ShapeGeometry(pChevShape);
    pRingGeo.rotateX(Math.PI / 2);
    const pRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.passTargetRing = new THREE.Mesh(pRingGeo, pRingMat);
    this.passTargetRing.position.y = 0.04;
    this.passTargetRing.visible = false;
    this.scene.add(this.passTargetRing);

    // Instanced Turf Grass Blades / Confetti / Pyro Particle Pool
    const ptGeo = new THREE.BoxGeometry(0.24, 0.14, 0.05);
    const ptMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    this.particleMesh = new THREE.InstancedMesh(ptGeo, ptMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.visible = false;
    this.scene.add(this.particleMesh);

    // GPU HDR EffectComposer with single-pass Hardware DepthTexture for Ray-Traced SSR + SSGI + Contact AO (ULTRA & HIGH)
    if (!this.isSoftwareGl) {
      const dpr = this.getTargetPixelRatio();
      const rtW = Math.max(1, Math.floor(width * dpr));
      const rtH = Math.max(1, Math.floor(height * dpr));
      const useDepthRt = this.renderer.capabilities.isWebGL2;
      let depthTex1: THREE.DepthTexture | null = null;
      if (useDepthRt) {
        depthTex1 = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedIntType);
        depthTex1.format = THREE.DepthFormat;
        depthTex1.minFilter = THREE.NearestFilter;
        depthTex1.magFilter = THREE.NearestFilter;
      }

      this.composerTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType,
        samples: 0,
        depthBuffer: true,
        depthTexture: depthTex1 ?? undefined,
      });
      if (depthTex1) depthTex1.renderTarget = this.composerTarget;

      this.composer = new EffectComposer(this.renderer, this.composerTarget);
      if (useDepthRt) {
        const depthTex2 = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedIntType);
        depthTex2.format = THREE.DepthFormat;
        depthTex2.minFilter = THREE.NearestFilter;
        depthTex2.magFilter = THREE.NearestFilter;
        depthTex2.renderTarget = this.composer.renderTarget2;
        this.composer.renderTarget2.depthTexture = depthTex2;
      }

      this.composer.setPixelRatio(dpr);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      if (useDepthRt) {
        this.ssrtPass = new SSRTRayTracePass();
        this.composer.addPass(this.ssrtPass);
      }

      this.cinemaPass = new ShaderPass(CINEMA_GRADE_SHADER);
      this.cinemaPass.uniforms.uResolution.value.set(width * dpr, height * dpr);
      this.cinemaPass.uniforms.uFxaa.value = 1.0;
      this.composer.addPass(this.cinemaPass);
      this.composer.addPass(new OutputPass());
    }

    this.initOfficialsAndVarLines();
    this.initPlayers();
    this.initSidelinePersonnel();
    this.applyAtmosphere(this.timeOfDay, this.weather);
    this.setGraphicsQuality(this.graphicsQuality);
    this.resetMatch();
    this.handleResize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private getTargetPixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const rawDpr = window.devicePixelRatio || 1;
    switch (this.graphicsQuality) {
      case 'ULTRA':
        return Math.min(rawDpr, 1.0);
      case 'HIGH':
        return Math.min(rawDpr, 1.0);
      case 'MEDIUM':
        return Math.min(rawDpr, 0.85);
      case 'LOW':
        return 0.7;
    }
  }

  private updateStadiumEnvironment(timeOfDay: TimeOfDay, weather: Weather) {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    let newRt: THREE.WebGLRenderTarget;

    if (this.isSoftwareGl) {
      const room = new RoomEnvironment();
      newRt = pmrem.fromScene(room, 0.04);
    } else {
      const envScene = new THREE.Scene();
      const isDay = timeOfDay === 'DAY';
      const isRain = weather === 'RAIN';
      const isSnow = weather === 'SNOW';

      const skyCol = isDay
        ? isRain
          ? 0x62778c
          : isSnow
            ? 0xb8cde0
            : 0x6eb2f2
        : isRain
          ? 0x152538
          : 0x0d1f36;
      const groundCol = isDay
        ? isSnow
          ? 0x718d75
          : 0x457d24
        : isSnow
          ? 0x3b5848
          : 0x224a18;

      const hemi = new THREE.HemisphereLight(skyCol, groundCol, isDay ? 1.55 : 0.95);
      envScene.add(hemi);

      const sphereGeo = new THREE.SphereGeometry(28, 16, 12);
      const sphereMat = new THREE.MeshBasicMaterial({ color: skyCol, side: THREE.BackSide });
      const skySphere = new THREE.Mesh(sphereGeo, sphereMat);
      envScene.add(skySphere);

      const turfGeo = new THREE.CircleGeometry(28, 18);
      turfGeo.rotateX(-Math.PI / 2);
      const turfMat = new THREE.MeshBasicMaterial({ color: groundCol });
      const turfDisc = new THREE.Mesh(turfGeo, turfMat);
      turfDisc.position.y = -4;
      envScene.add(turfDisc);

      // Stadium Floodlight / Sun reflection cards so PBR clearcoat, aluminum goalposts & ball gleam realistically
      const cardGeo = new THREE.PlaneGeometry(7.5, 4.2);
      const towerColor = isDay ? (isRain ? 0xdbeafe : 0xfff5d6) : 0xfff0c8;
      const towerIntensity = isDay ? (isRain ? 2.4 : 4.2) : 6.2;
      const cardMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(towerColor).multiplyScalar(towerIntensity),
        side: THREE.DoubleSide,
      });
      const floodCoords: Array<[number, number, number]> = [
        [-14, 13, -12],
        [14, 13, -12],
        [-14, 13, 12],
        [14, 13, 12],
      ];
      floodCoords.forEach(([fx, fy, fz]) => {
        const card = new THREE.Mesh(cardGeo, cardMat);
        card.position.set(fx, fy, fz);
        card.lookAt(0, 0, 0);
        envScene.add(card);
      });

      // Perimeter cyan/stadium LED bounce ring for crisp jersey/cleat side rim reflections
      const ringGeo = new THREE.TorusGeometry(19, 0.45, 6, 32);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(isDay ? 0x38bdf8 : 0x0ea5e9).multiplyScalar(isDay ? 1.1 : 1.9),
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = -1.2;
      envScene.add(ring);

      newRt = pmrem.fromScene(envScene, 0.035);
      sphereGeo.dispose();
      sphereMat.dispose();
      turfGeo.dispose();
      turfMat.dispose();
      cardGeo.dispose();
      cardMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    }

    this.scene.environment = newRt.texture;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = newRt;
    pmrem.dispose();
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    this.stadium.setQuality(quality);

    const isUltra = quality === 'ULTRA';
    const isHigh = quality === 'HIGH';
    const isMed = quality === 'MEDIUM';
    const shadowsEnabled = !this.isSoftwareGl && quality !== 'LOW';
    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const shadowSize = isUltra
      ? 1024
      : isHigh
        ? 1024
        : isMed
          ? 512
          : 256;

    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.renderer.shadowMap.type =
      isUltra || isHigh ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.keyLight.castShadow = shadowsEnabled;

    // Tight frustum centered on ball action keeps 2048px/1536px shadows razor sharp with 4x lower fillrate!
    const halfX = isUltra ? 26 : isHigh ? 30 : 38;
    const halfY = isUltra ? 18 : isHigh ? 22 : 28;
    if (this.keyLight.shadow.camera.right !== halfX) {
      this.keyLight.shadow.camera.left = -halfX;
      this.keyLight.shadow.camera.right = halfX;
      this.keyLight.shadow.camera.top = halfY;
      this.keyLight.shadow.camera.bottom = -halfY;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }
    this.keyLight.shadow.bias = isUltra ? -0.00024 : -0.00032;
    this.keyLight.shadow.normalBias = isUltra ? 0.014 : 0.02;

    if (shadowsEnabled && this.keyLight.shadow.mapSize.width !== shadowSize) {
      this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
    }

    if (this.ssrtPass) {
      this.ssrtPass.enabled = !this.isSoftwareGl && (isUltra || isHigh);
      this.ssrtPass.uniforms.uQualityTier.value = isUltra ? 2.0 : 1.0;
    }
    if (this.cinemaPass) {
      this.cinemaPass.uniforms.uSharpness.value = isUltra ? 0.36 : isHigh ? 0.28 : isMed ? 0.16 : 0.0;
      this.cinemaPass.uniforms.uFxaa.value = isUltra || isHigh ? 1.0 : 0.0;
    }

    // Tier ball material reflections & clearcoat sharply across quality presets
    const ballMat = this.ballMesh.material as THREE.MeshPhysicalMaterial;
    ballMat.clearcoat = isUltra ? 0.78 : isHigh ? 0.58 : isMed ? 0.3 : 0.0;
    ballMat.envMapIntensity = isUltra ? 1.55 : isHigh ? 1.25 : isMed ? 0.65 : 0.22;

    // Tier environment lighting dynamically
    this.refreshQualityLighting();

    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
  }

  private refreshQualityLighting() {
    const isDay = this.timeOfDay === 'DAY';
    const isRain = this.weather === 'RAIN';
    const isUltra = this.graphicsQuality === 'ULTRA';
    const isHigh = this.graphicsQuality === 'HIGH';
    const isMed = this.graphicsQuality === 'MEDIUM';

    this.scene.environmentIntensity = isUltra
      ? isRain
        ? 1.02
        : 0.96
      : isHigh
        ? isRain
          ? 0.8
          : 0.74
        : isMed
          ? 0.42
          : 0.18;

    if (this.ssrtPass) {
      this.ssrtPass.uniforms.uWetness.value = isRain ? 1.0 : 0.0;
      this.ssrtPass.uniforms.uIsDay.value = isDay ? 1.0 : 0.0;
      this.ssrtPass.uniforms.uSkyColor.value.copy(this.scene.background as THREE.Color);
      this.ssrtPass.uniforms.uSunColor.value.copy(this.keyLight.color);
    }
  }

  public setAtmosphere(timeOfDay: TimeOfDay, weather: Weather) {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.applyAtmosphere(timeOfDay, weather);
  }

  private applyAtmosphere(timeOfDay: TimeOfDay, weather: Weather) {
    this.stadium.applyAtmosphere(timeOfDay, weather);
    this.updateStadiumEnvironment(timeOfDay, weather);
    const isDay = timeOfDay === 'DAY';
    const isRain = weather === 'RAIN';
    const isSnow = weather === 'SNOW';
    this.players.forEach((p) => p.rig.setWetness(isRain));
    this.refSim?.rig.setWetness(isRain);
    this.linesmen?.forEach((l) => l.rig.setWetness(isRain));
    this.sidelineReserves.forEach((s) => s.rig.setWetness(isRain));
    this.coaches.forEach((c) => c.rig.setWetness(isRain));
    this.pitchStaff.forEach((s) => s.rig.setWetness(isRain));

    if (isDay && weather === 'CLEAR') {
      this.scene.background = new THREE.Color(0x63a2de);
      this.scene.fog = new THREE.FogExp2(0xb8d4ed, 0.002);
      this.hemiLight.color.setHex(0xeaf4ff);
      this.hemiLight.groundColor.setHex(0x3a6c2d);
      this.hemiLight.intensity = 0.86;
      this.keyLight.color.setHex(0xfff5dc);
      this.keyLight.intensity = 2.65;
      this.rimLight.color.setHex(0x9ecbf8);
      this.rimLight.intensity = 0.54;
      this.fillLight.color.setHex(0xffeed4);
      this.fillLight.intensity = 0.36;
      this.renderer.toneMappingExposure = 1.02;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = 0.22;
        this.cinemaPass.uniforms.uVignette.value = 0.14;
        this.cinemaPass.uniforms.uContrast.value = 1.07;
        this.cinemaPass.uniforms.uSaturation.value = 1.13;
      }
    } else if (isDay && isRain) {
      this.scene.background = new THREE.Color(0x4c6074);
      this.scene.fog = new THREE.FogExp2(0x5c7084, 0.0044);
      this.hemiLight.color.setHex(0xa8bfd6);
      this.hemiLight.groundColor.setHex(0x284230);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xdceaff);
      this.keyLight.intensity = 1.85;
      this.rimLight.color.setHex(0x8cb4de);
      this.rimLight.intensity = 0.6;
      this.fillLight.color.setHex(0xc8dcf2);
      this.fillLight.intensity = 0.38;
      this.renderer.toneMappingExposure = 1.02;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = -0.22;
        this.cinemaPass.uniforms.uVignette.value = 0.22;
        this.cinemaPass.uniforms.uContrast.value = 1.09;
        this.cinemaPass.uniforms.uSaturation.value = 1.07;
      }
    } else if (isDay && isSnow) {
      this.scene.background = new THREE.Color(0x95b0ca);
      this.scene.fog = new THREE.FogExp2(0xc0d2e2, 0.0041);
      this.hemiLight.color.setHex(0xeef6ff);
      this.hemiLight.groundColor.setHex(0x5c7872);
      this.hemiLight.intensity = 0.82;
      this.keyLight.color.setHex(0xf6faff);
      this.keyLight.intensity = 2.1;
      this.rimLight.color.setHex(0xa8ccf0);
      this.rimLight.intensity = 0.48;
      this.fillLight.color.setHex(0xe2eefc);
      this.fillLight.intensity = 0.32;
      this.renderer.toneMappingExposure = 0.98;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = -0.28;
        this.cinemaPass.uniforms.uVignette.value = 0.18;
        this.cinemaPass.uniforms.uContrast.value = 1.06;
        this.cinemaPass.uniforms.uSaturation.value = 1.04;
      }
    } else if (!isDay && isRain) {
      this.scene.background = new THREE.Color(0x0b1624);
      this.scene.fog = new THREE.FogExp2(0x101e30, 0.0048);
      this.hemiLight.color.setHex(0x7aa0cc);
      this.hemiLight.groundColor.setHex(0x11361e);
      this.hemiLight.intensity = 0.56;
      this.keyLight.color.setHex(0xdceaff);
      this.keyLight.intensity = 2.15;
      this.rimLight.color.setHex(0x69b2ff);
      this.rimLight.intensity = 0.92;
      this.fillLight.color.setHex(0xd6e6ff);
      this.fillLight.intensity = 0.48;
      this.renderer.toneMappingExposure = 1.06;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = -0.32;
        this.cinemaPass.uniforms.uVignette.value = 0.25;
        this.cinemaPass.uniforms.uContrast.value = 1.11;
        this.cinemaPass.uniforms.uSaturation.value = 1.12;
      }
    } else if (!isDay && isSnow) {
      this.scene.background = new THREE.Color(0x12263b);
      this.scene.fog = new THREE.FogExp2(0x1c344d, 0.0044);
      this.hemiLight.color.setHex(0xa2c8ef);
      this.hemiLight.groundColor.setHex(0x2d4c49);
      this.hemiLight.intensity = 0.64;
      this.keyLight.color.setHex(0xe8f4ff);
      this.keyLight.intensity = 2.15;
      this.rimLight.color.setHex(0x88c6ff);
      this.rimLight.intensity = 0.78;
      this.fillLight.color.setHex(0xd8ebff);
      this.fillLight.intensity = 0.44;
      this.renderer.toneMappingExposure = 1.02;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = -0.36;
        this.cinemaPass.uniforms.uVignette.value = 0.24;
        this.cinemaPass.uniforms.uContrast.value = 1.09;
        this.cinemaPass.uniforms.uSaturation.value = 1.08;
      }
    } else {
      this.scene.background = new THREE.Color(0x081523);
      this.scene.fog = new THREE.FogExp2(0x0d1f33, 0.0033);
      this.hemiLight.color.setHex(0x98c2f2);
      this.hemiLight.groundColor.setHex(0x1a4d27);
      this.hemiLight.intensity = 0.62;
      this.keyLight.color.setHex(0xfff4df);
      this.keyLight.intensity = 2.28;
      this.rimLight.color.setHex(0x74b5ff);
      this.rimLight.intensity = 0.84;
      this.fillLight.color.setHex(0xffebd0);
      this.fillLight.intensity = 0.44;
      this.renderer.toneMappingExposure = 1.04;
      if (this.cinemaPass) {
        this.cinemaPass.uniforms.uWarmth.value = -0.06;
        this.cinemaPass.uniforms.uVignette.value = 0.22;
        this.cinemaPass.uniforms.uContrast.value = 1.09;
        this.cinemaPass.uniforms.uSaturation.value = 1.13;
      }
    }
    this.refreshQualityLighting();
  }

  private emptyStats(): MatchStats {
    return {
      homeScore: 0,
      awayScore: 0,
      homeShots: 0,
      awayShots: 0,
      homeShotsOnTarget: 0,
      awayShotsOnTarget: 0,
      homePasses: 0,
      awayPasses: 0,
      homePossessionTicks: 1,
      awayPossessionTicks: 1,
      homeFouls: 0,
      awayFouls: 0,
      homeOffsides: 0,
      awayOffsides: 0,
      homeYellows: 0,
      awayYellows: 0,
      homeReds: 0,
      awayReds: 0,
      goals: [],
      starGoals: 0,
      starAssists: 0,
      starPasses: 0,
      starShots: 0,
      starRating: 6.5,
    };
  }

  private createBallState(): BallState {
    return {
      x: 0, y: FIELD.ballRadius, z: 0,
      vx: 0, vy: 0, vz: 0, spin: 0, topSpin: 0,
      owner: null, gkHeld: false, carrierTimer: 0,
      lastTouchSide: null, lastTouchPlayer: null, lastPasser: null,
      stealLock: 0, shotActive: false, shotSide: null,
    };
  }

  private initPlayers() {
    this.players.forEach((p) => {
      this.scene.remove(p.rig.root);
      p.rig.dispose();
    });
    this.players = [];
    this.starPlayer = null;

    let id = 1;
    const homeRatingBoost = (this.homeKit.rating - 80) * 0.012;
    const awayRatingBoost = (this.awayKit.rating - 80) * 0.012;

    FORMATION_433.forEach((slot, idx) => {
      const isStarSlot = Boolean(this.starConfig && slot.role === this.starConfig.position);
      const name = isStarSlot && this.starConfig ? this.starConfig.name : this.homeKit.playerNames[idx] ?? `J${slot.num}`;
      const num = isStarSlot && this.starConfig ? this.starConfig.number : slot.num;
      const starAppearance: PlayerAppearanceOverrides | undefined =
        isStarSlot && this.starConfig
          ? {
              hairStyle: this.starConfig.hairStyle,
              hairColor: this.starConfig.hairColor,
              jerseyStyle: this.starConfig.jerseyStyle,
              bootColor: this.starConfig.bootColor,
              bootSoleColor: getStarBootOption(this.starConfig.bootColor).soleColor,
            }
          : undefined;
      const rig = createPlayerRig3D(
        this.homeKit,
        num,
        name,
        slot.role === 'GK',
        isStarSlot || slot.role === 'ST',
        idx,
        undefined,
        starAppearance
      );
      rig.root.position.set(slot.x, 0, slot.z);
      this.scene.add(rig.root);

      const starSpd = isStarSlot && this.starConfig ? this.starConfig.speedBonus * 0.025 + (this.starConfig.overall - 74) * 0.008 : 0;
      const starShot = isStarSlot && this.starConfig ? this.starConfig.shotBonus * 0.03 + (this.starConfig.overall - 74) * 0.01 : 0;

      const sp: SimPlayer = {
        id: id++, side: 'HOME', role: slot.role, name, number: num, isStar: isStarSlot,
        x: slot.x, z: slot.z, vx: 0, vz: 0, angle: Math.PI / 2,
        homeX: slot.x, homeZ: slot.z, stamina: 1, stridePhase: idx * 0.9,
        kickCooldown: 0, dribbleCooldown: 0, brakeTimer: 0, kickSwing: 0, kickKind: 'SHOT',
        tackleTimer: 0, tackleCooldown: 0, stunTimer: 0, diveTimer: 0, diveDir: 0,
        diveHeight: 0.5, diveTargetX: slot.x, diveTargetZ: slot.z,
        dribbleTouchPulse: 0, lastStrideHalf: 0,
        runActiveTimer: 0, runCooldown: Math.random() * 1.4, runTargetX: slot.x, runTargetZ: slot.z,
        speedMult: 1 + homeRatingBoost + starSpd,
        shotMult: 1 + homeRatingBoost + starShot,
        yellowCards: 0,
        redCard: false,
        tackledCleanBall: false,
        rig,
      };
      this.players.push(sp);
      if (isStarSlot) this.starPlayer = sp;
    });

    FORMATION_433.forEach((slot, idx) => {
      const mx = -slot.x;
      const mz = -slot.z;
      const name = this.awayKit.playerNames[idx] ?? `A${slot.num}`;
      const rig = createPlayerRig3D(this.awayKit, slot.num, name, slot.role === 'GK', slot.role === 'ST', idx + 3);
      rig.root.position.set(mx, 0, mz);
      this.scene.add(rig.root);
      this.players.push({
        id: id++, side: 'AWAY', role: slot.role, name, number: slot.num, isStar: false,
        x: mx, z: mz, vx: 0, vz: 0, angle: -Math.PI / 2,
        homeX: mx, homeZ: mz, stamina: 1, stridePhase: idx * 1.15,
        kickCooldown: 0, dribbleCooldown: 0, brakeTimer: 0, kickSwing: 0, kickKind: 'SHOT',
        tackleTimer: 0, tackleCooldown: 0, stunTimer: 0, diveTimer: 0, diveDir: 0,
        diveHeight: 0.5, diveTargetX: mx, diveTargetZ: mz,
        dribbleTouchPulse: 0, lastStrideHalf: 0,
        runActiveTimer: 0, runCooldown: Math.random() * 1.4, runTargetX: mx, runTargetZ: mz,
        speedMult: 1 + awayRatingBoost,
        shotMult: 1 + awayRatingBoost,
        yellowCards: 0,
        redCard: false,
        tackledCleanBall: false,
        rig,
      });
    });

    this.controlledPlayer = this.starPlayer ?? this.players.find((p) => p.side === 'HOME' && p.role === 'ST') ?? null;
  }

  private initOfficialsAndVarLines() {
    const refRig = createOfficialRig3D('REF', 1);
    refRig.root.position.set(0, 0, -10);
    this.scene.add(refRig.root);
    this.refSim = {
      x: 0, z: -10, vx: 0, vz: 0, angle: 0, stridePhase: 0,
      cardState: 'NONE', whistleTimer: 0, rig: refRig,
    };

    const lmTopRig = createOfficialRig3D('LINEMAN', 2);
    const lmTopZ = -FIELD.halfWidth - 0.58; // Stays cleanly in touchline corridor in front of Technical Areas
    lmTopRig.root.position.set(18, 0, lmTopZ);
    this.scene.add(lmTopRig.root);

    const lmBotRig = createOfficialRig3D('LINEMAN', 3);
    lmBotRig.root.position.set(-18, 0, FIELD.halfWidth + 1.0);
    this.scene.add(lmBotRig.root);

    this.linesmen = [
      {
        x: 18, z: lmTopZ, vx: 0, vz: 0, angle: 0,
        stridePhase: 0, flagRaised: false, halfSide: 'RIGHT', rig: lmTopRig,
      },
      {
        x: -18, z: FIELD.halfWidth + 1.0, vx: 0, vz: 0, angle: Math.PI,
        stridePhase: 0, flagRaised: false, halfSide: 'LEFT', rig: lmBotRig,
      },
    ];

    // 3D VAR Offside Replay Lines across the full pitch width
    this.offsideLinesGroup = new THREE.Group();
    this.offsideLinesGroup.visible = false;
    const pitchW = FIELD.halfWidth * 2;

    const lineGeo = new THREE.PlaneGeometry(0.24, pitchW);
    lineGeo.rotateX(-Math.PI / 2);
    const defLineMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false,
    });
    const atkLineMat = new THREE.MeshBasicMaterial({
      color: 0xef4444, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false,
    });
    this.offsideDefLine = new THREE.Mesh(lineGeo, defLineMat);
    this.offsideDefLine.position.y = 0.055;
    this.offsideAtkLine = new THREE.Mesh(lineGeo.clone(), atkLineMat);
    this.offsideAtkLine.position.y = 0.058;

    const curtainGeo = new THREE.PlaneGeometry(pitchW, 1.85);
    curtainGeo.rotateY(Math.PI / 2);
    const defCurtainMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false,
    });
    const atkCurtainMat = new THREE.MeshBasicMaterial({
      color: 0xef4444, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
    });
    this.offsideDefCurtain = new THREE.Mesh(curtainGeo, defCurtainMat);
    this.offsideDefCurtain.position.y = 0.93;
    this.offsideAtkCurtain = new THREE.Mesh(curtainGeo.clone(), atkCurtainMat);
    this.offsideAtkCurtain.position.y = 0.93;

    const corridorGeo = new THREE.PlaneGeometry(1, pitchW);
    corridorGeo.rotateX(-Math.PI / 2);
    const corridorMat = new THREE.MeshBasicMaterial({
      color: 0xef4444, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
    });
    this.offsideCorridorMesh = new THREE.Mesh(corridorGeo, corridorMat);
    this.offsideCorridorMesh.position.y = 0.048;

    this.offsideLinesGroup.add(
      this.offsideCorridorMesh,
      this.offsideDefLine,
      this.offsideAtkLine,
      this.offsideDefCurtain,
      this.offsideAtkCurtain
    );
    this.scene.add(this.offsideLinesGroup);
  }

  private pickTrainingBibColor(kitPrimary: string, preferOrange: boolean): string {
    const col = new THREE.Color(kitPrimary);
    const hsl = { h: 0, s: 0, l: 0 };
    col.getHSL(hsl);
    if (preferOrange) {
      // Avoid blending into orange/red jerseys: switch to neon lime if kit hue is warm orange
      return hsl.h < 0.14 || hsl.h > 0.9 ? '#A3E635' : '#FB923C';
    }
    return hsl.h > 0.42 && hsl.h < 0.62 ? '#FACC15' : '#22D3EE';
  }

  private initSidelinePersonnel() {
    this.sidelineReserves.forEach((s) => {
      this.scene.remove(s.rig.root);
      s.rig.dispose();
    });
    this.coaches.forEach((c) => {
      this.scene.remove(c.rig.root);
      c.rig.dispose();
    });
    this.sidelineReserves = [];
    this.coaches = [];

    const seatZ = -FIELD.halfWidth - 2.7; // Matches stadium3d dugout seat center (-34.70)
    const seatSlots = [-2, -1, 1, 2]; // 4 reserves seated cleanly across the 7-seat dugout

    const setupTeamSideline = (side: TeamSide, kit: TeamKit, dugoutX: number, seedOffset: number) => {
      const bibColor = this.pickTrainingBibColor(kit.primary, side === 'HOME');
      const sign = side === 'HOME' ? -1 : 1;

      // 1. Seated bench substitutes wearing training bibs
      seatSlots.forEach((slot, idx) => {
        const sx = dugoutX + slot * 1.08;
        const num = 12 + idx;
        const name = kit.playerNames[(idx + 7) % kit.playerNames.length] ?? `RES${num}`;
        const rig = createPlayerRig3D(kit, num, name, idx === 0, false, seedOffset + idx * 3, bibColor);
        rig.root.position.set(sx, 0, seatZ);
        this.scene.add(rig.root);
        this.sidelineReserves.push({
          side,
          kind: 'BENCH',
          pose: 'BENCH_SIT',
          x: sx,
          z: seatZ,
          vx: 0,
          angle: 0,
          stridePhase: idx * 0.8,
          phaseOffset: idx * 1.35 + (side === 'AWAY' ? 0.7 : 0),
          shuttleMinX: sx,
          shuttleMaxX: sx,
          optionalOnLow: idx >= 2,
          rig,
        });
      });

      // 2. Warm-up substitutes right in front of the bench: running + lunge stretch + high-knees/side stretch
      const minRunX = side === 'HOME' ? -16.4 : 11.0;
      const maxRunX = side === 'HOME' ? -11.0 : 16.4;
      const runStartX = (minRunX + maxRunX) * 0.5;
      const runZ = -FIELD.halfWidth - 1.32; // -33.32 inside technical zone frontage, behind linesman (-32.58)
      const runnerRig = createPlayerRig3D(kit, 17, 'RES17', false, false, seedOffset + 14, bibColor);
      runnerRig.root.position.set(runStartX, 0, runZ);
      this.scene.add(runnerRig.root);
      this.sidelineReserves.push({
        side,
        kind: 'WARMUP_RUN',
        pose: 'WARMUP_JOG',
        x: runStartX,
        z: runZ,
        vx: side === 'HOME' ? 2.9 : -2.9,
        angle: side === 'HOME' ? Math.PI / 2 : -Math.PI / 2,
        stridePhase: 0.4,
        phaseOffset: side === 'HOME' ? 0.3 : 2.1,
        shuttleMinX: minRunX,
        shuttleMaxX: maxRunX,
        optionalOnLow: false,
        rig: runnerRig,
      });

      // Lunge stretcher in front of outer dugout bay
      const lungeX = dugoutX + sign * 3.6; // -15.1 (Home), +15.1 (Away)
      const stretchZ = -FIELD.halfWidth - 1.82; // -33.82 directly in front of bench glass
      const lungeRig = createPlayerRig3D(kit, 18, 'RES18', false, false, seedOffset + 17, bibColor);
      lungeRig.root.position.set(lungeX, 0, stretchZ);
      this.scene.add(lungeRig.root);
      this.sidelineReserves.push({
        side,
        kind: 'WARMUP_LUNGE',
        pose: 'WARMUP_STRETCH_LUNGE',
        x: lungeX,
        z: stretchZ,
        vx: 0,
        angle: side === 'HOME' ? 0.24 : -0.24,
        stridePhase: 0,
        phaseOffset: side === 'HOME' ? 0.5 : 1.9,
        shuttleMinX: lungeX,
        shuttleMaxX: lungeX,
        optionalOnLow: false,
        rig: lungeRig,
      });

      // Dynamic high-knees / side & toe stretcher beside lunge player
      const dynX = dugoutX + sign * 1.1; // -12.6 (Home), +12.6 (Away)
      const dynRig = createPlayerRig3D(kit, 19, 'RES19', false, false, seedOffset + 21, bibColor);
      dynRig.root.position.set(dynX, 0, stretchZ);
      this.scene.add(dynRig.root);
      this.sidelineReserves.push({
        side,
        kind: 'WARMUP_DYNAMIC',
        pose: 'WARMUP_HIGH_KNEES',
        x: dynX,
        z: stretchZ,
        vx: 0,
        angle: side === 'HOME' ? 0.14 : -0.14,
        stridePhase: 0,
        phaseOffset: side === 'HOME' ? 1.1 : 3.4,
        shuttleMinX: dynX,
        shuttleMaxX: dynX,
        optionalOnLow: true,
        rig: dynRig,
      });

      // 3. Head Coach ("Técnico") inside the inner side of the painted Technical Area
      const coachBaseX = side === 'HOME' ? -8.3 : 8.3;
      const coachZ = -FIELD.halfWidth - 1.38; // -33.38 clearly inside Technical Area (-34.30..-32.92)
      const coachRig = createCoachRig3D(kit, side === 'HOME', seedOffset + 2);
      coachRig.root.position.set(coachBaseX, 0, coachZ);
      this.scene.add(coachRig.root);
      this.coaches.push({
        side,
        baseX: coachBaseX,
        x: coachBaseX,
        z: coachZ,
        vx: 0,
        angle: 0,
        stridePhase: 0,
        phaseOffset: side === 'HOME' ? 0.2 : 2.6,
        state: 'ARMS_CROSSED',
        rig: coachRig,
      });
    };

    setupTeamSideline('HOME', this.homeKit, -11.5, 2);
    setupTeamSideline('AWAY', this.awayKit, 11.5, 9);

    // 4. Pitch-side Broadcast Crew, Ball Kids ("Gandulas") & Crowd-Facing Security Stewards
    this.pitchStaff.forEach((s) => {
      this.scene.remove(s.rig.root);
      s.rig.dispose();
    });
    this.pitchStaff = [];

    const addStaff = (cfg: {
      role: PitchStaffRole;
      x: number;
      z: number;
      baseAngle: number;
      walkAxis?: 'NONE' | 'X' | 'Z';
      walkMin?: number;
      walkMax?: number;
      speed?: number;
      dir?: number;
      phaseOffset?: number;
      trackBall?: boolean;
      showOnHigh: boolean;
      hideInTraining?: boolean;
      isTripodOperator?: boolean;
      variantIndex: number;
    }) => {
      const rig = createPitchStaffRig3D(cfg.role, cfg.variantIndex, {
        isTripodOperator: cfg.isTripodOperator,
      });
      rig.root.position.set(cfg.x, 0, cfg.z);
      rig.root.rotation.y = cfg.baseAngle;
      this.scene.add(rig.root);
      this.pitchStaff.push({
        role: cfg.role,
        x: cfg.x,
        z: cfg.z,
        baseX: cfg.x,
        baseZ: cfg.z,
        walkAxis: cfg.walkAxis ?? 'NONE',
        walkMin: cfg.walkMin ?? cfg.x,
        walkMax: cfg.walkMax ?? cfg.x,
        speed: cfg.speed ?? 0,
        dir: cfg.dir ?? 1,
        angle: cfg.baseAngle,
        baseAngle: cfg.baseAngle,
        stridePhase: (cfg.phaseOffset ?? 0) * 1.4,
        phaseOffset: cfg.phaseOffset ?? 0,
        trackBall: cfg.trackBall ?? false,
        showOnHigh: cfg.showOnHigh,
        hideInTraining: cfg.hideInTraining,
        rig,
      });
    };

    // 4a. CAMERAMANS behind both goals (4 tripod operators right behind stadium TV tripods + 2 mobile shoulder-cam operators)
    const camSpecs: Array<[number, number, number, boolean, boolean]> = [
      [-FIELD.halfLength - 3.68, -7.8, Math.PI / 2, true, true],
      [-FIELD.halfLength - 3.68, 7.8, Math.PI / 2, true, true],
      [FIELD.halfLength + 3.68, -7.8, -Math.PI / 2, true, true],
      [FIELD.halfLength + 3.68, 7.8, -Math.PI / 2, true, true],
      [-FIELD.halfLength - 3.45, -13.8, Math.PI / 2, false, false],
      [FIELD.halfLength + 3.45, 13.8, -Math.PI / 2, false, false],
    ];
    camSpecs.forEach(([cx, cz, baseAngle, isTripod, showHigh], idx) => {
      addStaff({
        role: 'CAMERAMAN',
        x: cx,
        z: cz,
        baseAngle,
        trackBall: true,
        phaseOffset: idx * 1.15,
        showOnHigh: showHigh,
        isTripodOperator: isTripod,
        variantIndex: idx + 3,
      });
    });

    // 4b. GANDULAS walking & watching behind the advertising boards (South curb, North wing boards, West/East endline boards)
    const gandulaSpecs: Array<{
      x: number;
      z: number;
      baseAngle: number;
      axis: 'X' | 'Z';
      min: number;
      max: number;
      showHigh: boolean;
    }> = [
      // South foreground corridor (behind 0.32m curb — clearly visible walking & watching!)
      { x: -35, z: FIELD.halfWidth + 5.35, baseAngle: Math.PI, axis: 'X', min: -42, max: -28, showHigh: true },
      { x: -13, z: FIELD.halfWidth + 5.35, baseAngle: Math.PI, axis: 'X', min: -20, max: -7, showHigh: true },
      { x: 13, z: FIELD.halfWidth + 5.35, baseAngle: Math.PI, axis: 'X', min: 7, max: 20, showHigh: true },
      { x: 35, z: FIELD.halfWidth + 5.35, baseAngle: Math.PI, axis: 'X', min: 28, max: 42, showHigh: true },
      // North wing corridor (behind 1.15m LED boards outside dugouts & tunnel)
      { x: -31, z: -FIELD.halfWidth - 5.25, baseAngle: 0, axis: 'X', min: -37, max: -25, showHigh: false },
      { x: 31, z: -FIELD.halfWidth - 5.25, baseAngle: 0, axis: 'X', min: 25, max: 37, showHigh: false },
      // West & East endline corridors (behind goal-line LED boards)
      { x: -FIELD.halfLength - 5.85, z: -15.5, baseAngle: Math.PI / 2, axis: 'Z', min: -20, max: -11, showHigh: false },
      { x: FIELD.halfLength + 5.85, z: 15.5, baseAngle: -Math.PI / 2, axis: 'Z', min: 11, max: 20, showHigh: false },
    ];
    gandulaSpecs.forEach((g, idx) => {
      addStaff({
        role: 'GANDULA',
        x: g.x,
        z: g.z,
        baseAngle: g.baseAngle,
        walkAxis: g.axis,
        walkMin: g.min,
        walkMax: g.max,
        speed: 1.55 + (idx % 3) * 0.14,
        dir: idx % 2 === 0 ? 1 : -1,
        phaseOffset: idx * 1.42,
        trackBall: true,
        showOnHigh: g.showHigh,
        variantIndex: idx + 1,
      });
    });

    // 4c. SEGURANÇAS looking outward at the crowd behind both goals AND behind North/South sideline boards
    const securitySpots: Array<[number, number, number, boolean]> = [
      // Behind West goal adboard facing West stands (-Math.PI / 2)
      [-FIELD.halfLength - 6.45, -22, -Math.PI / 2, false],
      [-FIELD.halfLength - 6.45, -10, -Math.PI / 2, true],
      [-FIELD.halfLength - 6.45, 10, -Math.PI / 2, true],
      [-FIELD.halfLength - 6.45, 22, -Math.PI / 2, false],
      // Behind East goal adboard facing East stands (+Math.PI / 2)
      [FIELD.halfLength + 6.45, -22, Math.PI / 2, false],
      [FIELD.halfLength + 6.45, -10, Math.PI / 2, true],
      [FIELD.halfLength + 6.45, 10, Math.PI / 2, true],
      [FIELD.halfLength + 6.45, 22, Math.PI / 2, false],
      // Behind North sideline adboard facing North stands (Math.PI)
      [-39, -FIELD.halfWidth - 5.85, Math.PI, false],
      [-21, -FIELD.halfWidth - 5.85, Math.PI, true],
      [21, -FIELD.halfWidth - 5.85, Math.PI, true],
      [39, -FIELD.halfWidth - 5.85, Math.PI, false],
      // Behind South sideline curb facing South stands (0)
      [-24, FIELD.halfWidth + 6.35, 0, true],
      [0, FIELD.halfWidth + 6.35, 0, false],
      [24, FIELD.halfWidth + 6.35, 0, true],
    ];
    securitySpots.forEach(([sx, sz, faceAngle, showHigh], idx) => {
      addStaff({
        role: 'SECURITY',
        x: sx,
        z: sz,
        baseAngle: faceAngle,
        phaseOffset: idx * 0.95,
        trackBall: false,
        showOnHigh: showHigh,
        hideInTraining: true,
        variantIndex: idx + 5,
      });
    });
  }

  public resetMatch() {
    this.stats = this.emptyStats();
    this.half = 1;
    this.timeLeft = this.duration / 2;
    this.elapsed = 0;
    this.introElapsed = 0;
    this.isOvertime = false;
    this.goalBanner = null;
    this.cardBanner = null;
    this.cardCutsceneElapsed = 0;
    this.cardOffender = null;
    this.offsideBanner = null;
    this.replayElapsed = 0;
    this.pendingOffside = null;
    this.activeOffsideReplay = null;
    this.pendingSetPiece = null;
    this.setPieceSide = null;
    this.setPieceKind = null;
    this.setPieceTaker = null;
    this.foulCooldown = 0;
    if (this.offsideLinesGroup) this.offsideLinesGroup.visible = false;
    this.stadium.setTeamColors(
      this.homeKit.primary,
      this.awayKit.primary,
      this.homeKit.secondary,
      this.homeKit.shortName,
      this.awayKit.secondary
    );
    this.players.forEach((p) => {
      p.yellowCards = 0;
      p.redCard = false;
      p.tackledCleanBall = false;
      p.rig.root.visible = true;
    });
    this.activeCelebration = null;
    this.celebrationElapsed = 0;
    this.goalScorer = null;
    this.phaseHint = null;
    this.shotCharge = 0;
    this.chargingShot = false;
    this.isFinesseShot = false;
    this.chargeKind = null;
    this.shakeIntensity = 0;
    this.goalCrowdBoost = 0.65;
    this.particles = [];
    this.particleMesh.visible = false;
    this.lastJumboKey = '';
    this.paused = false;
    this.replayFrames = [];
    this.replaySampleAccum = 0;
    this.replayActive = false;
    this.replayPlaying = false;
    this.replayCursor = 0;
    this.savedReplayRestore = null;

    this.setupIntro();
    this.emitHud(true);
  }

  private setupIntro() {
    this.phase = 'INTRO';
    this.phaseTimer = 4.5;
    this.introElapsed = 0;
    this.goalCrowdBoost = 0.65;
    this.ball = this.createBallState();
    this.ball.x = 0;
    this.ball.y = FIELD.ballRadius;
    this.ball.z = 0;

    if (this.refSim) {
      this.refSim.x = 0;
      this.refSim.z = -FIELD.halfWidth + 5.8;
      this.refSim.vx = 0;
      this.refSim.vz = 4.4;
      this.refSim.angle = 0;
      this.refSim.cardState = 'NONE';
      this.refSim.whistleTimer = 0;
    }
    this.linesmen.forEach((l) => {
      l.flagRaised = false;
      l.x = l.halfSide === 'RIGHT' ? 18 : -18;
      l.vx = 0;
      l.vz = 0;
    });

    let hIdx = 0;
    let aIdx = 0;
    this.players.forEach((p) => {
      p.vx = 0;
      p.vz = 4.2;
      p.angle = 0;
      p.kickCooldown = 0;
      p.dribbleCooldown = 0;
      p.tackleTimer = 0;
      p.stunTimer = 0;
      p.diveTimer = 0;
      if (p.side === 'HOME') {
        p.x = -1.75;
        p.z = -FIELD.halfWidth + 4.4 - hIdx * 1.18;
        p.stridePhase = hIdx * 0.55;
        hIdx++;
      } else {
        p.x = 1.75;
        p.z = -FIELD.halfWidth + 4.4 - aIdx * 1.18;
        p.stridePhase = aIdx * 0.55 + 0.4;
        aIdx++;
      }
    });

    this.controlledPlayer =
      this.starPlayer ?? this.players.find((p) => p.side === 'HOME' && p.role === 'ST') ?? null;
    this.consumeOneShot();
  }

  public skipIntro(): void {
    if (this.phase !== 'INTRO') return;
    sound.playTap();
    this.goalCrowdBoost = 0;
    this.setupKickoff('HOME');
    sound.playWhistle(false);
    this.emitHud(true);
  }

  private getMatchClockString(): string {
    if (this.isOvertime) return 'GO';
    if (this.phase === 'INTRO') return '00:00';
    if (this.phase === 'HALFTIME') return '45:00';
    const halfDur = Math.max(1, this.duration / 2);
    const progress = THREE.MathUtils.clamp((halfDur - this.timeLeft) / halfDur, 0, 1);
    const totalSimSec = (this.half === 1 ? 0 : 2700) + progress * 2700;
    return formatClockSimple(totalSimSec);
  }

  private startSecondHalf() {
    this.half = 2;
    this.timeLeft = this.duration / 2;
    for (const p of this.players) {
      if (!p.redCard) p.stamina = Math.min(1, p.stamina + 0.32);
    }
    this.setupKickoff('AWAY');
    this.phaseHint = '2º Tempo!';
    sound.playWhistle(false);
    this.emitHud(true);
  }

  public skipHalftime(): void {
    if (this.phase !== 'HALFTIME') return;
    sound.playTap();
    this.startSecondHalf();
  }

  public skipCutscene(): void {
    if (this.phase === 'INTRO') {
      this.skipIntro();
      return;
    }
    if (this.phase === 'FOUL_CARD') {
      sound.playTap();
      this.finishFoulCardCutscene();
      return;
    }
    if (this.phase === 'OFFSIDE_REPLAY') {
      sound.playTap();
      this.finishOffsideReplay();
      return;
    }
    this.skipCelebration();
  }

  public skipCelebration(): void {
    if (this.phase === 'INTRO') {
      this.skipIntro();
      return;
    }
    if (this.phase === 'HALFTIME') {
      this.skipHalftime();
      return;
    }
    if (this.phase === 'FOUL_CARD') {
      sound.playTap();
      this.finishFoulCardCutscene();
      return;
    }
    if (this.phase === 'OFFSIDE_REPLAY') {
      sound.playTap();
      this.finishOffsideReplay();
      return;
    }
    if (this.phase !== 'GOAL') return;
    sound.playTap();
    this.activeCelebration = null;
    this.goalScorer = null;
    this.celebrationElapsed = 0;
    if (this.isOvertime) this.finishMatch();
    else this.setupKickoff(this.goalBanner?.side === 'HOME' ? 'AWAY' : 'HOME');
    this.emitHud(true);
  }

  /**
   * Bulletproof 11v11 Kickoff:
   * - Kicking team's ST (9) stands cleanly behind (0, 0) ready to tap or pass.
   * - ALL opposing players stay strictly in their own half OUTSIDE the center circle!
   * - Ball sits calm & locked on the center spot until the kickoff touch happens.
   */
  private setupKickoff(side: TeamSide) {
    this.kickoffSide = side;
    this.ball = this.createBallState();
    this.ball.x = 0;
    this.ball.y = FIELD.ballRadius;
    this.ball.z = 0;
    this.phase = 'KICKOFF';
    this.phaseTimer = side === 'AWAY' ? 0.9 : 1.0;
    this.goalBanner = null;
    this.cardBanner = null;
    this.cardOffender = null;
    this.offsideBanner = null;
    this.pendingOffside = null;
    this.activeOffsideReplay = null;
    this.pendingSetPiece = null;
    this.setPieceSide = null;
    this.setPieceKind = null;
    this.setPieceTaker = null;
    if (this.offsideLinesGroup) this.offsideLinesGroup.visible = false;
    if (this.refSim) this.refSim.cardState = 'NONE';
    this.linesmen.forEach((l) => (l.flagRaised = false));
    this.activeCelebration = null;
    this.goalScorer = null;
    this.celebrationElapsed = 0;
    this.phaseHint = side === 'HOME' ? 'Saída de bola · Aperte Passe' : 'Saída adversária';
    this.shotCharge = 0;
    this.chargingShot = false;
    this.isFinesseShot = false;
    this.chargeKind = null;

    this.players.forEach((p) => {
      if (p.redCard) {
        p.x = 0;
        p.z = -FIELD.halfWidth - 6;
        p.vx = 0;
        p.vz = 0;
        return;
      }
      p.vx = 0;
      p.vz = 0;
      p.kickCooldown = 0;
      p.dribbleCooldown = 0;
      p.brakeTimer = 0;
      p.kickSwing = 0;
      p.tackleTimer = 0;
      p.tackleCooldown = 0;
      p.stunTimer = 0;
      p.diveTimer = 0;
      p.runActiveTimer = 0;
      p.runCooldown = 0.6 + Math.random() * 1.4;
      p.stamina = Math.min(1, p.stamina + 0.35);
      p.angle = p.side === 'HOME' ? Math.PI / 2 : -Math.PI / 2;

      if (p.role === 'ST') {
        if (p.side === side) {
          // Kicking striker stands cleanly just behind center spot
          p.x = side === 'HOME' ? -1.05 : 1.05;
          p.z = 0;
        } else {
          // Defending striker strictly outside center circle!
          p.x = side === 'HOME' ? FIELD.centerRadius + 1.8 : -(FIELD.centerRadius + 1.8);
          p.z = 0;
        }
      } else {
        p.x = p.homeX;
        p.z = p.homeZ;
      }
    });

    const kickingSt = this.players.find((p) => !p.redCard && p.side === side && p.role === 'ST');
    if (this.starPlayer && !this.starPlayer.redCard) {
      this.controlledPlayer = this.starPlayer;
    } else if (side === 'HOME') {
      this.controlledPlayer = kickingSt ?? this.players.find((p) => !p.redCard && p.side === 'HOME' && p.role !== 'GK') ?? this.controlledPlayer;
    }

    // Consume stale inputs so player doesn't accidentally kick before seeing kickoff
    this.consumeOneShot();
    _smoothLook.set(0, 0.6, 0);
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
  }

  public setInputState(partial: Partial<InputState>) {
    Object.assign(this.input, partial);
  }

  public triggerShootDown() {
    this.input.shootHeld = true;
    this.input.shootJustPressed = true;
    this.isFinesseShot = false;
  }

  public setFinesseShot(finesse: boolean) {
    this.isFinesseShot = finesse;
  }

  public triggerShootUp() {
    if (this.input.shootHeld) this.input.shootJustReleased = true;
    this.input.shootHeld = false;
  }

  public triggerPass() {
    this.input.passJustPressed = true;
    this.input.passJustReleased = true;
    this.input.passHeld = false;
  }

  public triggerPassDown() {
    this.input.passHeld = true;
    this.input.passJustPressed = true;
  }

  public triggerPassUp() {
    if (this.input.passHeld) this.input.passJustReleased = true;
    this.input.passHeld = false;
  }

  public triggerLob() {
    this.input.lobJustPressed = true;
    this.input.lobJustReleased = true;
    this.input.lobHeld = false;
  }

  public triggerLobDown() {
    this.input.lobHeld = true;
    this.input.lobJustPressed = true;
  }

  public triggerLobUp() {
    if (this.input.lobHeld) this.input.lobJustReleased = true;
    this.input.lobHeld = false;
  }

  public triggerSprint(held: boolean) {
    this.input.sprintHeld = held;
  }

  public triggerTackle() {
    this.input.tackleJustPressed = true;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    this.lastTs = performance.now();
    if (paused) {
      this.input.shootHeld = false;
      this.input.passHeld = false;
      this.input.lobHeld = false;
      this.input.sprintHeld = false;
      this.chargingShot = false;
      this.isFinesseShot = false;
      this.chargeKind = null;
      this.shotCharge = 0;
      sound.setCrowdLevel(0.05);
    } else {
      sound.startContinuousCrowd(
        this.stadiumStyle === 'MEGA' ? 1.15 : this.stadiumStyle === 'TRAINING' ? 0.36 : 0.85
      );
    }
  }

  public handleResize() {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(320, this.container.clientHeight || window.innerHeight);
    const dpr = this.getTargetPixelRatio();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(dpr);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    this.ssrtPass?.setSize(w * dpr, h * dpr);
    this.cinemaPass?.uniforms.uResolution.value.set(w * dpr, h * dpr);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  // ==================== PES REPLAY MODE API ====================

  public hasReplayData(): boolean {
    return this.replayFrames.length >= 2;
  }

  public getReplayState(): ReplayStateSnapshot {
    const count = this.replayFrames.length;
    const maxIdx = Math.max(1, count - 1);
    const durationSec = count > 1 ? (count - 1) * REPLAY_SAMPLE_DT : 0;
    const currentTimeSec = count > 1 ? this.replayCursor * REPLAY_SAMPLE_DT : 0;
    let focusLabel = 'Bola';
    if (this.replayFocusIndex >= 0 && this.replayFocusIndex < this.players.length) {
      const p = this.players[this.replayFocusIndex];
      const short = p.side === 'HOME' ? this.homeKit.shortName : this.awayKit.shortName;
      focusLabel = `#${p.number} ${p.name} (${short})`;
    }
    return {
      active: this.replayActive,
      playing: this.replayPlaying,
      speed: this.replaySpeed,
      progress: count > 1 ? THREE.MathUtils.clamp(this.replayCursor / maxIdx, 0, 1) : 0,
      durationSec,
      currentTimeSec,
      cameraMode: this.replayCameraMode,
      focusLabel,
      frameCount: count,
    };
  }

  private emitReplayState() {
    this.replayOnUpdate?.(this.getReplayState());
  }

  private recordReplayFrame() {
    if (this.phase === 'INTRO' || this.phase === 'HALFTIME' || this.phase === 'FULLTIME') return;
    const playerFrames: ReplayPlayerFrame[] = this.players.map((p) => {
      const isScorer = this.phase === 'GOAL' && this.goalScorer === p;
      const isTeamCeleb = this.phase === 'GOAL' && this.goalBanner?.side === p.side;
      const pSpeed = Math.hypot(p.vx, p.vz);
      const isCarrier = this.ball.owner === p && !this.ball.gkHeld && this.phase === 'LIVE';
      const isSprinting =
        p === this.controlledPlayer ? this.input.sprintHeld && p.stamina > 0.08 && pSpeed > 4.5 : pSpeed > 8.4;
      return {
        x: p.x,
        z: p.z,
        angle: p.angle,
        speed: pSpeed,
        stridePhase: p.stridePhase,
        isTackling: p.tackleTimer > 0,
        isDiving: p.diveTimer > 0,
        diveDir: p.diveDir,
        diveHeight: p.diveHeight,
        kickSwing: p.kickSwing,
        kickKind: p.kickKind,
        isDribbling: isCarrier,
        isSprinting,
        isHoldingBall: this.ball.gkHeld && this.ball.owner === p,
        dribbleTouch: isCarrier ? p.dribbleTouchPulse : 0,
        celebrating: isTeamCeleb,
        celebrationMotion: isScorer ? this.activeCelebration?.motion : 'RUN_ARMS',
        celebrationTime: this.celebrationElapsed,
        celebrationSpeed: isScorer ? (this.activeCelebration?.speed ?? 1) : 1.05,
        redCardHidden: p.redCard && p !== this.cardOffender,
      };
    });

    const frame: ReplayFrame = {
      elapsed: this.elapsed,
      phase: this.phase,
      ballX: this.ball.x,
      ballY: this.ball.y,
      ballZ: this.ball.z,
      ballQuat: [
        this.ballMesh.quaternion.x,
        this.ballMesh.quaternion.y,
        this.ballMesh.quaternion.z,
        this.ballMesh.quaternion.w,
      ],
      players: playerFrames,
      ref: this.refSim
        ? {
            x: this.refSim.x,
            z: this.refSim.z,
            angle: this.refSim.angle,
            speed: Math.hypot(this.refSim.vx, this.refSim.vz),
            stridePhase: this.refSim.stridePhase,
            cardState: this.refSim.cardState,
          }
        : undefined,
    };

    this.replayFrames.push(frame);
    if (this.replayFrames.length > REPLAY_MAX_FRAMES) {
      this.replayFrames.shift();
    }
  }

  public enterReplayMode(onUpdate?: (snap: ReplayStateSnapshot) => void): boolean {
    if (this.replayFrames.length < 2) return false;
    this.replayOnUpdate = onUpdate ?? null;
    this.savedReplayRestore = {
      cameraPos: this.camera.position.clone(),
      cameraLook: _smoothLook.clone(),
      ballPos: this.ballMesh.position.clone(),
      ballQuat: this.ballMesh.quaternion.clone(),
      ballShadowPos: this.ballShadow.position.clone(),
      ballShadowScale: this.ballShadow.scale.clone(),
      selectionVisible: this.selectionGroup.visible,
      passTargetVisible: this.passTargetRing.visible,
      players: this.players.map((p) => ({
        x: p.x,
        z: p.z,
        angle: p.angle,
        visible: p.rig.root.visible,
      })),
      ref: this.refSim
        ? { x: this.refSim.x, z: this.refSim.z, angle: this.refSim.angle }
        : undefined,
    };

    this.replayActive = true;
    this.replayPlaying = true;
    this.replaySpeed = 0.5; // Starts in dramatic PES slow-motion to showcase the HD visuals!
    this.replayCameraMode = 'ORBIT';
    this.replayFocusIndex = -1;
    this.replayOrbitYaw = 0.55;
    this.replayOrbitPitch = 0.32;
    this.replayOrbitDist = 11.0;
    this.replayCursor = Math.max(0, this.replayFrames.length - 1 - Math.round(7.5 / REPLAY_SAMPLE_DT));

    // Seed smooth camera anchor immediately on the selected frame
    const f = this.replayFrames[Math.floor(this.replayCursor)];
    _repSmoothLook.set(f.ballX, Math.max(0.7, f.ballY), f.ballZ);
    _repSmoothPos.set(
      f.ballX + Math.sin(this.replayOrbitYaw) * this.replayOrbitDist,
      Math.max(1.5, f.ballY + 3.5),
      f.ballZ + Math.cos(this.replayOrbitYaw) * this.replayOrbitDist
    );
    this.camera.position.copy(_repSmoothPos);
    this.camera.lookAt(_repSmoothLook);

    this.selectionGroup.visible = false;
    this.passTargetRing.visible = false;
    this.emitReplayState();
    return true;
  }

  public exitReplayMode() {
    if (!this.replayActive) return;
    this.replayActive = false;
    this.replayPlaying = false;
    this.replayOnUpdate = null;

    if (this.savedReplayRestore) {
      const s = this.savedReplayRestore;
      this.camera.position.copy(s.cameraPos);
      _smoothLook.copy(s.cameraLook);
      this.camera.lookAt(_smoothLook);
      this.ballMesh.position.copy(s.ballPos);
      this.ballMesh.quaternion.copy(s.ballQuat);
      this.ballShadow.position.copy(s.ballShadowPos);
      this.ballShadow.scale.copy(s.ballShadowScale);
      this.selectionGroup.visible = s.selectionVisible;
      this.passTargetRing.visible = s.passTargetVisible;
      s.players.forEach((sp, idx) => {
        const p = this.players[idx];
        if (!p) return;
        p.rig.root.visible = sp.visible;
        p.rig.root.position.set(sp.x, 0, sp.z);
        p.rig.root.rotation.y = sp.angle;
      });
      if (this.refSim && s.ref) {
        this.refSim.rig.root.position.set(s.ref.x, 0, s.ref.z);
        this.refSim.rig.root.rotation.y = s.ref.angle;
      }
      this.savedReplayRestore = null;
    }
  }

  public setReplayPlaying(playing: boolean) {
    if (!this.replayActive) return;
    this.replayPlaying = playing;
    if (playing && this.replayCursor >= this.replayFrames.length - 1.05) {
      this.replayCursor = 0;
    }
    this.emitReplayState();
  }

  public setReplaySpeed(speed: number) {
    if (!this.replayActive) return;
    this.replaySpeed = THREE.MathUtils.clamp(speed, 0.25, 2.0);
    this.emitReplayState();
  }

  public setReplayProgress(progress: number) {
    if (!this.replayActive || this.replayFrames.length < 2) return;
    const maxIdx = this.replayFrames.length - 1;
    this.replayCursor = THREE.MathUtils.clamp(progress, 0, 1) * maxIdx;
    this.emitReplayState();
  }

  public stepReplayTime(deltaSec: number) {
    if (!this.replayActive || this.replayFrames.length < 2) return;
    const maxIdx = this.replayFrames.length - 1;
    this.replayCursor = THREE.MathUtils.clamp(this.replayCursor + deltaSec / REPLAY_SAMPLE_DT, 0, maxIdx);
    this.emitReplayState();
  }

  public setReplayCameraMode(mode: ReplayCameraMode) {
    if (!this.replayActive) return;
    this.replayCameraMode = mode;
    if (mode === 'PLAYER' && this.replayFocusIndex < 0) {
      this.replayFocusIndex = Math.max(
        0,
        this.players.findIndex((p) => p === (this.goalScorer ?? this.ball.lastTouchPlayer ?? this.controlledPlayer))
      );
    }
    if (mode === 'ORBIT') this.replayOrbitDist = THREE.MathUtils.clamp(this.replayOrbitDist, 3.0, 36.0);
    if (mode === 'PLAYER') this.replayOrbitDist = THREE.MathUtils.clamp(this.replayOrbitDist, 2.8, 16.0);
    this.emitReplayState();
  }

  public cycleReplayFocus(dir: -1 | 1) {
    if (!this.replayActive) return;
    const total = this.players.length + 1; // -1 (Ball) + players
    let pos = this.replayFocusIndex + 1 + dir;
    pos = ((pos % total) + total) % total;
    this.replayFocusIndex = pos - 1;
    this.emitReplayState();
  }

  public adjustReplayOrbit(deltaYaw: number, deltaPitch: number) {
    if (!this.replayActive) return;
    this.replayOrbitYaw += deltaYaw;
    this.replayOrbitPitch = THREE.MathUtils.clamp(this.replayOrbitPitch + deltaPitch, 0.06, 1.25);
  }

  public adjustReplayZoom(deltaDist: number) {
    if (!this.replayActive) return;
    const minDist = this.replayCameraMode === 'PLAYER' ? 2.6 : 3.2;
    this.replayOrbitDist = THREE.MathUtils.clamp(this.replayOrbitDist + deltaDist, minDist, 38.0);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return a + diff * t;
  }

  private updateReplayFrame(dt: number) {
    const count = this.replayFrames.length;
    if (count < 2) return;

    if (this.replayPlaying) {
      this.replayCursor += (dt * this.replaySpeed) / REPLAY_SAMPLE_DT;
      if (this.replayCursor >= count - 1) {
        this.replayCursor = count - 1;
        this.replayPlaying = false;
        this.emitReplayState();
      }
    }

    const i0 = Math.min(count - 2, Math.max(0, Math.floor(this.replayCursor)));
    const i1 = i0 + 1;
    const alpha = THREE.MathUtils.clamp(this.replayCursor - i0, 0, 1);
    const f0 = this.replayFrames[i0];
    const f1 = this.replayFrames[i1];

    // Update ambient stadium life (clouds, flags, LEDs) gently without disturbing match clock
    this.stadium.update(dt * (this.replayPlaying ? Math.max(0.2, this.replaySpeed * 0.5) : 0.15), f0.elapsed + alpha * REPLAY_SAMPLE_DT, this.goalCrowdBoost);

    // Interpolate ball position & quaternion smoothly
    const bx = THREE.MathUtils.lerp(f0.ballX, f1.ballX, alpha);
    const by = THREE.MathUtils.lerp(f0.ballY, f1.ballY, alpha);
    const bz = THREE.MathUtils.lerp(f0.ballZ, f1.ballZ, alpha);
    _repQuatA.set(f0.ballQuat[0], f0.ballQuat[1], f0.ballQuat[2], f0.ballQuat[3]);
    _repQuatB.set(f1.ballQuat[0], f1.ballQuat[1], f1.ballQuat[2], f1.ballQuat[3]);
    this.ballMesh.position.set(bx, by, bz);
    this.ballMesh.quaternion.slerpQuaternions(_repQuatA, _repQuatB, alpha);
    this.ballShadow.position.set(bx, 0.03, bz);
    const shScale = Math.max(0.42, 1 - by / 9);
    this.ballShadow.scale.set(shScale, shScale, 1);

    // Keep gameplay markers completely hidden for authentic PES TV replay clarity
    this.selectionGroup.visible = false;
    this.passTargetRing.visible = false;

    // Interpolate every player & pose smoothly (buttery even at 0.25x slow-mo!)
    const animDt = this.replayPlaying ? Math.max(0.008, dt * this.replaySpeed) : dt;
    const elapsedVal = THREE.MathUtils.lerp(f0.elapsed, f1.elapsed, alpha);
    let focusX = bx;
    let focusY = Math.max(0.45, by);
    let focusZ = bz;

    this.players.forEach((p, idx) => {
      const p0 = f0.players[idx];
      const p1 = f1.players[idx];
      if (!p0 || !p1) return;
      if (p0.redCardHidden) {
        p.rig.root.visible = false;
        return;
      }
      const px = THREE.MathUtils.lerp(p0.x, p1.x, alpha);
      const pz = THREE.MathUtils.lerp(p0.z, p1.z, alpha);
      const pang = this.lerpAngle(p0.angle, p1.angle, alpha);
      p.rig.root.visible = true;
      p.rig.root.position.set(px, 0, pz);
      p.rig.root.rotation.y = pang;

      if (idx === this.replayFocusIndex) {
        focusX = px;
        focusY = 1.18;
        focusZ = pz;
      }

      const toBallYaw = Math.atan2(bx - px, bz - pz) - pang;
      p.rig.updateAnim({
        dt: animDt,
        speed: THREE.MathUtils.lerp(p0.speed, p1.speed, alpha),
        stridePhase: THREE.MathUtils.lerp(p0.stridePhase, p1.stridePhase, alpha),
        isTackling: p0.isTackling,
        isDiving: p0.isDiving,
        diveDir: p0.diveDir,
        diveHeight: THREE.MathUtils.lerp(p0.diveHeight, p1.diveHeight, alpha),
        kickSwing: THREE.MathUtils.lerp(p0.kickSwing, p1.kickSwing, alpha),
        kickKind: p0.kickKind,
        isDribbling: p0.isDribbling,
        isSprinting: p0.isSprinting,
        isGK: p.role === 'GK',
        isHoldingBall: p0.isHoldingBall,
        dribbleTouch: THREE.MathUtils.lerp(p0.dribbleTouch, p1.dribbleTouch, alpha),
        celebrating: p0.celebrating,
        celebrationMotion: p0.celebrationMotion,
        celebrationTime: THREE.MathUtils.lerp(p0.celebrationTime, p1.celebrationTime, alpha),
        celebrationSpeed: p0.celebrationSpeed,
        elapsed: elapsedVal,
        lookYaw: Math.atan2(Math.sin(toBallYaw), Math.cos(toBallYaw)),
      });
    });

    if (this.refSim && f0.ref && f1.ref) {
      const rx = THREE.MathUtils.lerp(f0.ref.x, f1.ref.x, alpha);
      const rz = THREE.MathUtils.lerp(f0.ref.z, f1.ref.z, alpha);
      const rang = this.lerpAngle(f0.ref.angle, f1.ref.angle, alpha);
      this.refSim.rig.root.position.set(rx, 0, rz);
      this.refSim.rig.root.rotation.y = rang;
      const rYaw = Math.atan2(bx - rx, bz - rz) - rang;
      this.refSim.rig.updateAnim({
        dt: animDt,
        speed: THREE.MathUtils.lerp(f0.ref.speed, f1.ref.speed, alpha),
        stridePhase: THREE.MathUtils.lerp(f0.ref.stridePhase, f1.ref.stridePhase, alpha),
        elapsed: elapsedVal,
        lookYaw: Math.atan2(Math.sin(rYaw), Math.cos(rYaw)),
        cardState: f0.ref.cardState,
      });
    }

    // Track dynamic shadow light directly onto the replay subject for ultra-sharp close-up shadows!
    const lfX = THREE.MathUtils.clamp(focusX, -32, 32);
    const lfZ = THREE.MathUtils.clamp(focusZ, -18, 18);
    this.keyLight.position.set(lfX + 18, this.timeOfDay === 'DAY' ? 38 : 32, lfZ + 22);
    this.keyLight.target.position.set(lfX, 0, lfZ);

    // Compute PES Replay Camera angle
    if (this.replayCameraMode === 'ORBIT' || this.replayCameraMode === 'PLAYER') {
      const dist = this.replayOrbitDist;
      const horiz = Math.cos(this.replayOrbitPitch) * dist;
      const cy = Math.max(0.75, focusY + Math.sin(this.replayOrbitPitch) * dist);
      _targetPos.set(
        focusX + Math.sin(this.replayOrbitYaw) * horiz,
        cy,
        focusZ + Math.cos(this.replayOrbitYaw) * horiz
      );
      _lookAt.set(focusX, focusY, focusZ);
    } else if (this.replayCameraMode === 'BALL') {
      const bvX = f1.ballX - f0.ballX;
      const bvZ = f1.ballZ - f0.ballZ;
      const bLen = Math.hypot(bvX, bvZ);
      const dirX = bLen > 0.01 ? bvX / bLen : Math.sin(this.replayOrbitYaw);
      const dirZ = bLen > 0.01 ? bvZ / bLen : Math.cos(this.replayOrbitYaw);
      _targetPos.set(bx - dirX * 5.8, Math.max(1.5, by + 2.1), bz - dirZ * 5.8);
      _lookAt.set(bx + dirX * 2.0, Math.max(0.7, by), bz + dirZ * 2.0);
    } else {
      // BROADCAST TV angle
      _targetPos.set(THREE.MathUtils.clamp(bx * 0.72, -32, 32), 18.5, THREE.MathUtils.clamp(bz * 0.45 + 34, 18, 42));
      _lookAt.set(THREE.MathUtils.clamp(bx * 0.85, -42, 42), 0.9, THREE.MathUtils.clamp(bz * 0.65, -24, 24));
    }

    const camLambda = this.replayCameraMode === 'ORBIT' || this.replayCameraMode === 'PLAYER' ? 12 : 5.5;
    _repSmoothPos.x = THREE.MathUtils.damp(_repSmoothPos.x, _targetPos.x, camLambda, dt);
    _repSmoothPos.y = THREE.MathUtils.damp(_repSmoothPos.y, _targetPos.y, camLambda, dt);
    _repSmoothPos.z = THREE.MathUtils.damp(_repSmoothPos.z, _targetPos.z, camLambda, dt);
    _repSmoothLook.x = THREE.MathUtils.damp(_repSmoothLook.x, _lookAt.x, 12, dt);
    _repSmoothLook.y = THREE.MathUtils.damp(_repSmoothLook.y, _lookAt.y, 12, dt);
    _repSmoothLook.z = THREE.MathUtils.damp(_repSmoothLook.z, _lookAt.z, 12, dt);
    this.camera.position.copy(_repSmoothPos);
    this.camera.lookAt(_repSmoothLook);

    this.replayEmitAccum += dt;
    if (this.replayEmitAccum >= 0.06) {
      this.replayEmitAccum = 0;
      this.emitReplayState();
    }
  }

  public start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.lastTs = performance.now();
    const crowdScale = this.stadiumStyle === 'MEGA' ? 1.15 : this.stadiumStyle === 'TRAINING' ? 0.36 : 0.85;
    sound.startContinuousCrowd(crowdScale);

    const tick = () => {
      if (this.disposed || !this.running) return;
      const now = performance.now();
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.048);

      if (this.replayActive) {
        this.updateReplayFrame(dt);
      } else {
        if (!this.paused) {
          this.update(dt);
          this.replaySampleAccum += dt;
          if (this.replaySampleAccum >= REPLAY_SAMPLE_DT) {
            this.replaySampleAccum -= REPLAY_SAMPLE_DT;
            this.recordReplayFrame();
          }
        }
        this.syncVisuals(dt);
      }

      const useComposer =
        this.composer &&
        !this.isSoftwareGl &&
        (this.graphicsQuality === 'ULTRA' || this.graphicsQuality === 'HIGH');
      if (useComposer && this.composer) {
        if (this.ssrtPass && this.ssrtPass.enabled) {
          this.camera.updateMatrixWorld();
          const p = this.camera.projectionMatrix.elements;
          this.ssrtPass.uniforms.uProjParams.value.set(1 / p[0], 1 / p[5], p[10], p[14]);
          this.ssrtPass.uniforms.uCamWorldMatrix.value.copy(this.camera.matrixWorld);
          this.ssrtPass.uniforms.uTime.value = this.elapsed;

          // Project key light / floodlight source onto screen space for volumetric ray-marched light shafts
          _vec3.set(
            this.keyLight.position.x * 2.2,
            this.keyLight.position.y * 1.9,
            this.keyLight.position.z * 2.2
          ).add(this.camera.position);
          _axis.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
          _targetPos.copy(_vec3).sub(this.camera.position).normalize();
          const frontDot = _axis.dot(_targetPos);
          if (frontDot > 0.08) {
            _vec3.project(this.camera);
            this.ssrtPass.uniforms.uSunUv.value.set(_vec3.x * 0.5 + 0.5, _vec3.y * 0.5 + 0.5);
            this.ssrtPass.uniforms.uSunVisible.value = THREE.MathUtils.clamp((frontDot - 0.08) * 1.8, 0, 1);
          } else {
            this.ssrtPass.uniforms.uSunVisible.value = 0;
          }
        }
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    tick();
  }

  public dispose() {
    this.disposed = true;
    this.running = false;
    sound.stopContinuousCrowd();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.players.forEach((p) => p.rig.dispose());
    this.refSim?.rig.dispose();
    this.linesmen?.forEach((l) => l.rig.dispose());
    this.sidelineReserves.forEach((s) => s.rig.dispose());
    this.coaches.forEach((c) => c.rig.dispose());
    this.pitchStaff.forEach((s) => s.rig.dispose());
    [this.offsideDefLine, this.offsideAtkLine, this.offsideDefCurtain, this.offsideAtkCurtain, this.offsideCorridorMesh]
      .filter(Boolean)
      .forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
    this.stadium.dispose();
    this.ballMaps.albedo.dispose();
    this.ballMaps.normal.dispose();
    this.ballShadowTex.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.ballShadow.geometry.dispose();
    (this.ballShadow.material as THREE.Material).dispose();
    this.selectionArrow.geometry.dispose();
    this.selectionArrowMat.dispose();
    this.floatingMarker.geometry.dispose();
    (this.floatingMarker.material as THREE.Material).dispose();
    this.passTargetRing.geometry.dispose();
    (this.passTargetRing.material as THREE.Material).dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.ssrtPass?.dispose();
    this.envRenderTarget?.dispose();
    this.composer?.renderTarget1?.depthTexture?.dispose();
    this.composer?.renderTarget2?.depthTexture?.dispose();
    this.composer?.dispose();
    this.composerTarget?.dispose();
    this.renderer.dispose();
  }

  // ==================== PARTICLES ====================

  private spawnBurst(x: number, y: number, z: number, count: number, colors: number[], speed: number, upBias: number, size: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= PARTICLE_POOL_SIZE) this.particles.shift();
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * speed,
        vy: upBias + Math.random() * (speed * 0.6),
        vz: (Math.random() - 0.5) * speed,
        rotX: Math.random() * 6,
        rotZ: Math.random() * 6,
        life: 0.45 + Math.random() * 0.9,
        maxLife: 1.35,
        size: size * (0.7 + Math.random() * 0.6),
        color: colors[i % colors.length],
      });
    }
    this.particleMesh.visible = true;
  }

  private updateParticles(dt: number) {
    if (!this.particles.length) return;
    let alive = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 11.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      p.rotX += dt * 7.5;
      p.rotZ += dt * 5.2;
      _vec3.set(p.x, p.y, p.z);
      _euler.set(p.rotX, 0, p.rotZ);
      _quat.setFromEuler(_euler);
      const s = p.size * Math.min(1, p.life / 0.35);
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(alive, _mat4);
      _color.setHex(p.color);
      this.particleMesh.setColorAt(alive, _color);
      alive++;
    }
    _scale.set(0, 0, 0);
    _mat4.compose(_vec3.set(0, -20, 0), _quat, _scale);
    for (let i = alive; i < PARTICLE_POOL_SIZE; i++) this.particleMesh.setMatrixAt(i, _mat4);
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    if (alive === 0) this.particleMesh.visible = false;
  }

  // ==================== SIMULATION ====================

  private update(dt: number) {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.45);
    this.goalCrowdBoost = Math.max(0, this.goalCrowdBoost - dt * 0.42);
    if (this.foulCooldown > 0) this.foulCooldown = Math.max(0, this.foulCooldown - dt);
    this.stadium.update(dt, this.elapsed, this.goalCrowdBoost);
    const crowdScale = this.stadiumStyle === 'MEGA' ? 1.15 : this.stadiumStyle === 'TRAINING' ? 0.36 : 0.85;
    const boxProximity = Math.max(0, (Math.abs(this.ball.x) - 18) / (FIELD.halfLength - 18));
    const shotLift = this.ball.shotActive ? 0.38 : 0;
    const phaseBase = this.phase === 'GOAL' ? 1.0 : this.phase === 'INTRO' ? 0.44 : this.phase === 'FULLTIME' ? 0.58 : 0.14;
    const crowdExcitement = Math.min(1, Math.max(phaseBase, 0.12 + boxProximity * 0.46 + shotLift, this.goalCrowdBoost));
    sound.setCrowdLevel(crowdExcitement, crowdScale);
    this.updateParticles(dt);
    this.updateSidelinePersonnel(dt);



    if (this.phase === 'FULLTIME') {
      this.consumeOneShot();
      return;
    }

    if (this.phase === 'INTRO') {
      this.elapsed += dt;
      this.introElapsed += dt;
      this.phaseTimer -= dt;
      // Keep stadium atmosphere energetic throughout entrance walkout!
      this.goalCrowdBoost = Math.max(this.goalCrowdBoost, 0.42);

      if (this.refSim) {
        const ref = this.refSim;
        if (this.introElapsed < 3.0) {
          ref.vx = 0;
          ref.vz = 4.3;
          ref.x += ref.vx * dt;
          ref.z = Math.min(-2.5, ref.z + ref.vz * dt);
          ref.stridePhase += dt * 6.5;
          ref.angle = 0;
        } else {
          ref.vx = 0;
          ref.vz = 0;
        }
      }

      let hIdx = 0;
      let aIdx = 0;
      this.players.forEach((p) => {
        const idx = p.side === 'HOME' ? hIdx++ : aIdx++;
        if (this.introElapsed < 2.95) {
          const targetZ = -3.8 - idx * 1.15;
          if (p.z < targetZ) {
            p.vx = 0;
            p.vz = 4.4;
            p.z = Math.min(targetZ, p.z + p.vz * dt);
            p.angle = 0;
            p.stridePhase += dt * 6.8;
          } else {
            p.vx = 0;
            p.vz = 0;
            const turnTo = p.side === 'HOME' ? Math.PI / 2 : -Math.PI / 2;
            const diff = Math.atan2(Math.sin(turnTo - p.angle), Math.cos(turnTo - p.angle));
            p.angle += THREE.MathUtils.clamp(diff, -5 * dt, 5 * dt);
          }
        } else {
          // Jog smoothly out toward kickoff positions in own half
          const destX = p.role === 'ST' && p.side === 'HOME' ? -1.05 : p.homeX;
          const destZ = p.role === 'ST' ? 0 : p.homeZ;
          const dx = destX - p.x;
          const dz = destZ - p.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.35) {
            const spd = Math.min(10.5, d * 2.4);
            p.vx = (dx / d) * spd;
            p.vz = (dz / d) * spd;
            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.angle = Math.atan2(dx, dz);
            p.stridePhase += dt * spd * 1.4;
          } else {
            p.vx = 0;
            p.vz = 0;
            p.angle = p.side === 'HOME' ? Math.PI / 2 : -Math.PI / 2;
          }
        }
      });

      if (this.phaseTimer <= 0) {
        this.goalCrowdBoost = 0;
        this.setupKickoff('HOME');
        sound.playWhistle(false);
        this.emitHud(true);
        return;
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    this.updateOfficials(dt);

    if (this.phase === 'FOUL_CARD') {
      this.elapsed += dt;
      this.cardCutsceneElapsed += dt;
      this.phaseTimer -= dt;
      if (this.cardOffender) {
        const off = this.cardOffender;
        off.vx = 0;
        off.vz = 0;
        const dx = off.x - this.refSim.x;
        const dz = off.z - this.refSim.z;
        const dist = Math.hypot(dx, dz) || 1;
        const wantX = off.x - (dx / dist) * 2.15;
        const wantZ = off.z - (dz / dist) * 2.15;
        this.refSim.x = THREE.MathUtils.lerp(this.refSim.x, wantX, Math.min(1, dt * 6));
        this.refSim.z = THREE.MathUtils.lerp(this.refSim.z, wantZ, Math.min(1, dt * 6));
        this.refSim.angle = Math.atan2(off.x - this.refSim.x, off.z - this.refSim.z);
        off.angle = Math.atan2(this.refSim.x - off.x, this.refSim.z - off.z);
      }
      if (this.phaseTimer <= 0) {
        this.finishFoulCardCutscene();
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    if (this.phase === 'OFFSIDE_REPLAY') {
      this.elapsed += dt;
      this.replayElapsed += dt;
      this.phaseTimer -= dt;

      if (this.activeOffsideReplay) {
        const rep = this.activeOffsideReplay;
        // Slow-motion ball trace from pass origin toward the offside attacker over first 1.2s, then VAR freeze!
        const tSlow = THREE.MathUtils.clamp(this.replayElapsed / 1.2, 0, 1);
        const snapAtk = rep.snapshot.find((s) => s.id === rep.attacker.id);
        if (snapAtk) {
          this.ball.x = THREE.MathUtils.lerp(rep.passMomentBallX, snapAtk.x, tSlow * 0.65);
          this.ball.y = THREE.MathUtils.lerp(rep.passMomentBallY, FIELD.ballRadius + Math.sin(tSlow * Math.PI) * 0.55, tSlow);
          this.ball.z = THREE.MathUtils.lerp(rep.passMomentBallZ, snapAtk.z, tSlow * 0.65);
        }
        const pulse = 0.16 + Math.sin(this.replayElapsed * 6.5) * 0.08;
        (this.offsideCorridorMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      }

      if (this.phaseTimer <= 0) {
        this.finishOffsideReplay();
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    if (this.phase === 'SET_PIECE') {
      this.elapsed += dt;
      this.updateSetPiecePhase(dt);
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    if (this.phase === 'GOAL') {
      this.elapsed += dt;
      this.celebrationElapsed += dt;
      this.phaseTimer -= dt;
      this.updateBallPhysics(dt, true);

      // Animate scorer celebration travel & optional teammate huddle
      if (this.goalScorer && this.activeCelebration) {
        const s = this.goalScorer;
        const moveSpd = this.activeCelebration.moveSpeed;
        const dirToCorner = s.side === 'HOME' ? -1 : 1;
        const targetZ = s.z >= 0 ? Math.min(FIELD.halfWidth - 3, 22) : Math.max(-FIELD.halfWidth + 3, -22);
        const fx = dirToCorner * 0.72;
        const fz = Math.sign(targetZ - s.z || 1) * 0.68;
        const mag = Math.hypot(fx, fz) || 1;
        const slowFactor = this.activeCelebration.motion === 'KNEE_SLIDE' || this.activeCelebration.motion === 'BELLY_SLIDE'
          ? Math.max(0, 1 - this.celebrationElapsed * 0.45)
          : this.celebrationElapsed < 2.2 ? 1.0 : 0.15;

        s.x = THREE.MathUtils.clamp(s.x + (fx / mag) * moveSpd * slowFactor * dt, -FIELD.halfLength + 2.5, FIELD.halfLength - 2.5);
        s.z = THREE.MathUtils.clamp(s.z + (fz / mag) * moveSpd * slowFactor * dt, -FIELD.halfWidth + 2.5, FIELD.halfWidth - 2.5);
        if (Math.abs(moveSpd) > 0.2) {
          s.angle = Math.atan2(fx, fz);
          s.vx = (fx / mag) * Math.abs(moveSpd) * slowFactor;
          s.vz = (fz / mag) * Math.abs(moveSpd) * slowFactor;
        } else {
          // Face camera/sideline for iconic static poses
          s.angle = Math.atan2(0, 1);
          s.vx = 0;
          s.vz = 0;
        }

        if (this.activeCelebration.huddleTeammates) {
          for (const p of this.players) {
            if (p.redCard || p.side !== s.side || p === s || p.role === 'GK') continue;
            const dx = s.x - p.x;
            const dz = s.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 2.8 && d < 28) {
              const spd = 6.2;
              p.x += (dx / d) * spd * dt;
              p.z += (dz / d) * spd * dt;
              p.angle = Math.atan2(dx, dz);
              p.vx = (dx / d) * spd;
              p.vz = (dz / d) * spd;
              p.stridePhase += dt * 8.5;
            } else {
              p.vx = 0;
              p.vz = 0;
            }
          }
        }
      }

      if (this.phaseTimer <= 0) {
        this.activeCelebration = null;
        this.goalScorer = null;
        if (this.isOvertime) this.finishMatch();
        else this.setupKickoff(this.goalBanner?.side === 'HOME' ? 'AWAY' : 'HOME');
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    if (this.phase === 'HALFTIME') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.startSecondHalf();
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    if (this.phase === 'OVERTIME_INTRO') {
      this.elapsed += dt;
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.setupKickoff('HOME');
        this.phaseHint = 'Gol de Ouro!';
      }
      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    this.elapsed += dt;

    // Clean, dedicated KICKOFF state machine — zero stuck kickoffs!
    if (this.phase === 'KICKOFF') {
      this.ball.x = 0;
      this.ball.y = FIELD.ballRadius;
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.owner = null;

      this.phaseTimer -= dt;
      const kicker = this.players.find((p) => !p.redCard && p.side === this.kickoffSide && p.role === 'ST');

      if (this.kickoffSide === 'HOME') {
        if (this.starPlayer && !this.starPlayer.redCard && kicker && kicker !== this.starPlayer) {
          // In Star Mode if user isn't ST, auto-kickoff to own-half teammate after 0.7s
          if (this.phaseTimer <= 0.3) {
            this.phase = 'LIVE';
            this.phaseHint = null;
            const mate =
              this.players.find((p) => !p.redCard && p.side === 'HOME' && p.role === 'RCM') ??
              this.players.find((p) => !p.redCard && p.side === 'HOME' && p.role === 'LCM') ??
              this.players.find((p) => !p.redCard && p.side === 'HOME' && p.role !== 'GK' && p.x < -1.5);
            this.performPass(kicker, -1, 0, false, mate, 0.34);
          }
        } else if (kicker) {
          // Kicker stays firmly on the center spot until Pass is pressed!
          kicker.x = -1.05;
          kicker.z = 0;
          kicker.vx = 0;
          kicker.vz = 0;
          kicker.angle = Math.PI / 2;

          if (this.input.passJustPressed) {
            this.phase = 'LIVE';
            this.phaseHint = null;
            this.input.passHeld = false;
            this.input.passJustReleased = false;
            // Always pass backward to a teammate inside own half
            const ownHalfMates = this.players.filter(
              (p) => !p.redCard && p.side === 'HOME' && p !== kicker && p.role !== 'GK' && p.x < -1.5
            );
            const mate =
              ownHalfMates.find((p) => p.role === 'RCM' || p.role === 'LCM') ??
              ownHalfMates.find((p) => p.role === 'CDM') ??
              ownHalfMates.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
            this.performPass(kicker, -1, 0, false, mate, 0.34);
            this.consumeOneShot();
            this.emitHud(true);
            return;
          }
        }
      } else if (this.phaseTimer <= 0 && kicker) {
        // Away team cleanly kicks off backward to a teammate in its own half
        this.phase = 'LIVE';
        this.phaseHint = null;
        const ownHalfMates = this.players.filter(
          (p) => !p.redCard && p.side === 'AWAY' && p !== kicker && p.role !== 'GK' && p.x > 1.5
        );
        const mate =
          ownHalfMates.find((p) => p.role === 'RCM' || p.role === 'LCM') ??
          ownHalfMates.find((p) => p.role === 'CDM') ??
          ownHalfMates.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
        this.performPass(kicker, 1, 0, false, mate, 0.34);
      }

      this.consumeOneShot();
      this.emitHud(false, dt);
      return;
    }

    // LIVE match clock (two 45-minute halves scaled to 2, 4 or 5 real minutes)
    if (!this.isOvertime) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0 && !this.ballInGoalThreat()) {
        if (this.half === 1) {
          this.phase = 'HALFTIME';
          this.phaseTimer = 2.8;
          this.chargingShot = false;
          this.chargeKind = null;
          this.shotCharge = 0;
          this.goalBanner = null;
          this.phaseHint = null;
          sound.playWhistle(false);
          this.consumeOneShot();
          this.emitHud(true);
          return;
        }
        if (this.isCupMode && this.stats.homeScore === this.stats.awayScore) {
          this.isOvertime = true;
          this.phase = 'OVERTIME_INTRO';
          this.phaseTimer = 1.6;
          this.phaseHint = 'Prorrogação · Gol de Ouro!';
          sound.playWhistle(false);
          this.consumeOneShot();
          this.emitHud(true);
          return;
        }
        this.finishMatch();
        return;
      }
    }

    // Precompute single presser + single cover defender per team so 11v11 holds a compact block!
    const hRoles = this.pickDefensivePair('HOME', this.controlledPlayer?.id);
    const aRoles = this.pickDefensivePair('AWAY');
    this.homeChaserId = hRoles.presser?.id ?? -1;
    this.homeCoverId = hRoles.cover?.id ?? -1;
    this.awayChaserId = aRoles.presser?.id ?? -1;
    this.awayCoverId = aRoles.cover?.id ?? -1;

    this.updateControlledSelection();

    for (const p of this.players) {
      if (p.redCard) continue;
      if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      if (p.dribbleCooldown > 0) p.dribbleCooldown = Math.max(0, p.dribbleCooldown - dt);
      if (p.brakeTimer > 0) p.brakeTimer = Math.max(0, p.brakeTimer - dt);
      if (p.kickSwing > 0) {
        const decayRate =
          p.kickKind === 'GK_KICK' ? 2.4 : p.kickKind === 'GK_PUNT' ? 2.6 : p.kickKind === 'PASS' ? 3.8 : 3.2;
        p.kickSwing = Math.max(0, p.kickSwing - dt * decayRate);
      }
      if (p.dribbleTouchPulse > 0) p.dribbleTouchPulse = Math.max(0, p.dribbleTouchPulse - dt * 4.8);
      if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      if (p.tackleTimer > 0) p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
      if (p.runActiveTimer > 0) p.runActiveTimer = Math.max(0, p.runActiveTimer - dt);
      if (p.runCooldown > 0) p.runCooldown = Math.max(0, p.runCooldown - dt);

      if (p === this.controlledPlayer) this.updateHumanPlayer(p, dt);
      else if (p.role === 'GK') this.updateGoalkeeperAI(p, dt);
      else this.updateOutfieldAI(p, dt);
    }

    this.resolvePlayerCollisions();
    if (this.phase !== 'LIVE') {
      this.consumeOneShot();
      this.emitHud(true);
      return;
    }
    this.updateBallPhysics(dt, false);
    this.checkBallContacts();
    if (this.phase !== 'LIVE') {
      this.consumeOneShot();
      this.emitHud(true);
      return;
    }
    this.refreshCarrierState(dt);
    this.checkGoalsAndBounds();

    this.possessionAccum += dt;
    if (this.possessionAccum >= 0.1) {
      this.possessionAccum = 0;
      const side = this.ball.owner?.side ?? this.ball.lastTouchSide;
      if (side === 'HOME') this.stats.homePossessionTicks += 1;
      else if (side === 'AWAY') this.stats.awayPossessionTicks += 1;
    }

    this.consumeOneShot();
    this.emitHud(false, dt);
  }

  private ballInGoalThreat(): boolean {
    return this.ball.shotActive && Math.abs(this.ball.x) > FIELD.halfLength - 16;
  }

  private consumeOneShot() {
    this.input.shootJustPressed = false;
    this.input.shootJustReleased = false;
    this.input.passJustPressed = false;
    this.input.passJustReleased = false;
    this.input.lobJustPressed = false;
    this.input.lobJustReleased = false;
    this.input.tackleJustPressed = false;
  }

  private getEffectiveCarrier(): SimPlayer | null {
    if (this.ball.gkHeld && this.ball.owner) return this.ball.owner;
    if (this.ball.owner && this.ball.carrierTimer > 0 && !this.ball.shotActive) {
      const d = Math.hypot(this.ball.owner.x - this.ball.x, this.ball.owner.z - this.ball.z);
      if (d <= 3.2 && this.ball.y < 1.35) return this.ball.owner;
    }
    return null;
  }

  private refreshCarrierState(dt: number) {
    if (this.ball.gkHeld && this.ball.owner) {
      this.ball.carrierTimer = 1.0;
      return;
    }
    if (this.ball.carrierTimer > 0) {
      this.ball.carrierTimer = Math.max(0, this.ball.carrierTimer - dt);
    }
    if (this.ball.owner) {
      const d = Math.hypot(this.ball.owner.x - this.ball.x, this.ball.owner.z - this.ball.z);
      if (d > 3.8 || this.ball.carrierTimer <= 0 || this.ball.shotActive || this.ball.y > 1.8) {
        this.ball.owner = null;
      }
    }
  }

  /**
   * Smart cursor score: prioritizes defenders who can intercept the ball's path
   * or stand on the passing lane between ball and own goal — not just raw distance!
   */
  private scoreDefenderForSwitch(p: SimPlayer, side: TeamSide): number {
    const predX = THREE.MathUtils.clamp(this.ball.x + this.ball.vx * 0.28, -FIELD.halfLength + 2, FIELD.halfLength - 2);
    const predZ = THREE.MathUtils.clamp(this.ball.z + this.ball.vz * 0.28, -FIELD.halfWidth + 2, FIELD.halfWidth - 2);
    const dPred = Math.hypot(p.x - predX, p.z - predZ);

    // Passing lane / goal-side alignment bonus
    const goalX = side === 'HOME' ? -FIELD.halfLength : FIELD.halfLength;
    const lgx = goalX - this.ball.x;
    const lgz = -this.ball.z;
    const lLen = Math.hypot(lgx, lgz) || 1;
    const ux = lgx / lLen;
    const uz = lgz / lLen;
    const relX = p.x - this.ball.x;
    const relZ = p.z - this.ball.z;
    const along = relX * ux + relZ * uz;
    const perp = Math.abs(relX * -uz + relZ * ux);

    // Goal-side defenders between ball and goal get a clear tactical bonus
    const goalSideBonus = along > -1.0 && along < 24.0 ? -Math.max(0, 3.6 - perp * 0.28) : 2.8;

    // Velocity alignment: moving toward ball lowers effective intercept cost
    const pSpd = Math.hypot(p.vx, p.vz);
    let velBonus = 0;
    if (pSpd > 0.8 && dPred > 0.5) {
      const dot = ((predX - p.x) * p.vx + (predZ - p.z) * p.vz) / (dPred * pSpd);
      velBonus = -dot * 1.4;
    }

    return dPred + goalSideBonus + velBonus;
  }

  private findSmartDefender(side: TeamSide, excludeId?: number): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestScore = Infinity;
    for (const p of this.players) {
      if (p.redCard || p.side !== side || p.role === 'GK' || p.id === excludeId) continue;
      const sc = this.scoreDefenderForSwitch(p, side);
      if (sc < bestScore) {
        bestScore = sc;
        best = p;
      }
    }
    return best;
  }

  private findAiPresser(side: TeamSide, excludeId?: number): SimPlayer | null {
    const attackDir = side === 'HOME' ? 1 : -1;
    const ballInOwnThird = this.ball.x * attackDir < -16;
    let best: SimPlayer | null = null;
    let bestScore = Infinity;
    for (const p of this.players) {
      if (p.redCard || p.side !== side || p.role === 'GK' || p.id === excludeId) continue;
      let sc = this.scoreDefenderForSwitch(p, side);
      const dBall = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      if (!ballInOwnThird && dBall > 7.5) {
        if (p.role === 'RCB' || p.role === 'LCB') sc += 9.5;
        else if (p.role === 'RB' || p.role === 'LB') sc += 4.2;
      }
      if (sc < bestScore) {
        bestScore = sc;
        best = p;
      }
    }
    return best;
  }

  private pickDefensivePair(side: TeamSide, excludeId?: number): { presser: SimPlayer | null; cover: SimPlayer | null } {
    const presser = this.findAiPresser(side, excludeId);
    const cover = this.findSmartDefender(side, presser?.id ?? excludeId);
    return { presser, cover: cover === presser ? null : cover };
  }

  private updateControlledSelection() {
    // In Rumo ao Estrelato, lock onto your created athlete unless sent off!
    if (this.starPlayer && !this.starPlayer.redCard) {
      this.controlledPlayer = this.starPlayer;
      return;
    }
    const carrier = this.getEffectiveCarrier();
    if (carrier && !carrier.redCard && carrier.side === 'HOME' && carrier.role !== 'GK') {
      this.controlledPlayer = carrier;
      return;
    }
    if (this.chargingShot || (this.controlledPlayer && !this.controlledPlayer.redCard && this.controlledPlayer.tackleTimer > 0)) return;

    // Manual smart switch when team does NOT have possession
    const homeHasBall = carrier?.side === 'HOME';
    if (!homeHasBall && (this.input.passJustPressed || this.input.lobJustPressed)) {
      const curD = this.controlledPlayer && !this.controlledPlayer.redCard
        ? Math.hypot(this.controlledPlayer.x - this.ball.x, this.controlledPlayer.z - this.ball.z)
        : 99;
      // Don't consume if user is right on the ball trying to clear/pass first-time
      if (curD > 2.2) {
        const next = this.findSmartDefender('HOME', this.controlledPlayer?.id);
        if (next) {
          this.controlledPlayer = next;
          this.input.passJustPressed = false;
          this.input.passJustReleased = false;
          this.input.lobJustPressed = false;
          this.input.lobJustReleased = false;
          sound.playTap();
          return;
        }
      }
    }

    const cand = this.findSmartDefender('HOME');
    if (!cand) return;
    if (!this.controlledPlayer || this.controlledPlayer.redCard || this.controlledPlayer.role === 'GK') {
      this.controlledPlayer = cand;
      return;
    }
    // Generous hysteresis prevents cursor ping-ponging
    const curScore = this.scoreDefenderForSwitch(this.controlledPlayer, 'HOME');
    const candScore = this.scoreDefenderForSwitch(cand, 'HOME');
    if (candScore + 3.4 < curScore) {
      this.controlledPlayer = cand;
    }
  }

  private findNearestOutfield(side: TeamSide, x: number, z: number, excludeId?: number): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.redCard || p.side !== side || p.role === 'GK' || p.id === excludeId) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /**
   * Authentic Body Weight, Turning Arc & Braking Physics (eFootball / PES momentum):
   * - Sprinting players turn in wide arcs and must brake before reversing 180°.
   * - Sharp cuts kick up subtle turf spray and momentarily shed speed.
   */
  private applyBodyMomentum(
    p: SimPlayer,
    dirX: number,
    dirZ: number,
    mag: number,
    baseMaxSpeed: number,
    sprinting: boolean,
    dt: number
  ) {
    const curSpeed = Math.hypot(p.vx, p.vz);
    const fatiguedMult = p.stamina < 0.25 ? 0.84 + (p.stamina / 0.25) * 0.16 : 1.0;
    const maxSpeed = baseMaxSpeed * (sprinting ? 1.26 : 1.0) * fatiguedMult * Math.max(0.0, mag);

    if (mag < 0.08) {
      // Natural footwork deceleration
      const stopRate = sprinting ? 3.8 : 5.2;
      p.vx *= Math.exp(-stopRate * dt);
      p.vz *= Math.exp(-stopRate * dt);
      if (Math.hypot(p.vx, p.vz) < 0.12) {
        p.vx = 0;
        p.vz = 0;
      }
      return;
    }

    const desiredAngle = Math.atan2(dirX, dirZ);
    const velAngle = curSpeed > 1.0 ? Math.atan2(p.vx, p.vz) : p.angle;
    const angDiff = Math.atan2(Math.sin(desiredAngle - velAngle), Math.cos(desiredAngle - velAngle));
    const absDiff = Math.abs(angDiff);

    // Detect sharp direction reversal while running fast -> plant foot & brake!
    if (curSpeed > 4.4 && absDiff > 1.22 && p.brakeTimer <= 0) {
      p.brakeTimer = 0.18 + Math.min(0.14, (curSpeed - 4.4) * 0.025 + (absDiff - 1.22) * 0.06);
      if (Math.random() < 0.65) {
        this.spawnBurst(p.x, 0.08, p.z, 3, [0x2c6a32, 0x8b7355], 3.0, 1.3, 0.45);
      }
    }

    // Speed-dependent turn rate: nimble when slow, realistic arc at full sprint!
    const speedRatio = Math.min(1, curSpeed / 8.5);
    const baseTurnRate = THREE.MathUtils.lerp(11.6, sprinting ? 3.4 : 5.0, speedRatio);
    const turnRate = p.brakeTimer > 0 ? baseTurnRate * 0.82 : baseTurnRate;
    const bodyDiff = Math.atan2(Math.sin(desiredAngle - p.angle), Math.cos(desiredAngle - p.angle));
    const maxStep = turnRate * dt;
    p.angle += THREE.MathUtils.clamp(bodyDiff, -maxStep, maxStep);

    if (p.brakeTimer > 0) {
      // Braking phase: shed momentum before accelerating in the new direction
      p.vx *= Math.exp(-5.0 * dt);
      p.vz *= Math.exp(-5.0 * dt);
      p.vx += dirX * 3.4 * dt;
      p.vz += dirZ * 3.4 * dt;
    } else {
      // Accelerate primarily along body facing direction (creates natural curved arcs!)
      const align = Math.max(0.2, Math.cos(angDiff));
      const targetSpd = maxSpeed * (0.45 + 0.55 * align);
      const accel = (sprinting ? 4.3 : 6.0) * (curSpeed > maxSpeed ? 1.45 : 1.0);
      const fx = Math.sin(p.angle);
      const fz = Math.cos(p.angle);
      const tvx = (fx * 0.72 + dirX * 0.28) * targetSpd;
      const tvz = (fz * 0.72 + dirZ * 0.28) * targetSpd;
      const blend = 1 - Math.exp(-accel * dt);
      p.vx += (tvx - p.vx) * blend;
      p.vz += (tvz - p.vz) * blend;
    }

    const newSpd = Math.hypot(p.vx, p.vz);
    if (newSpd > 0.25) {
      p.stridePhase += dt * (newSpd * 1.56);
    }
  }

  private updateHumanPlayer(p: SimPlayer, dt: number) {
    if (p.stunTimer > 0) {
      p.vx *= Math.exp(-4.0 * dt);
      p.vz *= Math.exp(-4.0 * dt);
      this.clampPlayer(p, dt);
      return;
    }

    const [mx, mz] = this.mapInputDir(this.input.moveX, this.input.moveY);
    const rawMag = Math.hypot(mx, mz);
    const mag = Math.min(1, rawMag);
    const nx = rawMag > 0.05 ? mx / rawMag : 0;
    const nz = rawMag > 0.05 ? mz / rawMag : 0;
    const carrier = this.getEffectiveCarrier();
    const hasBall = carrier === p;
    const distBall = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
    const canKick = (hasBall || this.canKickBall(p)) && !this.ball.gkHeld;

    if (p.tackleTimer > 0) {
      p.vx *= Math.exp(-3.6 * dt);
      p.vz *= Math.exp(-3.6 * dt);
      if (Math.random() < 0.65) {
        this.spawnBurst(p.x, 0.12, p.z, 2, [0x2c8c42, 0x1b6630, 0x8b7355], 4.5, 2.2, 0.65);
      }
      this.clampPlayer(p, dt);
      return;
    }

    // Call for pass in Rumo ao Estrelato when a teammate has the ball!
    if (this.starPlayer && !hasBall && carrier?.side === 'HOME' && carrier !== p && this.input.passJustPressed) {
      const dx = p.x - carrier.x;
      const dz = p.z - carrier.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist > 2 && dist < 56) {
        this.performPass(carrier, dx / dist, dz / dist, dist > 26, p, THREE.MathUtils.clamp(dist / 36, 0.25, 0.92));
        sound.playTap();
      }
      return;
    }

    // Slide tackle when defending and out of ball reach
    if (
      !hasBall &&
      p.tackleCooldown <= 0 &&
      (this.input.tackleJustPressed || (this.input.shootJustPressed && !this.canKickBall(p)))
    ) {
      const dx = mag > 0.15 ? nx : Math.sin(p.angle);
      const dz = mag > 0.15 ? nz : Math.cos(p.angle);
      p.angle = Math.atan2(dx, dz);
      p.vx = dx * 12.8;
      p.vz = dz * 12.8;
      p.tackleTimer = 0.34;
      p.tackleCooldown = 1.05;
      p.tackledCleanBall = false;
      p.stamina = Math.max(0, p.stamina - 0.16);
      sound.playTackle();
      this.spawnBurst(p.x, 0.12, p.z, 7, [0x2d8a42, 0x1e6630, 0x9b8668], 5.2, 2.2, 0.7);
      return;
    }

    // Distinct Normal Run vs True Sprint (Pique)! No accidental auto-sprint!
    const sprinting = this.input.sprintHeld && mag > 0.22 && p.stamina > 0.08 && !this.chargingShot;
    const staminaDrain = this.starPlayer && this.starConfig ? Math.max(0.14, 0.25 - this.starConfig.staminaBonus * 0.02) : 0.25;
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * staminaDrain);
    else if (mag > 0.15) p.stamina = Math.min(1, p.stamina + dt * 0.09);
    else p.stamina = Math.min(1, p.stamina + dt * 0.22);

    // Deliberate close control while ball is at feet for authentic tempo
    const closeDribble = hasBall || distBall < 1.85;
    const baseJogSpeed = (closeDribble ? 5.65 : 6.25) * p.speedMult;
    this.applyBodyMomentum(p, nx, nz, mag, baseJogSpeed, sprinting, dt);

    // Unified Power Bar: A = Shot, B = Ground Pass, C = Lob / Cross / Through Ball
    if (!this.chargingShot && canKick) {
      if (this.input.shootJustPressed) {
        this.chargingShot = true;
        this.chargeKind = 'SHOT';
        this.shotCharge = 0.14;
      } else if (this.input.passJustPressed) {
        this.chargingShot = true;
        this.chargeKind = 'PASS';
        this.shotCharge = 0.18;
      } else if (this.input.lobJustPressed) {
        this.chargingShot = true;
        this.chargeKind = 'LOB';
        this.shotCharge = 0.2;
      }
    }

    if (this.chargingShot && this.chargeKind) {
      const held =
        this.chargeKind === 'SHOT'
          ? this.input.shootHeld
          : this.chargeKind === 'PASS'
          ? Boolean(this.input.passHeld)
          : Boolean(this.input.lobHeld);
      const released =
        this.chargeKind === 'SHOT'
          ? this.input.shootJustReleased
          : this.chargeKind === 'PASS'
          ? Boolean(this.input.passJustReleased)
          : Boolean(this.input.lobJustReleased);

      if (held && !released) {
        const rate = this.chargeKind === 'SHOT' ? 1.5 : this.chargeKind === 'PASS' ? 1.85 : 1.6;
        this.shotCharge = Math.min(1, this.shotCharge + dt * rate);
      } else {
        if (hasBall || this.canKickBall(p)) {
          const finalCharge = this.shotCharge;
          if (this.chargeKind === 'SHOT') {
            this.performShot(p, finalCharge, nx, nz);
          } else if (this.chargeKind === 'PASS') {
            this.performPass(p, nx, nz, false, undefined, finalCharge);
          } else {
            this.performPass(p, nx, nz, true, undefined, finalCharge);
          }
        }
        this.chargingShot = false;
        this.isFinesseShot = false;
        this.chargeKind = null;
        this.shotCharge = 0;
      }
    }

    this.clampPlayer(p, dt);
  }

  private mapInputDir(rawX: number, rawY: number): [number, number] {
    if (this.cameraPreset === 'PLAYER' && this.starPlayer) {
      // Behind-the-player camera looks toward +X: UP (-rawY) -> +X, RIGHT (+rawX) -> +Z
      return [-rawY, rawX];
    }
    return [rawX, rawY];
  }

  private canKickBall(p: SimPlayer): boolean {
    if (p.kickCooldown > 0 || this.ball.gkHeld) return false;
    return (
      Math.hypot(p.x - this.ball.x, p.z - this.ball.z) <= FIELD.playerRadius + FIELD.ballRadius + 1.25 &&
      this.ball.y < 1.85
    );
  }

  /**
   * Computes realistic human error (0..1) from body balance, facing angle,
   * defensive pressure, sprint speed, and fatigue.
   */
  private computeInstability(p: SimPlayer, kickDx: number, kickDz: number): number {
    const faceX = Math.sin(p.angle);
    const faceZ = Math.cos(p.angle);
    const facingDot = faceX * kickDx + faceZ * kickDz;
    // Back to target / extreme twisting hurts accuracy significantly!
    const anglePenalty = Math.max(0, (0.78 - facingDot) * 0.42);

    const nearestOpp = this.findNearestOutfield(p.side === 'HOME' ? 'AWAY' : 'HOME', p.x, p.z);
    const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.z - p.z) : 99;
    const pressurePenalty = oppDist < 4.2 ? ((4.2 - oppDist) / 4.2) * 0.34 : 0;

    const spd = Math.hypot(p.vx, p.vz);
    const speedPenalty = spd > 7.5 ? Math.min(0.22, (spd - 7.5) * 0.055) : 0;
    const fatiguePenalty = p.stamina < 0.35 ? ((0.35 - p.stamina) / 0.35) * 0.24 : 0;

    return THREE.MathUtils.clamp(anglePenalty + pressurePenalty + speedPenalty + fatiguePenalty, 0, 1);
  }

  private rotateDir(dx: number, dz: number, rad: number): [number, number] {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [dx * c - dz * s, dx * s + dz * c];
  }

  private performShot(p: SimPlayer, charge: number, aimX: number, aimZ: number) {
    const clampedCharge = THREE.MathUtils.clamp(charge, 0, 1);
    const goalX = p.side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
    const isFinesse = p.side === 'HOME' && this.isFinesseShot;
    if (p.side === 'HOME') {
      this.isFinesseShot = false;
    }

    let dx = aimX;
    let dz = aimZ;
    const aimMag = Math.hypot(dx, dz);

    if (p.side === 'HOME') {
      const gx = Math.max(4, goalX - p.x);
      if (isFinesse) {
        // Choose far corner naturally when neutral, or respect player's aimed side
        const defaultFarCornerZ =
          Math.abs(p.z) > 1.2
            ? -Math.sign(p.z) * (FIELD.goalHalfWidth - 0.72)
            : (aimMag > 0.15 && Math.abs(aimZ) > 0.08
                ? Math.sign(aimZ) * (FIELD.goalHalfWidth - 0.72)
                : (p.z >= 0 ? -1 : 1) * (FIELD.goalHalfWidth - 0.78));
        const targetCornerZ =
          aimMag > 0.22 && aimX > -0.2
            ? THREE.MathUtils.clamp(
                aimZ * (FIELD.goalHalfWidth - 0.35),
                -FIELD.goalHalfWidth + 0.55,
                FIELD.goalHalfWidth - 0.55
              )
            : defaultFarCornerZ;
        const cornerX = goalX - p.x;
        const cornerZ = targetCornerZ - p.z;
        const cLen = Math.hypot(cornerX, cornerZ) || 1;
        dx = cornerX / cLen;
        dz = cornerZ / cLen;
      } else if (aimMag > 0.2 && aimX > 0.05) {
        // Place shots intentionally toward left/right corners inside the posts instead of pulling into GK's chest!
        const desiredCornerZ = THREE.MathUtils.clamp(
          aimZ * (FIELD.goalHalfWidth + 0.15),
          -FIELD.goalHalfWidth + 0.48,
          FIELD.goalHalfWidth - 0.48
        );
        const cornerX = goalX - p.x;
        const cornerZ = desiredCornerZ - p.z;
        const cLen = Math.hypot(cornerX, cornerZ) || 1;
        dx = aimX * 0.32 + (cornerX / cLen) * 0.68;
        dz = aimZ * 0.32 + (cornerZ / cLen) * 0.68;
      } else {
        const gLen = Math.hypot(gx, -p.z) || 1;
        dx = gx / gLen;
        dz = -p.z / gLen;
      }
    }

    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    // Human error based on body balance, back-to-goal, pressure, speed & stamina
    const instability = this.computeInstability(p, dx, dz);
    const maxAngleErr = isFinesse ? 0.018 + instability * 0.09 : 0.025 + instability * 0.16;
    const errAngle = (Math.random() - 0.5) * 2 * maxAngleErr;
    [dx, dz] = this.rotateDir(dx, dz, errAngle);

    // Authentic Magnus Curve (finesse curl bends inward around the keeper!)
    const sideDir = p.side === 'HOME' ? 1 : -1;
    const goalCenterDz = Math.atan2(-p.z, (goalX - p.x) * sideDir);
    const curlDir =
      Math.abs(dz) > 0.1
        ? -Math.sign(dz)
        : Math.sign(goalCenterDz || (p.z >= 0 ? 1 : -1));

    const powerVar = 1 + (Math.random() - 0.5) * (isFinesse ? 0.035 + instability * 0.06 : 0.06 + instability * 0.12);
    let power = (19 + clampedCharge * 22.5) * p.shotMult * powerVar;
    let finesseCurl = curlDir * (1.8 + clampedCharge * 4.8) * (0.45 + Math.abs(dz) * 0.9);
    let vyBase = 1.4 + Math.pow(clampedCharge, 1.3) * 7.6;
    let topSpin = clampedCharge > 0.55 ? 2.6 + (clampedCharge - 0.55) * 4.0 : 0.6;

    if (isFinesse) {
      // Smooth power scaling strictly tied to the power bar ("barra de força")
      power = (18.5 + Math.pow(clampedCharge, 0.92) * 23.5) * p.shotMult * powerVar;
      const airDist = THREE.MathUtils.clamp(Math.hypot(goalX - this.ball.x, -this.ball.z), 8.5, 30.0);
      // Estimate average horizontal flight speed factoring air drag (0.82^t)
      const estFlightTime = THREE.MathUtils.clamp(airDist / Math.max(12, power * 0.91), 0.32, 1.15);

      // Strong inward whip in the air; softer curl when tapped low on the turf
      const curlScale = THREE.MathUtils.clamp(0.45 + clampedCharge * 0.85, 0.45, 1.25);
      finesseCurl = curlDir * (4.4 + clampedCharge * 5.2) * curlScale;

      // Calibrated topspin dip so balanced curlers whip down beneath the crossbar
      if (clampedCharge < 0.30) {
        topSpin = 0.5;
      } else if (clampedCharge <= 0.78) {
        topSpin = 1.9 + ((clampedCharge - 0.30) / 0.48) * 1.6;
      } else {
        // Less dip on extreme overcharge so max power genuinely sails high over the bar
        topSpin = Math.max(0.8, 3.5 - ((clampedCharge - 0.78) / 0.22) * 2.5);
      }

      // Ballistic target height at goal line mapped smoothly to the power bar:
      // - Low (< 0.28): stays low/rasteiro on the grass
      // - Balanced (0.35..0.76): climbs smoothly from knee-high to top corner ("gaveta")
      // - Overcharged (> 0.78): rises high over the 3.1m crossbar
      let targetHeightAtGoal: number;
      if (clampedCharge <= 0.28) {
        const t = clampedCharge / 0.28;
        targetHeightAtGoal = 0.22 + t * 0.32;
      } else if (clampedCharge <= 0.76) {
        const t = (clampedCharge - 0.28) / 0.48;
        targetHeightAtGoal = 0.54 + Math.pow(t, 1.05) * (FIELD.goalHeight - 0.72);
      } else {
        const t = (clampedCharge - 0.76) / 0.24;
        targetHeightAtGoal = FIELD.goalHeight - 0.18 + Math.pow(t, 1.15) * 3.15;
      }

      // Exact launch vy countering gravity (20.2) + topspin dip to hit targetHeightAtGoal
      const avgSpeedRatio = (power * 0.91) / 28;
      const gEff = 20.2 + topSpin * 0.85 * avgSpeedRatio * 3.8;
      if (clampedCharge <= 0.26) {
        // Low driven finesse hugs the grass without lobbing upward
        vyBase = 0.25 + (clampedCharge / 0.26) * 2.15;
      } else {
        vyBase = (targetHeightAtGoal - FIELD.ballRadius + 0.5 * gEff * estFlightTime * estFlightTime) / estFlightTime;
      }

      // Lead starting direction slightly outward so Magnus curve whips the ball *around* the GK into the far corner
      const estAvgAccel = THREE.MathUtils.clamp(finesseCurl * 0.84 * (power * 0.91) * 0.34, -16, 16);
      const latDeflect = 0.5 * estAvgAccel * estFlightTime * estFlightTime;
      if (Math.abs(latDeflect) > 0.2 && clampedCharge > 0.25) {
        const leadZ = THREE.MathUtils.clamp(
          -latDeflect * 0.62,
          -3.2,
          3.2
        );
        const startX = goalX - this.ball.x;
        const startZ = (dz * airDist + leadZ);
        const sLen = Math.hypot(startX, startZ) || 1;
        dx = startX / sLen;
        dz = startZ / sLen;
      }
    }

    // Slight human variance on launch height (kept tighter on finesse so power bar feels honest)
    const vyErr = instability * (isFinesse ? (Math.random() * 0.85 - 0.25) : (Math.random() * 1.9 - 0.35));

    this.ball.owner = null;
    this.ball.gkHeld = false;
    this.ball.carrierTimer = 0;
    this.ball.vx = dx * power;
    this.ball.vz = dz * power;
    this.ball.vy = Math.max(isFinesse && clampedCharge < 0.28 ? 0.2 : 0.6, vyBase + vyErr);
    this.ball.spin = finesseCurl;
    this.ball.topSpin = topSpin;
    this.ball.lastTouchSide = p.side;
    this.ball.lastTouchPlayer = p;
    this.ball.shotActive = true;
    this.ball.shotSide = p.side;
    this.ball.stealLock = 0.16;
    p.kickCooldown = 0.34;
    p.dribbleCooldown = 0.38;
    p.kickSwing = 1.0;
    p.kickKind = p.role === 'GK' ? 'GK_KICK' : 'SHOT';
    p.angle = Math.atan2(dx, dz);

    const onTarget = this.isAimedOnTarget(dx, dz, p.side);
    if (p.side === 'HOME') {
      this.stats.homeShots += 1;
      if (onTarget) this.stats.homeShotsOnTarget += 1;
      if (p.isStar) {
        this.stats.starShots += 1;
        this.stats.starRating = Math.min(10, this.stats.starRating + (onTarget ? 0.25 : 0.05));
      }
    } else {
      this.stats.awayShots += 1;
      if (onTarget) this.stats.awayShotsOnTarget += 1;
    }

    sound.playKick(0.45 + charge * 0.55);
    this.spawnBurst(this.ball.x, 0.15, this.ball.z, 6, [0x2a8c44, 0xffffff, 0x9b8668], 5.5, 2.4, 0.55);
    if (charge > 0.7) this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
  }

  private isAimedOnTarget(dx: number, dz: number, side: TeamSide): boolean {
    const goalX = side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
    if ((side === 'HOME' && dx <= 0.1) || (side === 'AWAY' && dx >= -0.1)) return false;
    const t = (goalX - this.ball.x) / dx;
    if (t <= 0) return false;
    return Math.abs(this.ball.z + dz * t) <= FIELD.goalHalfWidth + 0.5;
  }

  private findBestPassTarget(
    p: SimPlayer,
    aimX: number,
    aimZ: number,
    charge = 0.35,
    isLob = false
  ): SimPlayer | null {
    const hasAim = Math.hypot(aimX, aimZ) > 0.2;
    const rawAx = hasAim ? aimX : Math.sin(p.angle);
    const rawAz = hasAim ? aimZ : Math.cos(p.angle);
    const aLen = Math.hypot(rawAx, rawAz) || 1;
    const ax = rawAx / aLen;
    const az = rawAz / aLen;

    // Power bar directly chooses short / medium / long target distance!
    const desiredDist = isLob ? 14 + charge * 42 : 6 + charge * 40;

    const pickInCone = (minDot: number): SimPlayer | null => {
      let best: SimPlayer | null = null;
      let bestScore = -Infinity;
      for (const m of this.players) {
        if (m.redCard || m.side !== p.side || m.id === p.id) continue;
        const dx = m.x - p.x;
        const dz = m.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.2 || d > 68) continue;
        const dot = (dx * ax + dz * az) / d;
        if (dot < minDot) continue;

        const distMatch = -Math.abs(d - desiredDist) * 0.09;
        const runBonus = m.runActiveTimer > 0 ? 0.35 : 0;
        const gkPen = m.role === 'GK' ? -1.4 : 0;
        const score = dot * 2.5 + distMatch + runBonus + gkPen;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      return best;
    };

    // Strict forward cone first; fallback widens so a pass always locks directly onto a teammate
    return pickInCone(0.28) ?? pickInCone(-0.35) ?? pickInCone(-1.0);
  }

  private performPass(
    p: SimPlayer,
    aimX: number,
    aimZ: number,
    isLob: boolean,
    forcedTarget?: SimPlayer,
    charge = 0.35,
    skipOffsideCheck = false
  ) {
    const wasGkHeld = this.ball.gkHeld;
    const isLivePlay = this.phase === 'LIVE' && !wasGkHeld && !skipOffsideCheck;

    // Capture offside check BEFORE moving ball / switching controlledPlayer
    if (isLivePlay) {
      const oppLineX = this.getOffsideLineX(p.side);
      const effectiveLineX =
        p.side === 'HOME'
          ? Math.max(0, Math.max(oppLineX, this.ball.x))
          : Math.min(0, Math.min(oppLineX, this.ball.x));

      const offsideIds = new Set<number>();
      for (const m of this.players) {
        if (m.redCard || m.side !== p.side || m.id === p.id || m.role === 'GK') continue;
        const isOffside =
          p.side === 'HOME' ? m.x > effectiveLineX + 0.38 : m.x < effectiveLineX - 0.38;
        if (isOffside) offsideIds.add(m.id);
      }

      if (offsideIds.size > 0) {
        this.pendingOffside = {
          attackSide: p.side,
          passer: p,
          offsidePlayerIds: offsideIds,
          lineDefenderX: effectiveLineX,
          passMomentBallX: this.ball.x,
          passMomentBallY: this.ball.y,
          passMomentBallZ: this.ball.z,
          snapshot: this.captureSnapshot(),
        };
      } else {
        this.pendingOffside = null;
      }
    } else {
      this.pendingOffside = null;
    }

    const c = THREE.MathUtils.clamp(charge, 0.14, 1.0);
    const target = forcedTarget ?? this.findBestPassTarget(p, aimX, aimZ, c, isLob);
    let dx = Math.hypot(aimX, aimZ) > 0.2 ? aimX : Math.sin(p.angle);
    let dz = Math.hypot(aimX, aimZ) > 0.2 ? aimZ : Math.cos(p.angle);
    let dist = 12 + c * 32;

    if (target) {
      const rawDist = Math.hypot(target.x - p.x, target.z - p.z) || 1;
      const estSpeed = isLob ? 16 + rawDist * 0.52 + c * 6 : 15 + rawDist * 0.5 + c * 10;
      const leadTime = isLob
        ? THREE.MathUtils.clamp((rawDist / estSpeed) * 0.65, 0.22, 0.7)
        : THREE.MathUtils.clamp((rawDist / estSpeed) * 0.42, 0.08, 0.34);
      const tx = target.x + target.vx * leadTime;
      const tz = target.z + target.vz * leadTime;
      dist = Math.hypot(tx - p.x, tz - p.z) || 1;
      dx = (tx - p.x) / dist;
      dz = (tz - p.z) / dist;
      if (!this.starPlayer && p.side === 'HOME' && target.role !== 'GK' && !isLob) {
        this.controlledPlayer = target;
      }
    } else {
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
    }

    // Calibrated real-football pass velocity: deliberate, readable, crisp build-up!
    const power = isLob
      ? THREE.MathUtils.clamp(Math.max(11.6 + dist * 0.39, 12.6 + c * 13.5) + c * 2.0, 12.5, 27.5)
      : THREE.MathUtils.clamp(Math.max(10.8 + dist * 0.40, 11.8 + c * 15.0) + c * 2.2, 11.5, 28.5);

    // Slight gentle error ONLY on long aerial crosses/lobs; ground passes are accurate!
    if (isLob && !forcedTarget) {
      [dx, dz] = this.rotateDir(dx, dz, (Math.random() - 0.5) * 0.045);
    }

    const lobSpin = isLob ? (p.side === 'HOME' ? -1 : 1) * Math.sign(dz || 1) * (2.0 + c * 2.4) : 0;

    this.ball.owner = null;
    this.ball.gkHeld = false;
    this.ball.carrierTimer = 0;
    this.ball.vx = dx * power;
    this.ball.vz = dz * power;
    this.ball.vy = isLob ? THREE.MathUtils.clamp(4.4 + dist * 0.11 + c * 1.7, 4.6, 10.8) : 0.12 + Math.min(0.55, dist * 0.012);
    this.ball.spin = lobSpin;
    this.ball.topSpin = isLob ? -1.2 : 0.25;
    this.ball.lastPasser = p;
    this.ball.lastTouchSide = p.side;
    this.ball.lastTouchPlayer = p;
    this.ball.shotActive = false;
    this.ball.stealLock = 0.32;
    p.kickCooldown = 0.42;
    p.dribbleCooldown = 0.38;
    p.kickSwing = wasGkHeld ? 1.0 : p.role === 'GK' && isLob ? 1.0 : 0.92;
    p.kickKind = wasGkHeld ? (isLob ? 'GK_PUNT' : 'PASS') : p.role === 'GK' ? 'GK_KICK' : 'PASS';
    p.angle = Math.atan2(dx, dz);

    if (p.side === 'HOME') {
      this.stats.homePasses += 1;
      if (p.isStar) {
        this.stats.starPasses += 1;
        this.stats.starRating = Math.min(10, this.stats.starRating + 0.08);
      }
    } else {
      this.stats.awayPasses += 1;
    }

    if (isLob) sound.playKick(0.42 + c * 0.35);
    else sound.playPass();
  }

  private findBestGkDistributionTarget(gk: SimPlayer, wantLong: boolean): SimPlayer | null {
    const isHome = gk.side === 'HOME';
    const oppSide: TeamSide = isHome ? 'AWAY' : 'HOME';
    let best: SimPlayer | null = null;
    let bestScore = -Infinity;

    for (const mate of this.players) {
      if (mate.redCard || mate.side !== gk.side || mate.id === gk.id || mate.role === 'GK') continue;
      const dist = Math.hypot(mate.x - gk.x, mate.z - gk.z);
      if (wantLong ? dist < 18 || dist > 62 : dist < 9 || dist > 30) continue;

      let nearestOpp = 99;
      for (const opp of this.players) {
        if (opp.redCard || opp.side !== oppSide) continue;
        const od = Math.hypot(opp.x - mate.x, opp.z - mate.z);
        if (od < nearestOpp) nearestOpp = od;
      }

      const flankBonus = Math.abs(mate.z) * 0.25;
      const forwardProg = (mate.x - gk.x) * (isHome ? 1 : -1) * (wantLong ? 0.35 : 0.14);
      const score = nearestOpp * 2.1 + flankBonus + forwardProg - (wantLong ? 0 : dist * 0.25);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  private updateGoalkeeperAI(gk: SimPlayer, dt: number) {
    const isHome = gk.side === 'HOME';
    const oppSide: TeamSide = isHome ? 'AWAY' : 'HOME';
    const cfg = DIFF_CONFIG[this.difficulty];
    const goalX = isHome ? -FIELD.halfLength : FIELD.halfLength;
    const attackDir = isHome ? 1 : -1;
    const baseLineX = goalX + attackDir * 1.6;
    const maxZ = FIELD.goalHalfWidth - 0.55;

    // 1. Holding the ball: smart scan & distribution (short safe roll vs long punt)
    if (this.ball.gkHeld && this.ball.owner === gk) {
      gk.vx *= Math.exp(-8 * dt);
      gk.vz *= Math.exp(-8 * dt);
      const wantLong = Math.random() < 0.58;
      const shortMate = !wantLong ? this.findBestGkDistributionTarget(gk, false) : null;
      const longMate = shortMate ? null : this.findBestGkDistributionTarget(gk, true);
      const chosen = shortMate ?? longMate;

      const aimAngle = chosen
        ? Math.atan2(chosen.x - gk.x, chosen.z - gk.z)
        : isHome
          ? Math.PI / 2
          : -Math.PI / 2;
      gk.angle += Math.atan2(Math.sin(aimAngle - gk.angle), Math.cos(aimAngle - gk.angle)) * Math.min(1, 8 * dt);

      if (gk.kickCooldown <= 0) {
        this.ball.gkHeld = false;
        if (chosen) {
          const dx = chosen.x - gk.x;
          const dz = chosen.z - gk.z;
          const d = Math.hypot(dx, dz) || 1;
          const useLob = Boolean(longMate);
          this.performPass(
            gk,
            dx / d,
            dz / d,
            useLob,
            chosen,
            useLob ? THREE.MathUtils.clamp(d / 52, 0.58, 0.92) : 0.44
          );
          if (useLob) {
            gk.kickKind = 'GK_PUNT';
            gk.kickSwing = 1.0;
          }
        } else {
          this.performPass(gk, attackDir, (Math.random() - 0.5) * 0.7, true, undefined, 0.78);
          gk.kickKind = 'GK_PUNT';
          gk.kickSwing = 1.0;
        }
      }
      return;
    }

    // 2. While mid-dive, commit smoothly toward the intercepted 3D target point
    if (gk.diveTimer > 0) {
      const diveLatSpd = cfg.gkSpeed * (1.16 + gk.diveHeight * 0.14);
      const toX = (gk.diveTargetX - gk.x) * 4.2;
      const toZ = -gk.diveDir * diveLatSpd;
      gk.vx += (THREE.MathUtils.clamp(toX, -4.5, 4.5) - gk.vx) * Math.min(1, 6.2 * dt);
      gk.vz += (toZ - gk.vz) * Math.min(1, 6.4 * dt);
      this.clampPlayer(gk, dt);
      return;
    }

    // Measure threat context
    const bx = this.ball.x;
    const bz = this.ball.z;
    const ballFromGoalX = (bx - goalX) * attackDir;
    const distBallToGoal = Math.hypot(bx - goalX, bz);
    const distBallToGk = Math.hypot(bx - gk.x, bz - gk.z);
    const carrier = this.getEffectiveCarrier();
    const oppCarrier = carrier && carrier.side === oppSide ? carrier : null;

    // 3. Sweeper / Box-rush check: smother loose balls inside penalty box or close 1v1 breakaways
    const inOwnBox =
      ballFromGoalX > 0 &&
      ballFromGoalX < FIELD.penaltyDepth - 0.6 &&
      Math.abs(bz) < FIELD.penaltyHalfWidth - 1.2;
    const ballSpd = Math.hypot(this.ball.vx, this.ball.vz);
    const isLooseInBox = !carrier && inOwnBox && !this.ball.shotActive && this.ball.y < 1.9;
    let shouldSweep = false;
    if (isLooseInBox) {
      const oppClosest = this.findNearestOutfield(oppSide, bx, bz);
      const oppDist = oppClosest ? Math.hypot(oppClosest.x - bx, oppClosest.z - bz) : 99;
      if (distBallToGk < oppDist + 1.4 && distBallToGk < 13.5) {
        shouldSweep = true;
      }
    } else if (oppCarrier && inOwnBox && ballFromGoalX < 12.5 && Math.abs(bz) < 11.5) {
      const ownDef = this.findNearestOutfield(gk.side, bx, bz);
      const defDistToGoal = ownDef ? Math.hypot(ownDef.x - goalX, ownDef.z) : 99;
      if (defDistToGoal > distBallToGoal - 0.8 && distBallToGk < 10.5) {
        shouldSweep = true;
      }
    }

    // 4. Angle-bisector positioning along line from goal center to the ball
    const angleVecX = bx - goalX;
    const angleVecZ = bz;
    const angleLen = Math.hypot(angleVecX, angleVecZ) || 1;
    // Dynamic depth: stay near line on distant/high balls, step out aggressively to shrink 1v1 angles
    const highBallDrop = THREE.MathUtils.clamp((this.ball.y - 2.5) * 0.45, 0, 1.4);
    const desiredDepth =
      THREE.MathUtils.clamp(
        oppCarrier
          ? 5.8 - distBallToGoal * 0.085
          : 4.2 - distBallToGoal * 0.06,
        1.45,
        oppCarrier ? 5.6 : 4.2
      ) - highBallDrop;

    let targetX = baseLineX + attackDir * Math.max(0.1, desiredDepth - 1.4);
    let targetZ = (angleVecZ / angleLen) * Math.min(FIELD.goalHalfWidth - 0.35, desiredDepth * 1.15);
    // Blend with classic shade so wide-post finishes stay rewarding & realistic
    const shadeZ = THREE.MathUtils.clamp(bz * 0.46, -maxZ, maxZ);
    targetZ = THREE.MathUtils.lerp(shadeZ, targetZ, 0.58);

    if (shouldSweep) {
      targetX = THREE.MathUtils.clamp(bx + this.ball.vx * 0.12, Math.min(goalX, goalX + attackDir * 14), Math.max(goalX, goalX + attackDir * 14));
      targetZ = THREE.MathUtils.clamp(bz + this.ball.vz * 0.12, -13.5, 13.5);
      // Clear loose ball directly with a powerful keeper kick when arriving under pressure
      if (isLooseInBox && distBallToGk < 1.35 && gk.kickCooldown <= 0 && ballSpd < 11) {
        const oppNearest = this.findNearestOutfield(oppSide, bx, bz);
        if (oppNearest && Math.hypot(oppNearest.x - bx, oppNearest.z - bz) < 4.5) {
          const target = this.findBestGkDistributionTarget(gk, true);
          const cdx = target ? target.x - gk.x : attackDir;
          const cdz = target ? target.z - gk.z : Math.sign(bz || 1) * 0.55;
          const cl = Math.hypot(cdx, cdz) || 1;
          this.performPass(gk, cdx / cl, cdz / cl, true, target ?? undefined, 0.85, true);
          gk.kickKind = 'GK_KICK';
          gk.kickSwing = 1.0;
          return;
        }
      }
    }

    // 5. 3D Trajectory prediction for incoming shots (reads curve slightly + vertical arc height!)
    const incoming = (isHome && this.ball.vx < -6.5) || (!isHome && this.ball.vx > 6.5);
    if (incoming) {
      const planeX = shouldSweep ? gk.x : targetX;
      const t = (planeX - bx) / this.ball.vx;
      if (t > 0.04 && t < 1.15) {
        // Approximate Magnus curve drift late in flight scaled by keeper reaction
        const spinDrift = 0.5 * THREE.MathUtils.clamp(this.ball.spin * 0.22 * ballSpd, -10, 10) * t * t * cfg.gkReaction;
        const predZ = bz + this.ball.vz * t + spinDrift * (this.ball.vx >= 0 ? -1 : 1) * 0.18;
        const predY = Math.max(FIELD.ballRadius, this.ball.y + this.ball.vy * t - 0.5 * 20.2 * t * t);

        if (Math.abs(predZ) < FIELD.goalHalfWidth + 1.1) {
          targetZ = gk.z + (predZ - gk.z) * (0.35 + cfg.gkReaction * 0.65);
        }

        const latDiff = Math.abs(predZ - gk.z);
        if (
          this.ball.shotActive &&
          t < 0.5 &&
          predY < FIELD.goalHeight + 0.55 &&
          latDiff > 1.15 &&
          Math.abs(predZ) < FIELD.goalHalfWidth + 0.65
        ) {
          gk.diveTimer = THREE.MathUtils.clamp(0.5 + latDiff * 0.04, 0.48, 0.68);
          gk.diveDir = predZ > gk.z ? -1 : 1;
          gk.diveHeight = THREE.MathUtils.clamp((predY - 0.45) / 1.95, 0, 1);
          gk.diveTargetX = THREE.MathUtils.clamp(planeX + attackDir * 0.35, -FIELD.halfLength + 0.8, FIELD.halfLength - 0.8);
          gk.diveTargetZ = THREE.MathUtils.clamp(predZ, -FIELD.goalHalfWidth, FIELD.goalHalfWidth);
        }
      }
    }

    if (!shouldSweep) {
      targetX = isHome
        ? THREE.MathUtils.clamp(targetX, -FIELD.halfLength + 1.0, -FIELD.halfLength + 6.5)
        : THREE.MathUtils.clamp(targetX, FIELD.halfLength - 6.5, FIELD.halfLength - 1.0);
      targetZ = THREE.MathUtils.clamp(targetZ, -maxZ, maxZ);
    }

    const dx = targetX - gk.x;
    const dz = targetZ - gk.z;
    const dist = Math.hypot(dx, dz);
    const maxSpd = (isHome ? Math.max(6.2, cfg.gkSpeed) : cfg.gkSpeed) * (shouldSweep ? 1.24 : 1.0);
    const desiredVx = dist > 0.16 ? (dx / dist) * Math.min(maxSpd, dist * (shouldSweep ? 5.6 : 4.8)) : 0;
    const desiredVz = dist > 0.16 ? (dz / dist) * Math.min(maxSpd, dist * (shouldSweep ? 5.6 : 4.8)) : 0;

    gk.vx += (desiredVx - gk.vx) * Math.min(1, 9.2 * dt);
    gk.vz += (desiredVz - gk.vz) * Math.min(1, 9.2 * dt);
    gk.angle = Math.atan2(bx - gk.x, bz - gk.z);
    this.clampPlayer(gk, dt);
  }

  /**
   * Returns the true second-last defender offside line X for a given defending side.
   */
  private getBacklineX(side: TeamSide): number {
    const attackSide: TeamSide = side === 'HOME' ? 'AWAY' : 'HOME';
    return this.getOffsideLineX(attackSide);
  }

  private updateOutfieldAI(p: SimPlayer, dt: number) {
    if (p.stunTimer > 0) {
      p.vx *= Math.exp(-4.0 * dt);
      p.vz *= Math.exp(-4.0 * dt);
      this.clampPlayer(p, dt);
      return;
    }

    const isHome = p.side === 'HOME';
    const oppSide: TeamSide = isHome ? 'AWAY' : 'HOME';
    const cfg = DIFF_CONFIG[this.difficulty];
    const attackDir = isHome ? 1 : -1;
    const oppGoalX = isHome ? FIELD.halfLength : -FIELD.halfLength;
    const ownGoalX = -oppGoalX;
    const carrier = this.getEffectiveCarrier();
    const hasBall = carrier === p;
    const teamHasBall = carrier?.side === p.side;
    const isDef = p.role === 'RB' || p.role === 'RCB' || p.role === 'LCB' || p.role === 'LB';
    const isMid = p.role === 'CDM' || p.role === 'RCM' || p.role === 'LCM';
    const isAttacker = p.role === 'ST' || p.role === 'RW' || p.role === 'LW';

    if (p.tackleTimer > 0) {
      p.vx *= Math.exp(-3.6 * dt);
      p.vz *= Math.exp(-3.6 * dt);
      this.clampPlayer(p, dt);
      return;
    }

    // Desired flat defensive offside line for each side (tighter pressing block on higher difficulties!)
    const lineBias = isHome ? 17 : cfg.pressAggression >= 0.85 ? 12 : cfg.pressAggression >= 0.65 ? 14.5 : 17;
    const defBaseLineX = isHome
      ? THREE.MathUtils.clamp(this.ball.x * 0.68 - lineBias, -38, 4)
      : THREE.MathUtils.clamp(this.ball.x * 0.68 + lineBias, -4, 38);

    // Opponent's actual offside line (second-last defender OR halfway line OR ball)
    const oppDefLineRaw = this.getOffsideLineX(p.side);
    const oppEffectiveLineX = isHome
      ? Math.max(0, Math.max(oppDefLineRaw, this.ball.x))
      : Math.min(0, Math.min(oppDefLineRaw, this.ball.x));

    let tx = p.homeX;
    let tz = p.homeZ;
    let sprint = false;
    const distBall = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);

    if (hasBall) {
      const distGoal = Math.hypot(oppGoalX - p.x, -p.z);
      const nearestOpp = this.findNearestOutfield(oppSide, p.x, p.z);
      const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.z - p.z) : 99;
      const goalDx = oppGoalX - p.x;
      const goalDz = -p.z;
      const goalLen = Math.hypot(goalDx, goalDz) || 1;
      const gUx = goalDx / goalLen;
      const gUz = goalDz / goalLen;

      let aheadBlocked = false;
      let shotLaneClear = true;
      for (const o of this.players) {
        if (o.redCard || o.side !== oppSide) continue;
        const ox = o.x - p.x;
        const oz = o.z - p.z;
        const od = Math.hypot(ox, oz);
        if (od < 6.4 && ox * attackDir > 0.3 && Math.abs(oz) < 2.8) {
          aheadBlocked = true;
        }
        if (o.role !== 'GK' && od < 6.2) {
          const along = ox * gUx + oz * gUz;
          const perp = Math.abs(ox * -gUz + oz * gUx);
          if (along > 0.4 && along < goalLen && perp < 1.3) {
            shotLaneClear = false;
          }
        }
      }

      // 1. Decisive finishing inside scoring range (aiming away from keeper!)
      const inBox = distGoal < 16.5 || (p.x * attackDir > 33.5 && Math.abs(p.z) < 14.5);
      const inShotZone = inBox || (distGoal < 24.5 && Math.abs(p.z) < 13.5 && shotLaneClear);
      const shotChance = inBox
        ? dt * (4.2 + cfg.pressAggression * 3.6)
        : dt * (2.1 + cfg.pressAggression * 2.2);
      if (inShotZone && p.kickCooldown <= 0 && distBall < 2.2 && Math.random() < shotChance) {
        const oppGk = this.players.find((m) => !m.redCard && m.side === oppSide && m.role === 'GK');
        const smartCorner = oppGk && oppGk.z >= 0 ? -FIELD.goalHalfWidth * 0.64 : FIELD.goalHalfWidth * 0.64;
        const aimZ = smartCorner + (Math.random() - 0.5) * 1.9;
        const dx = oppGoalX - p.x;
        const dz = aimZ - p.z;
        const len = Math.hypot(dx, dz) || 1;
        this.performShot(p, 0.46 + Math.random() * 0.40, dx / len, dz / len);
        return;
      }

      // 2. Purposeful crosses & low cutbacks from wide final third
      if (p.x * attackDir > 25 && Math.abs(p.z) > 13.5 && p.kickCooldown <= 0 && distBall < 2.2) {
        const boxMates = this.players
          .filter(
            (m) =>
              !m.redCard &&
              m.side === p.side &&
              m.id !== p.id &&
              m.role !== 'GK' &&
              m.x * attackDir > 23 &&
              Math.abs(m.z) < 13.5
          )
          .sort((a, b) => (b.x - a.x) * attackDir);
        if (boxMates.length > 0 && Math.random() < dt * (2.5 + cfg.pressAggression * 2.2)) {
          const target = boxMates[0];
          const dx = target.x - p.x;
          const dz = target.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          const isCutback = d < 18 && Math.abs(dx) < 7.5;
          this.performPass(
            p,
            dx / d,
            dz / d,
            !isCutback,
            target,
            THREE.MathUtils.clamp(d / 34, 0.34, 0.80)
          );
          return;
        }
      }

      // 3. Thread vertical through-balls to runners breaking the defensive line
      const runners = this.players.filter((m) => {
        if (m.redCard || m.side !== p.side || m.id === p.id || m.role === 'GK') return false;
        if ((m.x - p.x) * attackDir <= 3.2 || Math.hypot(m.x - p.x, m.z - p.z) >= 42) return false;
        const mOff = isHome ? m.x > oppEffectiveLineX + 0.25 : m.x < oppEffectiveLineX - 0.25;
        return m.runActiveTimer > 0.12 || (!mOff && (m.x - p.x) * attackDir > 7.5);
      });
      if (runners.length > 0 && p.kickCooldown <= 0 && distBall < 2.2 && Math.random() < cfg.passFreq * dt * 2.8) {
        const runner = runners.sort((a, b) => (b.x - a.x) * attackDir)[0];
        const dx = runner.x - p.x;
        const dz = runner.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        this.performPass(p, dx / d, dz / d, d > 24, runner, THREE.MathUtils.clamp(d / 36, 0.32, 0.82));
        return;
      }

      // 4. Objective progressive passing — recycle backwards ONLY when genuinely under pressure!
      const underPressure = oppDist < 4.2 || aheadBlocked;
      const shouldScanPass =
        underPressure
          ? Math.random() < cfg.passFreq * dt * 3.1
          : Math.random() < cfg.passFreq * dt * 0.95;

      if (p.kickCooldown <= 0 && distBall < 2.2 && shouldScanPass) {
        const wantSafeRecycle = underPressure && p.x * attackDir < 22 && (isDef || p.role === 'CDM' || Math.random() < 0.35);
        const safeMates = this.players
          .filter((m) => !m.redCard && m.side === p.side && m.id !== p.id && m.role !== 'GK')
          .map((m) => {
            const dx = m.x - p.x;
            const dz = m.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d < 4.5 || d > 32) return null;
            const fwd = dx * attackDir;
            // Never pass aimlessly backwards when unpressed!
            if (!underPressure && fwd < 1.5) return null;

            const mOpp = this.findNearestOutfield(oppSide, m.x, m.z);
            const openSpace = mOpp ? Math.hypot(mOpp.x - m.x, mOpp.z - m.z) : 14;
            const isOff = isHome ? m.x > oppEffectiveLineX + 0.3 : m.x < oppEffectiveLineX - 0.3;
            let score = Math.min(openSpace, 12) * 0.75 - Math.abs(d - 16) * 0.12;
            if (wantSafeRecycle) {
              score += fwd <= 2 ? 1.8 : 0.4;
            } else {
              score += fwd > 3.5 ? 3.4 + Math.min(2.6, fwd * 0.12) : fwd > 0 ? 0.9 : -3.5;
              if (Math.abs(m.z) > 12 && p.x * attackDir < 28) score += 1.2;
            }
            if (fwd < -6 && !underPressure) score -= 4.5;
            if (isOff) score -= 2.4;
            return { m, dx, dz, d, score };
          })
          .filter((v): v is { m: SimPlayer; dx: number; dz: number; d: number; score: number } => v !== null)
          .sort((a, b) => b.score - a.score);

        if (safeMates.length > 0 && (underPressure || safeMates[0].score > 2.2)) {
          const pick = safeMates[0];
          this.performPass(
            p,
            pick.dx / pick.d,
            pick.dz / pick.d,
            !wantSafeRecycle && pick.d > 24 && Math.random() < 0.28,
            pick.m,
            THREE.MathUtils.clamp(pick.d / 34, 0.26, 0.76)
          );
          return;
        }
      }

      // 5. Objective forward dribble into box / half-spaces (no stopping 10m outside!)
      if (p.x * attackDir > 23 && Math.abs(p.z) > 13.5) {
        // Cut inside from flank toward shooting angle / box edge
        tx = oppGoalX - attackDir * 10;
        tz = Math.sign(p.z) * 5.2;
      } else {
        tx = oppGoalX - attackDir * (Math.abs(p.z) > 12 ? 8.5 : 4.2);
        tz = nearestOpp && oppDist < 6.4
          ? p.z + (p.z >= nearestOpp.z ? 6.5 : -6.5)
          : THREE.MathUtils.clamp(p.homeZ * 0.28, -9, 9);
      }
      sprint = (!aheadBlocked && p.x * attackDir > -10 && oppDist > 2.8 && p.stamina > 0.28) ||
        (oppDist < 5.5 && p.x * attackDir > 12 && p.stamina > 0.28);
    } else if (!teamHasBall) {
      // ===== COHESIVE 4-3-3 DEFENSIVE BLOCK & ACTIVE PRESSING =====
      const isPresser = isHome ? p.id === this.homeChaserId : p.id === this.awayChaserId;
      const isCover = isHome ? p.id === this.homeCoverId : p.id === this.awayCoverId;
      const ballInOwnThird = this.ball.x * attackDir < -16;

      // Only pull a back-4 defender to press when the ball is genuinely near our box!
      const defMayPress = !isDef || ballInOwnThird || distBall < 8.5;

      if (isPresser && defMayPress && (isHome ? distBall < 18 : true)) {
        const gx = ownGoalX - this.ball.x;
        const gz = -this.ball.z;
        const gl = Math.hypot(gx, gz) || 1;
        const goalSideOffset = distBall > 1.8 ? 0.85 : 0;
        tx = this.ball.x + this.ball.vx * 0.16 + (gx / gl) * goalSideOffset;
        tz = this.ball.z + this.ball.vz * 0.16 + (gz / gl) * goalSideOffset;
        const pressSprintRange = isHome ? 12 : 17.5;
        sprint = distBall < pressSprintRange && p.stamina > 0.20 && (!isHome || cfg.pressAggression > 0.65);

        const cFwdX = carrier ? Math.sin(carrier.angle) : 0;
        const cFwdZ = carrier ? Math.cos(carrier.angle) : 0;
        const oppFromBehind = carrier
          ? (carrier.x - p.x) * cFwdX + (carrier.z - p.z) * cFwdZ > 0.35 &&
            Math.sin(p.angle) * cFwdX + Math.cos(p.angle) * cFwdZ > 0.35
          : false;
        if (
          !isHome &&
          !oppFromBehind &&
          carrier?.side === 'HOME' &&
          distBall < 2.75 &&
          distBall > 0.85 &&
          p.tackleCooldown <= 0 &&
          Math.random() < cfg.pressAggression * dt * 1.15
        ) {
          const dx = this.ball.x - p.x;
          const dz = this.ball.z - p.z;
          const l = Math.hypot(dx, dz) || 1;
          p.angle = Math.atan2(dx / l, dz / l);
          p.vx = (dx / l) * 11.6;
          p.vz = (dz / l) * 11.6;
          p.tackleTimer = 0.28;
          p.tackleCooldown = cfg.pressAggression >= 0.85 ? 2.4 : 3.4;
          p.tackledCleanBall = false;
          sound.playTackle();
          this.spawnBurst(p.x, 0.12, p.z, 5, [0x2d8a42, 0x9b8668], 4.2, 1.8, 0.6);
          return;
        }
      } else if (isCover && (!isDef || ballInOwnThird)) {
        const gx = ownGoalX - this.ball.x;
        const gz = -this.ball.z;
        const gl = Math.hypot(gx, gz) || 1;
        const coverDepth = isHome ? 7.2 : cfg.pressAggression >= 0.85 ? 4.8 : 6.4;
        tx = this.ball.x + (gx / gl) * coverDepth;
        tz = this.ball.z + (gz / gl) * coverDepth;
        sprint = !isHome && cfg.pressAggression >= 0.85 && distBall < 14 && p.stamina > 0.28;
      } else {
        // Disciplined flat lines: all 4 defenders align on defBaseLineX to hold a true offside trap!
        if (isDef) {
          tx = defBaseLineX + (p.role === 'RB' || p.role === 'LB' ? attackDir * 0.8 : 0);
          tz = p.homeZ * 0.68 + this.ball.z * 0.34;
        } else if (isMid) {
          const midStep = p.role === 'CDM' ? 8.5 : 13.5;
          tx = defBaseLineX + attackDir * midStep;
          tz = p.homeZ * 0.66 + this.ball.z * 0.38;
        } else {
          // Forwards press higher on Hard/Medium to close off easy back passes
          const fwdStep = isHome
            ? (p.role === 'ST' ? 24 : 21)
            : (p.role === 'ST' ? 18 - cfg.pressAggression * 4 : 16 - cfg.pressAggression * 3);
          tx = THREE.MathUtils.clamp(defBaseLineX + attackDir * fwdStep, -34, 34);
          tz = p.role === 'ST' && !isHome && cfg.pressAggression >= 0.85
            ? this.ball.z * 0.55
            : p.homeZ * 0.72 + this.ball.z * 0.28;
        }
      }
    } else {
      // ===== ATTACKING FORMATION, BOX RUNS & OFFSIDE-SHOULDER RUNS =====
      const carrierNearestOpp = carrier ? this.findNearestOutfield(oppSide, carrier.x, carrier.z) : null;
      const carrierHasSpace =
        carrier !== null && (!carrierNearestOpp || Math.hypot(carrierNearestOpp.x - carrier.x, carrierNearestOpp.z - carrier.z) > 2.6);

      // Trigger diagonal runs across the opposing backline (occasionally mistimed early -> real offsides!)
      if (
        (isAttacker || p.role === 'RCM' || p.role === 'LCM') &&
        carrier &&
        carrier !== p &&
        p.runActiveTimer <= 0 &&
        p.runCooldown <= 0 &&
        carrierHasSpace &&
        p.stamina > 0.26 &&
        this.ball.x * attackDir > -26
      ) {
        const rollChance = isAttacker ? 0.74 : 0.34;
        if (Math.random() < rollChance * dt) {
          const channelZ =
            p.role === 'ST'
              ? (carrier.z >= 0 ? -5.5 : 5.5) + (Math.random() - 0.5) * 4.5
              : p.role === 'RW' || p.role === 'RCM'
              ? isHome
                ? 8 + Math.random() * 8
                : -8 - Math.random() * 8
              : isHome
              ? -8 - Math.random() * 8
              : 8 + Math.random() * 8;
          // 32% of runs break slightly early/deep behind the line, creating authentic offside tension!
          const breakDepth = Math.random() < 0.32 ? 4.2 + Math.random() * 3.8 : 1.5 + Math.random() * 2.8;
          p.runTargetX = THREE.MathUtils.clamp(
            oppEffectiveLineX + attackDir * breakDepth,
            -FIELD.halfLength + 6,
            FIELD.halfLength - 6
          );
          p.runTargetZ = THREE.MathUtils.clamp(channelZ, -FIELD.halfWidth + 5, FIELD.halfWidth - 5);
          p.runActiveTimer = 2.1 + Math.random() * 1.1;
          p.runCooldown = 3.4 + Math.random() * 2.2;
        }
      }

      if (p.runActiveTimer > 0) {
        tx = p.runTargetX;
        tz = p.runTargetZ;
        sprint = p.stamina > 0.20;
      } else if (isDef) {
        // Fullbacks push higher to offer overlapping support; CBs stay compact near halfway
        const lineAdv = p.role === 'RB' || p.role === 'LB' ? (this.ball.x * attackDir > 0 ? 11 : 6) : 0;
        tx = THREE.MathUtils.clamp(
          this.ball.x * 0.55 - attackDir * 15 + attackDir * lineAdv,
          isHome ? -36 : -10,
          isHome ? 10 : 36
        );
        tz = p.homeZ * 0.88 + this.ball.z * 0.16;
      } else if (isMid) {
        // Progressive passing triangles pushing into final third
        const triOffset = p.role === 'CDM' ? -6.5 : 8.5;
        tx = THREE.MathUtils.clamp(this.ball.x + attackDir * triOffset, -34, 34);
        tz = p.homeZ * 0.82 + this.ball.z * 0.28;
      } else {
        // In final third, striker & opposite winger crash the penalty spot ready for crosses/cutbacks
        const inFinalThird = this.ball.x * attackDir > 22;
        if (inFinalThird && carrier && carrier !== p && (p.role === 'ST' || Math.sign(p.homeZ) !== Math.sign(carrier.z || 1))) {
          const boxAnchorX = oppGoalX - attackDir * 8.5;
          tx = isHome ? Math.min(oppEffectiveLineX - 0.5, boxAnchorX) : Math.max(oppEffectiveLineX + 0.5, boxAnchorX);
          tz = p.role === 'ST' ? -Math.sign(carrier.z || 1) * 3.2 : -Math.sign(carrier.z || 1) * 7.5;
          sprint = Math.hypot(tx - p.x, tz - p.z) > 4 && p.stamina > 0.25;
        } else {
          // Attackers hover actively ON THE SHOULDER of the opposing defensive line (peeling back if caught offside!)
          const shoulderOffset = p.role === 'ST' ? -0.35 : -1.0;
          const onsideAnchorX = oppEffectiveLineX + attackDir * shoulderOffset;
          const minPlayX = this.ball.x + attackDir * 8;
          const desiredAtkX = isHome ? Math.min(onsideAnchorX, Math.max(onsideAnchorX - 2.5, minPlayX)) : Math.max(onsideAnchorX, Math.min(onsideAnchorX + 2.5, minPlayX));

          // If drifting past the offside line without an active run, pull back cleanly onside
          const currentlyOff = isHome ? p.x > oppEffectiveLineX + 0.15 : p.x < oppEffectiveLineX - 0.15;
          tx = currentlyOff ? oppEffectiveLineX - attackDir * 1.4 : desiredAtkX;
          tz = p.role === 'ST' ? this.ball.z * 0.28 : p.homeZ * 0.90;
        }
      }
    }

    tx = Math.max(-FIELD.halfLength + 3.5, Math.min(FIELD.halfLength - 3.5, tx));
    tz = Math.max(-FIELD.halfWidth + 2.5, Math.min(FIELD.halfWidth - 2.5, tz));

    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);

    if (sprint && d > 2) p.stamina = Math.max(0.08, p.stamina - dt * 0.22);
    else p.stamina = Math.min(1, p.stamina + dt * 0.14);

    const aiBase = (isHome ? 5.85 : cfg.aiSpeed * 0.96) * p.speedMult * (hasBall ? 0.90 : 1.0);
    if (d > 0.85) {
      const mag = Math.min(1, d / 3.4);
      this.applyBodyMomentum(p, dx / d, dz / d, mag, aiBase, sprint, dt);
    } else {
      this.applyBodyMomentum(p, 0, 0, 0, aiBase, false, dt);
      const faceBall = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
      const diff = Math.atan2(Math.sin(faceBall - p.angle), Math.cos(faceBall - p.angle));
      p.angle += THREE.MathUtils.clamp(diff, -4.6 * dt, 4.6 * dt);
    }

    this.clampPlayer(p, dt);
  }

  private clampPlayer(p: SimPlayer, dt: number) {
    p.x = Math.max(-FIELD.halfLength - 1, Math.min(FIELD.halfLength + 1, p.x + p.vx * dt));
    p.z = Math.max(-FIELD.halfWidth - 1, Math.min(FIELD.halfWidth + 1, p.z + p.vz * dt));
  }

  private resolvePlayerCollisions() {
    const minDist = FIELD.playerRadius * 2;
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (a.redCard) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (b.redCard) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < minDist) {
          const nx = dx / d;
          const nz = dz / d;
          const push = (minDist - d) * 0.5;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;

          if (a.side !== b.side) {
            if (a.tackleTimer > 0 && b.stunTimer <= 0) {
              // Check foul condition BEFORE awarding clean tackle
              if (this.checkTackleFoul(a, b, nx, nz)) return;
              b.stunTimer = 0.62;
              b.vx = nx * 8.2;
              b.vz = nz * 8.2;
              if (this.ball.owner === b && !this.ball.gkHeld) {
                this.ball.owner = a;
                this.ball.carrierTimer = 0.5;
                this.ball.vx = Math.sin(a.angle) * 6.5;
                this.ball.vz = Math.cos(a.angle) * 6.5;
                this.ball.stealLock = 0.3;
                sound.playTap();
              }
            } else if (b.tackleTimer > 0 && a.stunTimer <= 0) {
              if (this.checkTackleFoul(b, a, -nx, -nz)) return;
              a.stunTimer = 0.62;
              a.vx = -nx * 8.2;
              a.vz = -nz * 8.2;
              if (this.ball.owner === a && !this.ball.gkHeld) {
                this.ball.owner = b;
                this.ball.carrierTimer = 0.5;
                this.ball.vx = Math.sin(b.angle) * 6.5;
                this.ball.vz = Math.cos(b.angle) * 6.5;
                this.ball.stealLock = 0.3;
                sound.playTap();
              }
            } else {
              // Normal shoulder-to-shoulder battles are play-on; only rare reckless full-sprint clips from directly behind on the ball carrier draw a foul
              const carrier = this.getEffectiveCarrier();
              if (
                this.foulCooldown <= 0 &&
                (carrier === a || carrier === b) &&
                a.stunTimer <= 0 &&
                b.stunTimer <= 0
              ) {
                const victim = carrier!;
                const tackler = victim === a ? b : a;
                const tacklerSpd = Math.hypot(tackler.vx, tackler.vz);
                const tFwdX = Math.sin(tackler.angle);
                const tFwdZ = Math.cos(tackler.angle);
                const vFwdX = Math.sin(victim.angle);
                const vFwdZ = Math.cos(victim.angle);
                const strictlyBehind =
                  tFwdX * vFwdX + tFwdZ * vFwdZ > 0.72 &&
                  (victim.x - tackler.x) * tFwdX + (victim.z - tackler.z) * tFwdZ > 0.48;
                if (tacklerSpd > 9.4 && strictlyBehind && Math.random() < 0.025) {
                  this.triggerFoul(tackler, victim, victim.x, victim.z, false, false);
                  return;
                }
              }

              // Gentle shoulder jostle transfers realistic body momentum
              const relVx = b.vx - a.vx;
              const relVz = b.vz - a.vz;
              const imp = (relVx * nx + relVz * nz) * 0.25;
              if (imp < 0) {
                a.vx += nx * imp;
                a.vz += nz * imp;
                b.vx -= nx * imp;
                b.vz -= nz * imp;
              }
            }
          }
        }
      }
    }
  }

  /**
   * 100% Independent Ball Physics:
   * - Zero gluing to player coordinates (except GK physically catching inside hands!).
   * - Real Magnus lateral curve from sidespin & vertical dip from topspin/backspin.
   * - Authentic grass rolling friction, weather-scaled drag, and bounce energy loss.
   */
  private updateBallPhysics(dt: number, celebrating: boolean) {
    const b = this.ball;
    if (b.stealLock > 0) b.stealLock = Math.max(0, b.stealLock - dt);

    // Goalkeeper holding the ball momentarily before distributing
    if (b.gkHeld && b.owner && !celebrating) {
      const gk = b.owner;
      b.x = gk.x + Math.sin(gk.angle) * 0.72;
      b.z = gk.z + Math.cos(gk.angle) * 0.72;
      b.y = 1.05;
      b.vx = gk.vx;
      b.vy = 0;
      b.vz = gk.vz;
      return;
    }

    // Outfield carrier dribbling: ball stays tethered right at the boots with realistic
    // "pequenos biquinhos" foot taps synced to the player's running stride!
    if (b.owner && !b.shotActive && !celebrating) {
      const p = b.owner;
      const pSpd = Math.hypot(p.vx, p.vz);
      const isSprinting =
        p === this.controlledPlayer ? this.input.sprintHeld && p.stamina > 0.08 : pSpd > 6.8;
      const fx = Math.sin(p.angle);
      const fz = Math.cos(p.angle);
      const rx = fz;
      const rz = -fx;

      const moving = pSpd > 0.7;
      const baseDist = moving ? (isSprinting ? 0.64 : 0.48) : 0.48;
      // Subtle forward/back foot tap ("biquinho") synced with each stride cycle
      const biquinho = moving
        ? Math.abs(Math.sin(p.stridePhase * 1.1)) * (isSprinting ? 0.34 : 0.17)
        : 0;
      const footWeave = moving ? Math.sin(p.stridePhase) * 0.07 : 0;

      // Trigger crisp dribbling touch pulse synced with stride half-cycles ("biquinho")
      if (moving) {
        const strideHalf = Math.floor((p.stridePhase * 1.16) / Math.PI);
        if (strideHalf !== p.lastStrideHalf) {
          p.lastStrideHalf = strideHalf;
          p.dribbleTouchPulse = 1.0;
        }
      } else {
        p.dribbleTouchPulse = 0;
      }

      const targetX = p.x + fx * (baseDist + biquinho) + rx * footWeave;
      const targetZ = p.z + fz * (baseDist + biquinho) + rz * footWeave;
      const follow = Math.min(1, dt * 26);

      b.x = THREE.MathUtils.lerp(b.x, targetX, follow);
      b.z = THREE.MathUtils.lerp(b.z, targetZ, follow);
      b.y = FIELD.ballRadius;
      b.vx = p.vx;
      b.vy = 0;
      b.vz = p.vz;
      b.spin *= 0.2;
      b.topSpin *= 0.2;
      b.carrierTimer = 1.0;
      return;
    }

    const horizSpd = Math.hypot(b.vx, b.vz);

    // True Magnus force (curve/efeito!) perpendicular to velocity
    if (Math.abs(b.spin) > 0.08 && horizSpd > 2.5) {
      const px = -b.vz / horizSpd;
      const pz = b.vx / horizSpd;
      const inAir = b.y > FIELD.ballRadius + 0.08;
      const magnusStrength = inAir ? 0.34 : 0.09;
      const accel = THREE.MathUtils.clamp(b.spin * horizSpd * magnusStrength, -16, 16);
      b.vx += px * accel * dt;
      b.vz += pz * accel * dt;
      b.spin *= Math.pow(inAir ? 0.72 : 0.25, dt);
    }

    // Vertical topspin dip / backspin float while airborne
    if (b.y > FIELD.ballRadius + 0.12 && Math.abs(b.topSpin) > 0.1 && horizSpd > 6) {
      b.vy -= b.topSpin * (horizSpd / 28) * 3.8 * dt;
      b.topSpin *= Math.pow(0.75, dt);
    }

    // Integrate free ball motion + gravity
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y += b.vy * dt;
    b.vy -= 20.2 * dt;

    // Ground bounce with realistic energy loss & weather response
    if (b.y < FIELD.ballRadius) {
      b.y = FIELD.ballRadius;
      const restitution = this.weather === 'SNOW' ? 0.42 : this.weather === 'RAIN' ? 0.49 : 0.56;
      const bounceTangential = this.weather === 'SNOW' ? 0.74 : this.weather === 'RAIN' ? 0.87 : 0.81;

      if (Math.abs(b.vy) > 1.5) {
        if (Math.abs(b.vy) > 4.2) {
          this.spawnBurst(b.x, 0.08, b.z, 3, [0x2a8c44, 0x9b8668], 3.2, 1.5, 0.45);
        }
        b.vy = -b.vy * restitution;
        b.vx *= bounceTangential;
        b.vz *= bounceTangential;
        b.spin *= 0.65;
        b.topSpin *= 0.5;
      } else {
        b.vy = 0;
      }
    }

    // Aerodynamic drag vs real rolling grass friction (crisp pro turf pace)
    const onGround = b.y <= FIELD.ballRadius + 0.06;
    if (onGround) {
      const grassExpDrag = this.weather === 'SNOW' ? 0.30 : this.weather === 'RAIN' ? 0.62 : 0.50;
      b.vx *= Math.pow(grassExpDrag, dt);
      b.vz *= Math.pow(grassExpDrag, dt);

      const postSpd = Math.hypot(b.vx, b.vz);
      const rollingDecel = this.weather === 'SNOW' ? 1.7 : this.weather === 'RAIN' ? 0.72 : 1.10;
      if (postSpd > 0.05) {
        const drop = Math.min(postSpd, rollingDecel * dt);
        const scale = (postSpd - drop) / postSpd;
        b.vx *= scale;
        b.vz *= scale;
      } else {
        b.vx = 0;
        b.vz = 0;
      }
    } else {
      const airDrag = 0.82;
      b.vx *= Math.pow(airDrag, dt);
      b.vz *= Math.pow(airDrag, dt);
    }

    if (Math.hypot(b.vx, b.vz) < 10.5) b.shotActive = false;

    if (celebrating) {
      const limitZ = FIELD.goalHalfWidth - 0.5;
      if (Math.abs(b.z) > limitZ) { b.z = Math.sign(b.z) * limitZ; b.vz *= -0.45; }
      if (Math.abs(b.x) > FIELD.halfLength + FIELD.goalDepth - 0.45) {
        b.x = Math.sign(b.x) * (FIELD.halfLength + FIELD.goalDepth - 0.45);
        b.vx *= -0.25;
      }
    }
  }

  /**
   * Dribbling by Inertia (NO GLUE!):
   * - Players tap the ball gently forward based on speed & sprint state.
   * - Fast incoming passes require a cushioned first touch (and slight bounce/push!).
   */
  private checkBallContacts() {
    const b = this.ball;
    if (b.gkHeld || b.y > 2.35) return;

    for (const p of this.players) {
      if (p.redCard || p.stunTimer > 0 || p.kickCooldown > 0) continue;

      const gkReach = p.diveTimer > 0 ? 1.24 : 0.92;
      const isReceivingPass = !b.owner && b.lastTouchSide === p.side && p !== b.lastPasser && p.role !== 'GK';
      const reach =
        (p.role === 'GK' ? gkReach : FIELD.playerRadius + 0.56 + (isReceivingPass ? 0.24 : 0)) +
        (p.tackleTimer > 0 ? 0.48 : 0);
      const dist = Math.hypot(p.x - b.x, p.z - b.z);
      if (dist > reach) continue;

      // Offside check right when the ball is touched by a player
      if (this.pendingOffside && this.phase === 'LIVE') {
        if (p.side !== this.pendingOffside.attackSide) {
          // Defender intercepted cleanly -> clear offside
          this.pendingOffside = null;
        } else if (p.id !== this.pendingOffside.passer.id) {
          if (this.pendingOffside.offsidePlayerIds.has(p.id)) {
            const pending = this.pendingOffside;
            this.pendingOffside = null;
            this.triggerOffside(p, pending);
            return;
          }
          this.pendingOffside = null;
        }
      }

      // Goalkeeper saves & catches (with real height check & corner fingertip beat!)
      const maxSaveHeight = p.diveTimer > 0 ? 2.25 : 1.88;
      if (p.role === 'GK') {
        if (b.y >= maxSaveHeight) continue;
        const isShotAgainst = b.shotActive && b.shotSide !== p.side;
        if (isShotAgainst || (b.lastTouchSide !== p.side && Math.hypot(b.vx, b.vz) > 9)) {
          const spd = Math.hypot(b.vx, b.vz);
          const lateralZ = Math.abs(b.z - p.z);
          const cfg = DIFF_CONFIG[this.difficulty];

          // Well-placed or powerful shots wide/high of the keeper can beat fingertips!
          if (isShotAgainst && spd > 21 && (lateralZ > 0.68 || b.y > 1.5)) {
            const beatChance = THREE.MathUtils.clamp(
              ((spd - 21) * 0.03 + Math.max(0, lateralZ - 0.65) * 0.52 + Math.max(0, b.y - 1.4) * 0.28) *
                (1.18 - cfg.gkReaction * 0.48),
              0.1,
              0.76
            );
            if (Math.random() < beatChance) {
              // Grazes fingertips into the net — prevent repeated multi-frame check via kickCooldown
              b.vx *= 0.9;
              b.vz += (Math.random() - 0.5) * 1.4;
              p.kickCooldown = 0.42;
              continue;
            }
          }

          sound.playSave();
          if (isShotAgainst) sound.playCrowdReaction('GASP');
          this.shakeIntensity = Math.max(this.shakeIntensity, isShotAgainst ? 0.2 : 0.08);
          if (spd > 19.2 || (b.y > 1.65 && spd > 14.5)) {
            // Deflect dangerous shots wide toward the wings/corner flags instead of straight back!
            const sidePush = b.z !== p.z ? Math.sign(b.z - p.z) : p.diveDir ? -p.diveDir : Math.random() < 0.5 ? -1 : 1;
            b.vx = (p.side === 'HOME' ? 1 : -1) * (4.2 + Math.random() * 5.2);
            b.vz = sidePush * (8.5 + Math.random() * 6.5);
            b.vy = 2.8 + Math.random() * 1.4;
            b.spin = sidePush * 2.4;
            b.owner = null;
            b.gkHeld = false;
            b.shotActive = false;
            p.kickCooldown = 0.5;
            p.stunTimer = 0.24;
            return;
          }
          b.owner = p;
          b.gkHeld = true;
          b.carrierTimer = 1.0;
          b.shotActive = false;
          b.lastTouchSide = p.side;
          b.lastTouchPlayer = p;
          p.kickCooldown = 0.65;
          return;
        }
        // Loose low ball in the box: GK picks it up cleanly unless too high
        if (b.y > 1.35) continue;
      } else if (b.y > 1.65) {
        continue;
      }

      // Carrier already owns the ball (dribble motion is handled in updateBallPhysics)
      if (b.owner === p) continue;

      // Prevent teammates from stealing from their own carrier
      if (b.owner && b.owner.side === p.side) continue;

      if (p.dribbleCooldown > 0) continue;
      if (b.stealLock > 0 && b.lastTouchSide && b.lastTouchSide !== p.side && p.tackleTimer <= 0) continue;

      const fx = Math.sin(p.angle);
      const fz = Math.cos(p.angle);
      const isSteal = b.lastTouchSide !== null && b.lastTouchSide !== p.side;

      // Slide tackle knocks ball cleanly off the opponent and wins possession
      if (p.tackleTimer > 0) {
        p.tackledCleanBall = true;
        if (b.owner && b.owner !== p) {
          b.owner.stunTimer = 0.55;
          b.owner.kickCooldown = 0.45;
        }
        b.x = p.x + fx * 0.55;
        b.z = p.z + fz * 0.55;
        b.y = FIELD.ballRadius;
        b.vx = p.vx;
        b.vy = 0;
        b.vz = p.vz;
        b.spin = 0;
        b.topSpin = 0;
        b.owner = p;
        b.carrierTimer = 1.0;
        b.stealLock = 0.36;
        b.lastTouchSide = p.side;
        b.lastTouchPlayer = p;
        b.shotActive = false;
        sound.playTap();
        if (!this.starPlayer && p.side === 'HOME' && p.role !== 'GK') this.controlledPlayer = p;
        return;
      }

      // Cleanly trap free ball OR dispossess an opponent stepping right onto their feet
      const wasOwnedByOpp = Boolean(b.owner && b.owner.side !== p.side);
      if (wasOwnedByOpp && dist > FIELD.playerRadius + 0.32) continue;

      if (wasOwnedByOpp && b.owner) {
        b.owner.kickCooldown = 0.45;
      }

      b.owner = p;
      b.carrierTimer = 1.0;
      b.lastTouchSide = p.side;
      b.lastTouchPlayer = p;
      b.shotActive = false;
      b.spin = 0;
      b.topSpin = 0;
      b.vy = 0;
      b.y = FIELD.ballRadius;
      // Cushion first touch so AI plays composed football instead of frantic ping-pong
      if (isReceivingPass && p !== this.controlledPlayer) {
        p.kickCooldown = Math.max(p.kickCooldown, 0.34);
      }
      if (isSteal || wasOwnedByOpp) {
        b.stealLock = 0.38;
        sound.playTap();
      } else if (Math.hypot(b.vx, b.vz) > 9) {
        sound.playTap();
      }

      if (!this.starPlayer && p.side === 'HOME' && p.role !== 'GK') {
        this.controlledPlayer = p;
      }
      return;
    }
  }

  // ==================== FOULS, CARDS, OFFSIDE VAR REPLAY & SET PIECES ====================

  private getOffsideLineX(attackSide: TeamSide): number {
    const oppSide: TeamSide = attackSide === 'HOME' ? 'AWAY' : 'HOME';
    const xs: number[] = [];
    for (const p of this.players) {
      if (p.redCard || p.side !== oppSide) continue;
      xs.push(p.x);
    }
    if (xs.length < 2) return attackSide === 'HOME' ? FIELD.halfLength - 2 : -FIELD.halfLength + 2;
    if (attackSide === 'HOME') {
      xs.sort((a, b) => b - a);
      return xs[1];
    }
    xs.sort((a, b) => a - b);
    return xs[1];
  }

  private captureSnapshot(): Array<{ id: number; x: number; z: number; angle: number }> {
    return this.players.map((p) => ({ id: p.id, x: p.x, z: p.z, angle: p.angle }));
  }

  private checkTackleFoul(tackler: SimPlayer, victim: SimPlayer, nx: number, nz: number): boolean {
    if (this.foulCooldown > 0 || tackler.tackledCleanBall || this.phase !== 'LIVE') return false;

    const distBall = Math.hypot(tackler.x - this.ball.x, tackler.z - this.ball.z);
    const tFwdX = Math.sin(tackler.angle);
    const tFwdZ = Math.cos(tackler.angle);
    const vFwdX = Math.sin(victim.angle);
    const vFwdZ = Math.cos(victim.angle);

    // Only call genuine fouls: reckless lunge missing ball OR clear clip directly from behind!
    const fromBehind = tFwdX * vFwdX + tFwdZ * vFwdZ > 0.62 && nx * vFwdX + nz * vFwdZ > 0.45 && distBall > 1.32;
    const missedBall = distBall > FIELD.playerRadius + 1.28;
    const recklessBox =
      Math.abs(victim.x) > FIELD.halfLength - FIELD.penaltyDepth &&
      Math.abs(victim.z) < FIELD.penaltyHalfWidth &&
      distBall > 1.25;

    if (!missedBall && !fromBehind && !recklessBox) return false;

    // Determine if last-defender DOGSO (Denying Obvious Goal-Scoring Opportunity)
    const vAtkDir = victim.side === 'HOME' ? 1 : -1;
    const vOppGoalX = victim.side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
    const inDangerZone = vAtkDir * victim.x > FIELD.halfLength - 27 && Math.abs(victim.z) < 16;
    const defendersAhead = this.players.filter(
      (o) => !o.redCard && o.side === tackler.side && o.role !== 'GK' && o.id !== tackler.id && (vOppGoalX - o.x) * vAtkDir < (vOppGoalX - victim.x) * vAtkDir
    ).length;
    const isLastMan = inDangerZone && defendersAhead === 0 && victim === this.ball.owner;

    this.triggerFoul(tackler, victim, victim.x, victim.z, fromBehind || missedBall || recklessBox, isLastMan);
    return true;
  }

  private triggerFoul(
    offender: SimPlayer,
    victim: SimPlayer,
    foulX: number,
    foulZ: number,
    isReckless: boolean,
    isLastMan: boolean
  ) {
    this.foulCooldown = 4.2;
    this.pendingOffside = null;
    this.chargingShot = false;
    this.chargeKind = null;
    this.shotCharge = 0;
    this.ball.owner = null;
    this.ball.gkHeld = false;
    this.ball.shotActive = false;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    sound.playWhistle(true);

    if (offender.side === 'HOME') this.stats.homeFouls += 1;
    else this.stats.awayFouls += 1;

    const victimAtkDir = victim.side === 'HOME' ? 1 : -1;
    const insidePenaltyBox =
      victimAtkDir * foulX > FIELD.halfLength - FIELD.penaltyDepth &&
      Math.abs(foulZ) < FIELD.penaltyHalfWidth;

    const spotX = insidePenaltyBox
      ? victimAtkDir * (FIELD.halfLength - 11.0)
      : THREE.MathUtils.clamp(foulX, -FIELD.halfLength + 4, FIELD.halfLength - 4);
    const spotZ = insidePenaltyBox
      ? 0
      : THREE.MathUtils.clamp(foulZ, -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
    const kind = insidePenaltyBox ? 'PENALTY' : 'FREE_KICK';

    // Determine card outcome
    let cardType: 'YELLOW' | 'SECOND_YELLOW_RED' | 'RED' | null = null;
    if (isLastMan && offender.role !== 'GK') {
      cardType = 'RED';
    } else if (isReckless && (insidePenaltyBox || Math.random() < 0.72)) {
      if (offender.yellowCards >= 1 && offender.role !== 'GK') cardType = 'SECOND_YELLOW_RED';
      else cardType = 'YELLOW';
    }

    victim.stunTimer = 0.9;
    offender.vx = 0;
    offender.vz = 0;

    // Signal with linesman nearest the foul half
    const lmIdx = spotX >= 0 ? 0 : 1;
    if (this.linesmen[lmIdx]) this.linesmen[lmIdx].flagRaised = true;

    this.pendingSetPiece = { side: victim.side, x: spotX, z: spotZ, kind };

    if (cardType) {
      const isRed = cardType === 'RED' || cardType === 'SECOND_YELLOW_RED';
      if (cardType === 'YELLOW') offender.yellowCards += 1;
      else if (cardType === 'SECOND_YELLOW_RED') {
        offender.yellowCards += 1;
        offender.redCard = true;
      } else {
        offender.redCard = true;
      }

      if (offender.side === 'HOME') {
        if (cardType === 'YELLOW' || cardType === 'SECOND_YELLOW_RED') this.stats.homeYellows += 1;
        if (isRed) this.stats.homeReds += 1;
      } else {
        if (cardType === 'YELLOW' || cardType === 'SECOND_YELLOW_RED') this.stats.awayYellows += 1;
        if (isRed) this.stats.awayReds += 1;
      }

      const offKit = offender.side === 'HOME' ? this.homeKit : this.awayKit;
      this.cardBanner = {
        cardType,
        playerName: offender.name,
        playerNumber: offender.number,
        teamShort: offKit.shortName,
        side: offender.side,
        isPenalty: insidePenaltyBox,
      };
      this.cardOffender = offender;
      this.cardCutsceneElapsed = 0;
      this.refSim.cardState = isRed ? 'RED' : 'YELLOW';
      this.phase = 'FOUL_CARD';
      this.phaseTimer = 3.2;
      this.phaseHint = null;
      sound.playCard(isRed);
      sound.playCrowdReaction('BOO');
      this.emitHud(true);
    } else {
      // Quick free kick / penalty without card cutscene
      this.setupSetPiece(victim.side, spotX, spotZ, kind);
      this.phaseHint = insidePenaltyBox ? 'Pênalti!' : 'Falta marcada!';
      this.emitHud(true);
    }
  }

  private finishFoulCardCutscene() {
    if (this.cardOffender?.redCard) {
      this.cardOffender.x = 0;
      this.cardOffender.z = -FIELD.halfWidth - 6.5;
      this.cardOffender.rig.root.visible = false;
      if (this.controlledPlayer === this.cardOffender) {
        this.controlledPlayer = this.findSmartDefender('HOME') ?? this.controlledPlayer;
      }
    }
    this.cardBanner = null;
    this.cardOffender = null;
    this.refSim.cardState = 'NONE';
    this.linesmen.forEach((l) => (l.flagRaised = false));

    const sp = this.pendingSetPiece;
    this.pendingSetPiece = null;
    if (sp) this.setupSetPiece(sp.side, sp.x, sp.z, sp.kind);
    else this.phase = 'LIVE';
    this.emitHud(true);
  }

  private triggerOffside(attacker: SimPlayer, pending: PendingOffside) {
    this.foulCooldown = 2.0;
    this.chargingShot = false;
    this.chargeKind = null;
    this.shotCharge = 0;
    this.ball.owner = null;
    this.ball.gkHeld = false;
    this.ball.shotActive = false;
    sound.playWhistle(false);

    if (attacker.side === 'HOME') this.stats.homeOffsides += 1;
    else this.stats.awayOffsides += 1;

    const snapAtk = pending.snapshot.find((s) => s.id === attacker.id);
    const atkX = snapAtk ? snapAtk.x : attacker.x;
    const marginMeters = Math.max(0.15, Math.abs(atkX - pending.lineDefenderX));
    const linesmanIdx = atkX >= 0 ? 0 : 1;
    if (this.linesmen[linesmanIdx]) this.linesmen[linesmanIdx].flagRaised = true;

    const restorePositions = this.captureSnapshot();

    // Snap players onto pass-release frame for authentic VAR replay!
    for (const snap of pending.snapshot) {
      const pl = this.players.find((x) => x.id === snap.id);
      if (pl && !pl.redCard) {
        pl.x = snap.x;
        pl.z = snap.z;
        pl.vx = 0;
        pl.vz = 0;
        pl.angle = snap.angle;
      }
    }

    // Configure 3D VAR Offside Lines across pitch
    const defX = pending.lineDefenderX;
    this.offsideDefLine.position.x = defX;
    this.offsideDefCurtain.position.x = defX;
    this.offsideAtkLine.position.x = atkX;
    this.offsideAtkCurtain.position.x = atkX;
    const span = Math.max(0.25, Math.abs(atkX - defX));
    this.offsideCorridorMesh.scale.set(span, 1, 1);
    this.offsideCorridorMesh.position.x = (defX + atkX) * 0.5;
    this.offsideLinesGroup.visible = true;

    const kit = attacker.side === 'HOME' ? this.homeKit : this.awayKit;
    this.activeOffsideReplay = {
      attackSide: pending.attackSide,
      attacker,
      lineDefenderX: defX,
      lineAttackerX: atkX,
      passMomentBallX: pending.passMomentBallX,
      passMomentBallY: pending.passMomentBallY,
      passMomentBallZ: pending.passMomentBallZ,
      snapshot: pending.snapshot,
      restorePositions,
      linesmanIdx,
    };

    this.offsideBanner = {
      attackerName: attacker.name,
      attackerNumber: attacker.number,
      teamShort: kit.shortName,
      side: attacker.side,
      marginMeters: Number(marginMeters.toFixed(2)),
    };
    this.replayElapsed = 0;
    this.phase = 'OFFSIDE_REPLAY';
    this.phaseTimer = 3.8;
    this.phaseHint = null;
    this.emitHud(true);
  }

  private finishOffsideReplay() {
    this.offsideLinesGroup.visible = false;
    this.linesmen.forEach((l) => (l.flagRaised = false));
    this.offsideBanner = null;
    const rep = this.activeOffsideReplay;
    this.activeOffsideReplay = null;

    if (rep) {
      for (const r of rep.restorePositions) {
        const pl = this.players.find((x) => x.id === r.id);
        if (pl && !pl.redCard) {
          pl.x = r.x;
          pl.z = r.z;
          pl.angle = r.angle;
        }
      }
      const defSide: TeamSide = rep.attackSide === 'HOME' ? 'AWAY' : 'HOME';
      const spotX = THREE.MathUtils.clamp(rep.lineAttackerX, -FIELD.halfLength + 6, FIELD.halfLength - 6);
      const snapAtk = rep.snapshot.find((s) => s.id === rep.attacker.id);
      const spotZ = THREE.MathUtils.clamp(snapAtk ? snapAtk.z : 0, -FIELD.halfWidth + 4, FIELD.halfWidth - 4);
      this.setupSetPiece(defSide, spotX, spotZ, 'OFFSIDE_KICK');
    } else {
      this.phase = 'LIVE';
    }
    this.emitHud(true);
  }

  private setupSetPiece(
    side: TeamSide,
    spotX: number,
    spotZ: number,
    kind: 'FREE_KICK' | 'PENALTY' | 'OFFSIDE_KICK' | 'THROW_IN' | 'CORNER' | 'GOAL_KICK'
  ) {
    this.phase = 'SET_PIECE';
    this.setPieceSide = side;
    this.setPieceKind = kind;
    this.setPieceSpotX = spotX;
    this.setPieceSpotZ = spotZ;
    this.phaseTimer = side === 'AWAY' ? 1.15 : 0.95;

    this.ball = this.createBallState();
    this.ball.x = spotX;
    this.ball.y = kind === 'THROW_IN' ? 2.02 : FIELD.ballRadius;
    this.ball.z = spotZ;
    this.chargingShot = false;
    this.chargeKind = null;
    this.shotCharge = 0;

    const atkDir = side === 'HOME' ? 1 : -1;
    const oppSide: TeamSide = side === 'HOME' ? 'AWAY' : 'HOME';
    const oppGoalX = side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
    const aimAngle =
      kind === 'THROW_IN'
        ? spotZ >= 0
          ? Math.PI + atkDir * 0.25
          : atkDir * 0.25
        : kind === 'CORNER'
          ? Math.atan2(oppGoalX - atkDir * 8.5 - spotX, -spotZ)
          : kind === 'GOAL_KICK'
            ? side === 'HOME'
              ? Math.PI / 2
              : -Math.PI / 2
            : Math.atan2(oppGoalX - spotX, -spotZ);

    let taker: SimPlayer | null = null;
    if (side === 'HOME' && this.starPlayer && !this.starPlayer.redCard && kind !== 'GOAL_KICK') {
      taker = this.starPlayer;
    } else if (kind === 'GOAL_KICK') {
      taker = this.players.find((p) => !p.redCard && p.side === side && p.role === 'GK') ?? null;
    } else if (kind === 'THROW_IN') {
      const prefRole = spotZ < 0 ? 'LB' : 'RB';
      taker =
        this.players.find((p) => !p.redCard && p.side === side && p.role === prefRole) ??
        this.players.find((p) => !p.redCard && p.side === side && (p.role === 'LW' || p.role === 'RW')) ??
        this.players.find((p) => !p.redCard && p.side === side && p.role !== 'GK') ??
        null;
    } else if (kind === 'CORNER') {
      const prefWing = spotZ >= 0 ? 'RW' : 'LW';
      taker =
        this.players.find((p) => !p.redCard && p.side === side && p.role === prefWing) ??
        this.players.find((p) => !p.redCard && p.side === side && p.role === 'RCM') ??
        this.players.find((p) => !p.redCard && p.side === side && p.role !== 'GK') ??
        null;
    } else {
      taker =
        this.players.find((p) => !p.redCard && p.side === side && p.role === 'ST') ??
        this.players.find((p) => !p.redCard && p.side === side && p.role === 'RCM') ??
        this.players.find((p) => !p.redCard && p.side === side && p.role !== 'GK') ??
        null;
    }
    this.setPieceTaker = taker;

    let wallIdx = 0;
    let cornerAtkSlot = 0;
    let cornerDefSlot = 0;
    let throwMateSlot = 0;
    this.players.forEach((p) => {
      if (p.redCard) return;
      p.vx = 0;
      p.vz = 0;
      p.kickCooldown = 0;
      p.dribbleCooldown = 0;
      p.tackleTimer = 0;
      p.stunTimer = 0;
      p.diveTimer = 0;

      if (p === taker) {
        if (kind === 'THROW_IN') {
          p.x = THREE.MathUtils.clamp(spotX, -FIELD.halfLength + 1.4, FIELD.halfLength - 1.4);
          p.z = spotZ + (spotZ >= 0 ? 0.45 : -0.45);
        } else {
          const ax = Math.sin(aimAngle);
          const az = Math.cos(aimAngle);
          p.x = THREE.MathUtils.clamp(spotX - ax * 1.15, -FIELD.halfLength + 1.2, FIELD.halfLength - 1.2);
          p.z = THREE.MathUtils.clamp(spotZ - az * 1.15, -FIELD.halfWidth + 1.2, FIELD.halfWidth - 1.2);
        }
        p.angle = aimAngle;
        return;
      }

      if (p.role === 'GK') {
        p.x = p.side === 'HOME' ? -FIELD.halfLength + 0.85 : FIELD.halfLength - 0.85;
        p.z = 0;
        p.angle = p.side === 'HOME' ? Math.PI / 2 : -Math.PI / 2;
        return;
      }

      if (kind === 'PENALTY') {
        const safeLineX = atkDir * (FIELD.halfLength - FIELD.penaltyDepth - 2.6);
        const spreadZ = ((p.id % 9) - 4) * 3.6;
        p.x = THREE.MathUtils.clamp(safeLineX - atkDir * (p.id % 3) * 2.2, -FIELD.halfLength + 8, FIELD.halfLength - 8);
        p.z = THREE.MathUtils.clamp(spreadZ, -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
        p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
        return;
      }

      if (kind === 'CORNER') {
        if (p.side === side) {
          // 6 attackers surge into penalty box (ST, CBs, CMs), others edge of box / shield counter
          const isBackCover = p.role === 'RB' || p.role === 'LB';
          if (isBackCover) {
            p.x = oppGoalX - atkDir * 24;
            p.z = (p.id % 2 === 0 ? -1 : 1) * 10;
          } else {
            const slots: Array<[number, number]> = [
              [5.8, -3.2],
              [6.4, 2.8],
              [8.8, 0.0],
              [9.4, -5.8],
              [9.8, 5.5],
              [13.8, -1.5],
              [14.2, 3.8],
            ];
            const [dx, dz] = slots[cornerAtkSlot % slots.length];
            cornerAtkSlot++;
            p.x = oppGoalX - atkDir * dx;
            p.z = dz;
          }
          p.angle = Math.atan2(oppGoalX - p.x, -p.z);
        } else {
          const defSlots: Array<[number, number]> = [
            [3.8, -2.5],
            [4.5, 2.2],
            [6.8, -0.4],
            [7.5, -5.0],
            [7.8, 5.0],
            [11.2, -2.2],
            [11.5, 3.0],
            [16.0, 0.5],
            [18.5, -7.0],
            [19.0, 7.0],
          ];
          const [dx, dz] = defSlots[cornerDefSlot % defSlots.length];
          cornerDefSlot++;
          p.x = oppGoalX - atkDir * dx;
          p.z = dz;
          p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
        }
        return;
      }

      if (kind === 'THROW_IN') {
        const inwardSign = spotZ >= 0 ? -1 : 1;
        if (p.side === side) {
          if (throwMateSlot < 3) {
            const offsets: Array<[number, number]> = [
              [atkDir * 6.5, inwardSign * 5.2],
              [atkDir * 13.5, inwardSign * 9.5],
              [-atkDir * 6.0, inwardSign * 6.8],
            ];
            const [ox, oz] = offsets[throwMateSlot];
            throwMateSlot++;
            p.x = THREE.MathUtils.clamp(spotX + ox, -FIELD.halfLength + 4, FIELD.halfLength - 4);
            p.z = THREE.MathUtils.clamp(spotZ + oz, -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
          } else {
            p.x = THREE.MathUtils.clamp((p.homeX + spotX) * 0.5, -FIELD.halfLength + 5, FIELD.halfLength - 5);
            p.z = THREE.MathUtils.clamp(p.homeZ * 0.75 + inwardSign * 4, -FIELD.halfWidth + 4, FIELD.halfWidth - 4);
          }
          p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
        } else {
          const d = Math.hypot(p.x - spotX, p.z - spotZ);
          if (d < 4.5) {
            p.z = THREE.MathUtils.clamp(spotZ + inwardSign * 5.2, -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
          }
          p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
        }
        return;
      }

      if (kind === 'GOAL_KICK') {
        p.x = p.homeX + atkDir * 4.5;
        p.z = p.homeZ * 0.85;
        p.x = THREE.MathUtils.clamp(p.x, -FIELD.halfLength + 19, FIELD.halfLength - 19);
        p.angle = p.side === 'HOME' ? Math.PI / 2 : -Math.PI / 2;
        return;
      }

      // Free Kick / Offside Kick spacing
      if (p.side === oppSide) {
        const distGoal = Math.hypot(oppGoalX - spotX, spotZ);
        if (kind === 'FREE_KICK' && distGoal < 30 && wallIdx < 3) {
          const dirX = Math.sin(aimAngle);
          const dirZ = Math.cos(aimAngle);
          const perpX = -dirZ;
          const perpZ = dirX;
          const offW = (wallIdx - 1) * 0.92;
          p.x = THREE.MathUtils.clamp(spotX + dirX * 9.0 + perpX * offW, -FIELD.halfLength + 2, FIELD.halfLength - 2);
          p.z = THREE.MathUtils.clamp(spotZ + dirZ * 9.0 + perpZ * offW, -FIELD.halfWidth + 2, FIELD.halfWidth - 2);
          p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
          wallIdx++;
        } else {
          const dx = p.x - spotX;
          const dz = p.z - spotZ;
          const d = Math.hypot(dx, dz);
          if (d < 9.5) {
            p.x = THREE.MathUtils.clamp(spotX + atkDir * 9.8, -FIELD.halfLength + 4, FIELD.halfLength - 4);
          }
          p.angle = Math.atan2(spotX - p.x, spotZ - p.z);
        }
      } else {
        const dx = p.x - spotX;
        const dz = p.z - spotZ;
        if (Math.hypot(dx, dz) < 3.2) {
          p.z = THREE.MathUtils.clamp(spotZ + (p.id % 2 === 0 ? 5.5 : -5.5), -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
        }
        p.angle = aimAngle;
      }
    });

    if (side === 'HOME' && taker && (!this.starPlayer || taker === this.starPlayer)) {
      this.controlledPlayer = taker;
    }

    if (kind === 'PENALTY') {
      this.phaseHint = side === 'HOME' ? 'Pênalti a favor! Mire e chute!' : 'Pênalti para o adversário';
    } else if (kind === 'OFFSIDE_KICK') {
      this.phaseHint = side === 'HOME' ? 'Impedimento · Tiro Livre' : 'Impedimento · Cobrança adversária';
    } else if (kind === 'THROW_IN') {
      this.phaseHint = side === 'HOME' ? 'Lateral · Passe ou Lançamento' : 'Lateral adversário';
    } else if (kind === 'CORNER') {
      this.phaseHint = side === 'HOME' ? 'Escanteio! Cruzamento na área' : 'Escanteio adversário';
    } else if (kind === 'GOAL_KICK') {
      this.phaseHint = side === 'HOME' ? 'Tiro de Meta · Passe ou Lançamento' : 'Tiro de Meta adversário';
    } else {
      this.phaseHint = side === 'HOME' ? 'Falta a favor · Passe ou Chute' : 'Falta adversária';
    }
    this.consumeOneShot();
  }

  private updateSetPiecePhase(dt: number) {
    const taker = this.setPieceTaker;
    const side = this.setPieceSide ?? 'HOME';
    const kind = this.setPieceKind ?? 'FREE_KICK';

    if (kind === 'THROW_IN' && taker) {
      this.ball.x = taker.x + Math.sin(taker.angle) * 0.14;
      this.ball.y = 2.02;
      this.ball.z = taker.z + Math.cos(taker.angle) * 0.14;
    } else {
      this.ball.x = this.setPieceSpotX;
      this.ball.y = FIELD.ballRadius;
      this.ball.z = this.setPieceSpotZ;
    }
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = null;

    if (!taker || taker.redCard) {
      this.phase = 'LIVE';
      this.setPieceSide = null;
      this.setPieceKind = null;
      this.phaseHint = null;
      return;
    }

    if (side === 'HOME' && (!this.starPlayer || taker === this.starPlayer)) {
      const [mx, mz] = this.mapInputDir(this.input.moveX, this.input.moveY);
      if (Math.hypot(mx, mz) > 0.2) {
        let wantAng = Math.atan2(mx, mz);
        if (kind === 'THROW_IN') {
          // Constrain throw-in aim inward onto the pitch
          const inwardZ = this.setPieceSpotZ >= 0 ? -Math.abs(Math.cos(wantAng)) - 0.28 : Math.abs(Math.cos(wantAng)) + 0.28;
          wantAng = Math.atan2(Math.sin(wantAng), inwardZ);
        }
        const diff = Math.atan2(Math.sin(wantAng - taker.angle), Math.cos(wantAng - taker.angle));
        taker.angle += THREE.MathUtils.clamp(diff, -3.2 * dt, 3.2 * dt);
      }
      const ax = Math.sin(taker.angle);
      const az = Math.cos(taker.angle);
      if (kind === 'THROW_IN') {
        taker.x = THREE.MathUtils.clamp(this.setPieceSpotX, -FIELD.halfLength + 1.2, FIELD.halfLength - 1.2);
        taker.z = this.setPieceSpotZ + (this.setPieceSpotZ >= 0 ? 0.45 : -0.45);
      } else {
        taker.x = THREE.MathUtils.clamp(this.setPieceSpotX - ax * 1.15, -FIELD.halfLength + 1.2, FIELD.halfLength - 1.2);
        taker.z = THREE.MathUtils.clamp(this.setPieceSpotZ - az * 1.15, -FIELD.halfWidth + 1.2, FIELD.halfWidth - 1.2);
      }
      taker.vx = 0;
      taker.vz = 0;

      if (!this.chargingShot) {
        if (this.input.shootJustPressed) {
          this.chargingShot = true;
          this.chargeKind = 'SHOT';
          this.shotCharge = 0.28;
        } else if (this.input.passJustPressed) {
          this.chargingShot = true;
          this.chargeKind = 'PASS';
          this.shotCharge = 0.34;
        } else if (this.input.lobJustPressed) {
          this.chargingShot = true;
          this.chargeKind = 'LOB';
          this.shotCharge = 0.42;
        }
      }

      if (this.chargingShot && this.chargeKind) {
        const held =
          this.chargeKind === 'SHOT'
            ? this.input.shootHeld
            : this.chargeKind === 'PASS'
            ? Boolean(this.input.passHeld)
            : Boolean(this.input.lobHeld);
        const released =
          this.chargeKind === 'SHOT'
            ? this.input.shootJustReleased
            : this.chargeKind === 'PASS'
            ? Boolean(this.input.passJustReleased)
            : Boolean(this.input.lobJustReleased);

        if (held && !released) {
          this.shotCharge = Math.min(1, this.shotCharge + dt * 1.5);
        } else {
          const finalCharge = this.shotCharge;
          const kKind = this.chargeKind;
          this.chargingShot = false;
          this.chargeKind = null;
          this.shotCharge = 0;
          this.phase = 'LIVE';
          this.setPieceSide = null;
          this.setPieceKind = null;
          this.setPieceTaker = null;
          this.phaseHint = null;
          this.foulCooldown = 1.6;
          this.linesmen.forEach((l) => (l.flagRaised = false));
          sound.playWhistle(false);

          const noOffside = kind === 'THROW_IN' || kind === 'CORNER' || kind === 'GOAL_KICK';
          if (kind === 'THROW_IN') {
            this.ball.x = this.setPieceSpotX;
            this.ball.y = 1.95;
            this.ball.z = this.setPieceSpotZ;
            this.performPass(taker, ax, az, kKind !== 'PASS', undefined, Math.max(0.28, finalCharge), true);
            this.ball.vy = Math.max(this.ball.vy, 3.8 + finalCharge * 2.8);
          } else if (kind === 'CORNER') {
            const oppGoalX = side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
            const cDx = oppGoalX - (side === 'HOME' ? 8.5 : -8.5) - this.setPieceSpotX;
            const cDz = -this.setPieceSpotZ * 0.85;
            const cLen = Math.hypot(cDx, cDz) || 1;
            const blendX = kKind === 'PASS' ? ax : ax * 0.55 + (cDx / cLen) * 0.45;
            const blendZ = kKind === 'PASS' ? az : az * 0.55 + (cDz / cLen) * 0.45;
            this.performPass(taker, blendX, blendZ, kKind !== 'PASS', undefined, Math.max(0.45, finalCharge), true);
          } else if (kind === 'GOAL_KICK') {
            this.performPass(taker, ax, az, kKind !== 'PASS', undefined, Math.max(0.48, finalCharge), true);
            taker.kickKind = 'GK_KICK';
            taker.kickSwing = 1.0;
          } else if (kKind === 'SHOT' || kind === 'PENALTY') {
            this.performShot(taker, finalCharge, ax, az);
          } else if (kKind === 'PASS') {
            this.performPass(taker, ax, az, false, undefined, finalCharge, noOffside);
          } else {
            this.performPass(taker, ax, az, true, undefined, finalCharge, noOffside);
          }
          this.isFinesseShot = false;
          return;
        }
      }
      return;
    }

    // AI or non-Star teammate executes set piece after short pause
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      const oppGoalX = side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
      const distGoal = Math.hypot(oppGoalX - this.setPieceSpotX, this.setPieceSpotZ);
      this.phase = 'LIVE';
      this.setPieceSide = null;
      this.setPieceKind = null;
      this.setPieceTaker = null;
      this.phaseHint = null;
      this.foulCooldown = 1.6;
      this.linesmen.forEach((l) => (l.flagRaised = false));
      sound.playWhistle(false);

      if (kind === 'PENALTY' || (kind === 'FREE_KICK' && distGoal < 27)) {
        const dx = oppGoalX - this.setPieceSpotX;
        const dz = (Math.random() - 0.5) * FIELD.goalHalfWidth * 1.3 - this.setPieceSpotZ;
        const l = Math.hypot(dx, dz) || 1;
        this.performShot(taker, 0.55 + Math.random() * 0.3, dx / l, dz / l);
      } else if (kind === 'THROW_IN') {
        const inwardZ = this.setPieceSpotZ >= 0 ? -0.9 : 0.9;
        this.ball.x = this.setPieceSpotX;
        this.ball.y = 1.95;
        this.ball.z = this.setPieceSpotZ;
        this.performPass(taker, side === 'HOME' ? 0.45 : -0.45, inwardZ, false, undefined, 0.42, true);
        this.ball.vy = Math.max(this.ball.vy, 4.2);
      } else if (kind === 'CORNER') {
        const boxX = oppGoalX - (side === 'HOME' ? 8.0 : -8.0);
        const dx = boxX - this.setPieceSpotX;
        const dz = (Math.random() - 0.5) * 6.0 - this.setPieceSpotZ;
        const l = Math.hypot(dx, dz) || 1;
        this.performPass(taker, dx / l, dz / l, true, undefined, 0.65, true);
      } else if (kind === 'GOAL_KICK') {
        this.performPass(taker, side === 'HOME' ? 1 : -1, (Math.random() - 0.5) * 0.75, true, undefined, 0.68, true);
        taker.kickKind = 'GK_KICK';
        taker.kickSwing = 1.0;
      } else {
        this.performPass(taker, side === 'HOME' ? 1 : -1, (Math.random() - 0.5) * 0.8, false, undefined, 0.42, kind === 'OFFSIDE_KICK');
      }
    }
  }

  private updateOfficials(dt: number) {
    if (!this.refSim) return;

    // 1. Center Referee follows diagonal opposite play while keeping clear of ball & players
    if (this.phase === 'LIVE' || this.phase === 'KICKOFF' || this.phase === 'SET_PIECE') {
      const ref = this.refSim;
      let tx = THREE.MathUtils.clamp(this.ball.x - Math.sign(this.ball.x || 1) * 5.2, -FIELD.halfLength + 6, FIELD.halfLength - 6);
      let tz = THREE.MathUtils.clamp(this.ball.z + (this.ball.z >= 0 ? -9.5 : 9.5), -FIELD.halfWidth + 3.5, FIELD.halfWidth - 3.5);

      if (this.phase === 'SET_PIECE') {
        tx = THREE.MathUtils.clamp(this.setPieceSpotX - 6.5, -FIELD.halfLength + 5, FIELD.halfLength - 5);
        tz = THREE.MathUtils.clamp(this.setPieceSpotZ + (this.setPieceSpotZ >= 0 ? -7.5 : 7.5), -FIELD.halfWidth + 3, FIELD.halfWidth - 3);
      }

      // Soft repulsion if ball gets too close to referee
      const bd = Math.hypot(ref.x - this.ball.x, ref.z - this.ball.z);
      if (bd < 3.5 && bd > 0.05) {
        tx += ((ref.x - this.ball.x) / bd) * (4.0 - bd);
        tz += ((ref.z - this.ball.z) / bd) * (4.0 - bd);
      }

      const dx = tx - ref.x;
      const dz = tz - ref.z;
      const d = Math.hypot(dx, dz);
      const maxSpd = d > 6 ? 7.4 : 4.8;
      if (d > 0.6) {
        const tvx = (dx / d) * Math.min(maxSpd, d * 2.2);
        const tvz = (dz / d) * Math.min(maxSpd, d * 2.2);
        ref.vx = THREE.MathUtils.lerp(ref.vx, tvx, Math.min(1, dt * 6));
        ref.vz = THREE.MathUtils.lerp(ref.vz, tvz, Math.min(1, dt * 6));
      } else {
        ref.vx *= Math.exp(-6 * dt);
        ref.vz *= Math.exp(-6 * dt);
      }
      ref.x += ref.vx * dt;
      ref.z += ref.vz * dt;
      const spd = Math.hypot(ref.vx, ref.vz);
      if (spd > 0.35) ref.stridePhase += dt * spd * 1.45;
      const faceBall = Math.atan2(this.ball.x - ref.x, this.ball.z - ref.z);
      const diff = Math.atan2(Math.sin(faceBall - ref.angle), Math.cos(faceBall - ref.angle));
      ref.angle += THREE.MathUtils.clamp(diff, -6 * dt, 6 * dt);
    }

    // 2. Linesmen patrol touchlines aligned with the second-last defender offside line!
    for (const lm of this.linesmen) {
      if (this.phase !== 'LIVE' && this.phase !== 'SET_PIECE' && this.phase !== 'KICKOFF') {
        lm.vx = 0;
        lm.vz = 0;
        continue;
      }

      const targetX =
        lm.halfSide === 'RIGHT'
          ? THREE.MathUtils.clamp(Math.max(-1.0, this.getOffsideLineX('HOME')), -1.5, FIELD.halfLength - 1.2)
          : THREE.MathUtils.clamp(Math.min(1.0, this.getOffsideLineX('AWAY')), -FIELD.halfLength + 1.2, 1.5);

      const dx = targetX - lm.x;
      const spd = THREE.MathUtils.clamp(dx * 3.8, -8.5, 8.5);
      lm.vx = THREE.MathUtils.lerp(lm.vx, Math.abs(dx) > 0.25 ? spd : 0, Math.min(1, dt * 8));
      lm.x += lm.vx * dt;
      if (Math.abs(lm.vx) > 0.3) lm.stridePhase += dt * Math.abs(lm.vx) * 1.55;

      // Always face perpendicularly toward the pitch / defensive line!
      const pitchFace = lm.halfSide === 'RIGHT' ? 0 : Math.PI;
      const diff = Math.atan2(Math.sin(pitchFace - lm.angle), Math.cos(pitchFace - lm.angle));
      lm.angle += THREE.MathUtils.clamp(diff, -7 * dt, 7 * dt);
    }
  }

  private updateSidelinePersonnel(dt: number) {
    const isLow = this.graphicsQuality === 'LOW';
    for (const s of this.sidelineReserves) {
      if (isLow && s.optionalOnLow) continue;
      if (s.kind === 'WARMUP_RUN') {
        s.x += s.vx * dt;
        if (s.x >= s.shuttleMaxX) {
          s.x = s.shuttleMaxX;
          s.vx = -2.9;
        } else if (s.x <= s.shuttleMinX) {
          s.x = s.shuttleMinX;
          s.vx = 2.9;
        }
        s.stridePhase += dt * Math.abs(s.vx) * 2.25;
        const targetAngle = s.vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
        const diff = Math.atan2(Math.sin(targetAngle - s.angle), Math.cos(targetAngle - s.angle));
        s.angle += THREE.MathUtils.clamp(diff, -8 * dt, 8 * dt);
      } else if (s.kind === 'WARMUP_DYNAMIC') {
        const block = Math.floor((this.elapsed + s.phaseOffset) / 6.0) % 2;
        s.pose = block === 0 ? 'WARMUP_HIGH_KNEES' : 'WARMUP_STRETCH_SIDE';
      }
    }

    for (const c of this.coaches) {
      if (this.phase === 'GOAL') {
        c.state = this.goalBanner?.side === c.side ? 'CELEBRATE' : 'ARMS_CROSSED';
        c.vx = 0;
      } else if (this.phase === 'FOUL_CARD') {
        c.state = this.cardOffender?.side === c.side ? 'PROTEST' : 'POINT_TACTICS';
        c.vx = 0;
      } else {
        const cyc = (this.elapsed + c.phaseOffset) % 14.0;
        if (cyc < 3.6) {
          c.state = 'PACE';
          const wantX = c.baseX + Math.sin((this.elapsed + c.phaseOffset) * 0.9) * 1.15;
          const dx = wantX - c.x;
          c.vx = THREE.MathUtils.clamp(dx * 2.4, -1.65, 1.65);
          c.x += c.vx * dt;
          if (Math.abs(c.vx) > 0.15) c.stridePhase += dt * Math.abs(c.vx) * 2.5;
        } else if (cyc < 7.8) {
          c.state = 'ARMS_CROSSED';
          c.vx = 0;
        } else if (cyc < 11.4) {
          c.state = 'POINT_TACTICS';
          c.vx = 0;
        } else {
          c.state = 'CLAP';
          c.vx = 0;
        }
      }

      const toBall = Math.atan2(this.ball.x - c.x, this.ball.z - c.z);
      const clampFace = THREE.MathUtils.clamp(toBall, -0.85, 0.85);
      const diff = Math.atan2(Math.sin(clampFace - c.angle), Math.cos(clampFace - c.angle));
      c.angle += THREE.MathUtils.clamp(diff, -5 * dt, 5 * dt);
    }

    const q = this.graphicsQuality;
    const staffEnabled = q === 'ULTRA' || q === 'HIGH';
    if (staffEnabled) {
      for (const s of this.pitchStaff) {
        if (q === 'HIGH' && !s.showOnHigh) continue;
        if (s.hideInTraining && this.stadiumStyle === 'TRAINING') continue;

        if (s.role === 'GANDULA' && s.walkAxis !== 'NONE') {
          const cyc = (this.elapsed + s.phaseOffset) % 10.5;
          const isWalking = cyc < 4.8;
          if (isWalking) {
            if (s.walkAxis === 'X') {
              s.x += s.dir * s.speed * dt;
              if (s.x >= s.walkMax) {
                s.x = s.walkMax;
                s.dir = -1;
              } else if (s.x <= s.walkMin) {
                s.x = s.walkMin;
                s.dir = 1;
              }
              const moveYaw = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
              const diffYaw = Math.atan2(Math.sin(moveYaw - s.angle), Math.cos(moveYaw - s.angle));
              s.angle += THREE.MathUtils.clamp(diffYaw, -7 * dt, 7 * dt);
            } else {
              s.z += s.dir * s.speed * dt;
              if (s.z >= s.walkMax) {
                s.z = s.walkMax;
                s.dir = -1;
              } else if (s.z <= s.walkMin) {
                s.z = s.walkMin;
                s.dir = 1;
              }
              const moveYaw = s.dir > 0 ? 0 : Math.PI;
              const diffYaw = Math.atan2(Math.sin(moveYaw - s.angle), Math.cos(moveYaw - s.angle));
              s.angle += THREE.MathUtils.clamp(diffYaw, -7 * dt, 7 * dt);
            }
            s.stridePhase += dt * s.speed * 3.1;
          } else {
            // Stopped to watch the ball intently from behind the adboard
            const toBall = Math.atan2(this.ball.x - s.x, this.ball.z - s.z);
            const diffYaw = Math.atan2(Math.sin(toBall - s.angle), Math.cos(toBall - s.angle));
            s.angle += THREE.MathUtils.clamp(diffYaw, -4.5 * dt, 4.5 * dt);
          }
        } else if (s.role === 'CAMERAMAN') {
          const toBall = Math.atan2(this.ball.x - s.x, this.ball.z - s.z);
          const rel = Math.atan2(Math.sin(toBall - s.baseAngle), Math.cos(toBall - s.baseAngle));
          const targetYaw = s.baseAngle + THREE.MathUtils.clamp(rel, -0.68, 0.68);
          const diffYaw = Math.atan2(Math.sin(targetYaw - s.angle), Math.cos(targetYaw - s.angle));
          s.angle += THREE.MathUtils.clamp(diffYaw, -3.8 * dt, 3.8 * dt);
        }
      }
    }
  }

  private checkGoalsAndBounds() {
    const b = this.ball;
    if (Math.abs(b.x) >= FIELD.halfLength - 0.5 && Math.abs(b.x) <= FIELD.halfLength + 0.5) {
      if (Math.abs(b.z) < FIELD.goalHalfWidth && Math.abs(b.y - FIELD.goalHeight) < FIELD.ballRadius + 0.15) {
        b.vx = -b.vx * 0.72; b.vy = Math.abs(b.vy) * 0.4; b.shotActive = false;
        this.shakeIntensity = 0.3; sound.playPost(); sound.playCrowdReaction('GASP');
      }
      for (const s of [-1, 1]) {
        if (b.y < FIELD.goalHeight + 0.2 && Math.abs(b.z - s * FIELD.goalHalfWidth) < FIELD.ballRadius + 0.22) {
          b.vx = -b.vx * 0.75; b.vz = -b.vz * 0.55; b.shotActive = false;
          this.shakeIntensity = 0.3; sound.playPost(); sound.playCrowdReaction('GASP');
        }
      }
    }
    if (Math.abs(b.z) < FIELD.goalHalfWidth - 0.15 && b.y < FIELD.goalHeight - 0.05) {
      if (b.x > FIELD.halfLength + FIELD.ballRadius * 0.7) { this.registerGoal('HOME'); return; }
      if (b.x < -FIELD.halfLength - FIELD.ballRadius * 0.7) { this.registerGoal('AWAY'); return; }
    }

    // Sideline Out -> Authentic Throw-in ("Lateral")!
    if (Math.abs(b.z) > FIELD.halfWidth + FIELD.ballRadius * 1.15) {
      const takerSide: TeamSide = this.ball.lastTouchSide === 'HOME' ? 'AWAY' : 'HOME';
      const spotX = THREE.MathUtils.clamp(b.x, -FIELD.halfLength + 1.8, FIELD.halfLength - 1.8);
      const spotZ = Math.sign(b.z) * (FIELD.halfWidth - 0.15);
      const lmIdx = spotZ < 0 ? 0 : 1;
      if (this.linesmen[lmIdx]) this.linesmen[lmIdx].flagRaised = true;
      this.pendingOffside = null;
      sound.playWhistle(false);
      this.setupSetPiece(takerSide, spotX, spotZ, 'THROW_IN');
      this.emitHud(true);
      return;
    }

    // Endline Out (outside goal mouth) -> Corner Kick ("Escanteio") or Goal Kick ("Tiro de Meta")!
    if ((Math.abs(b.z) >= FIELD.goalHalfWidth - 0.1 || b.y >= FIELD.goalHeight) && Math.abs(b.x) > FIELD.halfLength + FIELD.ballRadius * 1.2) {
      const defSide: TeamSide = b.x > 0 ? 'AWAY' : 'HOME';
      const atkSide: TeamSide = b.x > 0 ? 'HOME' : 'AWAY';
      const endSign = Math.sign(b.x);
      const lmIdx = endSign > 0 ? 0 : 1;
      if (this.linesmen[lmIdx]) this.linesmen[lmIdx].flagRaised = true;
      this.pendingOffside = null;
      sound.playWhistle(false);

      if (this.ball.lastTouchSide === defSide) {
        const cZ = (b.z >= 0 ? 1 : -1) * (FIELD.halfWidth - 0.65);
        const cX = endSign * (FIELD.halfLength - 0.65);
        this.setupSetPiece(atkSide, cX, cZ, 'CORNER');
      } else {
        const gkX = endSign * (FIELD.halfLength - 5.0);
        const gkZ = b.z >= 0 ? 3.2 : -3.2;
        this.setupSetPiece(defSide, gkX, gkZ, 'GOAL_KICK');
      }
      this.emitHud(true);
    }
  }

  private registerGoal(side: TeamSide) {
    if (this.phase === 'GOAL') return;
    this.phase = 'GOAL';
    this.phaseTimer = 4.2;
    this.celebrationElapsed = 0;
    this.ball.owner = null;
    this.ball.gkHeld = false;
    this.ball.shotActive = false;
    this.chargingShot = false;
    this.chargeKind = null;
    this.shotCharge = 0;
    this.shakeIntensity = 0.45;
    this.goalCrowdBoost = 1.0;

    if (side === 'HOME') {
      this.stats.homeScore += 1;
      this.stadium.triggerGoalRipple('RIGHT', this.ball.z, this.ball.y);
    } else {
      this.stats.awayScore += 1;
      this.stadium.triggerGoalRipple('LEFT', this.ball.z, this.ball.y);
    }

    const scorer =
      this.ball.lastTouchSide === side && this.ball.lastTouchPlayer
        ? this.ball.lastTouchPlayer
        : this.players.find((p) => p.side === side && p.role === 'ST') ?? this.players[0];
    const kit = side === 'HOME' ? this.homeKit : this.awayKit;
    const celebration = pickRandomCelebration();
    this.activeCelebration = celebration;
    this.goalScorer = scorer;

    if (side === 'HOME') {
      if (scorer.isStar) {
        this.stats.starGoals += 1;
        this.stats.starRating = Math.min(10, this.stats.starRating + 1.0);
      } else if (this.ball.lastPasser?.isStar) {
        this.stats.starAssists += 1;
        this.stats.starRating = Math.min(10, this.stats.starRating + 0.65);
      }
    }

    this.stats.goals.push({ side, scorer: scorer.name, timeSeconds: Math.round(this.elapsed), goldenGoal: this.isOvertime });
    this.goalBanner = {
      side,
      scorer: scorer.name,
      teamShort: kit.shortName,
      goldenGoal: this.isOvertime,
      celebrationId: celebration.id,
      celebrationName: celebration.name,
    };
    this.phaseHint = null;

    const gx = side === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
    this.spawnBurst(
      gx, 2.2, this.ball.z, 54,
      [0xf5b700, 0xffffff, new THREE.Color(kit.primary).getHex(), new THREE.Color(kit.secondary).getHex()],
      14, 7.5, 1.25
    );
    this.spawnBurst(gx + (side === 'HOME' ? 2.6 : -2.6), 0.5, -8.5, 20, [0xffd24a, 0xffaa00, 0xffffff], 4.5, 13.0, 0.7);
    this.spawnBurst(gx + (side === 'HOME' ? 2.6 : -2.6), 0.5, 8.5, 20, [0xffd24a, 0xffaa00, 0xffffff], 4.5, 13.0, 0.7);

    sound.playGoal(side === 'HOME');
    this.emitHud(true);
  }

  private finishMatch() {
    this.phase = 'FULLTIME';
    this.goalBanner = null;
    this.phaseHint = null;
    sound.playWhistle(true);
    if (this.stats.homeScore > this.stats.awayScore) sound.playVictory();
    this.emitHud(true);
    this.callbacks.onMatchOver(this.stats, this.stats.homeScore, this.stats.awayScore);
  }

  private emitHud(force: boolean, dt = 0) {
    this.hudEmitAccum += dt;
    if (!force && this.hudEmitAccum < 0.04) return;
    this.hudEmitAccum = 0;

    const clockStr = this.getMatchClockString();
    const isGoal = this.phase === 'GOAL';
    const jumboKey = `${this.stats.homeScore}-${this.stats.awayScore}-${this.half}-${clockStr}-${isGoal ? 'G' : 'N'}`;
    if (jumboKey !== this.lastJumboKey) {
      this.lastJumboKey = jumboKey;
      this.stadium.updateJumbotron(
        this.homeKit.shortName,
        this.awayKit.shortName,
        this.homeKit.primary,
        this.awayKit.primary,
        this.stats.homeScore,
        this.stats.awayScore,
        clockStr,
        isGoal
      );
    }

    const radarPlayers = [];
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.redCard) continue;
      radarPlayers.push({
        x: p.x,
        z: p.z,
        side: p.side,
        isGk: p.role === 'GK',
        isControlled: p === this.controlledPlayer,
      });
    }

    this.callbacks.onHudUpdate({
      homeScore: this.stats.homeScore,
      awayScore: this.stats.awayScore,
      timeLeft: this.timeLeft,
      elapsed: this.elapsed,
      half: this.half,
      matchClock: clockStr,
      phase: this.phase,
      isOvertime: this.isOvertime,
      goalBanner: this.goalBanner,
      cardBanner: this.cardBanner,
      offsideBanner: this.offsideBanner,
      setPieceKind: this.setPieceKind,
      setPieceSide: this.setPieceSide,
      controlledHasBall: Boolean(
        (this.phase === 'KICKOFF' &&
          this.kickoffSide === 'HOME' &&
          (!this.starPlayer || this.starPlayer.role === 'ST')) ||
          (this.phase === 'SET_PIECE' &&
            this.setPieceSide === 'HOME' &&
            this.controlledPlayer === this.setPieceTaker) ||
          (this.controlledPlayer && this.getEffectiveCarrier() === this.controlledPlayer)
      ),
      controlledName: this.controlledPlayer?.name ?? '',
      controlledNumber: this.controlledPlayer?.number ?? 9,
      stamina: this.controlledPlayer?.stamina ?? 1,
      shotCharge: this.shotCharge,
      chargeKind: this.chargeKind,
      isFinesseCharge: this.chargingShot && this.chargeKind === 'SHOT' && this.isFinesseShot,
      homeKit: this.homeKit,
      awayKit: this.awayKit,
      muted: sound.isMuted(),
      phaseHint: this.phaseHint,
      webglError: this.webglError,
      starMode: Boolean(this.starPlayer),
      starRating: Number(this.stats.starRating.toFixed(1)),
      radar: {
        ballX: this.ball.x,
        ballZ: this.ball.z,
        players: radarPlayers,
      },
    });
  }

  // ==================== VISUAL SYNC & LANDSCAPE CAMERA ====================

  private syncVisuals(dt: number) {
    for (const p of this.players) {
      if (p.redCard && p !== this.cardOffender) {
        p.rig.root.visible = false;
        continue;
      }
      p.rig.root.visible = true;
      p.rig.root.position.set(p.x, 0, p.z);
      p.rig.root.rotation.y = p.angle;
      const toBallYaw = Math.atan2(this.ball.x - p.x, this.ball.z - p.z) - p.angle;
      const wrappedYaw = Math.atan2(Math.sin(toBallYaw), Math.cos(toBallYaw));
      const isScorer = this.phase === 'GOAL' && this.goalScorer === p;
      const isTeamCeleb = this.phase === 'GOAL' && this.goalBanner?.side === p.side;
      const pSpeed = Math.hypot(p.vx, p.vz);
      const isCarrier = this.ball.owner === p && !this.ball.gkHeld && this.phase === 'LIVE';
      const isSprinting =
        p === this.controlledPlayer ? this.input.sprintHeld && p.stamina > 0.08 && pSpeed > 4.5 : pSpeed > 8.4;
      p.rig.updateAnim({
        dt,
        speed: pSpeed,
        stridePhase: p.stridePhase,
        isTackling: p.tackleTimer > 0,
        isDiving: p.diveTimer > 0,
        diveDir: p.diveDir,
        diveHeight: p.diveHeight,
        kickSwing: p.kickSwing,
        kickKind: p.kickKind,
        isDribbling: isCarrier,
        isSprinting,
        isGK: p.role === 'GK',
        isHoldingBall: this.ball.gkHeld && this.ball.owner === p,
        dribbleTouch: isCarrier ? p.dribbleTouchPulse : 0,
        celebrating: isTeamCeleb,
        celebrationMotion: isScorer ? this.activeCelebration?.motion : 'RUN_ARMS',
        celebrationTime: this.celebrationElapsed,
        celebrationSpeed: isScorer ? (this.activeCelebration?.speed ?? 1) : 1.05,
        elapsed: this.elapsed,
        lookYaw: wrappedYaw,
        cardProtest: this.phase === 'FOUL_CARD' && this.cardOffender === p,
        throwInHold: this.phase === 'SET_PIECE' && this.setPieceKind === 'THROW_IN' && this.setPieceTaker === p,
      });
    }

    if (this.refSim) {
      const ref = this.refSim;
      ref.rig.root.position.set(ref.x, 0, ref.z);
      ref.rig.root.rotation.y = ref.angle;
      const rYaw = Math.atan2(this.ball.x - ref.x, this.ball.z - ref.z) - ref.angle;
      const cardRaise = this.phase === 'FOUL_CARD' ? THREE.MathUtils.clamp((this.cardCutsceneElapsed - 0.35) / 0.5, 0, 1) : 0;
      ref.rig.updateAnim({
        dt,
        speed: Math.hypot(ref.vx, ref.vz),
        stridePhase: ref.stridePhase,
        elapsed: this.elapsed,
        lookYaw: Math.atan2(Math.sin(rYaw), Math.cos(rYaw)),
        cardState: ref.cardState,
        cardRaise,
        whistleBlow: this.phase === 'OFFSIDE_REPLAY',
      });
    }

    for (const lm of this.linesmen) {
      lm.rig.root.position.set(lm.x, 0, lm.z);
      lm.rig.root.rotation.y = lm.angle;
      const lYaw = Math.atan2(this.ball.x - lm.x, this.ball.z - lm.z) - lm.angle;
      lm.rig.updateAnim({
        dt,
        speed: Math.abs(lm.vx),
        stridePhase: lm.stridePhase,
        elapsed: this.elapsed,
        lookYaw: Math.atan2(Math.sin(lYaw), Math.cos(lYaw)),
        flagRaised: lm.flagRaised,
      });
    }

    const isLowQuality = this.graphicsQuality === 'LOW';
    for (const s of this.sidelineReserves) {
      if (isLowQuality && s.optionalOnLow) {
        s.rig.root.visible = false;
        continue;
      }
      s.rig.root.visible = true;
      s.rig.root.position.set(s.x, 0, s.z);
      s.rig.root.rotation.y = s.angle;
      const sYaw = Math.atan2(this.ball.x - s.x, this.ball.z - s.z) - s.angle;
      s.rig.updateAnim({
        dt,
        speed: Math.abs(s.vx),
        stridePhase: s.stridePhase,
        isTackling: false,
        isDiving: false,
        diveDir: 0,
        kickSwing: 0,
        celebrating: false,
        elapsed: this.elapsed,
        lookYaw: s.kind === 'WARMUP_RUN' ? 0 : Math.atan2(Math.sin(sYaw), Math.cos(sYaw)) * 0.55,
        sidelinePose: s.pose,
        sidelinePhase: s.phaseOffset,
      });
    }

    for (const c of this.coaches) {
      c.rig.root.position.set(c.x, 0, c.z);
      c.rig.root.rotation.y = c.angle;
      const cYaw = Math.atan2(this.ball.x - c.x, this.ball.z - c.z) - c.angle;
      c.rig.updateAnim({
        dt,
        speed: Math.abs(c.vx),
        stridePhase: c.stridePhase,
        elapsed: this.elapsed,
        lookYaw: Math.atan2(Math.sin(cYaw), Math.cos(cYaw)),
        state: c.state,
        statePhase: c.phaseOffset,
      });
    }

    const qStaff = this.graphicsQuality;
    const isUltraStaff = qStaff === 'ULTRA';
    const isHighStaff = qStaff === 'HIGH';
    for (const s of this.pitchStaff) {
      const visible =
        (isUltraStaff || (isHighStaff && s.showOnHigh)) &&
        !(s.hideInTraining && this.stadiumStyle === 'TRAINING');
      s.rig.root.visible = visible;
      if (!visible) continue;

      s.rig.root.position.set(s.x, 0, s.z);
      s.rig.root.rotation.y = s.angle;
      const isMovingGandula =
        s.role === 'GANDULA' && s.walkAxis !== 'NONE' && (this.elapsed + s.phaseOffset) % 10.5 < 4.8;
      const rawYaw = s.trackBall
        ? Math.atan2(this.ball.x - s.x, this.ball.z - s.z) - s.angle
        : 0;
      const lookYaw = isMovingGandula
        ? Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw)) * 0.42
        : Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
      s.rig.updateAnim({
        dt,
        speed: isMovingGandula ? s.speed : 0,
        stridePhase: s.stridePhase,
        elapsed: this.elapsed,
        lookYaw,
        scanPhase: s.phaseOffset,
      });
    }

    this.ballMesh.position.set(this.ball.x, this.ball.y, this.ball.z);
    const spd = Math.hypot(this.ball.vx, this.ball.vz);
    if (spd > 0.2) {
      _axis.set(this.ball.vz, 0, -this.ball.vx).normalize();
      _dq.setFromAxisAngle(_axis, (spd * dt) / FIELD.ballRadius);
      this.ballMesh.quaternion.premultiply(_dq);
    }
    if (Math.abs(this.ball.spin) > 0.2) {
      _axis.set(0, 1, 0);
      _dq.setFromAxisAngle(_axis, this.ball.spin * dt * 2.1);
      this.ballMesh.quaternion.premultiply(_dq);
    }

    this.ballShadow.position.set(this.ball.x, 0.03, this.ball.z);
    const shScale = Math.max(0.42, 1 - this.ball.y / 9);
    this.ballShadow.scale.set(shScale, shScale, 1);

    if (this.controlledPlayer) {
      this.selectionGroup.visible =
        this.phase !== 'GOAL' && this.phase !== 'FOUL_CARD' && this.phase !== 'OFFSIDE_REPLAY';
      this.selectionGroup.position.set(this.controlledPlayer.x, 0, this.controlledPlayer.z);
      this.selectionGroup.rotation.y = this.controlledPlayer.angle;
      this.floatingMarker.position.y = 2.48 + Math.sin(this.elapsed * 5.2) * 0.08;

      if (this.chargingShot && this.shotCharge > 0.02) {
        const sc = 1.0 + this.shotCharge * 0.42;
        this.selectionArrow.scale.set(sc * 0.92, 1, sc * 1.18);
        this.selectionArrow.position.z = 0.72 + this.shotCharge * 0.35;
        if (this.chargeKind === 'PASS') {
          this.selectionArrowMat.color.setHex(0x38bdf8);
        } else if (this.chargeKind === 'LOB') {
          this.selectionArrowMat.color.setHex(0x34d399);
        } else if (this.isFinesseShot) {
          this.selectionArrowMat.color.setHex(
            this.shotCharge > 0.78 ? 0xef4444 : this.shotCharge >= 0.30 ? 0x38bdf8 : 0xf5b700
          );
        } else {
          this.selectionArrowMat.color.setHex(
            this.shotCharge > 0.75 ? 0xef4444 : this.shotCharge > 0.42 ? 0xf97316 : 0xf5b700
          );
        }
      } else {
        this.selectionArrow.scale.set(1, 1, 1);
        this.selectionArrow.position.z = 0.72;
        this.selectionArrowMat.color.setHex(this.starConfig ? 0x38bdf8 : 0xf5b700);
      }

      if (this.getEffectiveCarrier() === this.controlledPlayer) {
        const [pmx, pmz] = this.mapInputDir(this.input.moveX, this.input.moveY);
        const target = this.findBestPassTarget(this.controlledPlayer, pmx, pmz);
        if (target) {
          this.passTargetRing.visible = true;
          this.passTargetRing.position.set(target.x, 0.04, target.z);
          this.passTargetRing.rotation.y = Math.atan2(target.x - this.controlledPlayer.x, target.z - this.controlledPlayer.z);
        } else {
          this.passTargetRing.visible = false;
        }
      } else {
        this.passTargetRing.visible = false;
      }
    } else {
      this.selectionGroup.visible = false;
      this.passTargetRing.visible = false;
    }

    const lightFocusX = THREE.MathUtils.clamp(this.ball.x * 0.72, -30, 30);
    const lightFocusZ = THREE.MathUtils.clamp(this.ball.z * 0.52, -16, 16);
    this.keyLight.position.set(lightFocusX + 20, this.timeOfDay === 'DAY' ? 40 : 34, lightFocusZ + 24);
    this.keyLight.target.position.set(lightFocusX, 0, lightFocusZ);

    const isGoal = this.phase === 'GOAL';
    const isPortrait = this.camera.aspect < 0.85;

    // 0. Pre-Match Stadium Entrance Cutscene Camera
    if (this.phase === 'INTRO') {
      const t = this.introElapsed;
      if (t < 1.8) {
        // Sweeping stadium aerial panning down onto teams emerging from north tunnel
        const p = t / 1.8;
        _targetPos.set(THREE.MathUtils.lerp(-18, -6.5, p), THREE.MathUtils.lerp(16, 4.2, p), THREE.MathUtils.lerp(24, -8, p));
        _lookAt.set(0, 1.8, THREE.MathUtils.lerp(-FIELD.halfWidth + 4, -18, p));
      } else if (t < 3.4) {
        // Low hero tracking dolly alongside the parallel walking squads & referee
        const p = (t - 1.8) / 1.6;
        _targetPos.set(THREE.MathUtils.lerp(-6.5, 5.2, p), 2.35, THREE.MathUtils.lerp(-6, 5.5, p));
        _lookAt.set(0, 1.35, -8 + p * 6);
      } else {
        // Rising broadcast crane settling toward kickoff pitch view
        const p = THREE.MathUtils.clamp((t - 3.4) / 1.1, 0, 1);
        _targetPos.set(THREE.MathUtils.lerp(5.2, 0, p), THREE.MathUtils.lerp(5.5, isPortrait ? 29 : 22, p), THREE.MathUtils.lerp(14, isPortrait ? 60 : 42, p));
        _lookAt.set(0, 0.7, 0);
      }
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 4.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 4.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 4.2, dt);
      _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 5.5, dt);
      _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 5.5, dt);
      _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 5.5, dt);
      this.camera.lookAt(_smoothLook);
      return;
    }

    // 1. Yellow / Red Card Cutscene Close-Up Camera
    if (this.phase === 'FOUL_CARD' && this.cardOffender && this.refSim) {
      const ref = this.refSim;
      const off = this.cardOffender;
      const midX = (ref.x + off.x) * 0.5;
      const midZ = (ref.z + off.z) * 0.5;
      const lineAng = Math.atan2(off.z - ref.z, off.x - ref.x) + Math.PI / 2 + this.cardCutsceneElapsed * 0.25;
      _targetPos.set(
        THREE.MathUtils.clamp(midX + Math.cos(lineAng) * 4.8, -FIELD.halfLength + 1.5, FIELD.halfLength - 1.5),
        2.15,
        THREE.MathUtils.clamp(midZ + Math.sin(lineAng) * 4.8, -FIELD.halfWidth + 1.5, FIELD.halfWidth - 1.5)
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 5.5, dt);
      _lookAt.set(ref.x * 0.65 + off.x * 0.35, 1.48, ref.z * 0.65 + off.z * 0.35);
      _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 8.5, dt);
      _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 8.5, dt);
      _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 8.5, dt);
      this.camera.lookAt(_smoothLook);
      return;
    }

    // 2. VAR Offside Line-Check Replay Camera (aligned along the offside line!)
    if (this.phase === 'OFFSIDE_REPLAY' && this.activeOffsideReplay) {
      const rep = this.activeOffsideReplay;
      const midX = (rep.lineDefenderX + rep.lineAttackerX) * 0.5;
      const snapAtk = rep.snapshot.find((s) => s.id === rep.attacker.id);
      const focusZ = snapAtk ? snapAtk.z : 0;
      _targetPos.set(
        midX + Math.sin(this.replayElapsed * 0.45) * 1.4,
        isPortrait ? 11.5 : 8.2,
        THREE.MathUtils.clamp(focusZ + (isPortrait ? 31 : 23), 12, FIELD.halfWidth + 12)
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 5.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 5.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 5.2, dt);
      _lookAt.set(midX, 0.85, focusZ * 0.45);
      _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 7.5, dt);
      _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 7.5, dt);
      _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 7.5, dt);
      this.camera.lookAt(_smoothLook);
      return;
    }

    // 3. Penalty / Free Kick / Corner Behind-Taker Camera
    if (this.phase === 'SET_PIECE' && this.setPieceTaker && this.setPieceSide) {
      const oppGoalX = this.setPieceSide === 'HOME' ? FIELD.halfLength : -FIELD.halfLength;
      const distGoal = Math.hypot(oppGoalX - this.setPieceSpotX, this.setPieceSpotZ);
      if (this.setPieceKind === 'CORNER') {
        const signX = Math.sign(this.setPieceSpotX || 1);
        const signZ = Math.sign(this.setPieceSpotZ || 1);
        _targetPos.set(
          this.setPieceSpotX + signX * 6.5,
          isPortrait ? 7.2 : 5.4,
          this.setPieceSpotZ + signZ * 6.5
        );
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 5.0, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 5.0, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 5.0, dt);
        _lookAt.set(oppGoalX - signX * 7.5, 1.1, 0);
        _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 7.0, dt);
        _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 7.0, dt);
        _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 7.0, dt);
        this.camera.lookAt(_smoothLook);
        return;
      }
      if (this.setPieceKind === 'PENALTY' || (this.setPieceKind === 'FREE_KICK' && distGoal < 29)) {
        const dx = oppGoalX - this.setPieceSpotX;
        const dz = -this.setPieceSpotZ;
        const l = Math.hypot(dx, dz) || 1;
        _targetPos.set(
          this.setPieceSpotX - (dx / l) * 8.4,
          isPortrait ? 4.4 : 3.2,
          this.setPieceSpotZ - (dz / l) * 8.4
        );
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 5.0, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 5.0, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 5.0, dt);
        _lookAt.set(oppGoalX, 1.4, 0);
        _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 7.5, dt);
        _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 7.5, dt);
        _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 7.5, dt);
        this.camera.lookAt(_smoothLook);
        return;
      }
    }

    if (isGoal && this.goalScorer && this.activeCelebration) {
      // Dynamic cinematic celebration cutscene camera!
      const s = this.goalScorer;
      const t = this.celebrationElapsed;
      const style = this.activeCelebration.camStyle;
      let ox = 5.2;
      let oy = 2.6;
      let oz = 5.6;

      if (style === 'ORBIT_LOW') {
        const ang = t * 1.15 + 0.6;
        ox = Math.cos(ang) * 5.8;
        oz = Math.sin(ang) * 5.8;
        oy = 1.65;
      } else if (style === 'ORBIT_HERO') {
        const ang = t * 0.85 + 0.25;
        ox = Math.cos(ang) * 6.8;
        oz = Math.sin(ang) * 6.8;
        oy = 2.8 + Math.sin(t * 0.7) * 0.4;
      } else if (style === 'DOLLY_CLOSE') {
        const dist = Math.max(3.6, 7.2 - t * 0.9);
        ox = Math.sin(t * 0.55) * 1.6 + 1.8;
        oz = dist;
        oy = 2.1;
      } else if (style === 'SWEEP_CORNER') {
        ox = 6.5 - t * 1.2;
        oz = 8.0 - t * 0.7;
        oy = 3.8;
      } else if (style === 'TOP_SPIN') {
        const ang = t * 1.5;
        ox = Math.cos(ang) * 7.2;
        oz = Math.sin(ang) * 7.2;
        oy = 6.4;
      } else {
        // SIDE_TRACK
        ox = -1.5;
        oz = 7.4;
        oy = 2.4;
      }

      _targetPos.set(
        THREE.MathUtils.clamp(s.x + ox, -FIELD.halfLength + 1.5, FIELD.halfLength - 1.5),
        oy,
        THREE.MathUtils.clamp(s.z + oz, -FIELD.halfWidth + 1.5, FIELD.halfWidth - 1.5)
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 4.4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 4.4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 4.4, dt);

      _lookAt.set(s.x, 1.35, s.z);
      _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 8.0, dt);
      _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 8.0, dt);
      _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 8.0, dt);
      this.camera.lookAt(_smoothLook);
      return;
    }

    if (this.cameraPreset === 'PLAYER' && this.starPlayer) {
      // Authentic third-person behind-the-player Be-A-Pro camera looking downfield toward +X
      const sp = this.starPlayer;
      const distBack = isPortrait ? 18.5 : 14.2;
      const camH = isPortrait ? 8.2 : 6.4;
      const zShift = (this.ball.z - sp.z) * 0.18;
      _targetPos.set(
        THREE.MathUtils.clamp(sp.x - distBack, -FIELD.halfLength - 11, FIELD.halfLength - 4),
        camH,
        THREE.MathUtils.clamp(sp.z - zShift, -FIELD.halfWidth + 1, FIELD.halfWidth - 1)
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, 6.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, 6.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, 6.2, dt);

      const lookX = sp.x * 0.55 + Math.max(sp.x + 12, this.ball.x) * 0.45;
      const lookZ = sp.z * 0.6 + this.ball.z * 0.4;
      _lookAt.set(lookX, 1.35, lookZ);
      _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 7.2, dt);
      _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 7.2, dt);
      _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 7.2, dt);
      if (this.shakeIntensity > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
        this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      }
      this.camera.lookAt(_smoothLook);
      return;
    }

    let focusX = this.ball.x;
    let focusZ = this.ball.z;
    let camY = 21.5;
    let camDistZ = 39.5;
    let followX = 0.72;

    if (this.cameraPreset === 'ELEVATED') { camY = 32; camDistZ = 46; followX = 0.62; }
    else if (this.cameraPreset === 'CLOSE') { camY = 14; camDistZ = 27; followX = 0.88; }

    if (isPortrait) { camY += 7; camDistZ += 20; }

    const boxZoom = Math.abs(this.ball.x) > 30 ? 3.5 : 0;

    const rawTargetZ = focusZ * 0.42 + camDistZ - boxZoom;
    const clampedZ = this.stadiumStyle === 'MEGA' ? Math.min(rawTargetZ, 57.5) : rawTargetZ;

    _targetPos.set(
      THREE.MathUtils.clamp(focusX * followX, -34, 34),
      camY,
      clampedZ
    );

    const dampLambda = 5.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, dampLambda, dt);

    _lookAt.set(
      THREE.MathUtils.clamp(focusX * 0.78, -36, 36),
      0.65,
      focusZ * 0.48
    );
    _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _lookAt.x, 7.5, dt);
    _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _lookAt.y, 7.5, dt);
    _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _lookAt.z, 7.5, dt);

    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.6;
    }

    this.camera.lookAt(_smoothLook);
  }
}
