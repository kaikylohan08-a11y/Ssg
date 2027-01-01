import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import { createPlayerRig3D, type PlayerRig3D } from '../game/player3d';
import {
  getStarBootOption,
  type StarBeardStyle,
  type StarJerseyStyle,
  type TeamKit,
} from '../game/types';

type PreviewFocus = 'FULL' | 'HEAD' | 'BOOTS';

interface StarPlayerPreview3DProps {
  kit: TeamKit;
  name: string;
  number: number;
  skinColor?: string;
  hairStyle: number;
  hairColor: string;
  beardStyle?: StarBeardStyle;
  jerseyStyle: StarJerseyStyle;
  bootColor: string;
}

const FOCUS_PRESETS: Record<
  PreviewFocus,
  { camPos: [number, number, number]; targetY: number; label: string }
> = {
  FULL: { camPos: [0, 1.08, 2.58], targetY: 0.94, label: 'Corpo' },
  HEAD: { camPos: [0, 1.69, 0.92], targetY: 1.68, label: 'Rosto' },
  BOOTS: { camPos: [0, 0.28, 0.96], targetY: 0.14, label: 'Chuteira' },
};

export function StarPlayerPreview3D({
  kit,
  name,
  number,
  skinColor,
  hairStyle,
  hairColor,
  beardStyle,
  jerseyStyle,
  bootColor,
}: StarPlayerPreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<PlayerRig3D | null>(null);
  const focusRef = useRef<PreviewFocus>('FULL');
  const yawRef = useRef<number>(0.32);
  const draggingRef = useRef<{ active: boolean; lastX: number; autoPauseUntil: number }>({
    active: false,
    lastX: 0,
    autoPauseUntil: 0,
  });

  const [focus, setFocus] = useState<PreviewFocus>('FULL');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    focusRef.current = focus;
  }, [focus]);

  // Initialize Three.js studio viewport once while mounted
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const canvas = renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onRestored = () => {
      setWebglUnavailable(false);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    const initial = FOCUS_PRESETS.FULL;
    camera.position.set(...initial.camPos);
    const camTarget = new THREE.Vector3(0, initial.targetY, 0);
    camera.lookAt(camTarget);

    // Three-point locker-room / stadium spotlight rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.05);
    keyLight.position.set(2.4, 3.8, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.4;
    keyLight.shadow.camera.right = 1.4;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    rimLight.position.set(-2.6, 2.6, -2.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.55);
    fillLight.position.set(-1.8, 1.2, 2.4);
    scene.add(fillLight);

    // Miniature mowed-turf plinth beneath the athlete
    const plinthGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.05, 40);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x3b6f1c,
      roughness: 0.88,
      metalness: 0.02,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.026;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeo = new THREE.RingGeometry(0.66, 0.70, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf2cb38,
      transparent: true,
      opacity: 0.45,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.001;
    scene.add(ring);

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(120, Math.floor(rect.width));
      const h = Math.max(140, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(host);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (!draggingRef.current.active && now > draggingRef.current.autoPauseUntil) {
        yawRef.current += dt * 0.28;
      }

      const rig = rigRef.current;
      if (rig) {
        rig.root.rotation.y = yawRef.current;
        rig.updateAnim({
          dt,
          speed: 0,
          stridePhase: 0,
          isTackling: false,
          isDiving: false,
          diveDir: 0,
          kickSwing: 0,
          celebrating: false,
          elapsed,
          lookYaw: 0,
        });
      }

      const preset = FOCUS_PRESETS[focusRef.current];
      desiredCamPos.set(...preset.camPos);
      desiredTarget.set(0, preset.targetY, 0);
      const lerpFactor = Math.min(1, dt * 8.5);
      camera.position.lerp(desiredCamPos, lerpFactor);
      camTarget.lerp(desiredTarget, lerpFactor);
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      sceneRef.current = null;
      plinthGeo.dispose();
      plinthMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, []);

  // Rebuild only the 3D athlete rig whenever identity or appearance changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const boot = getStarBootOption(bootColor);
    const rig = createPlayerRig3D(
      kit,
      number,
      name.trim() || 'CRAQUE',
      false,
      false,
      0,
      undefined,
      {
        skinColor,
        hairStyle,
        hairColor,
        beardStyle,
        jerseyStyle,
        bootColor: boot.color,
        bootSoleColor: boot.soleColor,
      }
    );
    rig.root.rotation.y = yawRef.current;
    scene.add(rig.root);
    rigRef.current = rig;
  }, [kit, name, number, skinColor, hairStyle, hairColor, beardStyle, jerseyStyle, bootColor]);

  return (
    <div className="relative h-[220px] sm:h-[245px] w-full rounded-xl overflow-hidden bg-gradient-to-b from-[#251759]/85 via-[#180e3b]/90 to-[#11082b]/95 border border-white/10">
      {webglUnavailable ? (
        <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-center px-4">
          <span className="text-sm font-bold text-white">
            #{number} {name.trim() || 'Seu Craque'}
          </span>
          <span className="text-xs text-indigo-200/75">
            Prévia 3D indisponível neste dispositivo · alterações salvas na partida.
          </span>
        </div>
      ) : (
        <div
          ref={hostRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current.active = true;
            draggingRef.current.lastX = e.clientX;
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current.active) return;
            const dx = e.clientX - draggingRef.current.lastX;
            draggingRef.current.lastX = e.clientX;
            yawRef.current += dx * 0.012;
            draggingRef.current.autoPauseUntil = performance.now() + 2600;
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            draggingRef.current.active = false;
            draggingRef.current.autoPauseUntil = performance.now() + 2200;
          }}
          onPointerCancel={() => {
            draggingRef.current.active = false;
          }}
          aria-label="Visualização 3D interativa do jogador. Arraste para girar."
          className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
        />
      )}

      {/* Camera focus controls */}
      <div className="pointer-events-auto absolute bottom-2 left-2 flex items-center gap-1 p-1 rounded-lg bg-[#0d0720]/80 border border-white/10">
        {(['FULL', 'HEAD', 'BOOTS'] as PreviewFocus[]).map((mode) => {
          const active = focus === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setFocus(mode)}
              aria-pressed={active}
              className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? 'bg-[#f2cb38] text-[#180e36]'
                  : 'text-indigo-100/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {FOCUS_PRESETS[mode].label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          yawRef.current = 0.32;
          draggingRef.current.autoPauseUntil = performance.now() + 1800;
          setFocus('FULL');
        }}
        title="Centralizar jogador"
        aria-label="Centralizar jogador"
        className="pointer-events-auto absolute bottom-2 right-2 w-8 h-8 rounded-lg bg-[#0d0720]/80 border border-white/10 text-indigo-100 hover:text-white hover:bg-white/15 inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>

      <span className="pointer-events-none absolute top-2 right-2.5 text-[11px] text-indigo-200/75">
        Arraste 360°
      </span>
    </div>
  );
}
