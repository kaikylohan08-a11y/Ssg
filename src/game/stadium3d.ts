import * as THREE from 'three';
import {
  createCityFacadeTextures,
  createCityGroundTexture,
  createFlashSparkTexture,
  createFloodlightFlareTexture,
  createMicroGrassTextures,
  createRainSplashTexture,
  createSmokePuffTexture,
  createStandSeatTexture,
  heightCanvasToNormalTexture,
} from './textures3d';
import {
  buildCauldronArena,
  buildCoastalArena,
  buildMegaArena,
  buildTrainingComplex,
  type VenueBuildContext,
  type VenueHooks,
} from './stadiumVariants3d';
import { createCrowdHumanParts } from './player3d';
import { FIELD, type GrassHeight, type GraphicsQuality, type StadiumStyle, type TimeOfDay, type Weather } from './types';

export interface StadiumRig {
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
  updateJumbotron: (
    homeShort: string,
    awayShort: string,
    homeColor: string,
    awayColor: string,
    homeScore: number,
    awayScore: number,
    clockText: string,
    isGoal?: boolean
  ) => void;
  triggerGoalRipple: (
    side: 'LEFT' | 'RIGHT',
    z: number,
    y: number,
    teamHex?: string,
    accentHex?: string
  ) => void;
  setPitchWear?: (wear: number) => void;
  update: (dt: number, elapsed: number, goalBoost: number) => void;
  dispose: () => void;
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

function createCrowdJerseyTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical jersey weave + chest fold shading so close-ups look like real fabric
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < w; x += 16) {
    ctx.fillRect(x, 0, 6, h);
  }
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  vGrad.addColorStop(0.65, 'rgba(0,0,0,0)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSupporterFlagTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  // Bright white base tinted by instanceColor, accented with contrasting stripes & central crest ring
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 26, w, 24);
  ctx.fillRect(0, h - 50, w, 24);

  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.45, 0);
  ctx.lineTo(w * 0.68, 0);
  ctx.lineTo(w * 0.23, h);
  ctx.closePath();
  ctx.fill();

  // Central diamond & gold/white badge emblem
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PitchMaps {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rainRoughness: THREE.CanvasTexture;
}

function createPitchPBRMaps(maxAnisotropy: number): PitchMaps {
  const w = 2048;
  const h = 1312;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const rainRoughCanvas = document.createElement('canvas');
  rainRoughCanvas.width = w;
  rainRoughCanvas.height = h;
  const rrCtx = rainRoughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = 1024;
  heightCanvas.height = 656;
  const hCtx = heightCanvas.getContext('2d')!;

  // Rich sunlit olive-emerald stadium surround apron matching manicured turf
  aCtx.fillStyle = '#355D16';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = 'rgb(226,226,226)';
  rCtx.fillRect(0, 0, w, h);
  rrCtx.fillStyle = 'rgb(138,138,138)';
  rrCtx.fillRect(0, 0, w, h);

  const mx = 128;
  const my = 96;
  const fw = w - mx * 2;
  const fh = h - my * 2;

  // Natural broadcast olive-green mowed stripes + subtle vertical mower brush hairlines
  const stripes = 18;
  const sw = fw / stripes;
  for (let i = 0; i < stripes; i++) {
    const light = i % 2 === 0;
    const sx = mx + i * sw;
    const g = aCtx.createLinearGradient(sx, 0, sx + sw, 0);
    if (light) {
      g.addColorStop(0, '#4E8220');
      g.addColorStop(0.03, '#5C9426');
      g.addColorStop(0.5, '#609928');
      g.addColorStop(0.97, '#5C9426');
      g.addColorStop(1, '#4E8220');
    } else {
      g.addColorStop(0, '#44721B');
      g.addColorStop(0.03, '#396415');
      g.addColorStop(0.5, '#366013');
      g.addColorStop(0.97, '#396415');
      g.addColorStop(1, '#44721B');
    }
    aCtx.fillStyle = g;
    aCtx.fillRect(sx, my, sw + 1, fh);

    // Subtle directional mower roller brush hairlines running vertically along each stripe
    for (let k = 3; k < sw - 2; k += 5) {
      const rollerShade = ((i * 31 + k * 17) % 5) / 4;
      aCtx.fillStyle = rollerShade > 0.5
        ? 'rgba(188, 224, 114, 0.032)'
        : 'rgba(18, 42, 10, 0.032)';
      aCtx.fillRect(sx + k, my, 2, fh);
    }

    // Subtle directional brushed grass velvet roughness contrast
    rCtx.fillStyle = light ? 'rgb(178,178,178)' : 'rgb(220,220,220)';
    rCtx.fillRect(sx, my, sw + 1, fh);

    rrCtx.fillStyle = light ? 'rgb(100,100,100)' : 'rgb(144,144,144)';
    rrCtx.fillRect(sx, my, sw + 1, fh);
  }

  // Subtle cross-cut stadium mower pass variation
  const hStripes = 12;
  const sh = fh / hStripes;
  for (let j = 0; j < hStripes; j++) {
    aCtx.fillStyle = j % 2 === 0 ? 'rgba(186, 220, 112, 0.026)' : 'rgba(18, 42, 10, 0.028)';
    aCtx.fillRect(mx, my + j * sh, fw, sh + 1);
  }

  // Mirror-like shallow puddles for RAIN preset
  const puddles: Array<[number, number, number, number]> = [
    [w * 0.3, h * 0.36, 170, 95],
    [w * 0.66, h * 0.64, 195, 110],
    [w * 0.52, h * 0.28, 150, 82],
    [w * 0.22, h * 0.68, 145, 76],
    [w * 0.78, h * 0.32, 140, 80],
    [mx + 95, h * 0.5, 115, 130],
    [w - mx - 95, h * 0.5, 115, 130],
  ];
  puddles.forEach(([px, py, rx, ry]) => {
    rrCtx.save();
    rrCtx.translate(px, py);
    rrCtx.scale(rx, ry);
    const pg = rrCtx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    pg.addColorStop(0, 'rgba(20,20,20,0.9)');
    pg.addColorStop(0.65, 'rgba(38,38,38,0.6)');
    pg.addColorStop(1, 'rgba(90,90,90,0)');
    rrCtx.fillStyle = pg;
    rrCtx.beginPath();
    rrCtx.arc(0, 0, 1, 0, Math.PI * 2);
    rrCtx.fill();
    rrCtx.restore();
  });

  // Smooth macro mower height transitions ONLY (all grass blade relief comes from high-res tiled uMicroGrassNormal!)
  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, 1024, 656);
  const hsw = (1024 - 128) / stripes;
  for (let i = 0; i < stripes; i++) {
    hCtx.fillStyle = i % 2 === 0 ? 'rgb(131,131,131)' : 'rgb(125,125,125)';
    hCtx.fillRect(64 + i * hsw, 48, hsw, 560);
  }

  // Painted chalk field markings rendered on a perforated layer so grass blades poke through!
  const pxPerMeterX = fw / (FIELD.halfLength * 2);
  const pxPerMeterZ = fh / (FIELD.halfWidth * 2);
  const wx = (x: number) => w / 2 + x * pxPerMeterX;
  const wz = (z: number) => h / 2 + z * pxPerMeterZ;

  // Natural worn grass & sandy-loam patches in 6-yard goalmouths, penalty spots & kickoff circle
  const paintTurfWear = (cxM: number, czM: number, rxPx: number, rzPx: number, intensity: number) => {
    const px = wx(cxM);
    const py = wz(czM);
    aCtx.save();
    aCtx.translate(px, py);
    aCtx.scale(rxPx, rzPx);
    const wg = aCtx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    wg.addColorStop(0, `rgba(112, 102, 54, ${(0.34 * intensity).toFixed(3)})`);
    wg.addColorStop(0.55, `rgba(88, 96, 44, ${(0.20 * intensity).toFixed(3)})`);
    wg.addColorStop(1, 'rgba(88, 96, 44, 0)');
    aCtx.fillStyle = wg;
    aCtx.beginPath();
    aCtx.arc(0, 0, 1, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    rCtx.save();
    rCtx.translate(px, py);
    rCtx.scale(rxPx, rzPx);
    const rg = rCtx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    rg.addColorStop(0, `rgba(236, 236, 236, ${(0.48 * intensity).toFixed(3)})`);
    rg.addColorStop(1, 'rgba(236, 236, 236, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(0, 0, 1, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  };
  paintTurfWear(-FIELD.halfLength + 1.8, 0, 44, 62, 1.0);
  paintTurfWear(FIELD.halfLength - 1.8, 0, 44, 62, 1.0);
  paintTurfWear(-FIELD.halfLength + 11.0, 0, 17, 17, 0.72);
  paintTurfWear(FIELD.halfLength - 11.0, 0, 17, 17, 0.72);
  paintTurfWear(0, 0, 26, 26, 0.45);

  const drawLines = (ctx: CanvasRenderingContext2D, stroke: string, widthPx: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = widthPx;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeRect(wx(-FIELD.halfLength), wz(-FIELD.halfWidth), fw, fh);
    ctx.beginPath();
    ctx.moveTo(wx(0), wz(-FIELD.halfWidth));
    ctx.lineTo(wx(0), wz(FIELD.halfWidth));
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(wx(0), wz(0), FIELD.centerRadius * pxPerMeterX, FIELD.centerRadius * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.stroke();

    const drawBox = (isLeft: boolean) => {
      const dir = isLeft ? 1 : -1;
      const goalLineX = isLeft ? -FIELD.halfLength : FIELD.halfLength;
      const paX0 = wx(goalLineX);
      const paX1 = wx(goalLineX + dir * FIELD.penaltyDepth);
      ctx.strokeRect(
        Math.min(paX0, paX1),
        wz(-FIELD.penaltyHalfWidth),
        Math.abs(paX1 - paX0),
        FIELD.penaltyHalfWidth * 2 * pxPerMeterZ
      );
      const gaX1 = wx(goalLineX + dir * FIELD.goalAreaDepth);
      ctx.strokeRect(
        Math.min(paX0, gaX1),
        wz(-FIELD.goalAreaHalfWidth),
        Math.abs(gaX1 - paX0),
        FIELD.goalAreaHalfWidth * 2 * pxPerMeterZ
      );
      const penSpotDist = 11.0;
      const penSpotX = goalLineX + dir * penSpotDist;
      const arcR = FIELD.centerRadius;
      const arcHalfAngle = Math.acos(
        Math.min(0.99, Math.max(0.05, (FIELD.penaltyDepth - penSpotDist) / arcR))
      );
      ctx.beginPath();
      if (isLeft) {
        ctx.ellipse(wx(penSpotX), wz(0), arcR * pxPerMeterX, arcR * pxPerMeterZ, 0, -arcHalfAngle, arcHalfAngle);
      } else {
        ctx.ellipse(
          wx(penSpotX),
          wz(0),
          arcR * pxPerMeterX,
          arcR * pxPerMeterZ,
          0,
          Math.PI - arcHalfAngle,
          Math.PI + arcHalfAngle
        );
      }
      ctx.stroke();
    };
    drawBox(true);
    drawBox(false);

    const corners: Array<[number, number, number, number]> = [
      [-FIELD.halfLength, -FIELD.halfWidth, 0, Math.PI / 2],
      [FIELD.halfLength, -FIELD.halfWidth, Math.PI / 2, Math.PI],
      [FIELD.halfLength, FIELD.halfWidth, Math.PI, Math.PI * 1.5],
      [-FIELD.halfLength, FIELD.halfWidth, Math.PI * 1.5, Math.PI * 2],
    ];
    corners.forEach(([cx, cz, a0, a1]) => {
      ctx.beginPath();
      ctx.ellipse(wx(cx), wz(cz), 1.45 * pxPerMeterX, 1.45 * pxPerMeterZ, 0, a0, a1);
      ctx.stroke();
    });

    // Painted white FIFA Technical Areas ("Áreas Técnicas") in front of both North dugouts
    const techCenters = [-11.5, 11.5];
    const techHalfSpan = 5.1; // 1m beyond each side of the 8.8m dugout
    const techFrontZ = -FIELD.halfWidth - 0.92; // Leaves ~0.92m corridor off touchline for assistant ref
    const techBackZ = -FIELD.halfWidth - 2.38; // Anchors cleanly up to dugout front threshold
    techCenters.forEach((cx) => {
      const x0 = wx(cx - techHalfSpan);
      const x1 = wx(cx + techHalfSpan);
      const zFront = wz(techFrontZ);
      const zBack = wz(techBackZ);

      // Front solid chalk line + side lines returning to the bench
      ctx.save();
      ctx.lineWidth = Math.max(2.6, widthPx * 0.72);
      ctx.beginPath();
      ctx.moveTo(x0, zBack);
      ctx.lineTo(x0, zFront);
      ctx.lineTo(x1, zFront);
      ctx.lineTo(x1, zBack);
      ctx.stroke();

      // Short inward dashed ticks along front-back return corners (broadcast style)
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(x0, zBack);
      ctx.lineTo(x1, zBack);
      ctx.stroke();
      ctx.restore();
    });
  };

  // Crisp painted stadium chalk lines
  const lineCanvas = document.createElement('canvas');
  lineCanvas.width = w;
  lineCanvas.height = h;
  const lCtx = lineCanvas.getContext('2d')!;
  drawLines(lCtx, 'rgba(240, 245, 236, 0.94)', 4.5);

  lCtx.fillStyle = '#F0F5EC';
  lCtx.beginPath();
  lCtx.arc(wx(0), wz(0), 6.2, 0, Math.PI * 2);
  lCtx.arc(wx(-FIELD.halfLength + 11.0), wz(0), 5.6, 0, Math.PI * 2);
  lCtx.arc(wx(FIELD.halfLength - 11.0), wz(0), 5.6, 0, Math.PI * 2);
  lCtx.fill();

  aCtx.drawImage(lineCanvas, 0, 0);
  drawLines(rCtx, 'rgb(236,236,236)', 4.5);
  drawLines(rrCtx, 'rgb(184,184,184)', 4.5);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.anisotropy = maxAnisotropy;

  const rainRoughness = new THREE.CanvasTexture(rainRoughCanvas);
  rainRoughness.anisotropy = maxAnisotropy;

  const normal = heightCanvasToNormalTexture(heightCanvas, 0.55, maxAnisotropy);

  return { albedo, roughness, rainRoughness, normal };
}

function createNetTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const drawHexTile = (ox: number, oy: number) => {
    const r = s * 0.28;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
    }

    // Subtle dark cord shadow for volumetric depth against turf & stadium lights
    ctx.strokeStyle = 'rgba(18, 28, 36, 0.34)';
    ctx.lineWidth = 7.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px + 2, py + 2.5) : ctx.lineTo(px + 2, py + 2.5)));
    ctx.closePath();
    ctx.stroke();

    // Main braided white nylon cord
    ctx.strokeStyle = 'rgba(244, 248, 252, 0.92)';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.stroke();

    // Bright highlight thread along top edge of cord
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px - 0.8, py - 0.8) : ctx.lineTo(px - 0.8, py - 0.8)));
    ctx.closePath();
    ctx.stroke();

    // Woven knot dots at vertices
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    for (const [px, py] of pts) {
      ctx.beginPath();
      ctx.arc(px, py, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Tile seamless staggered hexagonal mesh across the 256x256 canvas
  const stepX = s * 0.5;
  const stepY = s * 0.5;
  for (let row = -1; row <= 3; row++) {
    for (let col = -1; col <= 3; col++) {
      const ox = col * stepX + (row % 2 !== 0 ? stepX * 0.5 : 0);
      const oy = row * stepY;
      drawHexTile(ox, oy);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

function createAdBoardTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 96;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const panels = [
    { bg: '#0A4424', accent: '#F5C400', label: 'COPA GOLAÇO' },
    { bg: '#0D2442', accent: '#38BDF8', label: 'ARENA 3D LIVE' },
    { bg: '#7E1420', accent: '#FFFFFF', label: 'FUTEBOL TOTAL' },
    { bg: '#1B1F2A', accent: '#F5B700', label: 'GRANDE FINAL' },
  ];
  const pw = w / panels.length;
  panels.forEach((p, i) => {
    const x = i * pw;
    const g = ctx.createLinearGradient(x, 0, x, h);
    g.addColorStop(0, p.bg);
    g.addColorStop(1, '#050b10');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, pw, h);
    ctx.fillStyle = p.accent;
    ctx.fillRect(x, 0, pw, 8);
    ctx.fillRect(x, h - 8, pw, 8);

    ctx.beginPath();
    ctx.moveTo(x + 12, h - 8);
    ctx.lineTo(x + 42, 8);
    ctx.lineTo(x + 62, 8);
    ctx.lineTo(x + 32, h - 8);
    ctx.closePath();
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label, x + pw / 2 + 12, h / 2 + 1);

    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, 0, 4, h);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/**
 * Custom GLSL Atmospheric Sky Dome with drifting FBM clouds,
 * twinkling stars + glowing moon (NIGHT), golden sun + Mie halo (SUNSET),
 * and dramatic brooding storm clouds (RAIN).
 */
function createAtmosphericSkyDome() {
  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color(0x040914) },
    uMidColor: { value: new THREE.Color(0x0c1e36) },
    uHorizonColor: { value: new THREE.Color(0x1f3954) },
    uSunDir: { value: new THREE.Vector3(-0.35, 0.42, -0.84).normalize() },
    uSunColor: { value: new THREE.Color(0xffdfa8) },
    uCloudColor: { value: new THREE.Color(0x284361) },
    uStarsOpacity: { value: 1.0 },
    uSunStrength: { value: 0.25 },
    uCloudDensity: { value: 0.48 },
    uLightning: { value: 0.0 },
  };
  const geo = new THREE.SphereGeometry(360, 36, 22);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform float uStarsOpacity;
      uniform float uSunStrength;
      uniform float uCloudDensity;
      uniform float uLightning;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.07;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

        // Subtle stadium bounce glow along horizon
        col += vec3(0.09, 0.14, 0.16) * (1.0 - smoothstep(0.0, 0.18, h));

        // Twinkling stars (NIGHT)
        if (uStarsOpacity > 0.01 && h > 0.08) {
          vec2 suv = d.xz / (h + 0.18) * 65.0;
          float s = hash(floor(suv));
          float twinkle = 0.6 + 0.4 * sin(uTime * 2.4 + s * 60.0);
          float star = step(0.994, s) * twinkle * smoothstep(0.08, 0.35, h);
          col += vec3(0.88, 0.94, 1.0) * star * uStarsOpacity * 0.9;
        }

        // Moon or Sun disk + atmospheric Mie scattering halo
        float sunDot = max(0.0001, dot(d, normalize(uSunDir)));
        float halo = pow(sunDot, 10.0) * uSunStrength;
        float disk = smoothstep(0.9965, 0.9985, sunDot) * uSunStrength * 3.0;
        col += uSunColor * (halo * 0.55 + disk);

        // Drifting volumetric cloud deck
        if (h > 0.02) {
          vec2 cuv = d.xz / (h + 0.28) * 1.45 + vec2(uTime * 0.012, uTime * 0.005);
          float c = fbm(cuv);
          float mask = smoothstep(1.0 - uCloudDensity, 0.92, c) * smoothstep(0.02, 0.24, h);
          vec3 cLit = uCloudColor + uSunColor * pow(sunDot, 4.0) * uSunStrength * 0.65;
          col = mix(col, cLit, mask * 0.68);
        }

        // Distant rain-storm flash shimmer
        col += vec3(0.55, 0.72, 1.0) * uLightning * smoothstep(0.05, 0.5, h) * 0.42;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    uniforms,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Soft-edge volumetric floodlight beam shader (eliminates hard cone edges!).
 */
function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xfff1cc) },
      uIntensity: { value: 0.16 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float facing = max(0.0001, abs(dot(normalize(vNormalView), normalize(vViewPos))));
        float edgeFade = pow(facing, 2.4);
        float lenFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float alpha = edgeFade * lenFade * uIntensity;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  });
}

