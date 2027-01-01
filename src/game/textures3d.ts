import * as THREE from 'three';

/**
 * Converts a grayscale height canvas into a crisp tangent-space NormalMap texture
 * using a 3x3 Sobel filter for genuine PBR relief under low-angle floodlights.
 */
export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.0,
  maxAnisotropy = 4,
  wrap = false
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = wrap ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const cy = wrap ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return srcData[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const nx = -dX * strength;
      const ny = dY * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = maxAnisotropy;
  return tex;
}

let cachedMicroGrass: {
  detailMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;

/**
 * Generates (and caches) a seamlessly tileable 512x512 high-frequency grass blade micro-detail
 * albedo + micro-normal pair so broadcast and close-up cameras resolve crisp grass blades
 * with instant match load times.
 */
export function createMicroGrassTextures(maxAnisotropy = 8): {
  detailMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  if (cachedMicroGrass) {
    if (cachedMicroGrass.detailMap.anisotropy < maxAnisotropy) {
      cachedMicroGrass.detailMap.anisotropy = maxAnisotropy;
      cachedMicroGrass.normalMap.anisotropy = maxAnisotropy;
    }
    return cachedMicroGrass;
  }

  const s = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = s;
  aCanvas.height = s;
  const aCtx = aCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = s;
  hCanvas.height = s;
  const hCtx = hCanvas.getContext('2d')!;

  // Balanced neutral base (~0.48 linear luminance) so blades pop darkly & brightly without darkening the pitch
  aCtx.fillStyle = '#B8C2AB';
  aCtx.fillRect(0, 0, s, s);
  hCtx.fillStyle = '#7C7C7C';
  hCtx.fillRect(0, 0, s, s);

  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 18,000 crisp, seamlessly wrapped individual grass blades + dark root crevices
  for (let i = 0; i < 18000; i++) {
    const bx = rand() * s;
    const by = rand() * s;
    const ang = (rand() - 0.5) * 1.35 + (i % 2 === 0 ? 0.22 : -0.22);
    const len = 3.2 + rand() * 5.8;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const lw = 0.85 + rand() * 0.9;

    const mod = i % 10;
    let aCol: string;
    let hVal: number;
    if (mod === 0 || mod === 1) {
      aCol = 'rgba(62, 74, 46, 0.72)';
      hVal = 42 + Math.floor(rand() * 28);
    } else if (mod === 2 || mod === 3) {
      aCol = 'rgba(246, 252, 236, 0.68)';
      hVal = 192 + Math.floor(rand() * 52);
    } else if (mod <= 6) {
      aCol = 'rgba(202, 218, 178, 0.62)';
      hVal = 148 + Math.floor(rand() * 34);
    } else {
      aCol = 'rgba(116, 134, 92, 0.62)';
      hVal = 92 + Math.floor(rand() * 32);
    }

    const hCol = `rgb(${hVal},${hVal},${hVal})`;
    const wrapOffsets = (bx < 12 || bx > s - 12 || by < 12 || by > s - 12)
      ? [-s, 0, s]
      : [0];

    for (const ox of wrapOffsets) {
      for (const oy of wrapOffsets) {
        if (ox !== 0 && bx + ox > 12 && bx + ox < s - 12) continue;
        if (oy !== 0 && by + oy > 12 && by + oy < s - 12) continue;
        const px = bx + ox;
        const py = by + oy;

        aCtx.strokeStyle = aCol;
        aCtx.lineWidth = lw;
        aCtx.beginPath();
        aCtx.moveTo(px, py);
        aCtx.lineTo(px + dx, py + dy);
        aCtx.stroke();

        hCtx.strokeStyle = hCol;
        hCtx.lineWidth = lw;
        hCtx.beginPath();
        hCtx.moveTo(px, py);
        hCtx.lineTo(px + dx, py + dy);
        hCtx.stroke();
      }
    }
  }

  const detailMap = new THREE.CanvasTexture(aCanvas);
  detailMap.colorSpace = THREE.SRGBColorSpace;
  detailMap.wrapS = THREE.RepeatWrapping;
  detailMap.wrapT = THREE.RepeatWrapping;
  detailMap.anisotropy = maxAnisotropy;

  const normalMap = heightCanvasToNormalTexture(hCanvas, 1.85, maxAnisotropy, true);
  cachedMicroGrass = { detailMap, normalMap };
  return cachedMicroGrass;
}

/**
 * Generates an intense optical starburst glow texture for floodlight sprites.
 */
export function createFloodlightFlareTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const half = s / 2;

  const core = ctx.createRadialGradient(half, half, 2, half, half, half);
  core.addColorStop(0.0, 'rgba(255, 252, 240, 1.0)');
  core.addColorStop(0.14, 'rgba(255, 244, 210, 0.85)');
  core.addColorStop(0.35, 'rgba(255, 230, 170, 0.28)');
  core.addColorStop(0.7, 'rgba(180, 215, 255, 0.08)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, s, s);

  // Subtle horizontal anamorphic broadcast lens streak
  const streak = ctx.createLinearGradient(0, half, s, half);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.3, 'rgba(220,240,255,0.16)');
  streak.addColorStop(0.5, 'rgba(255,250,235,0.52)');
  streak.addColorStop(0.7, 'rgba(220,240,255,0.16)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, half - 5, s, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates paired skyscraper facade textures:
 * - albedoMap: daytime architectural concrete/glass bands (tinted per building via instanceColor)
 * - emissiveMap: warm & cool lit office/apartment windows for night atmosphere
 */
export function createCityFacadeTextures(maxAnisotropy = 4): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;

  // Base daytime concrete / curtain-wall tone (light neutral so instanceColor tints cleanly!)
  aCtx.fillStyle = '#B8C4D0';
  aCtx.fillRect(0, 0, w, h);

  // Dark night facade base
  eCtx.fillStyle = '#04070D';
  eCtx.fillRect(0, 0, w, h);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Floor slab spandrel bands & subtle vertical mullions
  for (let y = 0; y < h; y += 16) {
    aCtx.fillStyle = 'rgba(22, 32, 46, 0.24)';
    aCtx.fillRect(0, y, w, 4);
  }
  for (let x = 0; x < w; x += 16) {
    aCtx.fillStyle = 'rgba(18, 28, 40, 0.14)';
    aCtx.fillRect(x, 0, 2, h);
  }

  for (let y = 6; y < h - 6; y += 16) {
    const floorLitProb = 0.28 + rand() * 0.44;
    for (let x = 4; x < w - 4; x += 16) {
      // Recessed daytime glass pane shading
      const skyTint = 0.32 + rand() * 0.26;
      aCtx.fillStyle = `rgba(38, 62, 88, ${skyTint.toFixed(2)})`;
      aCtx.fillRect(x, y, 10, 8);

      // Subtle daytime window highlight
      if (rand() < 0.3) {
        aCtx.fillStyle = 'rgba(210, 232, 255, 0.22)';
        aCtx.fillRect(x, y, 10, 3);
      }

      // Lit night window (never fills entire grid so skyline feels organic)
      if (rand() < floorLitProb) {
        const warm = rand() < 0.68;
        const alpha = 0.42 + rand() * 0.56;
        eCtx.fillStyle = warm
          ? `rgba(255, 218, 140, ${alpha.toFixed(2)})`
          : `rgba(170, 222, 255, ${alpha.toFixed(2)})`;
        eCtx.fillRect(x, y, 10, 7);
      }
    }
  }

  const albedoMap = new THREE.CanvasTexture(aCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  return { albedoMap, emissiveMap };
}

/**
 * Generates an urban neighborhood ground texture (stadium concrete esplanade,
 * 4-lane perimeter boulevard, radial avenues, sidewalks, parks, and city blocks)
 * mapped across the 660m x 660m surrounding terrain plane.
 */
export function createCityGroundTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const worldSize = 660;
  const toPx = (m: number) => ((m + worldSize * 0.5) / worldSize) * s;
  const mToPx = (m: number) => (m / worldSize) * s;

  // Urban city block ground (concrete/urban turf blend)
  ctx.fillStyle = '#1E272B';
  ctx.fillRect(0, 0, s, s);

  // Subtle city grid blocks & landscaped median strips
  const blockStep = 58;
  for (let gx = -300; gx <= 300; gx += blockStep) {
    for (let gz = -300; gz <= 300; gz += blockStep) {
      const px = toPx(gx);
      const pz = toPx(gz);
      const bs = mToPx(blockStep - 12);
      const isPark = Math.abs(gx * 7 + gz * 13) % 5 === 0;
      ctx.fillStyle = isPark ? '#1E3826' : '#252E36';
      ctx.fillRect(px + mToPx(6), pz + mToPx(6), bs, bs);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + mToPx(6), pz + mToPx(6), bs, bs);
    }
  }

  // Secondary neighborhood street grid (dark asphalt)
  ctx.fillStyle = '#151A22';
  for (let g = -300; g <= 300; g += blockStep) {
    ctx.fillRect(toPx(g - 4.5), 0, mToPx(9), s);
    ctx.fillRect(0, toPx(g - 4.5), s, mToPx(9));
  }

  // Primary 4-lane radial avenues (N/S and E/W corridors)
  ctx.fillStyle = '#12171E';
  ctx.fillRect(toPx(-8.5), 0, mToPx(17), s);
  ctx.fillRect(0, toPx(-8.5), s, mToPx(17));

  // Green median along main boulevards
  ctx.fillStyle = '#234229';
  ctx.fillRect(toPx(-1.1), 0, mToPx(2.2), s);
  ctx.fillRect(0, toPx(-1.1), s, mToPx(2.2));

  // Stadium Perimeter Ring Avenue (loops completely around stadium complex)
  const ringL = -91;
  const ringR = 91;
  const ringT = -71;
  const ringB = 62;
  const roadW = 14;

  // Sidewalk outer & inner border
  ctx.strokeStyle = '#333F4B';
  ctx.lineWidth = mToPx(roadW + 6);
  ctx.strokeRect(toPx(ringL), toPx(ringT), mToPx(ringR - ringL), mToPx(ringB - ringT));

  // Ring asphalt surface
  ctx.strokeStyle = '#141921';
  ctx.lineWidth = mToPx(roadW);
  ctx.strokeRect(toPx(ringL), toPx(ringT), mToPx(ringR - ringL), mToPx(ringB - ringT));

  // Dashed lane lines on perimeter ring & radial avenues
  ctx.save();
  ctx.strokeStyle = 'rgba(235, 240, 245, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 7]);
  ctx.strokeRect(toPx(ringL), toPx(ringT), mToPx(ringR - ringL), mToPx(ringB - ringT));

  ctx.beginPath();
  ctx.moveTo(toPx(-4.5), 0);
  ctx.lineTo(toPx(-4.5), s);
  ctx.moveTo(toPx(4.5), 0);
  ctx.lineTo(toPx(4.5), s);
  ctx.moveTo(0, toPx(-4.5));
  ctx.lineTo(s, toPx(-4.5));
  ctx.moveTo(0, toPx(4.5));
  ctx.lineTo(s, toPx(4.5));
  ctx.stroke();
  ctx.restore();

  // Central concrete Stadium Esplanade Plaza inside the ring road
  const px0 = toPx(-84);
  const pz0 = toPx(-64);
  const pw = mToPx(168);
  const ph = mToPx(119);
  ctx.fillStyle = '#2B3642';
  ctx.fillRect(px0, pz0, pw, ph);

  // Esplanade radial concrete paving joints
  ctx.strokeStyle = 'rgba(15, 23, 34, 0.42)';
  ctx.lineWidth = 1;
  for (let x = -80; x <= 80; x += 10) {
    ctx.beginPath();
    ctx.moveTo(toPx(x), pz0);
    ctx.lineTo(toPx(x), pz0 + ph);
    ctx.stroke();
  }
  for (let z = -60; z <= 52; z += 10) {
    ctx.beginPath();
    ctx.moveTo(px0, toPx(z));
    ctx.lineTo(px0 + pw, toPx(z));
    ctx.stroke();
  }

  // Painted pedestrian crosswalk stripes at South, West, East & North plaza gates
  ctx.fillStyle = 'rgba(228, 234, 240, 0.42)';
  for (let k = -3; k <= 3; k++) {
    ctx.fillRect(toPx(k * 2.2 - 0.5), toPx(ringB - 4), mToPx(1.1), mToPx(8));
    ctx.fillRect(toPx(k * 2.2 - 0.5), toPx(ringT - 4), mToPx(1.1), mToPx(8));
    ctx.fillRect(toPx(ringL - 4), toPx(k * 2.2 - 0.5), mToPx(8), mToPx(1.1));
    ctx.fillRect(toPx(ringR - 4), toPx(k * 2.2 - 0.5), mToPx(8), mToPx(1.1));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an illuminated distant skyscraper facade texture (night city skyline).
 */
export function createSkyscraperWindowTexture(): THREE.CanvasTexture {
  return createCityFacadeTextures().emissiveMap;
}

/**
 * Generates a bright bokeh camera-flash spark texture for stadium crowd flashes.
 */
export function createFlashSparkTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const half = s / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(235,245,255,0.85)');
  g.addColorStop(0.6, 'rgba(180,220,255,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft elliptical ring splash texture for rain drops hitting the wet pitch.
 */
export function createRainSplashTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = 'rgba(210, 235, 255, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a seamlessly tileable stadium tier texture featuring individual molded seat backs,
 * shaded concrete risers, and bright safety-striped concrete stair aisles.
 */
export function createStandSeatTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Base concrete tier shadow
  ctx.fillStyle = '#0D1724';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete riser & tread shading across 4 seat rows per tile
  const rowCount = 4;
  const rowH = h / rowCount;
  const cols = 16;
  const seatW = w / cols;

  for (let r = 0; r < rowCount; r++) {
    const ry = r * rowH;
    // Shaded concrete walkway strip at bottom of row
    ctx.fillStyle = '#182433';
    ctx.fillRect(0, ry + rowH * 0.56, w, rowH * 0.44);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, ry + rowH * 0.56, w, 2);

    for (let col = 0; col < cols; col++) {
      const sx = col * seatW;
      // Leave concrete aisle stairwells at col 0 & col 8
      if (col === 0 || col === 8) {
        ctx.fillStyle = '#2B3646';
        ctx.fillRect(sx, ry, seatW, rowH);
        // Individual concrete steps & yellow safety edge stripes
        for (let st = 0; st < 3; st++) {
          const sy = ry + (st * rowH) / 3;
          ctx.fillStyle = st % 2 === 0 ? '#364354' : '#263140';
          ctx.fillRect(sx + 2, sy, seatW - 4, rowH / 3);
          ctx.fillStyle = 'rgba(245, 183, 0, 0.72)';
          ctx.fillRect(sx + 3, sy + rowH / 3 - 3, seatW - 6, 2.5);
        }
        continue;
      }

      // Molded stadium seat back (light neutral tint so material color tints cleanly)
      const jitter = ((r * 13 + col * 29) % 5) * 4;
      const shade = 215 + jitter;
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(sx + 3, ry + 5, seatW - 6, rowH * 0.48);

      // Top highlight lip + center lumbar contour crease
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(sx + 4, ry + 5, seatW - 8, 3);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(sx + seatW * 0.5 - 1, ry + 9, 2, rowH * 0.36);

      // Seat fold / pan shadow underneath
      ctx.fillStyle = 'rgba(6, 12, 20, 0.62)';
      ctx.fillRect(sx + 3, ry + rowH * 0.52, seatW - 6, 5);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft billowing radial puff texture for stadium atmospheric haze & goal pyro smoke.
 */
export function createSmokePuffTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const half = s / 2;

  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  g.addColorStop(0.0, 'rgba(245, 250, 255, 0.62)');
  g.addColorStop(0.4, 'rgba(226, 236, 248, 0.32)');
  g.addColorStop(0.75, 'rgba(200, 218, 235, 0.10)');
  g.addColorStop(1.0, 'rgba(200, 218, 235, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
