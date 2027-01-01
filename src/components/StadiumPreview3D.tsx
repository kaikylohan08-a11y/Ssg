import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createStadium, type StadiumRig } from '../game/stadium3d';
import type { StadiumStyle } from '../game/types';

interface StadiumPreview3DProps {
  style: StadiumStyle;
  className?: string;
}

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

/**
 * Live 3D stadium preview viewport rendered directly inside the game's own
 * stadium engine (stadium3d.ts), allowing players to inspect the arena in real-time 3D.
 */
export function StadiumPreview3D({ style, className = '' }: StadiumPreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const stadiumRef = useRef<StadiumRig | null>(null);

  const angleRef = useRef<number>(0.6);
  const draggingRef = useRef<{ active: boolean; lastX: number; autoPauseUntil: number }>({
    active: false,
    lastX: 0,
    autoPauseUntil: 0,
  });

  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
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

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;

    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c081f);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.5, 300);
    camera.position.set(0, 14, 28);
    camera.lookAt(0, 1.5, 0);

    // Stadium lighting matching NIGHT / Floodlight atmosphere
    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 1.2);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff5ea, 1.8);
    dir.position.set(20, 45, 25);
    scene.add(dir);

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(120, Math.floor(rect.width));
      const h = Math.max(90, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(host);

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 60);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 60);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Auto-orbit camera slowly unless user is dragging
      if (!draggingRef.current.active && now > draggingRef.current.autoPauseUntil) {
        angleRef.current += dt * 0.18;
      }

      const dist = 32;
      const camX = Math.sin(angleRef.current) * dist;
      const camZ = Math.cos(angleRef.current) * dist;
      camera.position.set(camX, 13.5, camZ);
      camera.lookAt(0, 1.8, 0);

      const rig = stadiumRef.current;
      if (rig) {
        rig.update(dt, elapsed, 0);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (stadiumRef.current) {
        scene.remove(stadiumRef.current.group);
        stadiumRef.current.dispose();
        stadiumRef.current = null;
      }
      sceneRef.current = null;
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, []);

  // Rebuild the 3D stadium rig whenever style changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (stadiumRef.current) {
      scene.remove(stadiumRef.current.group);
      stadiumRef.current.dispose();
      stadiumRef.current = null;
    }

    const rig = createStadium(4, style);
    rig.applyAtmosphere('NIGHT', 'CLEAR');
    rig.setTeamColors('#DC2626', '#38BDF8', '#FFFFFF', 'FLA', '#FFFFFF');
    scene.add(rig.group);
    stadiumRef.current = rig;
  }, [style]);

  if (webglUnavailable) {
    return (
      <div className={`flex flex-col items-center justify-center bg-black/40 text-center p-4 ${className}`}>
        <span className="text-xs font-bold text-amber-300">Prévia 3D Indisponível</span>
      </div>
    );
  }

  return (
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
        angleRef.current -= dx * 0.012;
        draggingRef.current.autoPauseUntil = performance.now() + 3200;
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        draggingRef.current.active = false;
        draggingRef.current.autoPauseUntil = performance.now() + 2500;
      }}
      onPointerCancel={() => {
        draggingRef.current.active = false;
      }}
      title="Arraste para girar a câmera 3D ao redor do estádio"
      aria-label="Visualizador 3D do estádio na engine do jogo. Arraste para girar."
      className={`cursor-grab active:cursor-grabbing touch-none ${className}`}
    />
  );
}