export function createStadium(maxAnisotropy: number, style: StadiumStyle = 'CLASSIC', grassHeight: GrassHeight = 'NORMAL'): StadiumRig {
  const isClassic = style === 'CLASSIC';
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Custom GLSL Atmospheric Sky Dome
  const sky = createAtmosphericSkyDome();
  group.add(sky.mesh);
  disposables.push(sky);

  // 2. Extended Ground Terrain (City grid only built for CLASSIC; TRAINING/MEGA configure outerMat)
  const outerGeo = new THREE.PlaneGeometry(660, 660);
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.06,
  });
  if (isClassic) {
    const cityGroundTex = createCityGroundTexture(maxAnisotropy);
    outerMat.map = cityGroundTex;
    disposables.push(cityGroundTex);
  }
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.12;
  outer.receiveShadow = true;
  if (style === 'COASTAL') outer.visible = false; // Coastal island + animated GLSL ocean replace flat ground plane
  group.add(outer);
  disposables.push(outerGeo, outerMat);

  // Reusable math scratch objects (shared by city + crowd + weather)
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _sc = new THREE.Vector3(1, 1, 1);
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // Optional CLASSIC-only handles (null for TRAINING / MEGA to save VRAM & draw calls)
  let bldgMat: THREE.MeshStandardMaterial | null = null;
  let streetLampMat: THREE.MeshStandardMaterial | null = null;
  let streetPoleMesh: THREE.InstancedMesh | null = null;
  let streetLampMesh: THREE.InstancedMesh | null = null;
  let lampSpotCount = 0;
  let treeTrunkMesh: THREE.InstancedMesh | null = null;
  let treeCanopyMesh: THREE.InstancedMesh | null = null;
  let treeUpperCanopyMesh: THREE.InstancedMesh | null = null;
  let treeCoordCount = 0;
  let carBodyMesh: THREE.InstancedMesh | null = null;
  let carHeadMesh: THREE.InstancedMesh | null = null;
  let carTailMesh: THREE.InstancedMesh | null = null;
  const trafficCount = 26;
  const carSeeds: Array<{ t: number; speed: number; dir: number; laneOffset: number }> = [];

  if (isClassic) {
  // 3. Multi-Zone Rendered City Surroundings (Exterior Stadium Fins, Plazas, Neighborhood & Skyline)
  // Deterministic PRNG so the surrounding metropolis looks tailored and coherent on every match load
  let citySeed = 42071;
  const cityRand = () => {
    citySeed = (citySeed * 16807) % 2147483647;
    return (citySeed - 1) / 2147483646;
  };

  // 3a. Exterior Stadium Architectural Vertical Ribs (wraps back concrete walls of N/W/E stands)
  const finGeo = new THREE.BoxGeometry(0.95, 19.6, 1.35);
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    roughness: 0.4,
    metalness: 0.65,
  });
  const finPlacements: Array<[number, number, number]> = [];
  for (let x = -56; x <= 56; x += 6.2) {
    finPlacements.push([x, -59.8, 0]);
  }
  for (let z = -34; z <= 34; z += 5.8) {
    finPlacements.push([-79.6, z, Math.PI / 2]);
    finPlacements.push([79.6, z, Math.PI / 2]);
  }
  const stadiumFinMesh = new THREE.InstancedMesh(finGeo, finMat, finPlacements.length);
  finPlacements.forEach(([fx, fz, fyRot], i) => {
    _p.set(fx, 9.8, fz);
    _e.set(0, fyRot, 0);
    _q.setFromEuler(_e);
    _sc.set(1, 1, 1);
    _m.compose(_p, _q, _sc);
    stadiumFinMesh.setMatrixAt(i, _m);
  });
  stadiumFinMesh.instanceMatrix.needsUpdate = true;
  stadiumFinMesh.computeBoundingSphere();
  group.add(stadiumFinMesh);
  disposables.push(finGeo, finMat);

  // 3b. Multi-Part Urban Buildings (Podium Base + Textured Glass/Concrete Shaft + Stepped Roof Crown + Spires)
  const cityFacade = createCityFacadeTextures(maxAnisotropy);
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
  bldgMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cityFacade.albedoMap,
    emissive: 0xffffff,
    emissiveMap: cityFacade.emissiveMap,
    emissiveIntensity: 0.42,
    roughness: 0.46,
    metalness: 0.28,
  });
  const podiumMat = new THREE.MeshStandardMaterial({
    color: 0x1d2632,
    roughness: 0.72,
    metalness: 0.24,
  });
  const roofCrownMat = new THREE.MeshStandardMaterial({
    color: 0x26313e,
    roughness: 0.78,
    metalness: 0.34,
  });
  const spireGeo = new THREE.CylinderGeometry(0.12, 0.32, 1, 6);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.82,
  });

  interface CityBuildingSeed {
    x: number;
    z: number;
    rot: number;
    w: number;
    d: number;
    h: number;
    tint: number;
    hasCrown: boolean;
    hasSpire: boolean;
  }

  const bldgSeeds: CityBuildingSeed[] = [];
  const facadeTints = [0xd6dde6, 0x8ea7c4, 0xbfaa96, 0x7e92a8, 0xa8b3be, 0xc9bcab, 0x6f849c, 0x96a6b8];

  const isValidCityLot = (bx: number, bz: number): boolean => {
    // Never encroach on stadium complex or perimeter ring avenue
    if (bx > -106 && bx < 106 && bz > -86 && bz < 76) return false;
    // Keep 4 main radial boulevards clear
    if (Math.abs(bx) < 16 || Math.abs(bz) < 16) return false;
    // Keep South broadcast camera corridor lower/clear in near-mid range
    if (bz >= 64 && bz < 92 && Math.abs(bx) < 62) return false;
    return true;
  };

  // Tier 1: Mid-rise urban neighborhood surrounding the stadium ring avenue (95m..170m)
  const blockCoords = [-146, -118, -88, -58, -32, 32, 58, 88, 118, 146];
  for (const gx of blockCoords) {
    for (const gz of blockCoords) {
      if (!isValidCityLot(gx, gz)) continue;
      // Place 1-2 varied neighborhood buildings per urban block
      const lots = cityRand() < 0.55 ? 2 : 1;
      for (let l = 0; l < lots; l++) {
        const bx = gx + (lots === 2 ? (l === 0 ? -7.5 : 7.5) : (cityRand() - 0.5) * 6);
        const bz = gz + (cityRand() - 0.5) * 8;
        if (!isValidCityLot(bx, bz)) continue;
        const dist = Math.hypot(bx, bz);
        // Taller towers North/West/East downtown; cozy mid-rises closer to stadium & South
        const isSouthClose = bz > 70 && dist < 135;
        const baseH = isSouthClose ? 11 + cityRand() * 14 : dist > 145 ? 26 + cityRand() * 34 : 14 + cityRand() * 22;
        bldgSeeds.push({
          x: bx,
          z: bz,
          rot: (Math.floor(cityRand() * 4) * Math.PI) / 2,
          w: 11 + cityRand() * 8.5,
          d: 10 + cityRand() * 8.5,
          h: baseH,
          tint: facadeTints[Math.floor(cityRand() * facadeTints.length)],
          hasCrown: cityRand() < 0.82,
          hasSpire: baseH > 46 && cityRand() < 0.55,
        });
      }
    }
  }

  // Tier 2: Dramatic 360° Downtown Skyscraper Skyline Ring (185m..265m)
  const skylineCount = 52;
  for (let i = 0; i < skylineCount; i++) {
    const angle = (i / skylineCount) * Math.PI * 2 + (cityRand() - 0.5) * 0.07;
    const dist = 190 + (i % 3) * 24 + cityRand() * 22;
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist;
    if (Math.abs(bx) < 16 || Math.abs(bz) < 16) continue;
    // Slightly cluster extra-tall downtown financial towers behind North stands (-Z) where broadcast camera faces!
    const northBoost = bz < -60 ? 16 : 0;
    const bh = 42 + northBoost + cityRand() * 48;
    bldgSeeds.push({
      x: bx,
      z: bz,
      rot: -angle + (cityRand() - 0.5) * 0.35,
      w: 14 + cityRand() * 12,
      d: 13 + cityRand() * 11,
      h: bh,
      tint: facadeTints[Math.floor(cityRand() * facadeTints.length)],
      hasCrown: true,
      hasSpire: bh > 56 && i % 2 === 0,
    });
  }

  const bldgCount = bldgSeeds.length;
  const bldgPodiumMesh = new THREE.InstancedMesh(bldgGeo, podiumMat, bldgCount);
  const skylineMesh = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
  const crownSeeds = bldgSeeds.filter((b) => b.hasCrown);
  const bldgRoofMesh = new THREE.InstancedMesh(bldgGeo, roofCrownMat, Math.max(1, crownSeeds.length));
  const spireSeeds = bldgSeeds.filter((b) => b.hasSpire);
  const spireMesh = new THREE.InstancedMesh(spireGeo, spireMat, Math.max(1, spireSeeds.length));
  const beaconPositions: THREE.Vector3[] = [];

  bldgSeeds.forEach((b, i) => {
    _e.set(0, b.rot, 0);
    _q.setFromEuler(_e);

    // Grounded retail/lobby podium base
    _p.set(b.x, 2.2 - 0.12, b.z);
    _sc.set(b.w + 2.4, 4.4, b.d + 2.4);
    _m.compose(_p, _q, _sc);
    bldgPodiumMesh.setMatrixAt(i, _m);

    // Main multi-story shaft
    _p.set(b.x, b.h * 0.5 - 0.12, b.z);
    _sc.set(b.w, b.h, b.d);
    _m.compose(_p, _q, _sc);
    skylineMesh.setMatrixAt(i, _m);
    _col.setHex(b.tint);
    skylineMesh.setColorAt(i, _col);

    if (b.h > 42 && i % 3 === 0) {
      beaconPositions.push(new THREE.Vector3(b.x, b.h + (b.hasCrown ? 4.2 : 0.4), b.z));
    }
  });

  crownSeeds.forEach((b, i) => {
    _e.set(0, b.rot, 0);
    _q.setFromEuler(_e);
    const ch = 2.8 + (i % 4) * 1.1;
    _p.set(b.x, b.h + ch * 0.5 - 0.12, b.z);
    _sc.set(b.w * 0.64, ch, b.d * 0.64);
    _m.compose(_p, _q, _sc);
    bldgRoofMesh.setMatrixAt(i, _m);
  });

  spireSeeds.forEach((b, i) => {
    const sh = 10 + (i % 5) * 3.2;
    _q.identity();
    _p.set(b.x, b.h + 3.5 + sh * 0.5, b.z);
    _sc.set(1, sh, 1);
    _m.compose(_p, _q, _sc);
    spireMesh.setMatrixAt(i, _m);
  });

  bldgPodiumMesh.instanceMatrix.needsUpdate = true;
  skylineMesh.instanceMatrix.needsUpdate = true;
  if (skylineMesh.instanceColor) skylineMesh.instanceColor.needsUpdate = true;
  bldgRoofMesh.instanceMatrix.needsUpdate = true;
  spireMesh.instanceMatrix.needsUpdate = true;

  bldgPodiumMesh.computeBoundingSphere();
  skylineMesh.computeBoundingSphere();
  bldgRoofMesh.computeBoundingSphere();
  spireMesh.computeBoundingSphere();
  group.add(bldgPodiumMesh, skylineMesh, bldgRoofMesh, spireMesh);
  disposables.push(
    cityFacade.albedoMap,
    cityFacade.emissiveMap,
    bldgGeo,
    bldgMat,
    podiumMat,
    roofCrownMat,
    spireGeo,
    spireMat
  );

  // Rooftop aviation warning beacons
  const beaconGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const beaconsMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, beaconPositions.length));
  beaconPositions.forEach((bp, i) => {
    _m.makeTranslation(bp.x, bp.y, bp.z);
    beaconsMesh.setMatrixAt(i, _m);
  });
  beaconsMesh.instanceMatrix.needsUpdate = true;
  beaconsMesh.computeBoundingSphere();
  group.add(beaconsMesh);
  disposables.push(beaconGeo, beaconMat);

  // 3c. Boulevard Streetlights (Poles + Glowing Lamp Heads along Perimeter Avenue & Boulevards)
  const streetPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6);
  const streetPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
  const streetLampGeo = new THREE.BoxGeometry(0.85, 0.24, 0.45);
  streetLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffcc66,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  const lampSpots: Array<[number, number, number]> = [];
  for (let x = -84; x <= 84; x += 24) {
    lampSpots.push([x, -79.5, 0]);
    lampSpots.push([x, 70.5, Math.PI]);
  }
  for (let z = -62; z <= 52; z += 22) {
    lampSpots.push([-99.5, z, Math.PI / 2]);
    lampSpots.push([99.5, z, -Math.PI / 2]);
  }
  for (let d = 96; d <= 220; d += 34) {
    lampSpots.push([10.5, -d, -Math.PI / 2]);
    lampSpots.push([-10.5, -d, Math.PI / 2]);
    lampSpots.push([10.5, d, -Math.PI / 2]);
    lampSpots.push([-10.5, d, Math.PI / 2]);
    lampSpots.push([-d, 10.5, Math.PI]);
    lampSpots.push([d, -10.5, 0]);
  }

  lampSpotCount = lampSpots.length;
  streetPoleMesh = new THREE.InstancedMesh(streetPoleGeo, streetPoleMat, lampSpots.length);
  streetLampMesh = new THREE.InstancedMesh(streetLampGeo, streetLampMat, lampSpots.length);
  lampSpots.forEach(([lx, lz, rotY], i) => {
    _e.set(0, rotY, 0);
    _q.setFromEuler(_e);
    _sc.set(1, 1, 1);
    _p.set(lx, 3.0, lz);
    _m.compose(_p, _q, _sc);
    streetPoleMesh!.setMatrixAt(i, _m);

    _p.set(lx + Math.sin(rotY) * 0.4, 6.1, lz + Math.cos(rotY) * 0.4);
    _m.compose(_p, _q, _sc);
    streetLampMesh!.setMatrixAt(i, _m);
  });
  streetPoleMesh.instanceMatrix.needsUpdate = true;
  streetLampMesh.instanceMatrix.needsUpdate = true;
  streetPoleMesh.computeBoundingSphere();
  streetLampMesh.computeBoundingSphere();
  group.add(streetPoleMesh, streetLampMesh);
  disposables.push(streetPoleGeo, streetPoleMat, streetLampGeo, streetLampMat);

  // 3d. Urban Trees & Stadium Plaza Landscaping (Composite Trunk + Foliage Crown with Color Variation)
  const treeTrunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3e2d21, roughness: 0.92, metalness: 0.0 });
  const treeCanopyGeo = new THREE.DodecahedronGeometry(1.55, 1);
  const treeCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0 });

  const treeCoords: Array<[number, number, number]> = [];
  // Stadium outer plaza green pockets (kept well away from pitch & camera view corridor)
  for (let x = -74; x <= 74; x += 14) {
    if (Math.abs(x) < 28) continue; // keep south central broadcast sightline completely open
    treeCoords.push([x, 45.5 + (cityRand() - 0.5) * 2.5, 0.85 + cityRand() * 0.3]);
  }
  for (let z = -52; z <= 42; z += 15) {
    treeCoords.push([-83.5, z, 0.95 + cityRand() * 0.35]);
    treeCoords.push([83.5, z, 0.95 + cityRand() * 0.35]);
  }
  for (let x = -76; x <= 76; x += 16) {
    if (Math.abs(x) < 14) continue;
    treeCoords.push([x, -65.5, 0.95 + cityRand() * 0.35]);
  }
  // Radial boulevard & outer neighborhood park trees
  for (let d = 88; d <= 220; d += 22) {
    if (d < 96 || d > 188) {
      treeCoords.push([0, -d, 1.0 + cityRand() * 0.35]);
    }
    treeCoords.push([0, d, 1.0 + cityRand() * 0.35]);
    treeCoords.push([-d, 0, 1.0 + cityRand() * 0.35]);
    treeCoords.push([d, 0, 1.0 + cityRand() * 0.35]);
  }
  for (let i = 0; i < 48; i++) {
    const ang = cityRand() * Math.PI * 2;
    const dist = 104 + cityRand() * 68;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    if (Math.abs(tx) < 12 || Math.abs(tz) < 12) continue;
    treeCoords.push([tx, tz, 0.9 + cityRand() * 0.45]);
  }

  treeCoordCount = treeCoords.length;
  treeTrunkMesh = new THREE.InstancedMesh(treeTrunkGeo, treeTrunkMat, treeCoords.length);
  treeCanopyMesh = new THREE.InstancedMesh(treeCanopyGeo, treeCanopyMat, treeCoords.length);
  treeUpperCanopyMesh = new THREE.InstancedMesh(treeCanopyGeo, treeCanopyMat, treeCoords.length);
  const treeTints = [0x264f2c, 0x2f5f32, 0x1e4425, 0x3b6d38, 0x29562e];

  treeCoords.forEach(([tx, tz, sc], i) => {
    _e.set(0, cityRand() * Math.PI * 2, 0);
    _q.setFromEuler(_e);
    _p.set(tx, 1.0 * sc - 0.12, tz);
    _sc.set(sc, sc, sc);
    _m.compose(_p, _q, _sc);
    treeTrunkMesh!.setMatrixAt(i, _m);

    const sx = sc * (0.95 + cityRand() * 0.25);
    const sy = sc * (0.92 + cityRand() * 0.25);
    const sz = sc * (0.95 + cityRand() * 0.25);
    _p.set(tx, 2.75 * sc - 0.12, tz);
    _sc.set(sx, sy, sz);
    _m.compose(_p, _q, _sc);
    treeCanopyMesh!.setMatrixAt(i, _m);
    _col.setHex(treeTints[i % treeTints.length]);
    treeCanopyMesh!.setColorAt(i, _col);

    // Overlapping second upper-offset foliage cluster so city trees read as natural silhouettes
    _e.set(0.18, cityRand() * Math.PI * 2, -0.15);
    _q.setFromEuler(_e);
    _p.set(tx + (cityRand() - 0.5) * 0.65 * sc, 3.65 * sc - 0.12, tz + (cityRand() - 0.5) * 0.65 * sc);
    _sc.set(sx * 0.72, sy * 0.74, sz * 0.72);
    _m.compose(_p, _q, _sc);
    treeUpperCanopyMesh!.setMatrixAt(i, _m);
    _col.setHex(treeTints[(i + 2) % treeTints.length]);
    treeUpperCanopyMesh!.setColorAt(i, _col);
  });
  treeTrunkMesh.instanceMatrix.needsUpdate = true;
  treeCanopyMesh.instanceMatrix.needsUpdate = true;
  treeUpperCanopyMesh.instanceMatrix.needsUpdate = true;
  if (treeCanopyMesh.instanceColor) treeCanopyMesh.instanceColor.needsUpdate = true;
  if (treeUpperCanopyMesh.instanceColor) treeUpperCanopyMesh.instanceColor.needsUpdate = true;
  treeTrunkMesh.computeBoundingSphere();
  treeCanopyMesh.computeBoundingSphere();
  treeUpperCanopyMesh.computeBoundingSphere();
  group.add(treeTrunkMesh, treeCanopyMesh, treeUpperCanopyMesh);
  disposables.push(treeTrunkGeo, treeTrunkMat, treeCanopyGeo, treeCanopyMat);

  // 3e. Animated Ring-Boulevard Traffic (Cars with Glowing Headlights & Taillights looping around Stadium)
  const carBodyGeo = new THREE.BoxGeometry(1.75, 0.92, 3.6);
  const carBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.55 });
  const carHeadGeo = new THREE.BoxGeometry(1.4, 0.28, 0.22);
  const carHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const carTailGeo = new THREE.BoxGeometry(1.4, 0.26, 0.2);
  const carTailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

  carBodyMesh = new THREE.InstancedMesh(carBodyGeo, carBodyMat, trafficCount);
  carHeadMesh = new THREE.InstancedMesh(carHeadGeo, carHeadMat, trafficCount);
  carTailMesh = new THREE.InstancedMesh(carTailGeo, carTailMat, trafficCount);
  carBodyMesh.frustumCulled = false;
  carHeadMesh.frustumCulled = false;
  carTailMesh.frustumCulled = false;

  const carPalette = [0xd4d8de, 0x1e293b, 0x991b1b, 0x1d4ed8, 0x475569, 0xeab308, 0x0f766e];
  for (let i = 0; i < trafficCount; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    carSeeds.push({
      t: i / trafficCount + cityRand() * 0.02,
      speed: 0.022 + cityRand() * 0.012,
      dir,
      laneOffset: dir > 0 ? -3.1 : 3.1,
    });
    _col.setHex(carPalette[i % carPalette.length]);
    carBodyMesh.setColorAt(i, _col);
  }
  if (carBodyMesh.instanceColor) carBodyMesh.instanceColor.needsUpdate = true;
  group.add(carBodyMesh, carHeadMesh, carTailMesh);
  disposables.push(carBodyGeo, carBodyMat, carHeadGeo, carHeadMat, carTailGeo, carTailMat);
  } // end if (isClassic) city block

  // 4. Perimeter manicured turf apron matching stadium pitch
  const microGrass = createMicroGrassTextures(maxAnisotropy);
  const apronMicroDetail = microGrass.detailMap.clone();
  apronMicroDetail.needsUpdate = true;
  apronMicroDetail.repeat.set(42, 28);
  const apronMicroNormal = microGrass.normalMap.clone();
  apronMicroNormal.needsUpdate = true;
  apronMicroNormal.repeat.set(42, 28);

  const apronW = FIELD.halfLength * 2 + 26;
  const apronD = FIELD.halfWidth * 2 + 20;
  const apronGeo = new THREE.PlaneGeometry(apronW, apronD);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x3b671b,
    map: apronMicroDetail,
    normalMap: apronMicroNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.9,
    metalness: 0.0,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);
  disposables.push(apronMicroDetail, apronMicroNormal, apronGeo, apronMat);

  // 5. Next-Gen PBR Playable Pitch Plane (clean mowed stripes + crisp lines + fine high-res tiled blades!)
  const pMaps = createPitchPBRMaps(maxAnisotropy);
  const pitchW = FIELD.halfLength * 2 * (2048 / (2048 - 256));
  const pitchD = FIELD.halfWidth * 2 * (1312 / (1312 - 192));
  const pitchGeo = new THREE.PlaneGeometry(pitchW, pitchD);
  const pitchShaderUniforms = {
    uMicroGrassMap: { value: microGrass.detailMap },
    uMicroGrassNormal: { value: microGrass.normalMap },
    uMicroStrength: { value: 1.0 },
    uVelvetSheen: { value: 0.28 },
    uRoofShadowStrength: { value: 0.0 },
    uRainWetness: { value: 0.0 },
    uRainTime: { value: 0.0 },
    uPuddleSkyTint: { value: new THREE.Color(0x9ec0e0) },
    uSnowCoverage: { value: 0.0 },
    uSnowTint: { value: new THREE.Color(0xf4f9ff) },
    uPitchWear: { value: 0.0 },
  };
  const pitchMat = new THREE.MeshPhysicalMaterial({
    map: pMaps.albedo,
    roughnessMap: pMaps.roughness,
    roughness: 0.9,
    normalMap: pMaps.normal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    metalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.78,
  });
  pitchMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroGrassMap = pitchShaderUniforms.uMicroGrassMap;
    shader.uniforms.uMicroGrassNormal = pitchShaderUniforms.uMicroGrassNormal;
    shader.uniforms.uMicroStrength = pitchShaderUniforms.uMicroStrength;
    shader.uniforms.uVelvetSheen = pitchShaderUniforms.uVelvetSheen;
    shader.uniforms.uRoofShadowStrength = pitchShaderUniforms.uRoofShadowStrength;
    shader.uniforms.uRainWetness = pitchShaderUniforms.uRainWetness;
    shader.uniforms.uRainTime = pitchShaderUniforms.uRainTime;
    shader.uniforms.uPuddleSkyTint = pitchShaderUniforms.uPuddleSkyTint;
    shader.uniforms.uSnowCoverage = pitchShaderUniforms.uSnowCoverage;
    shader.uniforms.uSnowTint = pitchShaderUniforms.uSnowTint;
    shader.uniforms.uPitchWear = pitchShaderUniforms.uPitchWear;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMicroGrassMap;
        uniform sampler2D uMicroGrassNormal;
        uniform float uMicroStrength;
        uniform float uVelvetSheen;
        uniform float uRoofShadowStrength;
        uniform float uRainWetness;
        uniform float uRainTime;
        uniform vec3 uPuddleSkyTint;
        uniform float uSnowCoverage;
        uniform vec3 uSnowTint;
        uniform float uPitchWear;

        float golacoPuddleField(vec2 uv) {
          float w1 = sin(uv.x * 13.0 + uv.y * 5.0 + 0.6) * cos(uv.y * 10.5 - uv.x * 4.2);
          float w2 = sin(uv.x * 23.0 - uv.y * 16.0 + 1.9) * cos(uv.x * 11.0 + uv.y * 19.0);
          float w3 = sin((uv.x + uv.y) * 9.0 - 0.8);
          return w1 * 0.48 + w2 * 0.32 + w3 * 0.2;
        }

        float golacoSnowField(vec2 uv) {
          float n1 = sin(uv.x * 11.0 + uv.y * 7.0) * cos(uv.y * 9.0 - uv.x * 6.0);
          float n2 = sin(uv.x * 29.0 - uv.y * 23.0 + 1.2) * cos(uv.x * 17.0 + uv.y * 27.0);
          return clamp(0.5 + n1 * 0.32 + n2 * 0.18, 0.0, 1.0);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Dual-scale grass fiber detail: broadcast turf weave (far) + crisp grass blades (close-up)
        vec2 microUvFar = vMapUv * vec2(26.0, 16.5) + vec2(0.17, 0.31);
        vec2 microUvA = vMapUv * vec2(84.0, 54.0);
        float lumFar = dot(texture2D( uMicroGrassMap, microUvFar ).rgb, vec3(0.3, 0.59, 0.11));
        float lumA = dot(texture2D( uMicroGrassMap, microUvA ).rgb, vec3(0.3, 0.59, 0.11));

        float camDistFactor = clamp(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 420.0, 0.0, 1.0);
        float bladeLum = mix(lumA, lumFar * 0.68 + lumA * 0.32, camDistFactor * 0.72);
        float bladeGrain = clamp(1.0 + (bladeLum - 0.50) * (1.34 * uMicroStrength), 0.64, 1.35);

        // Lightweight directional grass-weave variation (zero per-pixel fBm noise!)
        float weaveWave = 0.5 + 0.28 * sin(vMapUv.x * 165.0 + vMapUv.y * 24.0) + 0.22 * sin(vMapUv.x * 68.0 - vMapUv.y * 42.0);
        float turfWeave = mix(weaveWave, lumFar, 0.55);
        vec3 organicTurfTint = mix(vec3(0.93, 0.96, 0.91), vec3(1.04, 1.06, 0.96), clamp((turfWeave - 0.28) * 1.65, 0.0, 1.0));

        float chalkMask = smoothstep(0.32, 0.62, dot(diffuseColor.rgb, vec3(0.3, 0.58, 0.12)));
        vec3 grassCombined = organicTurfTint * bladeGrain;
        diffuseColor.rgb *= mix(grassCombined, mix(vec3(1.0), grassCombined, 0.22), chalkMask * 0.85);

        // View-dependent mowed stripe sheen + subtle roller brush ripples aligned with the 18 painted stripes
        vec3 V = normalize(vViewPosition);
        vec3 N = normalize(vNormal);
        float inFieldX = step(0.0625, vMapUv.x) * step(vMapUv.x, 0.9375);
        float inFieldY = step(0.0732, vMapUv.y) * step(vMapUv.y, 0.9268);
        float fieldU = clamp((vMapUv.x - 0.0625) / 0.875, 0.0, 1.0);
        float stripePhase = step(0.5, fract(fieldU * 9.0));
        float mowNap = mix(-1.0, 1.0, stripePhase);
        float mowDot = clamp(dot(V, vec3(0.75 * mowNap, 0.45, 0.32)), 0.0, 1.0);
        float rollerWave = sin(fieldU * 9.0 * 6.2831853 * 6.0 + weaveWave * 2.1) * 0.5 + 0.5;
        float bladeFresnel = pow(1.0 - max(0.0, dot(N, V)), 2.0);
        float grassOnly = (1.0 - chalkMask * 0.78) * inFieldX * inFieldY;
        diffuseColor.rgb *= mix(0.935, 1.065, mowDot * grassOnly + 0.5 * (1.0 - grassOnly));
        diffuseColor.rgb *= mix(1.0, 0.982 + 0.036 * rollerWave, grassOnly);
        diffuseColor.rgb += vec3(0.08, 0.13, 0.03) * bladeFresnel * (uVelvetSheen * 1.18) * (1.0 - chalkMask * 0.82);

        // Progressive match turf wear in goalmouth boxes, penalty spots, center circle & wing tracks
        if (uPitchWear > 0.01) {
          float fy = abs(vMapUv.y - 0.5) * 2.0;
          float fxEdge = min(abs(vMapUv.x - 0.095), abs(vMapUv.x - 0.905));
          float goalmouthWear = smoothstep(0.115, 0.015, fxEdge) * smoothstep(0.28, 0.06, fy);
          float penSpotWear = smoothstep(0.055, 0.012, min(length(vMapUv - vec2(0.158, 0.5)), length(vMapUv - vec2(0.842, 0.5))));
          float centerWear = smoothstep(0.14, 0.03, length((vMapUv - vec2(0.5)) * vec2(1.0, 0.72))) * 0.58;
          float wingTrack = smoothstep(0.56, 0.88, fy) * smoothstep(0.96, 0.82, fy) * smoothstep(0.45, 0.12, abs(vMapUv.x - 0.5)) * 0.34;
          float patchNoise = clamp(0.55 + 0.25 * sin(vMapUv.x * 68.0 + lumFar * 4.0) + 0.20 * cos(vMapUv.y * 54.0 - lumA * 5.0), 0.15, 1.0);
          float scuffed = clamp((goalmouthWear + penSpotWear + centerWear + wingTrack) * patchNoise * uPitchWear * (1.0 - chalkMask * 0.88), 0.0, 0.72);
          vec3 soilCol = mix(vec3(0.36, 0.31, 0.16), vec3(0.24, 0.18, 0.10), uRainWetness);
          diffuseColor.rgb = mix(diffuseColor.rgb, soilCol * (0.85 + 0.30 * bladeGrain), scuffed);
        }

        // Rain puddle darkening + reflective sky glaze (zero extra draw calls!)
        float gPuddleMask = 0.0;
        if (uRainWetness > 0.01) {
          float pField = golacoPuddleField(vMapUv);
          gPuddleMask = smoothstep(0.16, 0.42, pField) * uRainWetness * (1.0 - chalkMask * 0.65);
          diffuseColor.rgb *= mix(1.0, 0.74, uRainWetness * (1.0 - chalkMask * 0.5));
          float puddleFresnel = pow(1.0 - max(0.0, dot(N, V)), 2.4);
          vec3 waterTint = mix(diffuseColor.rgb * 0.62, uPuddleSkyTint, 0.28 + 0.46 * puddleFresnel);
          diffuseColor.rgb = mix(diffuseColor.rgb, waterTint, gPuddleMask * (0.48 + 0.34 * puddleFresnel));
        }

        // Subtle frost & edge snow drifts (keeps center pitch emerald green & chalk lines 100% crisp!)
        if (uSnowCoverage > 0.01) {
          vec2 cDist = abs(vMapUv - vec2(0.5)) * 2.0;
          float edgeDrift = smoothstep(0.62, 0.99, max(cDist.x * 0.94, cDist.y * 1.04));
          float sPatch = golacoSnowField(vMapUv);
          float centerDust = smoothstep(0.68, 0.95, sPatch + (bladeLum - 0.5) * 0.22) * 0.28;
          float edgeFrost = smoothstep(0.28, 0.78, sPatch * 0.75 + edgeDrift * 0.65) * edgeDrift * 0.72;
          float lineProtect = 1.0 - smoothstep(0.18, 0.42, chalkMask);
          float snowMask = clamp((centerDust + edgeFrost) * uSnowCoverage * lineProtect, 0.0, 0.58);
          float glint = pow(max(0.0, sin(vMapUv.x * 420.0 + lumA * 18.0) * sin(vMapUv.y * 280.0 - lumFar * 14.0)), 6.0);
          vec3 snowCol = uSnowTint * (0.88 + 0.12 * sPatch) + vec3(0.20) * glint * bladeFresnel;
          diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, snowMask);
          // Slightly brighten chalk lines in snow so markings remain super sharp from broadcast view
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.99, 1.0), chalkMask * uSnowCoverage * 0.45);
        }

        // Daytime broadcast stadium-canopy roof shadow falling softly across outer pitch margins
        if (uRoofShadowStrength > 0.005) {
          float roofN = smoothstep(0.24, 0.05, vMapUv.y);
          float roofW = smoothstep(0.16, 0.03, vMapUv.x) * 0.82;
          float roofE = smoothstep(0.84, 0.97, vMapUv.x) * 0.55;
          float roofShade = clamp(max(roofN, max(roofW, roofE)), 0.0, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.68, 0.74, 0.78), roofShade * uRoofShadowStrength);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float roughWave = 0.5 + 0.5 * sin(vMapUv.x * 112.0 + vMapUv.y * 28.0);
        roughnessFactor = clamp(roughnessFactor + (roughWave - 0.5) * 0.10, 0.25, 0.98);
        if (uPitchWear > 0.01) {
          float fyR = abs(vMapUv.y - 0.5) * 2.0;
          float gWearR = smoothstep(0.115, 0.015, min(abs(vMapUv.x - 0.095), abs(vMapUv.x - 0.905))) * smoothstep(0.28, 0.06, fyR);
          roughnessFactor = clamp(roughnessFactor + gWearR * uPitchWear * (0.14 - uRainWetness * 0.35), 0.15, 0.99);
        }
        if (uRainWetness > 0.01) {
          float rPuddle = smoothstep(0.16, 0.42, golacoPuddleField(vMapUv)) * uRainWetness;
          roughnessFactor = mix(roughnessFactor, 0.07, rPuddle);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
          vec3 microNFar = texture2D( uMicroGrassNormal, vNormalMapUv * vec2(26.0, 16.5) + vec2(0.17, 0.31) ).xyz * 2.0 - 1.0;
          vec3 microNA = texture2D( uMicroGrassNormal, vNormalMapUv * vec2(84.0, 54.0) ).xyz * 2.0 - 1.0;
          float farWeight = clamp(max(fwidth(vNormalMapUv.x), fwidth(vNormalMapUv.y)) * 420.0, 0.0, 1.0);
          vec2 microN = mix(microNA.xy, microNFar.xy * 0.72 + microNA.xy * 0.28, farWeight * 0.75);
          #if defined( USE_PACKED_NORMALMAP )
            mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
          #endif
          vec2 bladeGrad = mapN.xy * normalScale + microN * (0.82 * uMicroStrength);
          if (uRainWetness > 0.01) {
            float nPuddle = smoothstep(0.16, 0.42, golacoPuddleField(vNormalMapUv)) * uRainWetness;
            // Concentric animated raindrop ripples inside puddles
            vec2 rCell1 = fract(vNormalMapUv * vec2(26.0, 16.5)) - 0.5;
            float rPhase1 = fract(uRainTime * 1.15 + dot(floor(vNormalMapUv * vec2(26.0, 16.5)), vec2(0.37, 0.73)));
            float d1 = length(rCell1);
            float ring1 = sin((d1 - rPhase1 * 0.48) * 38.0) * exp(-abs(d1 - rPhase1 * 0.48) * 14.0) * (1.0 - rPhase1);
            vec2 rCell2 = fract(vNormalMapUv * vec2(19.0, 12.0) + 0.41) - 0.5;
            float rPhase2 = fract(uRainTime * 0.92 + dot(floor(vNormalMapUv * vec2(19.0, 12.0) + 0.41), vec2(0.53, 0.29)));
            float d2 = length(rCell2);
            float ring2 = sin((d2 - rPhase2 * 0.46) * 34.0) * exp(-abs(d2 - rPhase2 * 0.46) * 14.0) * (1.0 - rPhase2);
            vec2 rippleGrad = normalize(rCell1 + 0.0001) * ring1 * 0.16 + normalize(rCell2 + 0.0001) * ring2 * 0.14;
            mapN.xy = mix(bladeGrad, rippleGrad, nPuddle);
          } else {
            mapN.xy = bladeGrad;
          }
          normal = normalize( tbn * mapN );
        #endif`
      );
  };
  pitchMat.customProgramCacheKey = () => 'stadium_turf_micro_v11';
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);
  disposables.push(pMaps.albedo, pMaps.roughness, pMaps.rainRoughness, pMaps.normal, pitchGeo, pitchMat);

  // 6. Real Swaying Crossed 3D Grass Blade Clusters (InstancedMesh + GLSL wind wave + natural density!)
  const tuftCount = grassHeight === 'LONG' ? 3200 : grassHeight === 'SHORT' ? 1400 : 2200;
  const heightScale = grassHeight === 'LONG' ? 1.45 : grassHeight === 'SHORT' ? 0.65 : 1.0;
  const makeCrossTuftGeo = () => {
    const w = 0.16;
    const h = 0.24;
    const cos = Math.cos(Math.PI / 3);
    const sin = Math.sin(Math.PI / 3);
    const positions = new Float32Array([
      // Plane A
      -w, 0, 0,   w, 0, 0,   w, h, 0,
      -w, 0, 0,   w, h, 0,  -w, h, 0,
      // Plane B rotated 60° for full 3D volume from every camera angle
      -w * cos, 0, -w * sin,   w * cos, 0, w * sin,   w * cos, h, w * sin,
      -w * cos, 0, -w * sin,   w * cos, h, w * sin,  -w * cos, h, -w * sin,
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 1, 1,  0, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1,  0, 0, 1, 1, 0, 1,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  };
  const tuftGeo = makeCrossTuftGeo();
  const grassUniforms = {
    uTime: { value: 0 },
    uTint: { value: new THREE.Color(0x4a7f21) },
  };
  const tuftMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vInstTint;
      varying float vCamDist;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vInstTint = instanceColor;
        #else
          vInstTint = vec3(1.0);
        #endif
        vec3 pos = position;
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 2.4 + wp.x * 0.28 + wp.z * 0.19) * 0.052 * uv.y;
          pos.x += sway;
          pos.z += cos(uTime * 1.9 + wp.x * 0.17 - wp.z * 0.23) * 0.024 * uv.y;
          vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(pos, 1.0);
          vCamDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        #else
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vCamDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        #endif
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec3 vInstTint;
      varying float vCamDist;
      void main() {
        // Gentle distance culling fade so distant blades never shimmer
        float distFade = 1.0 - smoothstep(42.0, 76.0, vCamDist);
        if (distFade < 0.05) discard;
        float taper = 1.0 - smoothstep(0.0, 0.45, abs(vUv.x - 0.5)) * (0.42 + 0.58 * vUv.y);
        if (taper * distFade < 0.24) discard;
        vec3 baseTint = uTint * vInstTint;
        vec3 col = mix(baseTint * 0.50, baseTint * 1.28, vUv.y);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const grassTufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  grassTufts.frustumCulled = false;
  const _tuftCol = new THREE.Color();
  for (let i = 0; i < tuftCount; i++) {
    let gx = 0;
    let gz = 0;
    let onPlayable = false;
    const r = i / tuftCount;
    if (r < 0.28) {
      // Lush sideline touchlines & apron edges
      gx = (Math.random() - 0.5) * (FIELD.halfLength * 2 + 8);
      const side = Math.random() < 0.5 ? -1 : 1;
      gz = side * (FIELD.halfWidth + 0.15 + Math.random() * 3.6);
    } else if (r < 0.44) {
      // Lush goal-line & behind-goal aprons
      const side = Math.random() < 0.5 ? -1 : 1;
      gx = side * (FIELD.halfLength + 0.15 + Math.random() * 3.8);
      gz = (Math.random() - 0.5) * (FIELD.halfWidth * 2 + 4);
    } else if (r < 0.68) {
      // Penalty boxes & goalmouths (short crisp blades right under close-up replays!)
      onPlayable = true;
      const side = Math.random() < 0.5 ? -1 : 1;
      gx = side * (FIELD.halfLength - Math.random() * 17.5);
      gz = (Math.random() - 0.5) * 34;
    } else if (r < 0.80) {
      // Midfield circle & central corridor
      onPlayable = true;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * 13.5;
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad;
    } else {
      // Natural scattered patches across the playable pitch
      onPlayable = true;
      gx = (Math.random() - 0.5) * (FIELD.halfLength * 2 - 2);
      gz = (Math.random() - 0.5) * (FIELD.halfWidth * 2 - 2);
    }
    _p.set(gx, 0.0, gz);
    _e.set(0, Math.random() * Math.PI, 0);
    _q.setFromEuler(_e);
    const s = onPlayable ? 0.66 + Math.random() * 0.44 : 0.74 + Math.random() * 0.72;
    const hScale = (onPlayable ? 0.36 + Math.random() * 0.24 : 0.78 + Math.random() * 0.56) * heightScale;
    _sc.set(s, s * hScale, s);
    _m.compose(_p, _q, _sc);
    grassTufts.setMatrixAt(i, _m);
    // Subtle mowed-stripe & organic emerald/olive color variation
    const stripeBoost = Math.floor((gx + FIELD.halfLength) / 5.25) % 2 === 0 ? 1.07 : 0.91;
    const warmShift = 0.90 + Math.random() * 0.22;
    _tuftCol.setRGB(
      stripeBoost * warmShift,
      stripeBoost * (0.94 + Math.random() * 0.16),
      stripeBoost * (0.86 + Math.random() * 0.16),
    );
    grassTufts.setColorAt(i, _tuftCol);
  }
  grassTufts.instanceMatrix.needsUpdate = true;
  if (grassTufts.instanceColor) grassTufts.instanceColor.needsUpdate = true;
  grassTufts.computeBoundingSphere();
  group.add(grassTufts);
  disposables.push(tuftGeo, tuftMat);

  // 7. Animated Scrolling LED Perimeter Advertising Boards (CLASSIC & MEGA; TRAINING uses club-colored tarps)
  const adOffX = FIELD.halfLength + 5.2;
  const adOffZ = FIELD.halfWidth + 4.5;
  const adH = 1.15;
  let adTex: THREE.CanvasTexture | null = null;
  let adMat: THREE.MeshStandardMaterial | null = null;
  if (style !== 'TRAINING') {
    adTex = createAdBoardTexture();
    adMat = new THREE.MeshStandardMaterial({
      map: adTex,
      emissive: 0xffffff,
      emissiveMap: adTex,
      emissiveIntensity: 0.34,
      roughness: 0.45,
      metalness: 0.15,
    });

    const sideAdGeo = new THREE.BoxGeometry(adOffX * 2, adH, 0.38);
    const northAd = new THREE.Mesh(sideAdGeo, adMat);
    northAd.position.set(0, adH / 2, -adOffZ);
    group.add(northAd);

    const endAdGeo = new THREE.BoxGeometry(0.38, adH, adOffZ * 2);
    const westAd = new THREE.Mesh(endAdGeo, adMat);
    westAd.position.set(-adOffX, adH / 2, 0);
    const eastAd = new THREE.Mesh(endAdGeo, adMat);
    eastAd.position.set(adOffX, adH / 2, 0);
    group.add(westAd, eastAd);

    const southCurbGeo = new THREE.BoxGeometry(adOffX * 2, 0.32, 0.32);
    const southCurb = new THREE.Mesh(southCurbGeo, adMat);
    southCurb.position.set(0, 0.16, adOffZ);
    group.add(southCurb);
    disposables.push(adTex, adMat, sideAdGeo, endAdGeo, southCurbGeo);
  }

  // 8. Sculpted Curved Acrylic Dugouts + Illuminated Player Tunnel + Organic Press Photographers & Pro TV Cameras
  const benchFrameMat = new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.28, metalness: 0.86 });
  const benchTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.88 });
  const benchBaseMat = new THREE.MeshStandardMaterial({ color: 0x16202a, roughness: 0.72, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd4ecff,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Curved aerodynamic acrylic canopy shell extruded across the 8.8m dugout width
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-1.05, 0.0);
  canopyShape.lineTo(-1.05, 1.38);
  canopyShape.quadraticCurveTo(-0.96, 2.18, 0.22, 2.24);
  canopyShape.lineTo(0.92, 2.08);
  canopyShape.lineTo(0.90, 2.0);
  canopyShape.lineTo(0.22, 2.14);
  canopyShape.quadraticCurveTo(-0.88, 2.08, -0.96, 1.38);
  canopyShape.lineTo(-0.96, 0.0);
  canopyShape.closePath();
  const curvedCanopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 8.8,
    bevelEnabled: false,
    curveSegments: 10,
  });
  curvedCanopyGeo.translate(0, 0, -4.4);
  // Rotate -90° around Y so the solid vertical back wall sits at -Z (behind seats) and the curved hood faces +Z (pitch)!
  curvedCanopyGeo.rotateY(-Math.PI / 2);

  // Sleek curved metallic end-rib arch framing the dugout
  const ribShape = new THREE.Shape();
  ribShape.moveTo(-1.08, 0.0);
  ribShape.lineTo(-1.08, 1.38);
  ribShape.quadraticCurveTo(-0.98, 2.22, 0.24, 2.28);
  ribShape.lineTo(0.95, 2.11);
  ribShape.lineTo(0.91, 1.97);
  ribShape.lineTo(0.22, 2.13);
  ribShape.quadraticCurveTo(-0.86, 2.07, -0.94, 1.38);
  ribShape.lineTo(-0.94, 0.0);
  ribShape.closePath();
  const canopyRibGeo = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 10,
  });
  canopyRibGeo.translate(0, 0, -0.05);
  canopyRibGeo.rotateY(-Math.PI / 2);

  // Contoured racing-style bucket seat (cushion + angled backrest + headrest + bolsters)
  const seatBaseGeo = new THREE.BoxGeometry(0.56, 0.12, 0.50);
  const seatBackGeo = new THREE.BoxGeometry(0.52, 0.68, 0.11);
  seatBackGeo.rotateX(-0.14);
  seatBackGeo.translate(0, 0.36, -0.22);
  const seatHeadGeo = new THREE.BoxGeometry(0.32, 0.20, 0.11);
  seatHeadGeo.translate(0, 0.78, -0.27);
  const seatBolsterGeo = new THREE.BoxGeometry(0.08, 0.52, 0.18);
  const plinthGeo = new THREE.BoxGeometry(8.9, 0.16, 1.85);
  disposables.push(
    benchFrameMat,
    benchTrimMat,
    benchBaseMat,
    glassMat,
    curvedCanopyGeo,
    canopyRibGeo,
    seatBaseGeo,
    seatBackGeo,
    seatHeadGeo,
    seatBolsterGeo,
    plinthGeo
  );

  const dugoutSeatMats: THREE.MeshStandardMaterial[] = [];
  const buildDugout = (xCenter: number, seatColor: number) => {
    const dg = new THREE.Group();
    dg.position.set(xCenter, 0, -FIELD.halfWidth - 2.35);

    const plinth = new THREE.Mesh(plinthGeo, benchBaseMat);
    plinth.position.set(0, 0.08, -0.18);
    dg.add(plinth);

    const canopy = new THREE.Mesh(curvedCanopyGeo, glassMat);
    canopy.position.set(0, 0.1, 0);
    dg.add(canopy);

    [-4.36, -1.45, 1.45, 4.36].forEach((fx) => {
      const rib = new THREE.Mesh(canopyRibGeo, benchFrameMat);
      rib.position.set(fx, 0.1, 0);
      dg.add(rib);
    });

    const seatMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.42, metalness: 0.12 });
    dugoutSeatMats.push(seatMat);
    for (let i = -3; i <= 3; i++) {
      const seat = new THREE.Group();
      seat.position.set(i * 1.08, 0.42, -0.35);
      const cushion = new THREE.Mesh(seatBaseGeo, seatMat);
      const back = new THREE.Mesh(seatBackGeo, seatMat);
      const head = new THREE.Mesh(seatHeadGeo, benchBaseMat);
      const bL = new THREE.Mesh(seatBolsterGeo, seatMat);
      bL.position.set(-0.25, 0.28, -0.14);
      const bR = new THREE.Mesh(seatBolsterGeo, seatMat);
      bR.position.set(0.25, 0.28, -0.14);
      seat.add(cushion, back, head, bL, bR);
      dg.add(seat);
    }
    group.add(dg);
    disposables.push(seatMat);
  };
  buildDugout(-11.5, 0xf5b700);
  buildDugout(11.5, 0xc81e2b);

  // Illuminated Architectural Player Tunnel with stepped ramp, glowing LED arch & crest carpet
  if (style !== 'TRAINING') {
    const tunnelDarkMat = new THREE.MeshStandardMaterial({ color: 0x091018, roughness: 0.94 });
    const tunnelShellMat = new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.34, metalness: 0.62 });
    const tunnelTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.82 });
    const tunnelLedMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffe4a8,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const carpetMat = new THREE.MeshStandardMaterial({ color: 0x991b22, roughness: 0.88 });
    const carpetEdgeMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.65 });

    const tg = new THREE.Group();
    tg.position.set(0, 0, -adOffZ - 1.7);

    // Side structural portal walls & recessed interior backing
    const sideWallGeo = new THREE.BoxGeometry(0.85, 3.55, 3.2);
    const backWallGeo = new THREE.BoxGeometry(6.4, 3.3, 0.35);
    const archHeaderGeo = new THREE.BoxGeometry(8.3, 0.72, 3.5);
    const ledStripGeo = new THREE.BoxGeometry(6.3, 0.14, 0.18);
    const ledSideGeo = new THREE.BoxGeometry(0.14, 3.0, 0.18);
    const stepGeo = new THREE.BoxGeometry(4.4, 0.16, 0.62);

    const wL = new THREE.Mesh(sideWallGeo, tunnelShellMat);
    wL.position.set(-3.55, 1.78, 0);
    const wR = new THREE.Mesh(sideWallGeo, tunnelShellMat);
    wR.position.set(3.55, 1.78, 0);
    const back = new THREE.Mesh(backWallGeo, tunnelDarkMat);
    back.position.set(0, 1.65, -1.35);
    const header = new THREE.Mesh(archHeaderGeo, tunnelTrimMat);
    header.position.set(0, 3.68, 0.08);
    const ledTop = new THREE.Mesh(ledStripGeo, tunnelLedMat);
    ledTop.position.set(0, 3.24, 1.48);
    const ledL = new THREE.Mesh(ledSideGeo, tunnelLedMat);
    ledL.position.set(-3.08, 1.68, 1.48);
    const ledR = new THREE.Mesh(ledSideGeo, tunnelLedMat);
    ledR.position.set(3.08, 1.68, 1.48);
    const roofBay1 = new THREE.Mesh(ledStripGeo, tunnelLedMat);
    roofBay1.position.set(0, 3.22, 0.35);
    const roofBay2 = new THREE.Mesh(ledStripGeo, tunnelLedMat);
    roofBay2.position.set(0, 3.22, -0.65);

    tg.add(wL, wR, back, header, ledTop, ledL, ledR, roofBay1, roofBay2);
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(stepGeo, tunnelShellMat);
      step.position.set(0, 0.08 + s * 0.14, 0.4 - s * 0.56);
      tg.add(step);
    }
    group.add(tg);

    const carpetGeo = new THREE.PlaneGeometry(3.8, 4.8);
    const carpet = new THREE.Mesh(carpetGeo, carpetMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.025, -FIELD.halfWidth - 2.35);
    const trimGeo = new THREE.PlaneGeometry(0.16, 4.8);
    const trimL = new THREE.Mesh(trimGeo, carpetEdgeMat);
    trimL.rotation.x = -Math.PI / 2;
    trimL.position.set(-1.92, 0.028, -FIELD.halfWidth - 2.35);
    const trimR = new THREE.Mesh(trimGeo, carpetEdgeMat);
    trimR.rotation.x = -Math.PI / 2;
    trimR.position.set(1.92, 0.028, -FIELD.halfWidth - 2.35);
    group.add(carpet, trimL, trimR);

    disposables.push(
      tunnelDarkMat,
      tunnelShellMat,
      tunnelTrimMat,
      tunnelLedMat,
      carpetMat,
      carpetEdgeMat,
      sideWallGeo,
      backWallGeo,
      archHeaderGeo,
      ledStripGeo,
      ledSideGeo,
      stepGeo,
      carpetGeo,
      trimGeo
    );
  }

  // Behind-goal Broadcast TV Cameras (splayed tripod + fluid head + matte-box + tally LED) & Organic Press Photographers
  const camBodyGeo = new THREE.BoxGeometry(0.42, 0.36, 0.78);
  const camLegGeo = new THREE.CylinderGeometry(0.025, 0.032, 1.48, 6);
  const camHeadGeo = new THREE.BoxGeometry(0.28, 0.18, 0.32);
  const camLensGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.38, 12);
  camLensGeo.rotateX(Math.PI / 2);
  const matteBoxGeo = new THREE.BoxGeometry(0.32, 0.24, 0.14);
  const tallyGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const camMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.32, metalness: 0.76 });
  const lensGlassMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.08, metalness: 0.85 });
  const tallyMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const pyroBoxGeo = new THREE.BoxGeometry(0.65, 0.42, 0.65);
  const pyroGlowMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.4, metalness: 0.8 });

  // Composite organic crouching press photographer silhouette (zero boxy block torso!)
  const photogStoolGeo = new THREE.CylinderGeometry(0.18, 0.21, 0.44, 10);
  const photogTorsoGeo = new THREE.CapsuleGeometry(0.17, 0.28, 6, 10);
  const photogArmGeo = new THREE.CapsuleGeometry(0.055, 0.24, 5, 8);
  photogArmGeo.rotateX(Math.PI * 0.42);
  const photogLegGeo = new THREE.CapsuleGeometry(0.075, 0.26, 5, 8);
  photogLegGeo.rotateX(Math.PI * 0.25);
  const photogHeadGeo = new THREE.SphereGeometry(0.125, 12, 10);
  const capBrimGeo = new THREE.CylinderGeometry(0.128, 0.128, 0.03, 12, 1, false, -Math.PI * 0.5, Math.PI);
  const monopodGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6);
  const photogBibMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
  const photogPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });
  const photogSkinMat = new THREE.MeshStandardMaterial({ color: 0xd9a075, roughness: 0.58 });
  const photogCapMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });

  [
    [-FIELD.halfLength - 3.0, -7.8, Math.PI / 2],
    [-FIELD.halfLength - 3.0, 7.8, Math.PI / 2],
    [FIELD.halfLength + 3.0, -7.8, -Math.PI / 2],
    [FIELD.halfLength + 3.0, 7.8, -Math.PI / 2],
  ].forEach(([cx, cz, rotY]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = rotY;
    for (let l = 0; l < 3; l++) {
      const ang = (l / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(camLegGeo, camMat);
      leg.position.set(Math.sin(ang) * 0.24, 0.68, Math.cos(ang) * 0.24);
      leg.rotation.z = -Math.sin(ang) * 0.28;
      leg.rotation.x = Math.cos(ang) * 0.28;
      cg.add(leg);
    }
    const fHead = new THREE.Mesh(camHeadGeo, camMat);
    fHead.position.y = 1.32;
    const body = new THREE.Mesh(camBodyGeo, camMat);
    body.position.y = 1.54;
    const lens = new THREE.Mesh(camLensGeo, lensGlassMat);
    lens.position.set(0, 1.54, 0.52);
    const matte = new THREE.Mesh(matteBoxGeo, camMat);
    matte.position.set(0, 1.54, 0.72);
    const tally = new THREE.Mesh(tallyGeo, tallyMat);
    tally.position.set(0, 1.74, 0.28);
    cg.add(fHead, body, lens, matte, tally);
    group.add(cg);

    // Organic crouching press photographer beside the tripod in neon orange press vest
    if (style !== 'TRAINING') {
      const pg = new THREE.Group();
      pg.position.set(cx, 0, cz > 0 ? cz + 1.25 : cz - 1.25);
      pg.rotation.y = rotY;
      const stool = new THREE.Mesh(photogStoolGeo, camMat);
      stool.position.y = 0.22;
      const legL = new THREE.Mesh(photogLegGeo, photogPantsMat);
      legL.position.set(-0.11, 0.34, 0.14);
      const legR = new THREE.Mesh(photogLegGeo, photogPantsMat);
      legR.position.set(0.11, 0.34, 0.14);
      const torso = new THREE.Mesh(photogTorsoGeo, photogBibMat);
      torso.position.set(0, 0.72, 0.04);
      torso.rotation.x = 0.18;
      const armL = new THREE.Mesh(photogArmGeo, photogSkinMat);
      armL.position.set(-0.18, 0.84, 0.22);
      const armR = new THREE.Mesh(photogArmGeo, photogSkinMat);
      armR.position.set(0.18, 0.84, 0.22);
      const head = new THREE.Mesh(photogHeadGeo, photogSkinMat);
      head.position.set(0, 1.06, 0.10);
      const cap = new THREE.Mesh(photogHeadGeo, photogCapMat);
      cap.scale.set(1.04, 0.65, 1.06);
      cap.position.set(0, 1.11, 0.09);
      const brim = new THREE.Mesh(capBrimGeo, photogCapMat);
      brim.position.set(0, 1.11, 0.16);
      const tele = new THREE.Mesh(camLensGeo, camMat);
      tele.scale.set(0.75, 0.75, 1.15);
      tele.position.set(0, 0.92, 0.42);
      const mono = new THREE.Mesh(monopodGeo, camMat);
      mono.position.set(0, 0.46, 0.48);
      pg.add(stool, legL, legR, torso, armL, armR, head, cap, brim, tele, mono);
      group.add(pg);
    }

    const pyro = new THREE.Mesh(pyroBoxGeo, pyroGlowMat);
    pyro.position.set(cx > 0 ? cx - 0.9 : cx + 0.9, 0.21, cz > 0 ? cz - 1.2 : cz + 1.2);
    group.add(pyro);
  });
  disposables.push(
    camBodyGeo,
    camLegGeo,
    camHeadGeo,
    camLensGeo,
    matteBoxGeo,
    tallyGeo,
    camMat,
    lensGlassMat,
    tallyMat,
    pyroBoxGeo,
    pyroGlowMat,
    photogStoolGeo,
    photogTorsoGeo,
    photogArmGeo,
    photogLegGeo,
    photogHeadGeo,
    capBrimGeo,
    monopodGeo,
    photogBibMat,
    photogPantsMat,
    photogSkinMat,
    photogCapMat
  );

  // Corner Pyro & Stadium Haze Puff Sprites (billow upward during goals & night atmosphere)
  const smokeTex = createSmokePuffTexture();
  const standSeatTex = createStandSeatTexture(maxAnisotropy);
  disposables.push(smokeTex, standSeatTex);

  const pyroSmokeCount = 24;
  const pyroSmokeData: Array<{ baseX: number; baseZ: number; phase: number; speed: number; scale: number }> = [];
  const pyroSmokeMat = new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const pyroSmokeSprites: THREE.Sprite[] = [];
  if (style !== 'TRAINING') {
    const cornerCannons: Array<[number, number]> = [
      [-FIELD.halfLength - 2.1, -6.6],
      [-FIELD.halfLength - 2.1, 6.6],
      [FIELD.halfLength + 2.1, -6.6],
      [FIELD.halfLength + 2.1, 6.6],
    ];
    for (let i = 0; i < pyroSmokeCount; i++) {
      const [bx, bz] = cornerCannons[i % cornerCannons.length];
      const sp = new THREE.Sprite(pyroSmokeMat);
      sp.position.set(bx, 0.8, bz);
      const sc = 2.6 + (i % 5) * 0.7;
      sp.scale.set(sc, sc, 1);
      group.add(sp);
      pyroSmokeSprites.push(sp);
      pyroSmokeData.push({
        baseX: bx + ((i % 3) - 1) * 0.9,
        baseZ: bz + (((i >> 1) % 3) - 1) * 0.9,
        phase: (i / pyroSmokeCount) * Math.PI * 2,
        speed: 0.65 + (i % 4) * 0.22,
        scale: sc,
      });
    }
  }
  disposables.push(pyroSmokeMat);

  // 9. Multi-Tier Enclosed Grandstands + Curved Corner Bowls + Space-Frame Roof (CLASSIC only)
  let ledRibbonMat: THREE.MeshStandardMaterial | null = null;
  let roofLedMat: THREE.MeshStandardMaterial | null = null;
  let trussMat: THREE.MeshStandardMaterial | null = null;

  // Shared live scoreboard canvas & texture (used by jumbotrons in CLASSIC/MEGA and scoreboard in TRAINING)
  const jumboCanvas = document.createElement('canvas');
  jumboCanvas.width = 512;
  jumboCanvas.height = 192;
  const jCtx = jumboCanvas.getContext('2d')!;
  const jumboTex = new THREE.CanvasTexture(jumboCanvas);
  jumboTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(jumboTex);

  if (isClassic) {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.85, metalness: 0.1 });
    const classicSeatTex = standSeatTex.clone();
    classicSeatTex.needsUpdate = true;
    classicSeatTex.repeat.set(9, 1);
    const seatNavyMat = new THREE.MeshStandardMaterial({
      color: 0x2662a6,
      map: classicSeatTex,
      roughness: 0.68,
      metalness: 0.06,
    });
    const seatGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe6b832,
      map: classicSeatTex,
      roughness: 0.56,
      metalness: 0.1,
    });
    const roofShellMat = new THREE.MeshStandardMaterial({ color: 0x263446, roughness: 0.32, metalness: 0.72 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.78 });
    const vomitoryMat = new THREE.MeshStandardMaterial({
      color: 0x09111b,
      emissive: 0xfff0c8,
      emissiveIntensity: 0.14,
      roughness: 0.9,
    });
    trussMat = new THREE.MeshStandardMaterial({ color: 0x677a90, roughness: 0.28, metalness: 0.88 });
    ledRibbonMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.52,
      roughness: 0.32,
    });
    roofLedMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe8b0,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    disposables.push(
      classicSeatTex,
      concreteMat,
      seatNavyMat,
      seatGoldMat,
      roofShellMat,
      railMat,
      vomitoryMat,
      trussMat,
      ledRibbonMat,
      roofLedMat
    );

    const buildGrandstand = (length: number, x: number, z: number, rotY: number) => {
      const sg = new THREE.Group();
      sg.position.set(x, 0, z);
      sg.rotation.y = rotY;

      // Front stadium wall & safety rail separating pitch apron from lower bowl
      const frontWallGeo = new THREE.BoxGeometry(length, 1.15, 0.45);
      const frontWall = new THREE.Mesh(frontWallGeo, concreteMat);
      frontWall.position.set(0, 0.58, 0.9);
      const frontRailGeo = new THREE.BoxGeometry(length, 0.1, 0.08);
      const frontRail = new THREE.Mesh(frontRailGeo, railMat);
      frontRail.position.set(0, 1.38, 0.9);
      sg.add(frontWall, frontRail);
      disposables.push(frontWallGeo, frontRailGeo);

      // Lower bowl (5 tiers with real seat/stair texture)
      for (let t = 0; t < 5; t++) {
        const geo = new THREE.BoxGeometry(length, 1.08, 1.68);
        const m = new THREE.Mesh(geo, t === 2 ? seatGoldMat : seatNavyMat);
        m.position.set(0, 1.2 + t * 1.08, -t * 1.68);
        m.receiveShadow = true;
        sg.add(m);
        disposables.push(geo);
      }

      // Illuminated LED Ribbon Fascia Board + upper safety rail
      const ribbonGeo = new THREE.BoxGeometry(length, 0.78, 0.48);
      const ribbon = new THREE.Mesh(ribbonGeo, ledRibbonMat!);
      ribbon.position.set(0, 6.95, -8.4);
      const upperRail = new THREE.Mesh(frontRailGeo, railMat);
      upperRail.position.set(0, 7.62, -8.35);
      sg.add(ribbon, upperRail);
      disposables.push(ribbonGeo);

      // Upper bowl (6 tiers)
      for (let t = 0; t < 6; t++) {
        const geo = new THREE.BoxGeometry(length, 1.22, 1.76);
        const m = new THREE.Mesh(geo, t === 3 ? seatGoldMat : seatNavyMat);
        m.position.set(0, 8.0 + t * 1.22, -9.1 - t * 1.76);
        m.receiveShadow = true;
        sg.add(m);
        disposables.push(geo);
      }

      // Concourse Vomitory Entry Portals along lower & upper tiers
      const vomCount = Math.max(2, Math.round(length / 28));
      const vomGeo = new THREE.BoxGeometry(3.2, 2.2, 1.4);
      for (let v = 0; v < vomCount; v++) {
        const vx = -length * 0.36 + (length * 0.72 * v) / Math.max(1, vomCount - 1);
        const vLower = new THREE.Mesh(vomGeo, vomitoryMat);
        vLower.position.set(vx, 3.2, -3.4);
        const vUpper = new THREE.Mesh(vomGeo, vomitoryMat);
        vUpper.position.set(vx, 10.6, -12.6);
        sg.add(vLower, vUpper);
      }
      disposables.push(vomGeo);

      // Back structural wall
      const wallGeo = new THREE.BoxGeometry(length, 19.5, 1.4);
      const wall = new THREE.Mesh(wallGeo, concreteMat);
      wall.position.set(0, 9.75, -20.4);
      sg.add(wall);
      disposables.push(wallGeo);

      // Cantilever metallic roof overhanging pitch
      const roofGeo = new THREE.BoxGeometry(length + 4, 0.65, 25.5);
      const roof = new THREE.Mesh(roofGeo, roofShellMat);
      roof.position.set(0, 20.0, -8.2);
      roof.rotation.x = 0.088;
      sg.add(roof);
      disposables.push(roofGeo);

      // Bright under-roof LED floodlight strip
      const underLedGeo = new THREE.BoxGeometry(length - 2, 0.28, 0.9);
      const underLed = new THREE.Mesh(underLedGeo, roofLedMat!);
      underLed.position.set(0, 18.75, 3.2);
      sg.add(underLed);
      disposables.push(underLedGeo);

      // Steel space-frame truss ribs along roof
      const ribCount = Math.max(4, Math.round(length / 14));
      const ribGeo = new THREE.BoxGeometry(0.68, 1.48, 25.8);
      for (let i = 0; i <= ribCount; i++) {
        const rx = -length / 2 + (length * i) / ribCount;
        const rib = new THREE.Mesh(ribGeo, trussMat!);
        rib.position.set(rx, 20.85, -8.2);
        rib.rotation.x = 0.088;
        sg.add(rib);
      }
      disposables.push(ribGeo);

      group.add(sg);
    };

    buildGrandstand(adOffX * 2 + 2, 0, -adOffZ - 3.3, 0);          // North
    buildGrandstand(adOffZ * 2 + 2, -adOffX - 3.3, 0, Math.PI / 2); // West
    buildGrandstand(adOffZ * 2 + 2, adOffX + 3.3, 0, -Math.PI / 2); // East

    // Low South Terrace Stand (z = +59m, 4 low tiers ~4.6m tall — safely below broadcast cameras while enclosing reverse-angle celebrations!)
    const southLength = adOffX * 2 + 4;
    const southStand = new THREE.Group();
    southStand.position.set(0, 0, 59.5);
    southStand.rotation.y = Math.PI;
    for (let t = 0; t < 4; t++) {
      const sGeo = new THREE.BoxGeometry(southLength, 1.05, 1.65);
      const sm = new THREE.Mesh(sGeo, t === 2 ? seatGoldMat : seatNavyMat);
      sm.position.set(0, 0.9 + t * 1.02, -t * 1.65);
      sm.receiveShadow = true;
      southStand.add(sm);
      disposables.push(sGeo);
    }
    const southBackGeo = new THREE.BoxGeometry(southLength, 5.1, 1.1);
    const southBack = new THREE.Mesh(southBackGeo, concreteMat);
    southBack.position.set(0, 2.55, -6.4);
    const southRailGeo = new THREE.BoxGeometry(southLength, 0.12, 0.12);
    const southRail = new THREE.Mesh(southRailGeo, railMat);
    southRail.position.set(0, 5.2, -5.9);
    southStand.add(southBack, southRail);
    group.add(southStand);
    disposables.push(southBackGeo, southRailGeo);

    // Smooth curved continuous corner bowl quadrants connecting North/West & North/East stands seamlessly!
    const buildCornerBowl = (cx: number, cz: number, rotY: number) => {
      const cg = new THREE.Group();
      cg.position.set(cx, 0, cz);
      cg.rotation.y = rotY;
      for (let t = 0; t < 12; t++) {
        const rOut = 5.4 + t * 1.48;
        const tierGeo = new THREE.CylinderGeometry(rOut, rOut, 1.38 + t * 0.08, 22, 1, false, 0, Math.PI / 2);
        const tierMat =
          t === 5
            ? ledRibbonMat!
            : t === 3 || t === 8
              ? seatGoldMat
              : t === 11
                ? concreteMat
                : seatNavyMat;
        const tier = new THREE.Mesh(tierGeo, tierMat);
        tier.position.set(0, 1.15 + t * 1.28, 0);
        cg.add(tier);
        disposables.push(tierGeo);
      }
      const cRoofGeo = new THREE.CylinderGeometry(24.6, 24.6, 0.68, 22, 1, false, 0, Math.PI / 2);
      const cRoof = new THREE.Mesh(cRoofGeo, roofShellMat);
      cRoof.position.set(0, 19.8, 0);
      const cRimGeo = new THREE.CylinderGeometry(25.1, 24.7, 0.32, 22, 1, true, 0, Math.PI / 2);
      const cRim = new THREE.Mesh(cRimGeo, trussMat!);
      cRim.position.set(0, 20.1, 0);
      cg.add(cRoof, cRim);
      disposables.push(cRoofGeo, cRimGeo);
      group.add(cg);
    };
    buildCornerBowl(-adOffX - 3.0, -adOffZ - 3.0, Math.PI);
    buildCornerBowl(adOffX + 3.0, -adOffZ - 3.0, Math.PI / 2);

    // 10. Dual Live 3D Jumbotrons (North-West & North-East corners angled to broadcast camera!)
    const jumboFrameGeo = new THREE.BoxGeometry(17.2, 6.9, 1.15);
    const jumboScreenGeo = new THREE.PlaneGeometry(16.0, 5.9);
    const jumboScreenMat = new THREE.MeshBasicMaterial({ map: jumboTex });

    const placeJumbotron = (x: number, y: number, z: number, rotY: number) => {
      const jg = new THREE.Group();
      jg.position.set(x, y, z);
      jg.rotation.y = rotY;
      const jFrame = new THREE.Mesh(jumboFrameGeo, roofShellMat);
      const jScreen = new THREE.Mesh(jumboScreenGeo, jumboScreenMat);
      jScreen.position.z = 0.62;
      jg.add(jFrame, jScreen);
      group.add(jg);
    };
    placeJumbotron(-adOffX - 10.5, 23.8, -adOffZ - 12.5, Math.PI * 0.24);
    placeJumbotron(adOffX + 10.5, 23.8, -adOffZ - 12.5, -Math.PI * 0.24);
    disposables.push(jumboFrameGeo, jumboScreenGeo, jumboScreenMat);
  }

  const updateJumbotron = (
    homeShort: string,
    awayShort: string,
    homeColor: string,
    awayColor: string,
    homeScore: number,
    awayScore: number,
    clockText: string,
    isGoal = false
  ) => {
    const grad = jCtx.createLinearGradient(0, 0, 512, 192);
    if (isGoal) {
      grad.addColorStop(0, '#593b00');
      grad.addColorStop(0.5, '#f5b700');
      grad.addColorStop(1, '#593b00');
      jCtx.fillStyle = grad;
      jCtx.fillRect(0, 0, 512, 192);
      jCtx.fillStyle = '#07131C';
      jCtx.font = '800 98px "Barlow Condensed", Impact, sans-serif';
      jCtx.textAlign = 'center';
      jCtx.textBaseline = 'middle';
      jCtx.fillText('GOOOL!', 256, 98);
    } else {
      grad.addColorStop(0, '#07121b');
      grad.addColorStop(1, '#0e2438');
      jCtx.fillStyle = grad;
      jCtx.fillRect(0, 0, 512, 192);
      jCtx.strokeStyle = '#F5B700';
      jCtx.lineWidth = 6;
      jCtx.strokeRect(6, 6, 500, 180);

      // Team color bars
      jCtx.fillStyle = homeColor;
      jCtx.fillRect(14, 14, 12, 164);
      jCtx.fillStyle = awayColor;
      jCtx.fillRect(486, 14, 12, 164);

      jCtx.fillStyle = '#FFFFFF';
      jCtx.font = '800 52px "Barlow Condensed", Impact, sans-serif';
      jCtx.textAlign = 'left';
      jCtx.textBaseline = 'middle';
      jCtx.fillText(homeShort, 42, 82);
      jCtx.textAlign = 'right';
      jCtx.fillText(awayShort, 470, 82);

      jCtx.fillStyle = '#F5B700';
      jCtx.font = '800 84px "Barlow Condensed", Impact, sans-serif';
      jCtx.textAlign = 'center';
      jCtx.fillText(`${homeScore} - ${awayScore}`, 256, 86);

      jCtx.fillStyle = '#cbd5e1';
      jCtx.font = '700 32px "Barlow Condensed", Impact, sans-serif';
      jCtx.fillText(clockText, 256, 150);
    }
    jumboTex.needsUpdate = true;
  };
  updateJumbotron('AUV', 'ATI', '#F5C400', '#C81E2B', 0, 0, '1:30');

  // 11. Shared GPU Humanoid Crowd & Flag Assets (exact 1.84m human model shared with players & extracampo staff!)
  const crowdShaderUniforms = {
    uCrowdTime: { value: 0 },
    uExcitement: { value: 0 },
  };
  const specJerseyTex = createCrowdJerseyTexture();
  disposables.push(specJerseyTex);

  const {
    bodyGeo: specBodyGeo,
    lowerGeo: specLowerGeo,
    headGeo: specHeadGeo,
    armsGeo: specArmsGeo,
  } = createCrowdHumanParts();
  disposables.push(specBodyGeo, specLowerGeo, specHeadGeo, specArmsGeo);

  const attachCrowdShader = (
    mat: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial,
    mode: 'BODY' | 'LOWER' | 'HEAD' | 'ARMS'
  ) => {
    const usesSec = mode === 'HEAD' || mode === 'ARMS';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = crowdShaderUniforms.uCrowdTime;
      shader.uniforms.uExcitement = crowdShaderUniforms.uExcitement;

      let header =
        `attribute vec3 aCrowdAnim;\nattribute float aPartTag;\nuniform float uCrowdTime;\nuniform float uExcitement;\n` +
        (usesSec ? `attribute vec3 aSecColor;\n` : '');

      let colorOverride = `#include <color_vertex>\n`;
      if (mode === 'BODY') {
        colorOverride += `
          if (aPartTag > 0.5) {
            float luma = dot(vColor.rgb, vec3(0.299, 0.587, 0.114));
            vColor.rgb = mix(vColor.rgb, luma > 0.72 ? vec3(0.09, 0.12, 0.19) : vec3(0.96), 0.55);
          }
        `;
      } else if (mode === 'LOWER') {
        colorOverride += `
          if (aPartTag > 1.5) { vColor.rgb = mix(vColor.rgb * 0.38, vec3(0.08, 0.10, 0.14), 0.76); }
          else if (aPartTag > 0.5) { vColor.rgb = vec3(0.92, 0.94, 0.97); }
        `;
      } else if (mode === 'HEAD') {
        colorOverride += `
          if (aPartTag > 3.5) { vColor.rgb = vec3(0.45, 0.22, 0.20); }
          else if (aPartTag > 2.5) { vColor.rgb = vec3(0.93, 0.93, 0.90); }
          else if (aPartTag > 1.5) { vColor.rgb = vec3(0.06, 0.05, 0.05); }
          else if (aPartTag > 0.5) { vColor.rgb = aSecColor; }
        `;
      } else {
        colorOverride += `
          if (aPartTag > 1.5) {
            float luma = dot(vColor.rgb, vec3(0.299, 0.587, 0.114));
            vColor.rgb = mix(vColor.rgb, luma > 0.72 ? vec3(0.09, 0.12, 0.19) : vec3(0.96), 0.55);
          } else if (aPartTag > 0.5) {
            vColor.rgb = aSecColor * 1.04;
          }
        `;
      }

      const armBlock =
        mode === 'ARMS'
          ? `
          float sideSign = (position.x >= 0.0) ? 1.0 : -1.0;
          vec3 shPivot = vec3(sideSign * 0.228, 1.468, 0.0);
          vec3 relArm = transformed - shPivot;
          float cheerWave = max(0.0, sin(uCrowdTime * (4.4 + uExcitement * 7.6) + cPhase * 1.3));
          float idleRaise = step(0.76, cEnergy) * max(0.0, sin(uCrowdTime * 2.1 + cPhase)) * 0.56;
          float liftAngle = clamp(ola * 1.65 + cheerWave * (0.16 + uExcitement * 1.72) + idleRaise, 0.0, 2.38);
          float ca = cos(liftAngle);
          float sa = sin(liftAngle);
          float rotY = relArm.y * ca + relArm.z * sa;
          float rotZ = -relArm.y * sa + relArm.z * ca;
          relArm.y = rotY;
          relArm.z = rotZ;
          float clapWave = sin(uCrowdTime * (7.2 + uExcitement * 6.0) + cPhase) * (0.015 + uExcitement * 0.065) * sa;
          relArm.x += sideSign * (0.042 * sa - clapWave);
          transformed = shPivot + relArm;
          `
          : '';

      const swayExpr =
        mode === 'LOWER'
          ? '0.0'
          : `sway * smoothstep(0.85, 1.78, transformed.y)`;

      shader.vertexShader = (header + shader.vertexShader)
        .replace('#include <color_vertex>', colorOverride)
        .replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float cPhase = aCrowdAnim.x;
          float cArc = aCrowdAnim.y;
          float cEnergy = aCrowdAnim.z;
          float ola = pow(max(0.0, sin(uCrowdTime * 1.55 - cArc * 0.35)), 5.0);
          float hopFreq = 3.8 + uExcitement * 7.2;
          float hopAmp = (0.05 + uExcitement * 0.34) * cEnergy;
          float bounceY = max(0.0, sin(uCrowdTime * hopFreq + cPhase)) * hopAmp + ola * 0.30;
          float sway = sin(uCrowdTime * 2.8 + cPhase) * (0.022 + uExcitement * 0.042);
          ${armBlock}
          transformed.y += bounceY;
          transformed.x += ${swayExpr};
          `
        );
    };
  };

  const supFlagTex = createSupporterFlagTexture();
  const flashTex = createFlashSparkTexture();
  disposables.push(supFlagTex, flashTex);

  const buildFlagShaderMat = (poleHeight: number, isCloth: boolean) => {
    const mat = new THREE.MeshLambertMaterial({
      color: isCloth ? 0xffffff : 0xe2e8f0,
      map: isCloth ? supFlagTex : null,
      side: isCloth ? THREE.DoubleSide : THREE.FrontSide,
    });
    mat.customProgramCacheKey = () => `stadium_flag_lambert_${poleHeight}_${isCloth ? 1 : 0}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = crowdShaderUniforms.uCrowdTime;
      shader.uniforms.uExcitement = crowdShaderUniforms.uExcitement;
      shader.uniforms.uPoleH = { value: poleHeight };
      shader.vertexShader =
        `attribute float aFlagPhase;\nuniform float uCrowdTime;\nuniform float uExcitement;\nuniform float uPoleH;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float fSpd = 2.6 + uExcitement * 2.4;
          float hNorm = clamp(transformed.y / uPoleH, 0.0, 1.0);
          float poleTilt = sin(uCrowdTime * fSpd + aFlagPhase) * (0.22 + uExcitement * 0.16);
          float poleFwd = cos(uCrowdTime * (fSpd * 0.72) + aFlagPhase * 1.4) * (0.14 + uExcitement * 0.12);
          transformed.x += poleTilt * hNorm * 1.4;
          transformed.z += poleFwd * hNorm * 1.2;
          ${
            isCloth
              ? `
          float clothWave = sin(uCrowdTime * (7.8 + uExcitement * 4.5) - uv.x * 6.8 + aFlagPhase) * uv.x * (0.42 + uExcitement * 0.25);
          float clothWhip = cos(uCrowdTime * 5.4 - uv.x * 5.0 + aFlagPhase) * uv.x * 0.18;
          transformed.z += clothWave;
          transformed.y += clothWhip;
          `
              : ''
          }
          `
        );
    };
    return mat;
  };

  // Shared floodlight flare & volumetric beam materials
  const beamMat = createVolumetricBeamMaterial();
  const flareTex = createFloodlightFlareTexture();
  const flareMat = new THREE.SpriteMaterial({
    map: flareTex,
    color: 0xffeec2,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(beamMat, flareTex, flareMat);

  // Classic stadium crowd / waving flags / flash sparks / floodlight masts
  let crowdMesh: THREE.InstancedMesh | null = null;
  let crowdLowerMesh: THREE.InstancedMesh | null = null;
  let crowdHeadMesh: THREE.InstancedMesh | null = null;
  let crowdArmsMesh: THREE.InstancedMesh | null = null;
  let classicCrowdTotal = 0;
  let giantFlagMesh: THREE.InstancedMesh | null = null;
  let giantPoleMesh: THREE.InstancedMesh | null = null;
  let handFlagMesh: THREE.InstancedMesh | null = null;
  let handPoleMesh: THREE.InstancedMesh | null = null;
  let giantFlagCount = 0;
  let handFlagCount = 0;
  let flashMat: THREE.PointsMaterial | null = null;
  let bulbMat: THREE.MeshStandardMaterial | null = null;
  let classicSetTeamColors:
    | ((homePrimary: string, awayPrimary: string, homeSecondary?: string, awaySecondary?: string) => void)
    | null = null;

  if (isClassic) {
    interface CrowdSeed {
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      color: number;
      pantsColor: number;
      skinColor: number;
      hairColor: number;
      phase: number;
      sector: 'HOME' | 'AWAY';
    }
    const rawCrowdList: CrowdSeed[] = [];
    const pantsPalette = [0x1e3a5f, 0x1e293b, 0x111827, 0x334155, 0x3f4756, 0x172554];
    const skinTonePalette = [0xf0c29e, 0xd89d72, 0xb57548, 0x734224, 0xe8ba96, 0x8d5534];
    const hairTonePalette = [0x121114, 0x261a14, 0x4b2f1f, 0x6e4b30, 0x8c5a32, 0x9ca3af, 0x242730];

    const seedRow = (
      cnt: number,
      rotY: number,
      sectorFn: (x: number, z: number) => 'HOME' | 'AWAY',
      fn: (i: number) => [number, number, number]
    ) => {
      for (let i = 0; i < cnt; i++) {
        if (Math.random() < 0.06) continue;
        const [x, y, z] = fn(i);
        rawCrowdList.push({
          x,
          y,
          z,
          rotY,
          scale: 0.94 + Math.random() * 0.11,
          color: 0xffffff,
          pantsColor: pantsPalette[Math.floor(Math.random() * pantsPalette.length)],
          skinColor: skinTonePalette[Math.floor(Math.random() * skinTonePalette.length)],
          hairColor: hairTonePalette[Math.floor(Math.random() * hairTonePalette.length)],
          phase: Math.random() * Math.PI * 2,
          sector: sectorFn(x, z),
        });
      }
    };
    const sectorFromX = (x: number): 'HOME' | 'AWAY' => (x < 0 ? 'HOME' : 'AWAY');

    for (let t = 0; t < 5; t++) {
      seedRow(78, 0, sectorFromX, (i) => [-(adOffX - 2.5) + ((adOffX - 2.5) * 2 * i) / 77, 1.74 + t * 1.08, -adOffZ - 3.3 - t * 1.68]);
    }
    for (let t = 0; t < 6; t++) {
      seedRow(74, 0, sectorFromX, (i) => [-(adOffX - 2.5) + ((adOffX - 2.5) * 2 * i) / 73, 8.61 + t * 1.22, -adOffZ - 12.4 - t * 1.76]);
    }
    for (let t = 0; t < 5; t++) {
      seedRow(46, Math.PI / 2, () => 'HOME', (i) => [-adOffX - 3.3 - t * 1.68, 1.74 + t * 1.08, -(adOffZ - 2.5) + ((adOffZ - 2.5) * 2 * i) / 45]);
    }
    for (let t = 0; t < 5; t++) {
      seedRow(42, Math.PI / 2, () => 'HOME', (i) => [-adOffX - 12.4 - t * 1.76, 8.61 + t * 1.22, -(adOffZ - 3) + ((adOffZ - 3) * 2 * i) / 41]);
    }
    for (let t = 0; t < 5; t++) {
      seedRow(46, -Math.PI / 2, () => 'AWAY', (i) => [adOffX + 3.3 + t * 1.68, 1.74 + t * 1.08, -(adOffZ - 2.5) + ((adOffZ - 2.5) * 2 * i) / 45]);
    }
    for (let t = 0; t < 5; t++) {
      seedRow(42, -Math.PI / 2, () => 'AWAY', (i) => [adOffX + 12.4 + t * 1.76, 8.61 + t * 1.22, -(adOffZ - 3) + ((adOffZ - 3) * 2 * i) / 41]);
    }
    // Low South terrace fans (visible on goal celebrations, penalties & reverse angles)
    for (let t = 0; t < 4; t++) {
      seedRow(58, Math.PI, sectorFromX, (i) => [-(adOffX - 3.5) + ((adOffX - 3.5) * 2 * i) / 57, 1.42 + t * 1.02, 59.5 + t * 1.65]);
    }

    // Balance 50/50 HOME & AWAY and interleave deterministically across stands so every quality tier keeps 50/50 split!
    const homeCrowd = rawCrowdList.filter((c) => c.sector === 'HOME');
    const awayCrowd = rawCrowdList.filter((c) => c.sector === 'AWAY');
    const detShuffle = <T,>(arr: T[], seedInit: number) => {
      let s = seedInit;
      for (let i = arr.length - 1; i > 0; i--) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const j = s % (i + 1);
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    };
    detShuffle(homeCrowd, 1337);
    detShuffle(awayCrowd, 7331);
    const pairCount = Math.min(homeCrowd.length, awayCrowd.length);
    const crowdList: CrowdSeed[] = [];
    for (let i = 0; i < pairCount; i++) {
      crowdList.push(homeCrowd[i], awayCrowd[i]);
    }

    const crowdCount = crowdList.length;
    classicCrowdTotal = crowdCount;
    const crowdAnimArr = new Float32Array(crowdCount * 3);
    const crowdHairArr = new Float32Array(crowdCount * 3);
    const crowdArmSkinArr = new Float32Array(crowdCount * 3);
    for (let i = 0; i < crowdCount; i++) {
      const s = crowdList[i];
      crowdAnimArr[i * 3] = s.phase;
      crowdAnimArr[i * 3 + 1] = Math.atan2(s.z, s.x) * 8.0 + s.x * 0.12;
      crowdAnimArr[i * 3 + 2] = 0.65 + ((i * 37) % 100) / 140;
      _col.setHex(s.hairColor);
      crowdHairArr[i * 3] = _col.r;
      crowdHairArr[i * 3 + 1] = _col.g;
      crowdHairArr[i * 3 + 2] = _col.b;
      _col.setHex(s.skinColor);
      crowdArmSkinArr[i * 3] = _col.r;
      crowdArmSkinArr[i * 3 + 1] = _col.g;
      crowdArmSkinArr[i * 3 + 2] = _col.b;
    }
    const crowdAnimAttr = new THREE.InstancedBufferAttribute(crowdAnimArr, 3);
    specBodyGeo.setAttribute('aCrowdAnim', crowdAnimAttr);
    specLowerGeo.setAttribute('aCrowdAnim', crowdAnimAttr);
    specHeadGeo.setAttribute('aCrowdAnim', crowdAnimAttr);
    specArmsGeo.setAttribute('aCrowdAnim', crowdAnimAttr);
    specHeadGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(crowdHairArr, 3));
    specArmsGeo.setAttribute('aSecColor', new THREE.InstancedBufferAttribute(crowdArmSkinArr, 3));

    const specBodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: specJerseyTex });
    const specLowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const specHeadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const specArmsMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: specJerseyTex });
    attachCrowdShader(specBodyMat, 'BODY');
    attachCrowdShader(specLowerMat, 'LOWER');
    attachCrowdShader(specHeadMat, 'HEAD');
    attachCrowdShader(specArmsMat, 'ARMS');

    crowdMesh = new THREE.InstancedMesh(specBodyGeo, specBodyMat, crowdCount);
    crowdLowerMesh = new THREE.InstancedMesh(specLowerGeo, specLowerMat, crowdCount);
    crowdHeadMesh = new THREE.InstancedMesh(specHeadGeo, specHeadMat, crowdCount);
    crowdArmsMesh = new THREE.InstancedMesh(specArmsGeo, specArmsMat, crowdCount);

    crowdList.forEach((s, i) => {
      _p.set(s.x, s.y, s.z);
      _e.set(0, s.rotY + (Math.random() - 0.5) * 0.14, 0);
      _q.setFromEuler(_e);
      _sc.set(s.scale, s.scale, s.scale);
      _m.compose(_p, _q, _sc);
      crowdMesh!.setMatrixAt(i, _m);
      crowdLowerMesh!.setMatrixAt(i, _m);
      crowdHeadMesh!.setMatrixAt(i, _m);
      crowdArmsMesh!.setMatrixAt(i, _m);

      _col.setHex(s.color);
      crowdMesh!.setColorAt(i, _col);
      crowdArmsMesh!.setColorAt(i, _col);
      _col.setHex(s.pantsColor);
      crowdLowerMesh!.setColorAt(i, _col);
      _col.setHex(s.skinColor);
      crowdHeadMesh!.setColorAt(i, _col);
    });
    [crowdMesh, crowdLowerMesh, crowdHeadMesh, crowdArmsMesh].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      m.frustumCulled = false;
      group.add(m);
    });
    disposables.push(specBodyMat, specLowerMat, specHeadMat, specArmsMat);

    interface FlagSeed {
      x: number;
      y: number;
      z: number;
      rotY: number;
      phase: number;
      scale: number;
      sector: 'HOME' | 'AWAY';
    }
    const rawGiantFlags: FlagSeed[] = [];
    const rawHandFlags: FlagSeed[] = [];

    for (let i = 0; i < 12; i++) {
      rawGiantFlags.push({
        x: -(adOffX - 4) + ((adOffX - 4) * 2 * i) / 11 + (Math.random() - 0.5) * 2.5,
        y: i % 2 === 0 ? 4.95 : 12.1,
        z: i % 2 === 0 ? -adOffZ - 7.2 : -adOffZ - 16.5,
        rotY: (Math.random() - 0.5) * 0.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.92 + Math.random() * 0.35,
        sector: i < 6 ? 'HOME' : 'AWAY',
      });
    }
    for (let i = 0; i < 8; i++) {
      const zPos = -(adOffZ - 4) + ((adOffZ - 4) * 2 * i) / 7;
      rawGiantFlags.push({
        x: -adOffX - (i % 2 === 0 ? 6.2 : 14.5),
        y: i % 2 === 0 ? 4.8 : 11.4,
        z: zPos,
        rotY: Math.PI / 2 + (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        scale: 0.95 + Math.random() * 0.35,
        sector: 'HOME',
      });
      rawGiantFlags.push({
        x: adOffX + (i % 2 === 0 ? 6.2 : 14.5),
        y: i % 2 === 0 ? 4.8 : 11.4,
        z: zPos,
        rotY: -Math.PI / 2 + (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        scale: 0.95 + Math.random() * 0.35,
        sector: 'AWAY',
      });
    }
    const homeGiant = rawGiantFlags.filter((f) => f.sector === 'HOME');
    const awayGiant = rawGiantFlags.filter((f) => f.sector === 'AWAY');
    detShuffle(homeGiant, 4242);
    detShuffle(awayGiant, 2424);
    const giantFlagSeeds: FlagSeed[] = [];
    for (let i = 0; i < Math.min(homeGiant.length, awayGiant.length); i++) {
      giantFlagSeeds.push(homeGiant[i], awayGiant[i]);
    }
    giantFlagCount = giantFlagSeeds.length;

    for (let i = 0; i < 55; i++) {
      const srcH = homeCrowd[Math.floor((i * 19.7 + 3) % homeCrowd.length)];
      const srcA = awayCrowd[Math.floor((i * 19.7 + 7) % awayCrowd.length)];
      rawHandFlags.push(
        {
          x: srcH.x,
          y: srcH.y + 1.05,
          z: srcH.z,
          rotY: srcH.rotY + (Math.random() - 0.5) * 0.5,
          phase: Math.random() * Math.PI * 2,
          scale: 0.85 + Math.random() * 0.38,
          sector: 'HOME',
        },
        {
          x: srcA.x,
          y: srcA.y + 1.05,
          z: srcA.z,
          rotY: srcA.rotY + (Math.random() - 0.5) * 0.5,
          phase: Math.random() * Math.PI * 2,
          scale: 0.85 + Math.random() * 0.38,
          sector: 'AWAY',
        }
      );
    }
    const handFlagSeeds: FlagSeed[] = rawHandFlags;
    handFlagCount = handFlagSeeds.length;

    const giantFlagGeo = new THREE.PlaneGeometry(4.2, 2.75, 16, 8);
    giantFlagGeo.translate(2.1, 4.1, 0);
    const giantPoleGeo = new THREE.CylinderGeometry(0.055, 0.08, 5.6, 6);
    giantPoleGeo.translate(0, 2.8, 0);

    const handFlagGeo = new THREE.PlaneGeometry(1.3, 0.86, 10, 4);
    handFlagGeo.translate(0.65, 1.75, 0);
    const handPoleGeo = new THREE.CylinderGeometry(0.025, 0.036, 2.2, 5);
    handPoleGeo.translate(0, 1.1, 0);

    const gPhases = new THREE.InstancedBufferAttribute(new Float32Array(giantFlagSeeds.map((f) => f.phase)), 1);
    giantFlagGeo.setAttribute('aFlagPhase', gPhases);
    giantPoleGeo.setAttribute('aFlagPhase', gPhases);
    const hPhases = new THREE.InstancedBufferAttribute(new Float32Array(handFlagSeeds.map((f) => f.phase)), 1);
    handFlagGeo.setAttribute('aFlagPhase', hPhases);
    handPoleGeo.setAttribute('aFlagPhase', hPhases);

    const giantFlagMat = buildFlagShaderMat(5.6, true);
    const giantPoleMat = buildFlagShaderMat(5.6, false);
    const handFlagMat = buildFlagShaderMat(2.2, true);
    const handPoleMat = buildFlagShaderMat(2.2, false);

    giantFlagMesh = new THREE.InstancedMesh(giantFlagGeo, giantFlagMat, giantFlagSeeds.length);
    giantPoleMesh = new THREE.InstancedMesh(giantPoleGeo, giantPoleMat, giantFlagSeeds.length);
    handFlagMesh = new THREE.InstancedMesh(handFlagGeo, handFlagMat, handFlagSeeds.length);
    handPoleMesh = new THREE.InstancedMesh(handPoleGeo, handPoleMat, handFlagSeeds.length);

    giantFlagSeeds.forEach((f, i) => {
      _p.set(f.x, f.y, f.z);
      _e.set(0.18, f.rotY, 0);
      _q.setFromEuler(_e);
      _sc.set(f.scale, f.scale, f.scale);
      _m.compose(_p, _q, _sc);
      giantFlagMesh!.setMatrixAt(i, _m);
      giantPoleMesh!.setMatrixAt(i, _m);
    });
    handFlagSeeds.forEach((f, i) => {
      _p.set(f.x, f.y, f.z);
      _e.set(0.24, f.rotY, 0);
      _q.setFromEuler(_e);
      _sc.set(f.scale, f.scale, f.scale);
      _m.compose(_p, _q, _sc);
      handFlagMesh!.setMatrixAt(i, _m);
      handPoleMesh!.setMatrixAt(i, _m);
    });

    [giantFlagMesh, giantPoleMesh, handFlagMesh, handPoleMesh].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
      m.frustumCulled = false;
      group.add(m);
    });

    classicSetTeamColors = (
      homePrimary: string,
      awayPrimary: string,
      homeSecondary = '#FFFFFF',
      awaySecondary = '#FFFFFF'
    ) => {
      const hBase = new THREE.Color(homePrimary);
      const hSec = new THREE.Color(homeSecondary);
      const aBase = new THREE.Color(awayPrimary);
      const aSec = new THREE.Color(awaySecondary);

      crowdList.forEach((s, i) => {
        const r = ((i * 73) % 100) / 100;
        const primary = s.sector === 'HOME' ? hBase : aBase;
        const secondary = s.sector === 'HOME' ? hSec : aSec;
        _col.copy(r < 0.78 ? primary : secondary);
        crowdMesh!.setColorAt(i, _col);
        crowdArmsMesh!.setColorAt(i, _col);
      });
      if (crowdMesh?.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
      if (crowdArmsMesh?.instanceColor) crowdArmsMesh.instanceColor.needsUpdate = true;

      giantFlagSeeds.forEach((f, i) => {
        const primary = f.sector === 'HOME' ? hBase : aBase;
        const secondary = f.sector === 'HOME' ? hSec : aSec;
        _col.copy(i % 4 === 3 ? secondary : primary);
        giantFlagMesh!.setColorAt(i, _col);
      });
      if (giantFlagMesh!.instanceColor) giantFlagMesh!.instanceColor.needsUpdate = true;

      handFlagSeeds.forEach((f, i) => {
        const primary = f.sector === 'HOME' ? hBase : aBase;
        const secondary = f.sector === 'HOME' ? hSec : aSec;
        _col.copy(i % 5 === 0 ? secondary : primary);
        handFlagMesh!.setColorAt(i, _col);
      });
      if (handFlagMesh!.instanceColor) handFlagMesh!.instanceColor.needsUpdate = true;
    };

    disposables.push(
      giantFlagGeo,
      giantPoleGeo,
      handFlagGeo,
      handPoleGeo,
      giantFlagMat,
      giantPoleMat,
      handFlagMat,
      handPoleMat
    );

    // Camera Flash Sparks across packed crowd!
    const flashCount = 120;
    const flashPos = new Float32Array(flashCount * 3);
    for (let i = 0; i < flashCount; i++) {
      const src = crowdList[Math.floor(Math.random() * crowdList.length)];
      flashPos[i * 3] = src.x;
      flashPos[i * 3 + 1] = src.y + 1.48;
      flashPos[i * 3 + 2] = src.z + (src.z < -FIELD.halfWidth ? 0.5 : 0);
    }
    const flashGeo = new THREE.BufferGeometry();
    flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
    flashMat = new THREE.PointsMaterial({
      map: flashTex,
      size: 1.5,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashPoints = new THREE.Points(flashGeo, flashMat);
    group.add(flashPoints);
    disposables.push(flashGeo, flashMat);

    // 12. 4 Towering Floodlight Masts + Soft GLSL Volumetric Cones + Optical Starburst Flares!
    const towerPositions: Array<[number, number]> = [
      [-adOffX - 24, -adOffZ - 24],
      [adOffX + 24, -adOffZ - 24],
      [-adOffX - 24, adOffZ + 16],
      [adOffX + 24, adOffZ + 16],
    ];
    const poleGeo = new THREE.CylinderGeometry(0.55, 1.15, 42, 10);
    const catwalkGeo = new THREE.BoxGeometry(9.6, 0.35, 2.2);
    const bankGeo = new THREE.BoxGeometry(8.8, 1.55, 0.9);
    bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffebc0,
      emissiveIntensity: 1.35,
      roughness: 0.22,
    });
    const beamGeo = new THREE.ConeGeometry(18, 56, 22, 1, true);
    beamGeo.translate(0, -28, 0);

    towerPositions.forEach(([tx, tz]) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      const pole = new THREE.Mesh(poleGeo, trussMat!);
      pole.position.y = 21;
      tg.add(pole);

      // Multi-row stadium floodlight rack + catwalk frame angled at the center spot
      const rack = new THREE.Group();
      rack.position.y = 42;
      rack.lookAt(0, 0, 0);
      const cw = new THREE.Mesh(catwalkGeo, trussMat!);
      cw.position.set(0, -1.9, -0.45);
      const bankLow = new THREE.Mesh(bankGeo, bulbMat!);
      bankLow.position.set(0, -0.95, 0);
      const bankHigh = new THREE.Mesh(bankGeo, bulbMat!);
      bankHigh.position.set(0, 0.95, 0.12);
      rack.add(cw, bankLow, bankHigh);
      tg.add(rack);

      const flare = new THREE.Sprite(flareMat);
      flare.position.set(0, 42, 0);
      flare.scale.set(9.5, 9.5, 1);
      tg.add(flare);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 39, 0);
      const dir = new THREE.Vector3(-tx * 0.58, -39, -tz * 0.58).normalize();
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      tg.add(beam);

      group.add(tg);
    });
    disposables.push(poleGeo, catwalkGeo, bankGeo, bulbMat, beamGeo);
  }

  // Build selected stadium variant (TRAINING or MEGA)
  const venueCtx: VenueBuildContext = {
    adOffX,
    adOffZ,
    maxAnisotropy,
    beamMat,
    flareMat,
    supFlagTex,
    flashTex,
    smokeTex,
    standSeatTex,
    specJerseyTex,
    specBodyGeo,
    specLowerGeo,
    specHeadGeo,
    specArmsGeo,
    crowdShaderUniforms,
    jumboTex,
    outerMat,
    attachCrowdShader,
    buildFlagShaderMat,
  };
  const venueHooks: VenueHooks | null =
    style === 'TRAINING'
      ? buildTrainingComplex(venueCtx)
      : style === 'MEGA'
        ? buildMegaArena(venueCtx)
        : style === 'CAULDRON'
          ? buildCauldronArena(venueCtx)
          : style === 'COASTAL'
            ? buildCoastalArena(venueCtx)
            : null;
  if (venueHooks) {
    group.add(venueHooks.group);
  }

  // 4 overhead corner stadium floodlight PointLights (zero shadows = ultra-fast, real pitch illumination!)
  const floodLights: THREE.PointLight[] = [];
  const floodLightCoords: Array<[number, number, number]> = [
    [-42, 30, -26],
    [42, 30, -26],
    [-42, 30, 26],
    [42, 30, 26],
  ];
  for (let i = 0; i < floodLightCoords.length; i++) {
    const [fx, fy, fz] = floodLightCoords[i];
    const pl = new THREE.PointLight(0xfff4df, 0, 88, 1.45);
    pl.position.set(fx, fy, fz);
    group.add(pl);
    floodLights.push(pl);
  }

  let homeTeamHex = '#F5C400';
  let awayTeamHex = '#C81E2B';
  let homeAccentHex = '#FFFFFF';
  let awayAccentHex = '#FFFFFF';
  let goalFlashPrimary = 0xf5b700;
  let goalFlashSecondary = 0x38bdf8;

  // 12b. Package 3: 600-Piece Goal Celebration Tumbling Confetti Cannon System
  const confettiCount = 600;
  const confettiGeo = new THREE.PlaneGeometry(0.24, 0.12);
  const confettiMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  confettiMesh.frustumCulled = false;
  confettiMesh.visible = false;
  group.add(confettiMesh);
  disposables.push(confettiGeo, confettiMat);

  interface ConfettiPiece {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    vrx: number;
    vry: number;
    vrz: number;
    sc: number;
  }
  const confettiPieces: ConfettiPiece[] = Array.from({ length: confettiCount }, () => ({
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    sc: 1,
  }));
  let confettiTimer = 0;
  const _cColor = new THREE.Color();

  const launchConfetti = (side: 'LEFT' | 'RIGHT', primaryHex: string, accentHex: string) => {
    confettiTimer = 5.4;
    confettiMesh.visible = true;
    const baseSign = side === 'LEFT' ? -1 : 1;
    const palette = [primaryHex, accentHex, '#facc15', '#ffffff'];
    for (let i = 0; i < confettiCount; i++) {
      const p = confettiPieces[i];
      // 4 cannons behind the scoring goal + sideline flanks
      const cannonIdx = i % 4;
      const cx =
        cannonIdx < 2
          ? baseSign * (FIELD.halfLength + 1.2)
          : baseSign * (FIELD.halfLength - 6.0);
      const cz =
        cannonIdx === 0
          ? -6.5
          : cannonIdx === 1
            ? 6.5
            : cannonIdx === 2
              ? -16.0
              : 16.0;
      p.x = cx + (Math.random() - 0.5) * 2.2;
      p.y = 0.6 + Math.random() * 1.4;
      p.z = cz + (Math.random() - 0.5) * 2.2;
      const inward = -baseSign * (3.5 + Math.random() * 9.5);
      p.vx = inward + (Math.random() - 0.5) * 5.0;
      p.vy = 11.5 + Math.random() * 11.5;
      p.vz = (Math.random() - 0.5) * 12.5 - (cannonIdx >= 2 ? Math.sign(cz) * 4.5 : 0);
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 12;
      p.sc = 0.75 + Math.random() * 0.85;
      _cColor.set(palette[i % palette.length]);
      confettiMesh.setColorAt(i, _cColor);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  };

  const setTeamColors = (
    homePrimary: string,
    awayPrimary: string,
    homeSecondary?: string,
    homeShort?: string,
    awaySecondary?: string
  ) => {
    homeTeamHex = homePrimary || '#F5C400';
    awayTeamHex = awayPrimary || '#C81E2B';
    homeAccentHex = homeSecondary || '#FFFFFF';
    awayAccentHex = awaySecondary || '#FFFFFF';
    classicSetTeamColors?.(homePrimary, awayPrimary, homeSecondary, awaySecondary);
    venueHooks?.setTeamColors(homePrimary, awayPrimary, homeSecondary, homeShort, awaySecondary);
    if (style === 'TRAINING') {
      dugoutSeatMats.forEach((mat) => mat.color.set(homePrimary));
    }
  };
  setTeamColors('#F5C400', '#C81E2B', '#FFFFFF', 'CLB', '#FFFFFF');

  // 13. Atmospheric Dust / Golden Pollen Motes
  const moteCount = 220;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 90;
    motePos[i * 3 + 1] = 1.0 + Math.random() * 20;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xdbeafe,
    size: 0.32,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  group.add(motePoints);
  disposables.push(moteGeo, moteMat);

  // 14. GPU-Driven RAIN Weather System (1,300 angled streaks + 48 pitch splash rings, 0 CPU matrix churn!)
  const rainCount = 1300;
  const rainGeo = new THREE.BoxGeometry(0.03, 1.35, 0.03);
  const rainSeedArr = new Float32Array(rainCount * 4);
  for (let i = 0; i < rainCount; i++) {
    rainSeedArr[i * 4] = (Math.random() - 0.5) * 96;
    rainSeedArr[i * 4 + 1] = Math.random() * 32;
    rainSeedArr[i * 4 + 2] = (Math.random() - 0.5) * 64;
    rainSeedArr[i * 4 + 3] = 28 + Math.random() * 8;
  }
  rainGeo.setAttribute('aRainSeed', new THREE.InstancedBufferAttribute(rainSeedArr, 4));
  const rainUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0xcbe3ff) },
    uOpacity: { value: 0.42 },
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 aRainSeed;
      uniform float uTime;
      varying float vFade;
      void main() {
        float yWrap = mod(aRainSeed.y - uTime * aRainSeed.w, 32.0);
        if (yWrap < 0.0) yWrap += 32.0;
        float xWrap = mod(aRainSeed.x - uTime * 3.8 + 48.0, 96.0) - 48.0;
        vec3 slanted = vec3(position.x - position.y * 0.12, position.y, position.z);
        vec3 worldPos = slanted + vec3(xWrap, yWrap, aRainSeed.z);
        vFade = smoothstep(0.0, 1.4, yWrap) * smoothstep(32.0, 27.5, yWrap);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        float a = uOpacity * vFade;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  _m.identity();
  for (let i = 0; i < rainCount; i++) {
    rainMesh.setMatrixAt(i, _m);
  }
  rainMesh.instanceMatrix.needsUpdate = true;
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  group.add(rainMesh);
  disposables.push(rainGeo, rainMat);

  const splashTex = createRainSplashTexture();
  const splashCount = 48;
  const splashGeo = new THREE.PlaneGeometry(0.9, 0.9);
  splashGeo.rotateX(-Math.PI / 2);
  const splashSeedArr = new Float32Array(splashCount * 3);
  for (let i = 0; i < splashCount; i++) {
    splashSeedArr[i * 3] = (Math.random() - 0.5) * 70;
    splashSeedArr[i * 3 + 1] = (Math.random() - 0.5) * 44;
    splashSeedArr[i * 3 + 2] = Math.random();
  }
  splashGeo.setAttribute('aSplashSeed', new THREE.InstancedBufferAttribute(splashSeedArr, 3));
  const splashUniforms = {
    uTime: { value: 0 },
    uMap: { value: splashTex },
    uOpacity: { value: 0.55 },
  };
  const splashMat = new THREE.ShaderMaterial({
    uniforms: splashUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aSplashSeed;
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        vUv = uv;
        float t = uTime * 2.1 + aSplashSeed.z;
        float cycle = floor(t);
        float phase = fract(t);
        float sc = 0.22 + phase * 1.1;
        float jx = fract(sin((cycle + aSplashSeed.z) * 127.1) * 43758.5453) - 0.5;
        float jz = fract(sin((cycle + aSplashSeed.z) * 311.7) * 23421.631) - 0.5;
        vec3 pos = vec3(
          position.x * sc + aSplashSeed.x + jx * 8.0,
          0.032,
          position.z * sc + aSplashSeed.y + jz * 6.0
        );
        vLife = (1.0 - phase) * smoothstep(0.0, 0.12, phase);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * uOpacity * vLife;
        if (a < 0.015) discard;
        gl_FragColor = vec4(tex.rgb, a);
      }
    `,
  });
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  _m.identity();
  for (let i = 0; i < splashCount; i++) {
    splashMesh.setMatrixAt(i, _m);
  }
  splashMesh.instanceMatrix.needsUpdate = true;
  splashMesh.frustumCulled = false;
  splashMesh.visible = false;
  group.add(splashMesh);
  disposables.push(splashTex, splashGeo, splashMat);

  // 14b. Real GPU-Driven Soft Snowflake Flurries (1,800 camera-facing radial feathered flakes, 0 CPU matrix updates!)
  const snowCount = 1800;
  const snowTexCanvas = document.createElement('canvas');
  snowTexCanvas.width = 64;
  snowTexCanvas.height = 64;
  const snCtx = snowTexCanvas.getContext('2d')!;
  const snGrad = snCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  snGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  snGrad.addColorStop(0.35, 'rgba(244, 250, 255, 0.88)');
  snGrad.addColorStop(0.7, 'rgba(224, 240, 255, 0.28)');
  snGrad.addColorStop(1.0, 'rgba(224, 240, 255, 0.0)');
  snCtx.fillStyle = snGrad;
  snCtx.fillRect(0, 0, 64, 64);
  const snowTex = new THREE.CanvasTexture(snowTexCanvas);
  snowTex.colorSpace = THREE.SRGBColorSpace;

  const snowGeo = new THREE.BufferGeometry();
  const snowPosArr = new Float32Array(snowCount * 3);
  const snowSeedArr = new Float32Array(snowCount * 3); // [phase, size, fallSpeed]
  for (let i = 0; i < snowCount; i++) {
    snowPosArr[i * 3] = (Math.random() - 0.5) * 116;
    snowPosArr[i * 3 + 1] = Math.random() * 34;
    snowPosArr[i * 3 + 2] = (Math.random() - 0.5) * 80;
    snowSeedArr[i * 3] = Math.random() * Math.PI * 2;
    snowSeedArr[i * 3 + 1] = 1.6 + Math.random() * 2.8;
    snowSeedArr[i * 3 + 2] = 2.4 + Math.random() * 2.4;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPosArr, 3));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeedArr, 3));

  const snowUniforms = {
    uTime: { value: 0 },
    uMap: { value: snowTex },
    uColor: { value: new THREE.Color(0xf4f9ff) },
    uOpacity: { value: 0.9 },
  };
  const snowMat = new THREE.ShaderMaterial({
    uniforms: snowUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        float phase = aSeed.x;
        float size = aSeed.y;
        float spd = aSeed.z;
        vec3 pos = position;
        float spanY = 34.0;
        pos.y = mod(pos.y - uTime * spd, spanY);
        if (pos.y < 0.0) pos.y += spanY;
        pos.x = mod(pos.x + sin(uTime * 0.85 + phase) * 1.9 - uTime * 0.95 + 58.0, 116.0) - 58.0;
        pos.z = mod(pos.z + cos(uTime * 0.68 + phase * 1.3) * 1.4 + 40.0, 80.0) - 40.0;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp(size * (120.0 / dist), 1.5, 16.0);
        vAlpha = smoothstep(0.0, 2.2, pos.y) * smoothstep(34.0, 29.5, pos.y);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * uOpacity * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColor * tex.rgb, a);
      }
    `,
  });
  const snowMesh = new THREE.Points(snowGeo, snowMat);
  snowMesh.frustumCulled = false;
  snowMesh.visible = false;
  group.add(snowMesh);
  disposables.push(snowTex, snowGeo, snowMat);

  // 15. Pro Stadium Clearcoat Aluminum Goals + Curved Stanchions + Sculpted Multi-Face Rippling Hex Nets
  const backNetTex = createNetTexture(13, 4.4);
  const sideNetTex = createNetTexture(3.8, 4.4);
  const topNetTex = createNetTexture(3.8, 13);
  const makeNetMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      opacity: 0.9,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      roughness: 0.56,
      metalness: 0.04,
      depthWrite: false,
    });
  const backNetMat = makeNetMat(backNetTex);
  const sideNetMat = makeNetMat(sideNetTex);
  const topNetMat = makeNetMat(topNetTex);

  const postMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.14,
    metalness: 0.58,
    clearcoat: 0.94,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.35,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.78,
    envMapIntensity: 1.25,
  });
  const anchorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.25,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
  });
  disposables.push(
    backNetTex,
    sideNetTex,
    topNetTex,
    backNetMat,
    sideNetMat,
    topNetMat,
    postMat,
    stanchionMat,
    anchorMat,
    ropeMat
  );

  const buildGoal = (side: 'LEFT' | 'RIGHT') => {
    const sign = side === 'LEFT' ? -1 : 1;
    const gg = new THREE.Group();
    gg.position.set(sign * FIELD.halfLength, 0, 0);
    const postR = 0.142;
    const hw = FIELD.goalHalfWidth;
    const gh = FIELD.goalHeight;
    const gd = FIELD.goalDepth;
    const stBack = gd + 0.65;

    // Front aluminum posts & crossbar with smooth welded corner elbow joints
    const pGeo = new THREE.CylinderGeometry(postR, postR, gh, 20);
    const p1 = new THREE.Mesh(pGeo, postMat);
    p1.position.set(0, gh / 2, -hw);
    p1.castShadow = true;
    p1.receiveShadow = true;
    const p2 = new THREE.Mesh(pGeo, postMat);
    p2.position.set(0, gh / 2, hw);
    p2.castShadow = true;
    p2.receiveShadow = true;

    const barGeo = new THREE.CylinderGeometry(postR, postR, hw * 2, 20);
    barGeo.rotateX(Math.PI / 2);
    const crossbar = new THREE.Mesh(barGeo, postMat);
    crossbar.position.set(0, gh, 0);
    crossbar.castShadow = true;
    crossbar.receiveShadow = true;

    const cornerGeo = new THREE.SphereGeometry(postR * 1.03, 18, 14);
    const c1 = new THREE.Mesh(cornerGeo, postMat);
    c1.position.set(0, gh, -hw);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(cornerGeo, postMat);
    c2.position.set(0, gh, hw);
    c2.castShadow = true;

    // Grounded rubber/steel base anchor collars where posts socket into turf
    const baseCollarGeo = new THREE.CylinderGeometry(postR * 1.24, postR * 1.38, 0.14, 18);
    const bc1 = new THREE.Mesh(baseCollarGeo, anchorMat);
    bc1.position.set(0, 0.07, -hw);
    const bc2 = new THREE.Mesh(baseCollarGeo, anchorMat);
    bc2.position.set(0, 0.07, hw);

    // Subtle dark inner clip channel running along back of posts & crossbar
    const clipPostGeo = new THREE.CylinderGeometry(0.032, 0.032, gh, 8);
    const cp1 = new THREE.Mesh(clipPostGeo, anchorMat);
    cp1.position.set(sign * (postR * 0.92), gh / 2, -hw);
    const cp2 = new THREE.Mesh(clipPostGeo, anchorMat);
    cp2.position.set(sign * (postR * 0.92), gh / 2, hw);
    const clipBarGeo = new THREE.CylinderGeometry(0.032, 0.032, hw * 2, 8);
    clipBarGeo.rotateX(Math.PI / 2);
    const cb = new THREE.Mesh(clipBarGeo, anchorMat);
    cb.position.set(sign * (postR * 0.92), gh - 0.03, 0);

    // Weighted steel ground frame behind the goalposts (base rail + side runners + anchor blocks)
    const rearRailGeo = new THREE.CylinderGeometry(0.055, 0.055, hw * 2 + 0.12, 12);
    rearRailGeo.rotateX(Math.PI / 2);
    const rearRail = new THREE.Mesh(rearRailGeo, stanchionMat);
    rearRail.position.set(sign * gd, 0.055, 0);
    rearRail.castShadow = true;

    const sideRailGeo = new THREE.CylinderGeometry(0.05, 0.05, gd, 10);
    sideRailGeo.rotateZ(Math.PI / 2);
    const sr1 = new THREE.Mesh(sideRailGeo, stanchionMat);
    sr1.position.set((sign * gd) / 2, 0.05, -hw);
    const sr2 = new THREE.Mesh(sideRailGeo, stanchionMat);
    sr2.position.set((sign * gd) / 2, 0.05, hw);

    const footPadGeo = new THREE.BoxGeometry(0.32, 0.11, 0.24);
    const fp1 = new THREE.Mesh(footPadGeo, anchorMat);
    fp1.position.set(sign * gd, 0.055, -hw);
    const fp2 = new THREE.Mesh(footPadGeo, anchorMat);
    fp2.position.set(sign * gd, 0.055, hw);
    const fpMid = new THREE.Mesh(footPadGeo, anchorMat);
    fpMid.position.set(sign * gd, 0.055, 0);

    // Pro curved outer stanchion poles behind each side + ground sockets (European stadium style!)
    const stanchionGeos: THREE.BufferGeometry[] = [];
    const buildStanchion = (zSide: -1 | 1) => {
      const zOut = zSide * (hw + 0.22);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * stBack, 0, zOut),
        new THREE.Vector3(sign * (stBack + 0.06), gh * 0.55, zOut),
        new THREE.Vector3(sign * (gd + 0.38), gh + 0.24, zOut),
        new THREE.Vector3(sign * (gd + 0.12), gh + 0.3, zSide * (hw + 0.06)),
      ]);
      const stGeo = new THREE.TubeGeometry(curve, 18, 0.058, 10, false);
      const stMesh = new THREE.Mesh(stGeo, stanchionMat);
      stMesh.castShadow = true;
      stanchionGeos.push(stGeo);

      const sock = new THREE.Mesh(footPadGeo, anchorMat);
      sock.position.set(sign * stBack, 0.055, zOut);

      // Diagonal tension cord connecting stanchion tip to top rear net corner
      const cordCurve = new THREE.LineCurve3(
        new THREE.Vector3(sign * (gd + 0.12), gh + 0.3, zSide * (hw + 0.06)),
        new THREE.Vector3(sign * gd, gh - 0.06, zSide * hw)
      );
      const cordGeo = new THREE.TubeGeometry(cordCurve, 2, 0.018, 6, false);
      const cord = new THREE.Mesh(cordGeo, ropeMat);
      stanchionGeos.push(cordGeo);

      // Angled rear D-bracket inner brace tube for authentic structural silhouette
      const braceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * 0.12, gh - 0.04, zSide * hw),
        new THREE.Vector3(sign * (gd * 0.72), gh - 0.03, zSide * hw),
        new THREE.Vector3(sign * (gd - 0.02), gh * 0.84, zSide * hw),
        new THREE.Vector3(sign * gd, 0.06, zSide * hw),
      ]);
      const braceGeo = new THREE.TubeGeometry(braceCurve, 14, 0.036, 8, false);
      const brace = new THREE.Mesh(braceGeo, postMat);
      brace.castShadow = true;
      stanchionGeos.push(braceGeo);

      gg.add(stMesh, sock, cord, brace);
    };
    buildStanchion(-1);
    buildStanchion(1);

    // Top rear tension rope spanning between the two rear corners
    const topRopeGeo = new THREE.CylinderGeometry(0.02, 0.02, hw * 2, 8);
    topRopeGeo.rotateX(Math.PI / 2);
    const topRope = new THREE.Mesh(topRopeGeo, ropeMat);
    topRope.position.set(sign * gd, gh - 0.06, 0);

    // Sculpted Catenary-Tensioned Multi-Face Netting (subtle natural belly & sag!)
    const backGeo = new THREE.PlaneGeometry(hw * 2, gh - 0.06, 24, 12);
    const bPos = backGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const lx = bPos.getX(i); // along Z (-hw..hw)
      const ly = bPos.getY(i); // along Y (-gh/2..gh/2)
      const u = lx / hw; // -1..1
      const v = (ly + (gh - 0.06) / 2) / (gh - 0.06); // 0 bottom .. 1 top
      const belly = Math.cos(u * Math.PI * 0.5) * Math.sin(v * Math.PI) * 0.14;
      const topPinch = v * 0.06;
      bPos.setZ(i, -(belly + topPinch));
    }
    backGeo.computeVertexNormals();
    const backMesh = new THREE.Mesh(backGeo, backNetMat);
    backMesh.rotation.y = side === 'LEFT' ? Math.PI / 2 : -Math.PI / 2;
    backMesh.position.set(sign * gd, (gh - 0.06) / 2 + 0.04, 0);

    const makeSideNet = (zSide: -1 | 1) => {
      const sg = new THREE.PlaneGeometry(gd, gh - 0.04, 10, 10);
      const sp = sg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sp.count; i++) {
        const lx = sp.getX(i);
        const ly = sp.getY(i);
        const depthT = THREE.MathUtils.clamp((lx * sign + gd / 2) / gd, 0, 1); // 0 front -> 1 rear
        const v = (ly + (gh - 0.04) / 2) / (gh - 0.04); // 0 bottom -> 1 top
        const sagY = -Math.sin(depthT * Math.PI) * 0.05 * v;
        const slightBow = -zSide * Math.sin(depthT * Math.PI) * Math.sin(v * Math.PI) * 0.06;
        sp.setY(i, ly + sagY);
        sp.setZ(i, slightBow);
      }
      sg.computeVertexNormals();
      const mesh = new THREE.Mesh(sg, sideNetMat);
      mesh.position.set((sign * gd) / 2, (gh - 0.04) / 2 + 0.03, zSide * hw);
      return { geo: sg, base: new Float32Array(sg.attributes.position.array), mesh };
    };
    const sideNetLeft = makeSideNet(-1);
    const sideNetRight = makeSideNet(1);

    const topGeo = new THREE.PlaneGeometry(gd, hw * 2, 10, 18);
    topGeo.rotateX(Math.PI / 2);
    const tPos = topGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const lx = tPos.getX(i);
      const lz = tPos.getZ(i);
      const depthT = THREE.MathUtils.clamp((lx * sign + gd / 2) / gd, 0, 1);
      const u = lz / hw;
      const sag = Math.sin(depthT * Math.PI) * (0.06 + 0.05 * Math.cos(u * Math.PI * 0.5)) + depthT * 0.06;
      tPos.setY(i, -sag);
    }
    topGeo.computeVertexNormals();
    const tn = new THREE.Mesh(topGeo, topNetMat);
    tn.position.set((sign * gd) / 2, gh - 0.02, 0);

    gg.add(
      p1,
      p2,
      crossbar,
      c1,
      c2,
      bc1,
      bc2,
      cp1,
      cp2,
      cb,
      rearRail,
      sr1,
      sr2,
      fp1,
      fp2,
      fpMid,
      topRope,
      backMesh,
      sideNetLeft.mesh,
      sideNetRight.mesh,
      tn
    );
    group.add(gg);
    disposables.push(
      pGeo,
      barGeo,
      cornerGeo,
      baseCollarGeo,
      clipPostGeo,
      clipBarGeo,
      rearRailGeo,
      sideRailGeo,
      footPadGeo,
      topRopeGeo,
      backGeo,
      sideNetLeft.geo,
      sideNetRight.geo,
      topGeo,
      ...stanchionGeos
    );

    return {
      sign,
      backGeo,
      basePositions: new Float32Array(backGeo.attributes.position.array),
      sideLeftGeo: sideNetLeft.geo,
      sideLeftBase: sideNetLeft.base,
      sideRightGeo: sideNetRight.geo,
      sideRightBase: sideNetRight.base,
      topGeo,
      topBase: new Float32Array(topGeo.attributes.position.array),
      ripple: 0,
      wasRippling: false,
      hitZ: 0,
      hitY: gh * 0.5,
    };
  };
  const leftNet = buildGoal('LEFT');
  const rightNet = buildGoal('RIGHT');

  // 16. Corner Flags with Animated GLSL Cloth Ripple Shader
  const flagUniforms = { uTime: { value: 0 } };
  const flagMat = new THREE.ShaderMaterial({
    uniforms: flagUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(uTime * 6.5 - uv.x * 8.0) * 0.14 * uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 c1 = vec3(0.96, 0.72, 0.0);
        vec3 c2 = vec3(0.84, 0.54, 0.0);
        vec3 col = mix(c1, c2, step(0.5, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const fPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.58, 6);
  const fPoleMat = new THREE.MeshStandardMaterial({ color: 0xf5c400, roughness: 0.35 });
  const flagGeo = new THREE.PlaneGeometry(0.82, 0.5, 8, 2);
  flagGeo.translate(0.41, 0, 0);
  [
    [-FIELD.halfLength, -FIELD.halfWidth],
    [FIELD.halfLength, -FIELD.halfWidth],
    [-FIELD.halfLength, FIELD.halfWidth],
    [FIELD.halfLength, FIELD.halfWidth],
  ].forEach(([fx, fz]) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    const p = new THREE.Mesh(fPoleGeo, fPoleMat);
    p.position.y = 0.79;
    const fl = new THREE.Mesh(flagGeo, flagMat);
    fl.position.y = 1.32;
    fg.add(p, fl);
    group.add(fg);
  });
  disposables.push(fPoleGeo, fPoleMat, flagGeo, flagMat);

  const applyNetRipple = (net: typeof leftNet, dt: number, elapsed: number) => {
    if (net.ripple < 0.004) {
      if (net.wasRippling) {
        (net.backGeo.attributes.position as THREE.BufferAttribute).array.set(net.basePositions);
        (net.backGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (net.sideLeftGeo.attributes.position as THREE.BufferAttribute).array.set(net.sideLeftBase);
        (net.sideLeftGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (net.sideRightGeo.attributes.position as THREE.BufferAttribute).array.set(net.sideRightBase);
        (net.sideRightGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (net.topGeo.attributes.position as THREE.BufferAttribute).array.set(net.topBase);
        (net.topGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        net.wasRippling = false;
      }
      return;
    }

    net.wasRippling = true;
    net.ripple *= Math.pow(0.11, dt);
    const hitLocalY = net.hitY - FIELD.goalHeight / 2;

    // Back net: strong outward bulge + travelling concentric ripple
    const attr = net.backGeo.attributes.position as THREE.BufferAttribute;
    const base = net.basePositions;
    for (let i = 0; i < attr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const edgePin = Math.min(1, Math.abs(Math.abs(bx) - FIELD.goalHalfWidth) / 0.5);
      const topBottomPin = Math.min(1, Math.abs(Math.abs(by) - FIELD.goalHeight / 2) / 0.45);
      const d = Math.hypot(bx - net.hitZ, by - hitLocalY);
      const env = Math.max(0, 1 - d / 5.6) * edgePin * topBottomPin;
      const wave = env * (0.45 + 0.72 * Math.sin(elapsed * 28 - d * 2.1)) * net.ripple * 1.15;
      attr.setXYZ(i, bx, by, bz - wave);
    }
    attr.needsUpdate = true;

    // Side nets: sympathetic wave shaking outward
    const rippleSide = (geo: THREE.BufferGeometry, sBase: Float32Array, sideSign: number) => {
      const sa = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sa.count; i++) {
        const bx = sBase[i * 3];
        const by = sBase[i * 3 + 1];
        const bz = sBase[i * 3 + 2];
        const depthT = THREE.MathUtils.clamp((bx * net.sign + FIELD.goalDepth / 2) / FIELD.goalDepth, 0, 1);
        const hitWorldZ = net.sign * net.hitZ;
        const sideProximity = sideSign * hitWorldZ > 0 ? 1.0 : 0.38;
        const w = depthT * sideProximity * Math.sin(elapsed * 24 - depthT * 4) * net.ripple * 0.28;
        sa.setXYZ(i, bx, by, bz + sideSign * w);
      }
      sa.needsUpdate = true;
    };
    rippleSide(net.sideLeftGeo, net.sideLeftBase, -1);
    rippleSide(net.sideRightGeo, net.sideRightBase, 1);

    // Top net: light vertical bounce wave radiating from crossbar/back wire
    const ta = net.topGeo.attributes.position as THREE.BufferAttribute;
    const tb = net.topBase;
    for (let i = 0; i < ta.count; i++) {
      const bx = tb[i * 3];
      const by = tb[i * 3 + 1];
      const bz = tb[i * 3 + 2];
      const depthT = THREE.MathUtils.clamp((bx * net.sign + FIELD.goalDepth / 2) / FIELD.goalDepth, 0, 1);
      const lift = Math.sin(depthT * Math.PI) * Math.sin(elapsed * 22 - Math.abs(bz - net.hitZ) * 0.8) * net.ripple * 0.24;
      ta.setXYZ(i, bx, by + lift, bz);
    }
    ta.needsUpdate = true;
  };

  let activeTimeOfDay: TimeOfDay = 'NIGHT';
  let activeWeather: Weather = 'CLEAR';
  let activeQuality: GraphicsQuality = 'HIGH';
  let activeFloodPower = 0;
  let activeRainCount = rainCount;
  let activeSplashCount = splashCount;
  let activeSnowCount = snowCount;
  let lightningTimer = 0;

  const syncFloodLights = () => {
    const twoCornersOnly = activeQuality === 'MEDIUM' || activeQuality === 'LOW';
    floodLights.forEach((pl, idx) => {
      if (activeFloodPower <= 0.01) {
        pl.intensity = 0;
        pl.visible = false;
      } else if (twoCornersOnly) {
        const keep = idx === 0 || idx === 3;
        pl.visible = keep;
        pl.intensity = keep ? activeFloodPower * 1.48 : 0;
      } else {
        pl.visible = true;
        pl.intensity = activeFloodPower;
      }
    });
  };

  const refreshQualityMaterials = () => {
    const isUltra = activeQuality === 'ULTRA';
    const isHigh = activeQuality === 'HIGH';
    const isMed = activeQuality === 'MEDIUM';
    const isLow = activeQuality === 'LOW';
    const isRain = activeWeather === 'RAIN';
    const isSnow = activeWeather === 'SNOW';

    if (isLow) {
      motePoints.visible = false;
      pitchShaderUniforms.uMicroStrength.value = 0.46;
      pitchShaderUniforms.uVelvetSheen.value = 0.04;
    } else if (isMed) {
      motePoints.visible = true;
      pitchShaderUniforms.uMicroStrength.value = 0.84;
      pitchShaderUniforms.uVelvetSheen.value = 0.14;
    } else if (isHigh) {
      motePoints.visible = true;
      pitchShaderUniforms.uMicroStrength.value = 1.16;
      pitchShaderUniforms.uVelvetSheen.value = 0.30;
    } else {
      motePoints.visible = true;
      pitchShaderUniforms.uMicroStrength.value = 1.28;
      pitchShaderUniforms.uVelvetSheen.value = 0.38;
    }

    const tuftRatio = isUltra ? 0.85 : isHigh ? 0.62 : isMed ? 0.28 : 0;
    grassTufts.visible = tuftRatio > 0;
    if (tuftRatio > 0) {
      grassTufts.count = Math.max(200, Math.round(tuftCount * tuftRatio));
    }

    const envBoost = isUltra ? 1.05 : isHigh ? 0.88 : isMed ? 0.52 : 0.24;
    postMat.envMapIntensity = envBoost;
    stanchionMat.envMapIntensity = envBoost;
    outerMat.envMapIntensity = isUltra || isHigh ? 0.32 : 0.20;
    apronMat.envMapIntensity = isUltra || isHigh ? 0.38 : 0.22;
    pitchMat.envMapIntensity = isRain ? (isUltra ? 1.10 : isHigh ? 0.88 : 0.45) : isUltra ? 0.48 : isHigh ? 0.40 : 0.22;

    const prevClearcoatOn = pitchMat.clearcoat > 0;
    if (isRain) {
      pitchMat.clearcoat = isUltra ? 0.52 : isHigh ? 0.4 : isMed ? 0.14 : 0.0;
      pitchMat.clearcoatRoughness = isUltra ? 0.16 : isHigh ? 0.22 : 0.34;
    } else {
      // Dry/Snow matches use SSRTRayTracePass sheen on Ultra/High without double-GGX clearcoat overdraw
      pitchMat.clearcoat = 0.0;
      pitchMat.clearcoatRoughness = 0.72;
    }
    if ((pitchMat.clearcoat > 0) !== prevClearcoatOn) {
      pitchMat.needsUpdate = true;
    }
  };
  let trafficUpdateAccum = 0.04;

  return {
    group,
    updateJumbotron,
    setTeamColors,
    setQuality(quality: GraphicsQuality) {
      activeQuality = quality;
      const ratio = quality === 'ULTRA' ? 1 : quality === 'HIGH' ? 0.8 : quality === 'MEDIUM' ? 0.45 : 0.22;
      activeRainCount = Math.max(120, Math.round(rainCount * ratio));
      activeSplashCount = Math.max(8, Math.round(splashCount * ratio));
      activeSnowCount = Math.max(120, Math.round(snowCount * ratio));
      rainMesh.count = activeRainCount;
      splashMesh.count = activeSplashCount;
      snowGeo.setDrawRange(0, activeSnowCount);
      const flagRatio = quality === 'ULTRA' ? 0.72 : quality === 'HIGH' ? 0.52 : quality === 'MEDIUM' ? 0.32 : 0.16;
      if (giantFlagMesh && giantPoleMesh) {
        giantFlagMesh.count = Math.max(6, Math.round(giantFlagCount * flagRatio));
        giantPoleMesh.count = giantFlagMesh.count;
      }
      if (handFlagMesh && handPoleMesh) {
        handFlagMesh.count = Math.max(12, Math.round(handFlagCount * flagRatio));
        handPoleMesh.count = handFlagMesh.count;
      }
      if (crowdMesh && crowdLowerMesh && crowdHeadMesh && crowdArmsMesh && classicCrowdTotal > 0) {
        const cRatio = quality === 'ULTRA' ? 0.44 : quality === 'HIGH' ? 0.30 : quality === 'MEDIUM' ? 0.18 : 0.10;
        const cnt = Math.max(120, Math.round(classicCrowdTotal * cRatio));
        crowdMesh.count = cnt;
        crowdLowerMesh.count = cnt;
        crowdHeadMesh.count = cnt;
        crowdArmsMesh.count = cnt;
        crowdArmsMesh.visible = quality !== 'LOW';
      }
      const cityRatio = quality === 'ULTRA' ? 1 : quality === 'HIGH' ? 0.9 : quality === 'MEDIUM' ? 0.55 : 0.3;
      if (treeTrunkMesh && treeCanopyMesh) {
        treeTrunkMesh.count = Math.max(14, Math.round(treeCoordCount * cityRatio));
        treeCanopyMesh.count = treeTrunkMesh.count;
        if (treeUpperCanopyMesh) treeUpperCanopyMesh.count = treeTrunkMesh.count;
      }
      if (streetPoleMesh && streetLampMesh) {
        streetPoleMesh.count = Math.max(12, Math.round(lampSpotCount * cityRatio));
        streetLampMesh.count = streetPoleMesh.count;
      }
      if (carBodyMesh && carHeadMesh && carTailMesh) {
        carBodyMesh.visible = quality !== 'LOW';
        carHeadMesh.visible = quality !== 'LOW';
        carTailMesh.visible = quality !== 'LOW';
      }
      syncFloodLights();
      venueHooks?.setQuality(quality);
      refreshQualityMaterials();
    },
    applyAtmosphere(timeOfDay, weather) {
      activeTimeOfDay = timeOfDay;
      activeWeather = weather;
      const isDay = timeOfDay === 'DAY';
      const isSunset = timeOfDay === 'SUNSET';
      const isRain = weather === 'RAIN';
      const isSnow = weather === 'SNOW';

      rainMesh.visible = isRain;
      splashMesh.visible = isRain;
      snowMesh.visible = isSnow;
      pitchShaderUniforms.uRainWetness.value = isRain ? 1.0 : 0.0;
      pitchShaderUniforms.uSnowCoverage.value = isSnow ? 0.34 : 0.0;
      pitchShaderUniforms.uRoofShadowStrength.value =
        isDay && weather === 'CLEAR' && style !== 'TRAINING'
          ? style === 'MEGA'
            ? 0.88
            : style === 'CAULDRON'
              ? 0.56
              : style === 'COASTAL'
                ? 0.16
                : 0.62
          : 0.0;

      // Realistic overhead corner floodlights (auto-disabled during clear daytime for 0 PointLight cost!)
      activeFloodPower = isDay
        ? isRain
          ? 3.2
          : isSnow
            ? 2.0
            : 0.0
        : isSunset
          ? isRain
            ? 7.5
            : isSnow
              ? 6.0
              : 5.5
          : isRain
            ? 11.0
            : isSnow
              ? 9.5
              : 9.5;
      const floodTint = isSnow
        ? 0xd8ecff
        : isRain
          ? 0xcbe4ff
          : isSunset
            ? 0xffd7a8
            : 0xffeccf;
      floodLights.forEach((pl) => {
        pl.color.setHex(floodTint);
      });
      syncFloodLights();

      if (isDay && weather === 'CLEAR') {
        // Crisp bright broadcast afternoon
        sky.uniforms.uTopColor.value.setHex(0x286ec2);
        sky.uniforms.uMidColor.value.setHex(0x63a3de);
        sky.uniforms.uHorizonColor.value.setHex(0xd4e5f4);
        sky.uniforms.uSunDir.value.set(0.35, 0.72, -0.6).normalize();
        sky.uniforms.uSunColor.value.setHex(0xfff4d6);
        sky.uniforms.uCloudColor.value.setHex(0xeef5fc);
        sky.uniforms.uStarsOpacity.value = 0.0;
        sky.uniforms.uSunStrength.value = 0.75;
        sky.uniforms.uCloudDensity.value = 0.34;
        beamMat.uniforms.uIntensity.value = 0.0;
        flareMat.opacity = 0.0;
        if (roofLedMat) roofLedMat.emissiveIntensity = 0.12;
        if (bulbMat) bulbMat.emissiveIntensity = 0.18;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x0284c7);
          ledRibbonMat.emissiveIntensity = 0.34;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.03;
        if (streetLampMat) streetLampMat.emissiveIntensity = 0.06;
        outerMat.roughness = 0.9;
        outerMat.color.setHex(0xffffff);
        moteMat.color.setHex(0xfff2d6);
        moteMat.opacity = 0.12;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.0;
        pitchMat.clearcoatRoughness = 0.78;
        pitchMat.color.setHex(0xfbfdf4);
        apronMat.color.setHex(0x416e1d);
        grassUniforms.uTint.value.setHex(0x4e8222);
        pitchShaderUniforms.uPuddleSkyTint.value.setHex(0xa8ccee);
        pitchShaderUniforms.uSnowTint.value.setHex(0xffffff);
        snowUniforms.uColor.value.setHex(0xffffff);
        snowUniforms.uOpacity.value = 0.88;
      } else if (isDay && isRain) {
        // Overcast rainy daytime match with stadium floodlights warming up
        sky.uniforms.uTopColor.value.setHex(0x394b5e);
        sky.uniforms.uMidColor.value.setHex(0x556778);
        sky.uniforms.uHorizonColor.value.setHex(0x7c8c9c);
        sky.uniforms.uSunDir.value.set(0.2, 0.65, -0.7).normalize();
        sky.uniforms.uSunColor.value.setHex(0xc8d9ea);
        sky.uniforms.uCloudColor.value.setHex(0x5a6b7a);
        sky.uniforms.uStarsOpacity.value = 0.0;
        sky.uniforms.uSunStrength.value = 0.12;
        sky.uniforms.uCloudDensity.value = 0.82;
        beamMat.uniforms.uIntensity.value = 0.045;
        flareMat.opacity = 0.24;
        if (roofLedMat) roofLedMat.emissiveIntensity = 0.58;
        if (bulbMat) bulbMat.emissiveIntensity = 1.45;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x0369a1);
          ledRibbonMat.emissiveIntensity = 0.46;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.18;
        if (streetLampMat) streetLampMat.emissiveIntensity = 0.65;
        outerMat.roughness = 0.42;
        outerMat.color.setHex(0xd8e2ec);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.rainRoughness;
        pitchMat.clearcoat = 0.36;
        pitchMat.clearcoatRoughness = 0.24;
        pitchMat.color.setHex(0xe2efe0);
        apronMat.color.setHex(0x2f531a);
        grassUniforms.uTint.value.setHex(0x355c1d);
        pitchShaderUniforms.uPuddleSkyTint.value.setHex(0x9fb3c6);
      } else if (isDay && isSnow) {
        // Crisp winter snowfall afternoon — lush green field with light frost
        sky.uniforms.uTopColor.value.setHex(0x6d8aa6);
        sky.uniforms.uMidColor.value.setHex(0x9bb2c7);
        sky.uniforms.uHorizonColor.value.setHex(0xdbe6ef);
        sky.uniforms.uSunDir.value.set(0.25, 0.52, -0.82).normalize();
        sky.uniforms.uSunColor.value.setHex(0xeef6ff);
        sky.uniforms.uCloudColor.value.setHex(0xd4e1ec);
        sky.uniforms.uStarsOpacity.value = 0.0;
        sky.uniforms.uSunStrength.value = 0.18;
        sky.uniforms.uCloudDensity.value = 0.72;
        beamMat.uniforms.uIntensity.value = 0.032;
        flareMat.opacity = 0.18;
        if (roofLedMat) roofLedMat.emissiveIntensity = 0.46;
        if (bulbMat) bulbMat.emissiveIntensity = 1.15;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x38bdf8);
          ledRibbonMat.emissiveIntensity = 0.42;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.14;
        if (streetLampMat) streetLampMat.emissiveIntensity = 0.45;
        outerMat.roughness = 0.92;
        outerMat.color.setHex(0xdae6f0);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.05;
        pitchMat.clearcoatRoughness = 0.72;
        pitchMat.color.setHex(0xeaf2ea);
        apronMat.color.setHex(0x56725a);
        grassUniforms.uTint.value.setHex(0x5a7f56);
        pitchShaderUniforms.uSnowTint.value.setHex(0xf4f9ff);
        snowUniforms.uColor.value.setHex(0xf8fbff);
        snowUniforms.uOpacity.value = 0.85;
      } else if (isSunset && weather === 'CLEAR') {
        // Golden Hour Sunset sky dome + active warm broadcast stadium floodlights!
        sky.uniforms.uTopColor.value.setHex(0x1f2d5e);
        sky.uniforms.uMidColor.value.setHex(0x9b4d60);
        sky.uniforms.uHorizonColor.value.setHex(0xf29f58);
        sky.uniforms.uSunDir.value.set(-0.62, 0.14, -0.76).normalize();
        sky.uniforms.uSunColor.value.setHex(0xffc978);
        sky.uniforms.uCloudColor.value.setHex(0xc86d52);
        sky.uniforms.uStarsOpacity.value = 0.14;
        sky.uniforms.uSunStrength.value = 1.05;
        sky.uniforms.uCloudDensity.value = 0.48;
        beamMat.uniforms.uIntensity.value = 0.095;
        flareMat.opacity = 0.48;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.08;
        if (bulbMat) bulbMat.emissiveIntensity = 2.25;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0xf97316);
          ledRibbonMat.emissiveIntensity = 0.78;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.46;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.35;
        outerMat.roughness = 0.88;
        outerMat.color.setHex(0xffe0c4);
        moteMat.color.setHex(0xffd09a);
        moteMat.opacity = 0.24;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.0;
        pitchMat.clearcoatRoughness = 0.75;
        pitchMat.color.setHex(0xe8dec8);
        apronMat.color.setHex(0x3a521b);
        grassUniforms.uTint.value.setHex(0x47611e);
        pitchShaderUniforms.uPuddleSkyTint.value.setHex(0xd89464);
      } else if (isSunset && isRain) {
        // Dramatic amber-purple stormy dusk with bright floodlights
        sky.uniforms.uTopColor.value.setHex(0x1b1e36);
        sky.uniforms.uMidColor.value.setHex(0x4b3b54);
        sky.uniforms.uHorizonColor.value.setHex(0x9e6354);
        sky.uniforms.uSunDir.value.set(-0.56, 0.15, -0.81).normalize();
        sky.uniforms.uSunColor.value.setHex(0xf09b6c);
        sky.uniforms.uCloudColor.value.setHex(0x42384c);
        sky.uniforms.uStarsOpacity.value = 0.0;
        sky.uniforms.uSunStrength.value = 0.34;
        sky.uniforms.uCloudDensity.value = 0.82;
        beamMat.uniforms.uIntensity.value = 0.12;
        flareMat.opacity = 0.52;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.15;
        if (bulbMat) bulbMat.emissiveIntensity = 2.4;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0xf59e0b);
          ledRibbonMat.emissiveIntensity = 0.78;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.54;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.55;
        outerMat.roughness = 0.38;
        outerMat.color.setHex(0x948088);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.rainRoughness;
        pitchMat.clearcoat = 0.38;
        pitchMat.clearcoatRoughness = 0.22;
        pitchMat.color.setHex(0xd4c4ba);
        apronMat.color.setHex(0x283c1a);
        grassUniforms.uTint.value.setHex(0x31461e);
        pitchShaderUniforms.uPuddleSkyTint.value.setHex(0xb47c6c);
      } else if (isSunset && isSnow) {
        // Rose-gold alpenglow snowfall dusk under warm floodlights
        sky.uniforms.uTopColor.value.setHex(0x323b66);
        sky.uniforms.uMidColor.value.setHex(0x8a6d8c);
        sky.uniforms.uHorizonColor.value.setHex(0xe8b09c);
        sky.uniforms.uSunDir.value.set(-0.55, 0.16, -0.82).normalize();
        sky.uniforms.uSunColor.value.setHex(0xffd2b4);
        sky.uniforms.uCloudColor.value.setHex(0xc29aa6);
        sky.uniforms.uStarsOpacity.value = 0.1;
        sky.uniforms.uSunStrength.value = 0.44;
        sky.uniforms.uCloudDensity.value = 0.68;
        beamMat.uniforms.uIntensity.value = 0.1;
        flareMat.opacity = 0.46;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.05;
        if (bulbMat) bulbMat.emissiveIntensity = 2.2;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0xfb923c);
          ledRibbonMat.emissiveIntensity = 0.72;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.46;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.3;
        outerMat.roughness = 0.9;
        outerMat.color.setHex(0xbca0a8);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.06;
        pitchMat.clearcoatRoughness = 0.7;
        pitchMat.color.setHex(0xdcd0cc);
        apronMat.color.setHex(0x525654);
        grassUniforms.uTint.value.setHex(0x526250);
        pitchShaderUniforms.uSnowTint.value.setHex(0xf8dcd4);
        snowUniforms.uColor.value.setHex(0xffebe6);
        snowUniforms.uOpacity.value = 0.84;
      } else if (!isDay && isRain) {
        // Stormy floodlit night match with vivid stadium beams against dark sky
        sky.uniforms.uTopColor.value.setHex(0x060b14);
        sky.uniforms.uMidColor.value.setHex(0x121e2e);
        sky.uniforms.uHorizonColor.value.setHex(0x1c2c40);
        sky.uniforms.uSunDir.value.set(-0.2, 0.6, -0.78).normalize();
        sky.uniforms.uSunColor.value.setHex(0x7aa4d4);
        sky.uniforms.uCloudColor.value.setHex(0x1a2635);
        sky.uniforms.uStarsOpacity.value = 0.0;
        sky.uniforms.uSunStrength.value = 0.05;
        sky.uniforms.uCloudDensity.value = 0.78;
        beamMat.uniforms.uIntensity.value = 0.145;
        flareMat.opacity = 0.58;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.35;
        if (bulbMat) bulbMat.emissiveIntensity = 2.65;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x0284c7);
          ledRibbonMat.emissiveIntensity = 0.85;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.66;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.9;
        outerMat.roughness = 0.36;
        outerMat.color.setHex(0x6c7c8e);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.rainRoughness;
        pitchMat.clearcoat = 0.38;
        pitchMat.clearcoatRoughness = 0.22;
        pitchMat.color.setHex(0xc8dcd0);
        apronMat.color.setHex(0x1f3a15);
        grassUniforms.uTint.value.setHex(0x254418);
        pitchShaderUniforms.uPuddleSkyTint.value.setHex(0x3e5c82);
      } else if (!isDay && isSnow) {
        // Deep winter night match under cool floodlights
        sky.uniforms.uTopColor.value.setHex(0x071222);
        sky.uniforms.uMidColor.value.setHex(0x13273e);
        sky.uniforms.uHorizonColor.value.setHex(0x29445f);
        sky.uniforms.uSunDir.value.set(0.28, 0.46, -0.84).normalize();
        sky.uniforms.uSunColor.value.setHex(0xd9ecff);
        sky.uniforms.uCloudColor.value.setHex(0x2d435a);
        sky.uniforms.uStarsOpacity.value = 0.15;
        sky.uniforms.uSunStrength.value = 0.08;
        sky.uniforms.uCloudDensity.value = 0.7;
        beamMat.uniforms.uIntensity.value = 0.13;
        flareMat.opacity = 0.54;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.25;
        if (bulbMat) bulbMat.emissiveIntensity = 2.5;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x7dd3fc);
          ledRibbonMat.emissiveIntensity = 0.82;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.58;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.7;
        outerMat.roughness = 0.9;
        outerMat.color.setHex(0x7c8fa0);
        moteMat.opacity = 0.0;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.06;
        pitchMat.clearcoatRoughness = 0.7;
        pitchMat.color.setHex(0xc8dad4);
        apronMat.color.setHex(0x3a524c);
        grassUniforms.uTint.value.setHex(0x416052);
        pitchShaderUniforms.uSnowTint.value.setHex(0xc8dcf4);
        snowUniforms.uColor.value.setHex(0xdceaff);
        snowUniforms.uOpacity.value = 0.82;
      } else {
        // Authentic dark-sky starry night match with crisp glowing stadium floodlights
        sky.uniforms.uTopColor.value.setHex(0x040914);
        sky.uniforms.uMidColor.value.setHex(0x0c1e36);
        sky.uniforms.uHorizonColor.value.setHex(0x1b324a);
        sky.uniforms.uSunDir.value.set(0.32, 0.44, -0.84).normalize();
        sky.uniforms.uSunColor.value.setHex(0xcfe0f5);
        sky.uniforms.uCloudColor.value.setHex(0x1c3048);
        sky.uniforms.uStarsOpacity.value = 0.9;
        sky.uniforms.uSunStrength.value = 0.14;
        sky.uniforms.uCloudDensity.value = 0.46;
        beamMat.uniforms.uIntensity.value = 0.115;
        flareMat.opacity = 0.52;
        if (roofLedMat) roofLedMat.emissiveIntensity = 1.25;
        if (bulbMat) bulbMat.emissiveIntensity = 2.45;
        if (ledRibbonMat) {
          ledRibbonMat.emissive.setHex(0x0ea5e9);
          ledRibbonMat.emissiveIntensity = 0.78;
        }
        if (bldgMat) bldgMat.emissiveIntensity = 0.6;
        if (streetLampMat) streetLampMat.emissiveIntensity = 1.8;
        outerMat.roughness = 0.88;
        outerMat.color.setHex(0x6d7c8e);
        moteMat.color.setHex(0xddeaff);
        moteMat.opacity = 0.22;
        pitchMat.roughnessMap = pMaps.roughness;
        pitchMat.clearcoat = 0.0;
        pitchMat.clearcoatRoughness = 0.75;
        pitchMat.color.setHex(0xdce6d4);
        apronMat.color.setHex(0x264415);
        grassUniforms.uTint.value.setHex(0x2e541a);
      }
      venueHooks?.applyAtmosphere(timeOfDay, weather);
      refreshQualityMaterials();
    },
    setPitchWear(wear: number) {
      pitchShaderUniforms.uPitchWear.value = THREE.MathUtils.clamp(wear, 0, 1);
    },
    triggerGoalRipple(side, z, y, teamHex, accentHex) {
      const t = side === 'LEFT' ? leftNet : rightNet;
      t.ripple = 1.0;
      t.hitZ = side === 'LEFT' ? -z : z;
      t.hitY = y;
      const pHex = teamHex ?? (side === 'RIGHT' ? homeTeamHex : awayTeamHex);
      const aHex = accentHex ?? (side === 'RIGHT' ? homeAccentHex : awayAccentHex);
      goalFlashPrimary = new THREE.Color(pHex).getHex();
      goalFlashSecondary = new THREE.Color(aHex).getHex();
      launchConfetti(side, pHex, aHex);
    },
    update(dt, elapsed, goalBoost) {
      sky.uniforms.uTime.value = elapsed;
      grassUniforms.uTime.value = elapsed;
      flagUniforms.uTime.value = elapsed;

      applyNetRipple(leftNet, dt, elapsed);
      applyNetRipple(rightNet, dt, elapsed);

      // Update tumbling goal celebration confetti cannons (auto-hides after 5.4s!)
      if (confettiTimer > 0) {
        confettiTimer -= dt;
        if (confettiTimer <= 0) {
          confettiMesh.visible = false;
        } else {
          const drag = Math.pow(0.45, dt);
          for (let i = 0; i < confettiCount; i++) {
            const p = confettiPieces[i];
            p.vx *= drag;
            p.vz *= drag;
            p.vy = Math.max(-3.2, p.vy - 9.2 * dt);
            p.vx += Math.sin(elapsed * 4.5 + i * 0.7) * 1.1 * dt;
            p.vz += Math.cos(elapsed * 3.8 + i * 1.1) * 0.9 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (p.y < 0.05) {
              p.y = 0.05;
              p.vx *= 0.6;
              p.vz *= 0.6;
              p.vy = 0;
            } else {
              p.rx += p.vrx * dt;
              p.ry += p.vry * dt;
              p.rz += p.vrz * dt;
            }
            _p.set(p.x, p.y, p.z);
            _e.set(p.rx, p.ry, p.rz);
            _q.setFromEuler(_e);
            const fade = confettiTimer < 1.2 ? confettiTimer / 1.2 : 1.0;
            _sc.set(p.sc * fade, p.sc * fade, p.sc * fade);
            _m.compose(_p, _q, _sc);
            confettiMesh.setMatrixAt(i, _m);
          }
          confettiMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // Dynamic animated perimeter LED advertising boards + team-color reactive ribbons!
      if (adTex && adMat) {
        adTex.offset.x = (elapsed * (goalBoost > 0.15 ? 0.32 : 0.055)) % 1;
        if (goalBoost > 0.15) {
          adMat.emissive.setHex(Math.sin(elapsed * 16) > 0 ? goalFlashPrimary : goalFlashSecondary);
          adMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 22) * 0.25;
        } else {
          adMat.emissive.setHex(0xffffff);
          adMat.emissiveIntensity =
            (activeTimeOfDay === 'DAY' ? 0.36 : activeTimeOfDay === 'SUNSET' ? 0.62 : 0.72) +
            Math.sin(elapsed * 3.1) * 0.08;
        }
      }

      if (ledRibbonMat) {
        if (goalBoost > 0.15) {
          ledRibbonMat.emissive.setHex(Math.sin(elapsed * 15) > 0 ? goalFlashPrimary : goalFlashSecondary);
          ledRibbonMat.emissiveIntensity = 1.55;
        } else if (activeWeather === 'SNOW') {
          ledRibbonMat.emissive.setHex(activeTimeOfDay === 'DAY' ? 0x38bdf8 : activeTimeOfDay === 'SUNSET' ? 0xfb923c : 0x7dd3fc);
          ledRibbonMat.emissiveIntensity =
            (activeTimeOfDay === 'DAY' ? 0.42 : activeTimeOfDay === 'SUNSET' ? 0.74 : 0.88) +
            Math.sin(elapsed * 2.2) * 0.1;
        } else if (activeWeather === 'RAIN') {
          ledRibbonMat.emissive.setHex(activeTimeOfDay === 'DAY' ? 0x0369a1 : activeTimeOfDay === 'SUNSET' ? 0xf59e0b : 0x0284c7);
          ledRibbonMat.emissiveIntensity =
            (activeTimeOfDay === 'DAY' ? 0.46 : activeTimeOfDay === 'SUNSET' ? 0.82 : 0.92) +
            Math.sin(elapsed * 2.8) * 0.12;
        } else {
          ledRibbonMat.emissive.setHex(activeTimeOfDay === 'DAY' ? 0x0284c7 : activeTimeOfDay === 'SUNSET' ? 0xf97316 : 0x0ea5e9);
          ledRibbonMat.emissiveIntensity =
            (activeTimeOfDay === 'DAY' ? 0.34 : activeTimeOfDay === 'SUNSET' ? 0.76 : 0.84) +
            Math.sin(elapsed * 2.0) * 0.1;
        }
      }

      // Livelier crowd camera flash sparkles (brighter at Sunset/Night & exploding on goals!)
      if (flashMat) {
        if (activeQuality !== 'LOW') {
          flashMat.size = (activeTimeOfDay === 'DAY' ? 0.9 : 1.2) + goalBoost * 0.9;
          flashMat.opacity =
            (activeQuality === 'MEDIUM' ? 0.14 : 0.24) +
            Math.abs(Math.sin(elapsed * (goalBoost > 0.15 ? 20 : 8))) *
              ((activeTimeOfDay === 'DAY' ? 0.22 : 0.36) + goalBoost * 0.28);
        } else {
          flashMat.opacity = 0;
        }
      }

      // Slight atmospheric dust drift & corner pyro smoke puffs on goals / dusk / night stadium atmosphere
      if (activeQuality !== 'LOW' && moteMat.opacity > 0.01) {
        motePoints.rotation.y = elapsed * 0.015;
      }
      if (pyroSmokeSprites.length > 0) {
        const showSmoke =
          activeQuality !== 'LOW' && (goalBoost > 0.12 || activeTimeOfDay !== 'DAY');
        const smokeOp =
          goalBoost > 0.12
            ? Math.min(0.62, goalBoost * 0.56)
            : activeTimeOfDay !== 'DAY'
              ? activeQuality === 'ULTRA'
                ? 0.095
                : 0.06
              : 0.0;
        pyroSmokeMat.opacity = smokeOp;
        for (let i = 0; i < pyroSmokeSprites.length; i++) {
          const sp = pyroSmokeSprites[i];
          sp.visible = showSmoke;
          if (!showSmoke) continue;
          const d = pyroSmokeData[i];
          const cycle = ((elapsed * d.speed + d.phase) % 3.2) / 3.2;
          const lift = goalBoost > 0.12 ? cycle * 6.5 : cycle * 3.4;
          sp.position.set(
            d.baseX + Math.sin(elapsed * 1.1 + d.phase) * 0.85,
            0.75 + lift,
            d.baseZ + Math.cos(elapsed * 0.9 + d.phase) * 0.85
          );
          const sc = d.scale * (0.68 + cycle * (goalBoost > 0.12 ? 1.45 : 0.75));
          sp.scale.set(sc, sc, 1);
        }
      }

      // GPU-driven rain streaks + splash rings + puddle ripple timer (0 CPU matrix churn!)
      if (activeWeather === 'RAIN') {
        pitchShaderUniforms.uRainTime.value = elapsed;
        rainUniforms.uTime.value = elapsed;
        splashUniforms.uTime.value = elapsed;
        if (activeTimeOfDay !== 'DAY' && activeQuality !== 'LOW') {
          lightningTimer -= dt;
          if (lightningTimer <= 0 && Math.random() < dt * 0.14) {
            sky.uniforms.uLightning.value = 1.0;
            lightningTimer = 4.5 + Math.random() * 6;
          }
          sky.uniforms.uLightning.value *= Math.pow(0.03, dt);
        } else {
          sky.uniforms.uLightning.value = 0;
        }
      } else if (activeWeather === 'SNOW') {
        sky.uniforms.uLightning.value = 0;
        snowUniforms.uTime.value = elapsed;
      } else {
        sky.uniforms.uLightning.value = 0;
      }

      // GPU-driven crowd jumping, arm cheering, Mexican wave, and waving bandeirões (0 CPU matrix churn!)
      crowdShaderUniforms.uCrowdTime.value = elapsed;
      const targetExcitement = THREE.MathUtils.clamp(goalBoost, 0, 1);
      crowdShaderUniforms.uExcitement.value = THREE.MathUtils.lerp(
        crowdShaderUniforms.uExcitement.value,
        targetExcitement,
        Math.min(1, dt * 6)
      );
      venueHooks?.update(dt, elapsed, goalBoost);

      // Animate ring-road city cars cleanly around the stadium perimeter avenue (CLASSIC only, throttled to ~30 Hz)
      trafficUpdateAccum += dt;
      if (isClassic && activeQuality !== 'LOW' && carBodyMesh && carHeadMesh && carTailMesh && trafficUpdateAccum >= 0.033) {
        trafficUpdateAccum = 0;
        const halfW = 91;
        const zTop = -71;
        const zBot = 62;
        const spanZ = zBot - zTop;
        const spanX = halfW * 2;
        const perim = (spanX + spanZ) * 2;
        for (let i = 0; i < trafficCount; i++) {
          const cs = carSeeds[i];
          const prog = ((cs.t + elapsed * cs.speed * cs.dir) % 1 + 1) % 1;
          let d = prog * perim;
          let cx = 0;
          let cz = 0;
          let yaw = 0;
          const off = cs.laneOffset;
          if (d < spanX) {
            cx = -halfW + d;
            cz = zTop - off;
            yaw = cs.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          } else if ((d -= spanX) < spanZ) {
            cx = halfW + off;
            cz = zTop + d;
            yaw = cs.dir > 0 ? 0 : Math.PI;
          } else if ((d -= spanZ) < spanX) {
            cx = halfW - d;
            cz = zBot + off;
            yaw = cs.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            d -= spanX;
            cx = -halfW - off;
            cz = zBot - d;
            yaw = cs.dir > 0 ? Math.PI : 0;
          }

          _e.set(0, yaw, 0);
          _q.setFromEuler(_e);
          _sc.set(1, 1, 1);
          _p.set(cx, 0.36, cz);
          _m.compose(_p, _q, _sc);
          carBodyMesh.setMatrixAt(i, _m);

          const fx = Math.sin(yaw);
          const fz = Math.cos(yaw);
          _p.set(cx + fx * 1.82, 0.32, cz + fz * 1.82);
          _m.compose(_p, _q, _sc);
          carHeadMesh.setMatrixAt(i, _m);

          _p.set(cx - fx * 1.82, 0.36, cz - fz * 1.82);
          _m.compose(_p, _q, _sc);
          carTailMesh.setMatrixAt(i, _m);
        }
        carBodyMesh.instanceMatrix.needsUpdate = true;
        carHeadMesh.instanceMatrix.needsUpdate = true;
        carTailMesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      venueHooks?.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
