import * as THREE from 'three';
import type { TeamKit, TimeOfDay, Weather } from './types';

export interface PreMatchIntro3D {
  group: THREE.Group;
  setTeamColors: (homeKit: TeamKit, awayKit: TeamKit) => void;
  setVisible: (visible: boolean) => void;
  update: (
    introTime: number,
    dt: number,
    timeOfDay: TimeOfDay,
    weather: Weather
  ) => void;
  dispose: () => void;
}

interface TractorUnit {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Mesh[];
  aeratorDrum: THREE.Mesh;
  stripMesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  dirX: number;
  speed: number;
}

interface WalkingZelador {
  root: THREE.Group;
  lLeg: THREE.Group;
  rLeg: THREE.Group;
  lArm: THREE.Group;
  rArm: THREE.Group;
  toolWheel: THREE.Mesh;
  baseX: number;
  baseZ: number;
  dirX: number;
  speed: number;
  phaseOffset: number;
}

interface SprinklerUnit {
  turret: THREE.Group;
  head: THREE.Group;
  jetGroup: THREE.Group;
  phaseOffset: number;
}

interface TeamBusUnit {
  root: THREE.Group;
  cabin: THREE.Group;
  wheels: THREE.Mesh[];
  door: THREE.Mesh;
  doorGlowMat: THREE.MeshBasicMaterial;
  liveryMat: THREE.MeshStandardMaterial;
  liveryTex: THREE.CanvasTexture | null;
  headlightMat: THREE.MeshBasicMaterial;
  parkX: number;
  startZ: number;
  parkZ: number;
  doorSide: -1 | 1;
}

