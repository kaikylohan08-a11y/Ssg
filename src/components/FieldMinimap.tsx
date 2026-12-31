import { useEffect, useRef } from 'react';
import { FIELD, type RadarBlip } from '../game/types';

interface FieldMinimapProps {
  ballX: number;
  ballZ: number;
  players: RadarBlip[];
  homeColor: string;
  awayColor: string;
  homeShort: string;
  awayShort: string;
}

export function FieldMinimap({
  ballX,
  ballZ,
  players,
  homeColor,
  awayColor,
  homeShort,
  awayShort,
}: FieldMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 156;
    const cssH = canvas.clientHeight || 96;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const padX = 8;
    const padY = 6;
    const fw = cssW - padX * 2;
    const fh = cssH - padY * 2;

    // Deep pitch radar backdrop
    ctx.fillStyle = 'rgba(11, 28, 19, 0.90)';
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle mowed turf stripes inside pitch area
    const stripes = 10;
    const sw = fw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 114, 62, 0.34)' : 'rgba(40, 88, 48, 0.30)';
      ctx.fillRect(padX + i * sw, padY, sw + 0.5, fh);
    }

    const toX = (wx: number) =>
      padX + Math.max(-0.04, Math.min(1.04, (wx + FIELD.halfLength) / (FIELD.halfLength * 2))) * fw;
    const toY = (wz: number) =>
      padY + Math.max(-0.04, Math.min(1.04, (wz + FIELD.halfWidth) / (FIELD.halfWidth * 2))) * fh;

    // Crisp pitch chalk markings
    ctx.strokeStyle = 'rgba(232, 245, 236, 0.52)';
    ctx.lineWidth = 1;

    // Touchlines & goal lines
    ctx.strokeRect(padX, padY, fw, fh);

    // Halfway line & center circle
    const midX = padX + fw * 0.5;
    const midY = padY + fh * 0.5;
    ctx.beginPath();
    ctx.moveTo(midX, padY);
    ctx.lineTo(midX, padY + fh);
    ctx.stroke();

    const rCircle = (FIELD.centerRadius / (FIELD.halfLength * 2)) * fw;
    ctx.beginPath();
    ctx.arc(midX, midY, rCircle, 0, Math.PI * 2);
    ctx.stroke();

    // Penalty & goal boxes
    const penW = (FIELD.penaltyDepth / (FIELD.halfLength * 2)) * fw;
    const penH = ((FIELD.penaltyHalfWidth * 2) / (FIELD.halfWidth * 2)) * fh;
    const goalW = (FIELD.goalAreaDepth / (FIELD.halfLength * 2)) * fw;
    const goalH = ((FIELD.goalAreaHalfWidth * 2) / (FIELD.halfWidth * 2)) * fh;

    ctx.strokeRect(padX, midY - penH / 2, penW, penH);
    ctx.strokeRect(padX + fw - penW, midY - penH / 2, penW, penH);
    ctx.strokeRect(padX, midY - goalH / 2, goalW, goalH);
    ctx.strokeRect(padX + fw - goalW, midY - goalH / 2, goalW, goalH);

    // Penalty arcs (meia-lua) centered at 11.0m spot extending cleanly outside the 15.5m box
    const penSpotRatio = 11.0 / (FIELD.halfLength * 2);
    const arcHalfAngle = Math.acos((FIELD.penaltyDepth - 11.0) / FIELD.centerRadius);
    ctx.beginPath();
    ctx.arc(padX + penSpotRatio * fw, midY, rCircle, -arcHalfAngle, arcHalfAngle);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(padX + fw - penSpotRatio * fw, midY, rCircle, Math.PI - arcHalfAngle, Math.PI + arcHalfAngle);
    ctx.stroke();

    // Goal mouth notches
    const gMouthH = ((FIELD.goalHalfWidth * 2) / (FIELD.halfWidth * 2)) * fh;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.strokeRect(padX - 2.5, midY - gMouthH / 2, 2.5, gMouthH);
    ctx.strokeRect(padX + fw, midY - gMouthH / 2, 2.5, gMouthH);

    // Team short labels faintly in each defending half
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.font = '700 8px "Barlow Condensed", sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(homeShort, padX + 3, padY + 2);
    ctx.textAlign = 'right';
    ctx.fillText(awayShort, padX + fw - 3, padY + 2);

    // Draw players (non-controlled first, controlled on top)
    let controlledBlip: RadarBlip | null = null;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.isControlled) {
        controlledBlip = p;
        continue;
      }
      const px = toX(p.x);
      const py = toY(p.z);
      const r = p.isGk ? 2.6 : 2.9;

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = p.side === 'HOME' ? homeColor : awayColor;
      ctx.fill();
      ctx.lineWidth = p.isGk ? 1.2 : 0.9;
      ctx.strokeStyle = p.isGk ? '#F5B700' : 'rgba(6, 15, 10, 0.9)';
      ctx.stroke();
    }

    if (controlledBlip) {
      const cx = toX(controlledBlip.x);
      const cy = toY(controlledBlip.z);
      ctx.beginPath();
      ctx.arc(cx, cy, 4.9, 0, Math.PI * 2);
      ctx.strokeStyle = '#F5B700';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = controlledBlip.side === 'HOME' ? homeColor : awayColor;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    // Draw ball blip on top
    const bx = toX(ballX);
    const by = toY(ballZ);
    ctx.beginPath();
    ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#07120C';
    ctx.stroke();

    ctx.restore();
  }, [ballX, ballZ, players, homeColor, awayColor, homeShort, awayShort]);

  return (
    <div
      aria-label="Mapa do campo"
      className="pointer-events-none overflow-hidden rounded-xl border border-white/20 bg-[#0B1A13]/92 shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
    >
      <canvas
        ref={canvasRef}
        className="block h-[74px] w-[122px] sm:h-[94px] sm:w-[154px]"
      />
    </div>
  );
}
