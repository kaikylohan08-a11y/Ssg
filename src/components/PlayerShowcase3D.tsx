import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPlayerRig3D, type PlayerRig3D } from '../game/player3d';
import type { TeamKit } from '../game/types';

interface PlayerShowcase3DProps {
  kit: TeamKit;
  pose: 'HOME' | 'AWAY';
  number?: number;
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

function getDeterministicStyleIndex(teamId: string, pose: 'HOME' | 'AWAY'): number {
  let hash = pose === 'HOME' ? 13 : 37;
  for (let i = 0; i < teamId.length; i++) {
    hash = (hash * 31 + teamId.charCodeAt(i)) >>> 0;
  }
  return hash % 12;
}

/**
 * Full-body 3D footballer showcase powered by the actual match PlayerRig3D
 * (real 3D head, facial features, jersey & shorts, socks, and cleats).
 */
export function PlayerShowcase3D({
  kit,
  pose,
  number,
  className = '',
}: PlayerShowcase3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<PlayerRig3D | null>(null);

  const baseYaw = pose === 'HOME' ? 0.32 : -0.32;
  const yawRef = useRef<number>(baseYaw);
  const baseYawRef = useRef<number>(baseYaw);
  const draggingRef = useRef<{ active: boolean; lastX: number; autoPauseUntil: number }>({
    active: false,
    lastX: 0,
    autoPauseUntil: 0,
  });

  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    baseYawRef.current = baseYaw;
    if (!draggingRef.current.active) {
      yawRef.current = baseYaw;
    }
  }, [baseYaw]);

  // Initialize isolated Three.js studio viewport once while mounted
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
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

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);

    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Studio IBL environment (RoomEnvironment) for crisp cloth & cleat sheen
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(31, 0.65, 0.1, 25);
    camera.position.set(0, 1.04, 3.02);
    camera.lookAt(0, 0.96, 0);

    // Balanced 3-point stadium presentation lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.85);
    keyLight.position.set(pose === 'HOME' ? 2.4 : -2.4, 3.6, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x67e8f9, 1.15);
    rimLight.position.set(pose === 'HOME' ? -2.6 : 2.6, 2.8, -2.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.62);
    fillLight.position.set(0, 1.3, 2.8);
    scene.add(fillLight);

    // Soft radial contact shadow under boots (grounded without shadow-map pass)
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0,0,0,0.62)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(90, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Slightly pull camera back if viewport is very narrow horizontally
      const narrowBoost = camera.aspect < 0.56 ? (0.56 - camera.aspect) * 1.45 : 0;
      camera.position.z = 3.02 + narrowBoost;
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(host);

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let elapsed = pose === 'HOME' ? 0 : 1.7;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 80);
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
          timeoutId = window.setTimeout(cb, 80);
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

      // Gentle return toward signature facing angle after user drag pause expires
      if (!draggingRef.current.active && now > draggingRef.current.autoPauseUntil) {
        const idleTarget = baseYawRef.current + Math.sin(elapsed * 0.7) * 0.08;
        yawRef.current = THREE.MathUtils.damp(yawRef.current, idleTarget, 2.2, dt);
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
          lookYaw: pose === 'HOME' ? -0.14 : 0.14,
          introPose: 'ANTHEM_STAND',
        });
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
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      scene.environment = null;
      envTarget.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      sceneRef.current = null;
      renderer.dispose();
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, [pose]);

  // Rebuild the 3D footballer whenever kit colors/variant or club selection change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const jerseyNo = number ?? (pose === 'HOME' ? 10 : 9);
    const starName = kit.playerNames[9] ?? kit.shortName;
    // Variant index selects pre-match composed stance ('ANTHEM_STAND'):
    // 2 = arms relaxed at sides, 1 = hands clasped cleanly in front
    const stanceVariant = pose === 'HOME' ? 2 : 1;
    const styleIdx = getDeterministicStyleIndex(kit.id, pose);

    const rig = createPlayerRig3D(
      kit,
      jerseyNo,
      starName,
      false,
      pose === 'HOME',
      stanceVariant,
      undefined,
      {
        hairStyle: styleIdx,
        jerseyStyle: pose === 'AWAY' && kit.stripe === 'HORIZONTAL' ? 'SHORT' : 'SHORT',
      }
    );
    rig.setDetailLevel?.(true);
    rig.root.rotation.y = yawRef.current;
    scene.add(rig.root);
    rigRef.current = rig;
  }, [kit, pose, number]);

  if (webglUnavailable) {
    return (
      <div className={`flex flex-col items-center justify-center text-center px-2 ${className}`}>
        <div
          className="w-16 h-24 rounded-xl border border-white/20 flex flex-col items-center justify-center shadow-lg"
          style={{ backgroundColor: kit.primary }}
        >
          <span
            className="font-display text-2xl font-extrabold"
            style={{ color: kit.numberColor }}
          >
            {number ?? (pose === 'HOME' ? 10 : 9)}
          </span>
          <span className="text-[10px] font-bold text-white/90">{kit.shortName}</span>
        </div>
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
        yawRef.current += dx * 0.013;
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
      title="Arraste para girar o jogador 3D"
      aria-label={`Modelo 3D do uniforme ${kit.name}. Arraste para girar.`}
      className={`cursor-grab active:cursor-grabbing touch-none ${className}`}
    />
  );
}