function createBusLiveryTexture(kit: TeamKit): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base metallic coach paint in club primary color
  ctx.fillStyle = kit.primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical coach sheen
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Sweeping dynamic diagonal accent stripe in club secondary color
  ctx.fillStyle = kit.secondary;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(w, 215);
  ctx.lineTo(w, 278);
  ctx.lineTo(0, 362);
  ctx.closePath();
  ctx.fill();

  // Thin crisp gold/white accent pinstripe
  ctx.fillStyle = kit.numberColor || '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(0, 364);
  ctx.lineTo(w, 280);
  ctx.lineTo(w, 290);
  ctx.lineTo(0, 376);
  ctx.fill();

  // Lower skirt & luggage compartment seams
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(0, 412, w, 100);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 3;
  for (let x = 140; x < w; x += 155) {
    ctx.beginPath();
    ctx.moveTo(x, 340);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Dark tinted panoramic coach window band (top half)
  ctx.fillStyle = '#090D16';
  ctx.fillRect(28, 42, w - 56, 152);
  const glassGrad = ctx.createLinearGradient(0, 42, 0, 194);
  glassGrad.addColorStop(0, 'rgba(148, 163, 184, 0.24)');
  glassGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.08)');
  glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.65)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(28, 42, w - 56, 152);

  // Sleek window pillar mullions
  ctx.fillStyle = '#111827';
  for (let x = 160; x < w - 80; x += 145) {
    ctx.fillRect(x, 42, 12, 152);
  }

  // Club short name & emblem badge on coach flank
  const label = (kit.shortName || kit.name || 'CLUBE').toUpperCase();
  ctx.font = '900 72px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.62)';
  ctx.strokeText(label, w * 0.52, 266);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, w * 0.52, 266);

  // Crest emblem shield on flank
  ctx.fillStyle = kit.secondary;
  ctx.beginPath();
  ctx.moveTo(155, 224);
  ctx.lineTo(195, 236);
  ctx.lineTo(195, 276);
  ctx.quadraticCurveTo(175, 302, 155, 314);
  ctx.quadraticCurveTo(135, 302, 115, 276);
  ctx.lineTo(115, 236);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createFurrowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 128, 128);
  // Parallel tine aeration grooves along X (uv.y maps across drum width)
  for (let y = 6; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(10, 35, 18, 0.72)';
    ctx.fillRect(0, y, 128, 5);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
    ctx.fillRect(0, y + 6, 128, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPreMatchIntro3D(scene: THREE.Scene): PreMatchIntro3D {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // =========================================================================
  // ACT 1: ZELADORES ARANDO / AERANDO O CAMPO (0.0s -> 3.3s)
  // =========================================================================
  const turfPrepGroup = new THREE.Group();
  group.add(turfPrepGroup);

  const tractorGreenMat = track(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.38, metalness: 0.25 })
  );
  const tractorYellowMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.28 })
  );
  const chassisDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.45 })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.04 })
  );
  const rimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.65 })
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.78 })
  );
  const vestOrangeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.56, metalness: 0.04 })
  );
  const vestStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeef2ff,
      emissive: 0xbef264,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
  );
  const overallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.76, metalness: 0.02 })
  );
  const zeladorSkinMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc68652, roughness: 0.58, metalness: 0.0 })
  );
  const capMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 })
  );
  const furrowTex = track(createFurrowTexture());
  const plowedTrackMat = track(
    new THREE.MeshBasicMaterial({
      map: furrowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const chalkLineMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );

  const tractors: TractorUnit[] = [];
  const frontWheelGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 16));
  frontWheelGeo.rotateX(Math.PI / 2);
  const rearWheelGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 18));
  rearWheelGeo.rotateX(Math.PI / 2);
  const drumGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 1.85, 16));
  drumGeo.rotateX(Math.PI / 2);
  const tineGeo = track(new THREE.BoxGeometry(0.05, 0.09, 0.05));
  const furrowStripGeo = track(new THREE.PlaneGeometry(1, 1.85));
  furrowStripGeo.rotateX(-Math.PI / 2);

  const buildTractor = (baseX: number, baseZ: number, dirX: number, speed: number): TractorUnit => {
    const root = new THREE.Group();
    root.position.set(baseX, 0, baseZ);
    root.rotation.y = dirX > 0 ? 0 : Math.PI;
    turfPrepGroup.add(root);

    const body = new THREE.Group();
    root.add(body);

    // Lower steel frame & axles
    const chassis = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.05, 0.22, 0.92)),
      chassisDarkMat
    );
    chassis.position.set(0, 0.44, 0);
    chassis.castShadow = true;
    body.add(chassis);

    // Green engine hood & nose grille
    const hood = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.15, 0.54, 0.78)),
      tractorGreenMat
    );
    hood.position.set(0.48, 0.80, 0);
    hood.castShadow = true;
    body.add(hood);

    const grille = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.38, 0.62)),
      tractorYellowMat
    );
    grille.position.set(1.06, 0.80, 0);
    body.add(grille);

    // Twin headlights
    const lampMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    );
    for (const sz of [-0.24, 0.24]) {
      const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10)), lampMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(1.09, 0.92, sz);
      body.add(lamp);
    }

    // Exhaust stack
    const exhaust = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.044, 0.62, 10)),
      chassisDarkMat
    );
    exhaust.position.set(0.68, 1.24, 0.32);
    body.add(exhaust);

    // Rear mudguards & ROPS safety roll bar
    for (const sz of [-0.52, 0.52]) {
      const fender = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.72, 0.10, 0.34)),
        tractorGreenMat
      );
      fender.position.set(-0.62, 0.92, sz);
      body.add(fender);

      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8)),
        chassisDarkMat
      );
      post.position.set(-0.84, 1.38, sz * 0.72);
      body.add(post);
    }
    const topBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 8)),
      chassisDarkMat
    );
    topBar.rotation.x = Math.PI / 2;
    topBar.position.set(-0.84, 1.95, 0);
    body.add(topBar);

    // Driver seat & steering column
    const seat = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.38, 0.42)),
      tireMat
    );
    seat.position.set(-0.48, 0.94, 0);
    body.add(seat);

    const steerCol = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.035, 0.045, 0.48, 8)),
      chassisDarkMat
    );
    steerCol.position.set(-0.04, 1.04, 0);
    steerCol.rotation.z = 0.42;
    body.add(steerCol);

    const steerWheel = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.16, 0.025, 8, 16)),
      tireMat
    );
    steerWheel.position.set(-0.15, 1.24, 0);
    steerWheel.rotation.y = Math.PI / 2;
    steerWheel.rotation.x = 0.42;
    body.add(steerWheel);

    // Seated Zelador Driver
    const driver = new THREE.Group();
    driver.position.set(-0.46, 0.92, 0);
    const dTorso = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.46, 0.40)), vestOrangeMat);
    dTorso.position.set(0.04, 0.36, 0);
    dTorso.rotation.z = -0.14;
    dTorso.castShadow = true;
    driver.add(dTorso);
    const dStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.33, 0.08, 0.41)), vestStripeMat);
    dStripe.position.set(0.04, 0.34, 0);
    dStripe.rotation.z = -0.14;
    driver.add(dStripe);
    const dHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), zeladorSkinMat);
    dHead.position.set(0.08, 0.71, 0);
    driver.add(dHead);
    const dCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 12)), capMat);
    dCap.position.set(0.08, 0.79, 0);
    driver.add(dCap);
    const dBrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.02, 0.18)), capMat);
    dBrim.position.set(0.20, 0.76, 0);
    driver.add(dBrim);
    for (const sz of [-0.17, 0.17]) {
      const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.04, 0.36, 8)), overallMat);
      arm.position.set(0.20, 0.42, sz);
      arm.rotation.z = 1.05;
      driver.add(arm);
    }
    body.add(driver);

    // Rear Hitched Turf Aerator / Plow Drum
    const hitch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.75, 0.08, 1.95)),
      tractorYellowMat
    );
    hitch.position.set(-1.55, 0.42, 0);
    body.add(hitch);

    const aeratorDrum = new THREE.Mesh(drumGeo, steelMat);
    aeratorDrum.position.set(-1.72, 0.24, 0);
    aeratorDrum.castShadow = true;
    for (let ti = 0; ti < 18; ti++) {
      const ang = (ti / 6) * Math.PI * 2;
      const zOff = ((ti % 3) - 1) * 0.56;
      const tine = new THREE.Mesh(tineGeo, chassisDarkMat);
      tine.position.set(Math.cos(ang) * 0.23, Math.sin(ang) * 0.23, zOff);
      tine.rotation.z = ang;
      aeratorDrum.add(tine);
    }
    root.add(aeratorDrum);

    // 4 Lugged Wheels
    const wheels: THREE.Mesh[] = [];
    for (const [wx, wy, wz, isRear] of [
      [0.72, 0.28, -0.50, false],
      [0.72, 0.28, 0.50, false],
      [-0.62, 0.42, -0.56, true],
      [-0.62, 0.42, 0.56, true],
    ] as const) {
      const wMesh = new THREE.Mesh(isRear ? rearWheelGeo : frontWheelGeo, tireMat);
      wMesh.position.set(wx, wy, wz);
      wMesh.castShadow = true;
      const rMesh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(isRear ? 0.23 : 0.15, isRear ? 0.23 : 0.15, isRear ? 0.34 : 0.24, 12)),
        isRear ? tractorYellowMat : rimMat
      );
      rMesh.rotation.x = Math.PI / 2;
      wMesh.add(rMesh);
      root.add(wMesh);
      wheels.push(wMesh);
    }

    // Fresh aerated turf track trail unrolling behind the drum
    const stripMesh = new THREE.Mesh(furrowStripGeo, plowedTrackMat);
    stripMesh.position.set(baseX, 0.032, baseZ);
    turfPrepGroup.add(stripMesh);

    return { root, body, wheels, aeratorDrum, stripMesh, baseX, baseZ, dirX, speed };
  };

  tractors.push(buildTractor(-32, -11.5, 1, 3.25));
  tractors.push(buildTractor(32, 11.5, -1, 3.15));

  // Two walking Zeladores pushing turf line-markers / hand aerators
  const walkers: WalkingZelador[] = [];
  const buildWalker = (
    baseX: number,
    baseZ: number,
    dirX: number,
    speed: number,
    phaseOffset: number
  ): WalkingZelador => {
    const root = new THREE.Group();
    root.position.set(baseX, 0, baseZ);
    root.rotation.y = dirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    turfPrepGroup.add(root);

    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.52, 0.22)), vestOrangeMat);
    torso.position.set(0, 1.18, 0);
    torso.castShadow = true;
    root.add(torso);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.09, 0.23)), vestStripeMat);
    stripe.position.set(0, 1.15, 0);
    root.add(stripe);

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 12, 10)), zeladorSkinMat);
    head.position.set(0, 1.58, 0);
    root.add(head);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.13, 0.075, 12)), capMat);
    cap.position.set(0, 1.67, 0);
    root.add(cap);

    const makeZLeg = (sx: number) => {
      const hip = new THREE.Group();
      hip.position.set(sx, 0.92, 0);
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.06, 0.84, 10)), overallMat);
      leg.position.y = -0.42;
      leg.castShadow = true;
      hip.add(leg);
      const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.11, 0.24)), tireMat);
      boot.position.set(0, -0.86, 0.04);
      hip.add(boot);
      root.add(hip);
      return hip;
    };
    const lLeg = makeZLeg(-0.11);
    const rLeg = makeZLeg(0.11);

    const makeZArm = (sx: number) => {
      const sh = new THREE.Group();
      sh.position.set(sx, 1.38, 0);
      const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.042, 0.56, 10)), vestOrangeMat);
      arm.position.y = -0.26;
      sh.add(arm);
      root.add(sh);
      return sh;
    };
    const lArm = makeZArm(-0.23);
    const rArm = makeZArm(0.23);
    lArm.rotation.x = -0.78;
    rArm.rotation.x = -0.78;

    // Push turf aerator / chalk cart in front (+Z in local walker space)
    const cartHopper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.34, 0.42)),
      tractorYellowMat
    );
    cartHopper.position.set(0, 0.38, 0.68);
    cartHopper.castShadow = true;
    root.add(cartHopper);
    for (const sx of [-0.18, 0.18]) {
      const handle = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8)),
        chassisDarkMat
      );
      handle.position.set(sx, 0.72, 0.44);
      handle.rotation.x = -0.62;
      root.add(handle);
    }
    const toolWheel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.17, 0.17, 0.48, 14)),
      tireMat
    );
    toolWheel.rotation.z = Math.PI / 2;
    toolWheel.position.set(0, 0.17, 0.72);
    root.add(toolWheel);

    return { root, lLeg, rLeg, lArm, rArm, toolWheel, baseX, baseZ, dirX, speed, phaseOffset };
  };

  walkers.push(buildWalker(-14, 4.2, 1, 1.35, 0.4));
  walkers.push(buildWalker(15, -19.5, -1, 1.25, 2.1));
  walkers.push(buildWalker(-4, -1.8, 1, 1.10, 3.6));

  // Trailing white chalk line unrolled by walker 0's push cart
  const chalkLineMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 0.14)), chalkLineMat);
  chalkLineMesh.rotation.x = -Math.PI / 2;
  chalkLineMesh.position.set(-13.28, 0.036, 4.2);
  turfPrepGroup.add(chalkLineMesh);

  // Soil/grass aeration dust particles behind tractors
  const dustCount = 120;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: 0xa3e635,
      size: 0.24,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  turfPrepGroup.add(dustPoints);

  // =========================================================================
  // ACT 2: IRRIGADORES DO GRAMADO LIGADOS (2.6s -> 6.15s)
  // =========================================================================
  const sprinklerGroup = new THREE.Group();
  sprinklerGroup.visible = false;
  group.add(sprinklerGroup);

  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.34, metalness: 0.76 })
  );
  const collarDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  const sprayConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const sprinklerCoords: Array<[number, number]> = [
    [-31, -15],
    [-31, 15],
    [-11, -17],
    [-11, 17],
    [11, -17],
    [11, 17],
    [31, -15],
    [31, 15],
  ];

  const sprinklers: SprinklerUnit[] = [];
  const baseRingGeo = track(new THREE.CylinderGeometry(0.18, 0.21, 0.05, 14));
  const riserGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 12));
  const nozzleHeadGeo = track(new THREE.BoxGeometry(0.16, 0.08, 0.09));
  const sprayJetGeo = track(new THREE.ConeGeometry(0.55, 7.6, 12, 1, true));
  // Align cone base/tip so apex points inward at sprinkler head and opens outward along +X
  sprayJetGeo.translate(0, -3.8, 0);
  sprayJetGeo.rotateZ(-Math.PI / 2 + 0.24);

  sprinklerCoords.forEach(([sx, sz], idx) => {
    const unitRoot = new THREE.Group();
    unitRoot.position.set(sx, 0.02, sz);
    sprinklerGroup.add(unitRoot);

    const baseRing = new THREE.Mesh(baseRingGeo, collarDarkMat);
    baseRing.position.y = 0.015;
    unitRoot.add(baseRing);

    const turret = new THREE.Group();
    turret.position.y = 0.02;
    unitRoot.add(turret);

    const riser = new THREE.Mesh(riserGeo, steelMat);
    riser.position.y = 0.14;
    turret.add(riser);

    const head = new THREE.Group();
    head.position.y = 0.31;
    turret.add(head);

    const nozzleBody = new THREE.Mesh(nozzleHeadGeo, brassMat);
    head.add(nozzleBody);

    const jetGroup = new THREE.Group();
    head.add(jetGroup);

    const mainJet = new THREE.Mesh(sprayJetGeo, sprayConeMat);
    jetGroup.add(mainJet);

    const oppJet = new THREE.Mesh(sprayJetGeo, sprayConeMat);
    oppJet.rotation.y = Math.PI;
    oppJet.scale.set(0.75, 0.72, 0.75);
    jetGroup.add(oppJet);

    sprinklers.push({
      turret,
      head,
      jetGroup,
      phaseOffset: idx * 0.9,
    });
  });

  // Sparkling water mist droplets across all 8 sprinklers
  const dropPerSprinkler = 64;
  const totalDrops = sprinklers.length * dropPerSprinkler;
  const dropPositions = new Float32Array(totalDrops * 3);
  const dropGeo = track(new THREE.BufferGeometry());
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPositions, 3));
  const dropMat = track(
    new THREE.PointsMaterial({
      color: 0xf0f9ff,
      size: 0.22,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const waterDropPoints = new THREE.Points(dropGeo, dropMat);
  waterDropPoints.frustumCulled = false;
  sprinklerGroup.add(waterDropPoints);

  // =========================================================================
  // ACT 3: CHEGADA DOS ÔNIBUS NO ESTACIONAMENTO (5.4s -> 10.95s)
  // =========================================================================
  const busPlazaGroup = new THREE.Group();
  busPlazaGroup.visible = false;
  group.add(busPlazaGroup);

  const PLAZA_Z = -142;
  // Solid elevated VIP Arrival Causeway Deck so buses never float over ocean (COASTAL) or collide with outer terrain
  const causewayDeckMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.08 })
  );
  const causewayDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(34, 2.2, 86)),
    causewayDeckMat
  );
  causewayDeck.position.set(0, -1.09, PLAZA_Z); // top flush at y = +0.01
  causewayDeck.receiveShadow = true;
  busPlazaGroup.add(causewayDeck);

  // Extended asphalt parking apron & VIP arrival boulevard
  const asphaltMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.92, metalness: 0.04 })
  );
  const asphaltApron = new THREE.Mesh(
    track(new THREE.PlaneGeometry(30, 82)),
    asphaltMat
  );
  asphaltApron.rotation.x = -Math.PI / 2;
  asphaltApron.position.set(0, 0.035, PLAZA_Z);
  asphaltApron.receiveShadow = true;
  busPlazaGroup.add(asphaltApron);

  // Raised curbs & slim steel guardrails along outer edges of the VIP arrival plaza
  const curbMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.12 })
  );
  for (const sx of [-15.2, 15.2]) {
    const curb = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.28, 82)), curbMat);
    curb.position.set(sx, 0.14, PLAZA_Z);
    busPlazaGroup.add(curb);
  }
  const lampPostMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
  );
  const lampBulbMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  for (const lz of [-114, -126, -138, -150, -162]) {
    for (const lx of [-15.1, 15.1]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 8)), lampPostMat);
      post.position.set(lx, 3.1, lz);
      busPlazaGroup.add(post);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.1, 0.12)), lampPostMat);
      arm.position.set(lx - Math.sign(lx) * 0.7, 6.1, lz);
      busPlazaGroup.add(arm);
      const bulb = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.1, 0.28)), lampBulbMat);
      bulb.position.set(lx - Math.sign(lx) * 1.25, 6.02, lz);
      busPlazaGroup.add(bulb);
    }
  }

  // Sidewalk & stadium entrance walkway platform
  const sidewalkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.05 })
  );
  const walkway = new THREE.Mesh(
    track(new THREE.BoxGeometry(29, 0.14, 9.2)),
    sidewalkMat
  );
  walkway.position.set(0, 0.07, -109.0);
  walkway.receiveShadow = true;
  busPlazaGroup.add(walkway);

  // Dark stadium glass lobby wall directly behind the VIP archway so players enter real doors instead of vanishing in mid-air
  const lobbyWallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x162030, roughness: 0.52, metalness: 0.35 })
  );
  const lobbyInteriorMat = track(
    new THREE.MeshBasicMaterial({ color: 0x05080f })
  );
  const lobbyFacade = new THREE.Mesh(track(new THREE.BoxGeometry(32, 9.2, 1.4)), lobbyWallMat);
  lobbyFacade.position.set(0, 4.6, -103.6);
  busPlazaGroup.add(lobbyFacade);
  const lobbyOpening = new THREE.Mesh(track(new THREE.PlaneGeometry(6.6, 4.1)), lobbyInteriorMat);
  lobbyOpening.rotation.y = Math.PI;
  lobbyOpening.position.set(0, 2.05, -104.35);
  busPlazaGroup.add(lobbyOpening);

  // Balanced plaza lights so team buses & descending players look crisp at Night without blowing out white kits
  const plazaEntryLight = new THREE.PointLight(0xfef3c7, 0, 34, 1.5);
  plazaEntryLight.position.set(0, 4.4, -112);
  busPlazaGroup.add(plazaEntryLight);
  const plazaBayLight = new THREE.PointLight(0xe0f2fe, 0, 38, 1.5);
  plazaBayLight.position.set(0, 5.8, -125);
  busPlazaGroup.add(plazaBayLight);

  // VIP central carpet between the two buses leading into stadium doors
  const carpetMat = track(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 })
  );
  const vipCarpet = new THREE.Mesh(
    track(new THREE.PlaneGeometry(4.2, 26)),
    carpetMat
  );
  vipCarpet.rotation.x = -Math.PI / 2;
  vipCarpet.position.set(0, 0.045, -121.5);
  busPlazaGroup.add(vipCarpet);

  // Yellow parking bay lines
  const bayLineMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  for (const bx of [-9.4, -2.6, 2.6, 9.4]) {
    const line = new THREE.Mesh(track(new THREE.PlaneGeometry(0.18, 16)), bayLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(bx, 0.046, -128);
    busPlazaGroup.add(line);
  }

  // Stadium VIP Arrival Archway & Glass Awning at z = -105.5
  const archFrameMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.72 })
  );
  const glassCanopyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.44,
      roughness: 0.15,
      metalness: 0.25,
    })
  );
  const warmLedMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  for (const px of [-3.6, 3.6]) {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 4.6, 0.65)), archFrameMat);
    col.position.set(px, 2.3, -106.2);
    col.castShadow = true;
    busPlazaGroup.add(col);

    const ledStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 4.2, 0.12)), warmLedMat);
    ledStrip.position.set(px, 2.2, -106.55);
    busPlazaGroup.add(ledStrip);
  }
  const awning = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.24, 4.2)), archFrameMat);
  awning.position.set(0, 4.45, -107.6);
  busPlazaGroup.add(awning);
  const glassAwning = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 0.08, 3.6)), glassCanopyMat);
  glassAwning.position.set(0, 4.35, -107.6);
  busPlazaGroup.add(glassAwning);

  // Welcome entrance sign ("CHEGADA DAS DELEGAÇÕES")
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#090D16';
  sctx.fillRect(0, 0, 512, 128);
  sctx.strokeStyle = '#FACC15';
  sctx.lineWidth = 6;
  sctx.strokeRect(8, 8, 496, 112);
  sctx.fillStyle = '#F8FAFC';
  sctx.font = '800 38px "Barlow Condensed", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('ACESSO DOS ATLETAS • VIP', 256, 64);
  const signTex = track(new THREE.CanvasTexture(signCanvas));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signBoard = new THREE.Mesh(
    track(new THREE.PlaneGeometry(7.2, 1.4)),
    track(new THREE.MeshBasicMaterial({ map: signTex }))
  );
  signBoard.position.set(0, 4.95, -109.75);
  signBoard.rotation.y = Math.PI; // faces -Z toward arriving buses/camera
  busPlazaGroup.add(signBoard);

  // Illuminated security bollards along the VIP carpet
  const bollardMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 })
  );
  for (const bz of [-114, -118, -122, -126]) {
    for (const bx of [-2.4, 2.4]) {
      const b = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.12, 0.88, 10)), bollardMat);
      b.position.set(bx, 0.44, bz);
      busPlazaGroup.add(b);
      const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.115, 0.10, 10)), warmLedMat);
      cap.position.set(bx, 0.86, bz);
      busPlazaGroup.add(cap);
    }
  }

  // Build 2 composite luxury Team Buses (HOME on x=-6.0, AWAY on x=+6.0, facing +Z toward stadium)
  const busTireGeo = track(new THREE.CylinderGeometry(0.54, 0.54, 0.34, 18));
  busTireGeo.rotateZ(Math.PI / 2);
  const busRimGeo = track(new THREE.CylinderGeometry(0.30, 0.30, 0.36, 12));
  busRimGeo.rotateZ(Math.PI / 2);
  const busWindowDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.14, metalness: 0.48 })
  );
  const busTailLightMat = track(
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  const busRoofAcMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.18 })
  );
  const hullMaterials: Array<{
    paint: THREE.MeshStandardMaterial;
    roof: THREE.MeshStandardMaterial;
  }> = [];

  const buildBus = (parkX: number, doorSide: -1 | 1): TeamBusUnit => {
    const root = new THREE.Group();
    root.position.set(parkX, 0, -158);
    busPlazaGroup.add(root);

    const cabin = new THREE.Group();
    root.add(cabin);

    const liveryMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.34,
      })
    );
    const bodyPaintMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.34,
        metalness: 0.28,
      })
    );
    const roofPaintMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    hullMaterials.push({ paint: bodyPaintMat, roof: roofPaintMat });

    // Main coach hull with distinct flank livery (+X/-X), clean roof (+Y), dark belly (-Y), and front/rear paint (+Z/-Z)
    const hull = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.62, 2.78, 12.2)),
      [liveryMat, liveryMat, roofPaintMat, chassisDarkMat, bodyPaintMat, bodyPaintMat]
    );
    hull.position.set(0, 1.98, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    cabin.add(hull);

    // Front destination amber LED strip above windshield + driver silhouette
    const ledSignMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const ledSign = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.16, 0.06)), ledSignMat);
    ledSign.position.set(0, 3.18, 6.10);
    cabin.add(ledSign);

    const driverHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 8)), zeladorSkinMat);
    driverHead.position.set(-0.62, 2.24, 5.55);
    cabin.add(driverHead);
    const driverTorso = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.44, 0.24)), chassisDarkMat);
    driverTorso.position.set(-0.62, 1.90, 5.55);
    cabin.add(driverTorso);

    // Steel lower entry step & dark recessed stepwell below the sliding passenger door
    const stepwell = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 2.16, 1.18)),
      chassisDarkMat
    );
    stepwell.position.set(doorSide * 1.28, 1.54, 4.15);
    cabin.add(stepwell);
    const entryStep = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 1.18)), steelMat);
    entryStep.position.set(doorSide * 1.42, 0.42, 4.15);
    cabin.add(entryStep);

    // Sleek lower skirt apron lifted clear of the tires so bumpers never clip through wheels
    const bumper = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.60, 0.30, 12.24)),
      chassisDarkMat
    );
    bumper.position.set(0, 0.90, 0);
    cabin.add(bumper);

    // Front panoramic windshield (+Z nose) & rear glass (-Z)
    const frontGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.38, 1.48, 0.10)),
      busWindowDarkMat
    );
    frontGlass.position.set(0, 2.38, 6.08);
    cabin.add(frontGlass);

    const rearGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.26, 1.15, 0.10)),
      busWindowDarkMat
    );
    rearGlass.position.set(0, 2.52, -6.08);
    cabin.add(rearGlass);

    // Roof AC pods & front destination LED strip
    for (const az of [-2.4, 1.6]) {
      const ac = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.24, 1.9)), busRoofAcMat);
      ac.position.set(0, 3.48, az);
      cabin.add(ac);
    }

    const headlightMat = track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    for (const hx of [-0.95, 0.95]) {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.08)), headlightMat);
      hl.position.set(hx, 0.98, 6.13);
      cabin.add(hl);

      const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.24, 0.08)), busTailLightMat);
      tl.position.set(hx, 1.18, -6.13);
      cabin.add(tl);
    }

    // Side mirrors
    for (const sx of [-1.42, 1.42]) {
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.06, 0.06)), chassisDarkMat);
      arm.position.set(sx, 2.35, 5.95);
      cabin.add(arm);
      const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.36, 0.14)), chassisDarkMat);
      mirror.position.set(sx + Math.sign(sx) * 0.08, 2.22, 5.98);
      cabin.add(mirror);
    }

    // Animated passenger door facing center VIP walkway (x = 0)
    const doorGlowMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );
    const doorFrame = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.12, 2.15)),
      doorGlowMat
    );
    doorFrame.rotation.y = doorSide > 0 ? Math.PI / 2 : -Math.PI / 2;
    doorFrame.position.set(doorSide * 1.32, 1.52, 4.15);
    cabin.add(doorFrame);

    const door = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.10, 2.14, 1.14)),
      busWindowDarkMat
    );
    door.position.set(doorSide * 1.33, 1.52, 4.15);
    cabin.add(door);

    // 6 coach wheels (front + dual rear axle, widened cleanly outside lower body skirt)
    const wheels: THREE.Mesh[] = [];
    for (const wz of [4.1, -2.5, -4.1]) {
      for (const wx of [-1.29, 1.29]) {
        const tire = new THREE.Mesh(busTireGeo, tireMat);
        tire.position.set(wx, 0.54, wz);
        tire.castShadow = true;
        const rim = new THREE.Mesh(busRimGeo, rimMat);
        tire.add(rim);
        root.add(tire);
        wheels.push(tire);
      }
    }

    return {
      root,
      cabin,
      wheels,
      door,
      doorGlowMat,
      liveryMat,
      liveryTex: null,
      headlightMat,
      parkX,
      startZ: -176,
      parkZ: -127.5,
      doorSide,
    };
  };

  // HOME parks left (x=-6.0, door on +X facing walkway), AWAY parks right (x=+6.0, door on -X facing walkway)
  const homeBus = buildBus(-6.0, 1);
  const awayBus = buildBus(6.0, -1);

  // =========================================================================
  // ACT 4: TÚNEL DE ENTRADA & FOGOS LATERAIS NA CUTSCENE (10.25s -> 15.8s)
  // =========================================================================
  const walkoutGroup = new THREE.Group();
  walkoutGroup.visible = false;
  group.add(walkoutGroup);

  const tunnelArchMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.45 })
  );
  const tunnelAccentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.55 })
  );

  // Shaded 3D Tunnel Enclosure flush with North perimeter wall (z = -36.3 .. -33.2) so players never clip through ad boards!
  const tunnelInteriorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.92 })
  );
  for (const px of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 3.1, 3.1)), tunnelArchMat);
    pillar.position.set(px, 1.55, -34.75);
    pillar.castShadow = true;
    walkoutGroup.add(pillar);

    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.60, 2.8, 0.22)), tunnelAccentMat);
    stripe.position.set(px, 1.55, -33.18);
    walkoutGroup.add(stripe);
  }
  const tunnelHeader = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.4, 0.72, 3.15)),
    tunnelArchMat
  );
  tunnelHeader.position.set(0, 3.25, -34.75);
  walkoutGroup.add(tunnelHeader);

  const tunnelBackWall = new THREE.Mesh(
    track(new THREE.PlaneGeometry(4.4, 3.0)),
    tunnelInteriorMat
  );
  tunnelBackWall.position.set(0, 1.5, -36.22);
  walkoutGroup.add(tunnelBackWall);

  const tunnelFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(4.3, 3.2)),
    carpetMat
  );
  tunnelFloor.rotation.x = -Math.PI / 2;
  tunnelFloor.position.set(0, 0.042, -34.6);
  walkoutGroup.add(tunnelFloor);

  // Dual sideline pyro spark fountains flanking walkout corridor (x = ±3.8, z = -29.5)
  const pyroGeoBases = track(new THREE.CylinderGeometry(0.16, 0.20, 0.24, 10));
  for (const px of [-3.8, 3.8]) {
    const nozzle = new THREE.Mesh(pyroGeoBases, chassisDarkMat);
    nozzle.position.set(px, 0.12, -29.5);
    walkoutGroup.add(nozzle);
  }
  const pyroCount = 160;
  const pyroPositions = new Float32Array(pyroCount * 3);
  const pyroGeo = track(new THREE.BufferGeometry());
  pyroGeo.setAttribute('position', new THREE.BufferAttribute(pyroPositions, 3));
  const pyroMat = track(
    new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.28,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const pyroPoints = new THREE.Points(pyroGeo, pyroMat);
  pyroPoints.frustumCulled = false;
  walkoutGroup.add(pyroPoints);

  const setBusTeamLivery = (bus: TeamBusUnit, kit: TeamKit, idx: number) => {
    if (bus.liveryTex) {
      bus.liveryTex.dispose();
    }
    const tex = createBusLiveryTexture(kit);
    bus.liveryTex = tex;
    bus.liveryMat.map = tex;
    bus.liveryMat.needsUpdate = true;
    const hm = hullMaterials[idx];
    if (hm) {
      hm.paint.color.set(kit.primary);
      hm.roof.color.set(kit.secondary);
    }
  };

  return {
    group,
    setTeamColors(homeKit, awayKit) {
      setBusTeamLivery(homeBus, homeKit, 0);
      setBusTeamLivery(awayBus, awayKit, 1);
      tunnelAccentMat.color.set(homeKit.primary);
    },
    setVisible(visible) {
      group.visible = visible;
    },
    update(introTime, _dt, timeOfDay, weather) {
      if (!group.visible) return;
      const isNightLike = timeOfDay === 'NIGHT' || timeOfDay === 'SUNSET';
      const isRain = weather === 'RAIN';

      // Act 1 visibility (0 .. 14.5s)
      const showTurfPrep = introTime < 14.5;
      turfPrepGroup.visible = showTurfPrep;
      if (showTurfPrep) {
        const moveT = Math.max(0, introTime);
        tractors.forEach((tr, idx) => {
          const dist = moveT * tr.speed;
          const x = tr.baseX + tr.dirX * dist;
          tr.root.position.x = x;
          tr.body.position.y = Math.sin(moveT * 26 + idx * 1.4) * 0.015;
          const wheelRot = (dist / 0.36) * (tr.dirX > 0 ? -1 : 1);
          tr.wheels.forEach((w) => {
            w.rotation.z = wheelRot;
          });
          tr.aeratorDrum.rotation.z = wheelRot * 1.6;
          const stripLen = Math.max(0.5, dist);
          tr.stripMesh.scale.x = stripLen;
          tr.stripMesh.position.x = tr.baseX + tr.dirX * (stripLen * 0.5) - tr.dirX * 1.7;
          furrowTex.repeat.set(Math.max(1, stripLen * 0.65), 1);
        });

        walkers.forEach((wk, wIdx) => {
          const dist = moveT * wk.speed;
          wk.root.position.x = wk.baseX + wk.dirX * dist;
          const stride = moveT * 5.2 + wk.phaseOffset;
          const s = Math.sin(stride);
          wk.lLeg.rotation.x = s * 0.44;
          wk.rLeg.rotation.x = -s * 0.44;
          wk.root.position.y = Math.abs(s) * 0.028;
          wk.toolWheel.rotation.x = dist / 0.17;
          if (wIdx === 0) {
            const chalkLen = Math.max(0.2, dist);
            chalkLineMesh.scale.x = chalkLen;
            chalkLineMesh.position.x = wk.baseX + 0.72 + chalkLen * 0.5;
          }
        });

        const posAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < dustCount; i++) {
          const tr = tractors[i % 2];
          const life = (moveT * 1.5 + i * 0.11) % 1.0;
          const seed = ((i * 7919) % 100) / 100 - 0.5;
          posAttr.setXYZ(
            i,
            tr.root.position.x - tr.dirX * (1.75 + life * 2.2),
            0.12 + Math.sin(life * Math.PI) * 0.52,
            tr.baseZ + seed * 1.7
          );
        }
        posAttr.needsUpdate = true;
      }

      // Act 2 visibility (13.5s .. 26.5s)
      const showSprinklers = introTime >= 13.5 && introTime < 26.5;
      sprinklerGroup.visible = showSprinklers;
      if (showSprinklers) {
        const popT = THREE.MathUtils.clamp((introTime - 14.0) / 1.15, 0, 1);
        const sprayUp = THREE.MathUtils.clamp((introTime - 15.05) / 0.85, 0, 1);
        const sprayDown = 1 - THREE.MathUtils.clamp((introTime - 25.1) / 0.85, 0, 1);
        const sprayT = sprayUp * sprayDown;
        const dropAttr = dropGeo.getAttribute('position') as THREE.BufferAttribute;

        sprinklers.forEach((sp, idx) => {
          sp.turret.position.y = THREE.MathUtils.lerp(-0.18, 0.02, popT);
          sp.head.rotation.y = introTime * 1.35 + sp.phaseOffset;
          sp.jetGroup.visible = sprayT > 0.02;
          sp.jetGroup.scale.setScalar(sprayT);

          const [sx, sz] = sprinklerCoords[idx];
          const headYaw = sp.head.rotation.y;
          for (let d = 0; d < dropPerSprinkler; d++) {
            const pIdx = idx * dropPerSprinkler + d;
            if (sprayT <= 0.02) {
              dropAttr.setXYZ(pIdx, sx, -5, sz);
              continue;
            }
            const side = d % 2 === 0 ? 1 : -1;
            const streamYaw = headYaw + (side < 0 ? Math.PI : 0) + ((d % 7) - 3) * 0.045;
            const life = (introTime * 1.5 + (d * 0.097 + idx * 0.21)) % 1.0;
            const maxDist = (side > 0 ? 8.8 : 6.4) * sprayT;
            const r = life * maxDist;
            const arcY = 0.34 + Math.sin(life * Math.PI * 0.92) * 1.85 * sprayT - life * life * 0.22;
            dropAttr.setXYZ(
              pIdx,
              sx + Math.cos(streamYaw) * r,
              Math.max(0.04, arcY),
              sz - Math.sin(streamYaw) * r
            );
          }
        });
        dropAttr.needsUpdate = true;
        sprayConeMat.opacity = (isNightLike ? 0.42 : 0.32) * sprayT;
      }

      // Act 3 visibility (25.5s .. 46.5s)
      const showBuses = introTime >= 25.5 && introTime < 46.5;
      busPlazaGroup.visible = showBuses;
      plazaEntryLight.intensity = showBuses ? (isNightLike ? 22 : 5) : 0;
      plazaBayLight.intensity = showBuses ? (isNightLike ? 26 : 6) : 0;
      if (showBuses) {
        [homeBus, awayBus].forEach((bus, idx) => {
          const driveStart = idx === 0 ? 26.2 : 26.6;
          const driveDur = 5.4;
          const driveP = THREE.MathUtils.clamp((introTime - driveStart) / driveDur, 0, 1);
          const eased = 1 - Math.pow(1 - driveP, 3);
          const stopTime = driveStart + driveDur;
          const doorP = THREE.MathUtils.clamp((introTime - (stopTime + 0.35)) / 0.85, 0, 1);

          const startZ = bus.startZ - idx * 2.5;
          const curZ = THREE.MathUtils.lerp(startZ, bus.parkZ, eased);
          bus.root.position.set(bus.parkX, 0, curZ);

          // Wheel rotation proportional to distance covered
          const distMoved = curZ - startZ;
          bus.wheels.forEach((w) => {
            w.rotation.x = distMoved / 0.54;
          });

          // Gentle coach brake dip right as the bus comes to a halt
          const brakeWindow = THREE.MathUtils.clamp((introTime - (stopTime - 0.35)) / 0.85, 0, 1);
          const brakeOsc =
            brakeWindow > 0 && brakeWindow < 1
              ? Math.sin(brakeWindow * Math.PI * 2.5) * (1 - brakeWindow) * 0.028
              : 0;
          bus.cabin.rotation.x = brakeOsc;
          bus.cabin.position.y =
            Math.abs(brakeOsc) * 0.8 + (driveP < 1 ? Math.sin(introTime * 20 + idx) * 0.012 : 0);

          // Slide coach door cleanly outward & rearward past the doorway frame
          bus.door.position.x = bus.doorSide * (1.35 + doorP * 0.14);
          bus.door.position.z = 4.15 - doorP * 1.18;
          bus.doorGlowMat.opacity = doorP * (isNightLike ? 0.65 : 0.34);
          bus.headlightMat.color.setHex(isNightLike || isRain ? 0xfef08a : 0xe2e8f0);
        });
      }

      // Act 4 visibility (45.5s .. 64.0s)
      const showWalkout = introTime >= 45.5;
      walkoutGroup.visible = showWalkout;
      if (showWalkout) {
        const pyroActive = introTime >= 46.3 && introTime < 53.2;
        pyroPoints.visible = pyroActive;
        if (pyroActive) {
          const fadePyro =
            THREE.MathUtils.clamp((introTime - 46.3) / 0.45, 0, 1) *
            (1 - THREE.MathUtils.clamp((introTime - 52.3) / 0.9, 0, 1));
          pyroMat.opacity = 0.92 * fadePyro;
          const pAttr = pyroGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < pyroCount; i++) {
            const sideX = i % 2 === 0 ? -3.8 : 3.8;
            const life = (introTime * 2.25 + i * 0.073) % 1.0;
            const spreadA = ((i * 37) % 100) / 100 - 0.5;
            const spreadB = ((i * 53) % 100) / 100 - 0.5;
            pAttr.setXYZ(
              i,
              sideX + spreadA * life * 1.35,
              0.24 + life * 4.4 - life * life * 0.9,
              -29.5 + spreadB * life * 1.35
            );
          }
          pAttr.needsUpdate = true;
        }
      }
    },
    dispose() {
      if (homeBus.liveryTex) homeBus.liveryTex.dispose();
      if (awayBus.liveryTex) awayBus.liveryTex.dispose();
      disposables.forEach((d) => d.dispose());
      scene.remove(group);
    },
  };
}
