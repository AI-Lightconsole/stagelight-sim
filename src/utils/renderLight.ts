import type { Fixture, BeamAngle, FixtureType } from '../types';

// 원근감 보정: z가 클수록 소실점(무대 중앙 상단)으로 수렴
export function applyDepth(
  xPct: number,
  yPct: number,
  z: number,
  w: number,
  h: number,
  floorScale = 1.0
): { x: number; y: number } {
  const d = (z / 100) * floorScale;
  const vpX = w * 0.5;
  const vpY = h * 0.08;
  const rawX = (xPct / 100) * w;
  const rawY = (yPct / 100) * h;
  const scale = 1 - d * 0.58;
  return {
    x: vpX + (rawX - vpX) * scale,
    y: vpY + (rawY - vpY) * scale,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!r) return [255, 255, 255];
  return [parseInt(r[1], 16), parseInt(r[2], 16), parseInt(r[3], 16)];
}

const BEAM_HALF_ANGLES: Record<BeamAngle, number> = {
  Narrow: 7,
  Medium: 18,
  Wide: 38,
};

const TYPE_CHARS: Record<FixtureType, { focusBoost: number; coreRatio: number; floorScale: number }> = {
  Fresnel:      { focusBoost: 0,    coreRatio: 0.18, floorScale: 1.0 },
  Ellipsoidal:  { focusBoost: -0.6, coreRatio: 0.08, floorScale: 0.75 },
  PAR:          { focusBoost: -0.2, coreRatio: 0.22, floorScale: 1.1  },
  'Wall Sconce':{ focusBoost: 0.3,  coreRatio: 0.35, floorScale: 1.4  },
  'Sun Ray':    { focusBoost: 0.5,  coreRatio: 0.1,  floorScale: 1.2  },
};

// 햇살 줄기별 밝기 패턴 (고정값 — 랜덤 깜박임 방지)
const RAY_BRIGHTNESS = [1.0, 0.62, 0.88, 0.55, 0.92, 0.7, 0.82, 0.58, 0.78];

function renderSunRay(
  ctx: CanvasRenderingContext2D,
  fixture: Fixture,
  w: number,
  h: number
) {
  const { x, y, z, targetY, focus, beamAngle, intensity, color, rotation } = fixture;
  const [r, g, b] = hexToRgb(color);
  const alpha = intensity / 100;

  const src = applyDepth(x, y, z, w, h, 1.0);
  const dst = applyDepth(x, targetY, z, w, h, 0.7);

  // Apply rotation (tilt left/right around source point)
  const rotRad = (rotation * Math.PI) / 180;
  const rdx0 = dst.x - src.x;
  const rdy0 = dst.y - src.y;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const dstRx = src.x + rdx0 * cosR - rdy0 * sinR;
  const dstRy = src.y + rdx0 * sinR + rdy0 * cosR;

  const dx = dstRx - src.x;
  const dy = dstRy - src.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1) return;
  const baseAngle = Math.atan2(dy, dx);

  // 빔 각도별 줄기 설정
  const RAY_CONFIG: Record<BeamAngle, { count: number; spreadDeg: number; rayWidthDeg: number }> = {
    Narrow: { count: 4, spreadDeg: 18, rayWidthDeg: 1.8 },
    Medium: { count: 6, spreadDeg: 38, rayWidthDeg: 2.2 },
    Wide:   { count: 9, spreadDeg: 62, rayWidthDeg: 2.6 },
  };
  const { count, spreadDeg, rayWidthDeg } = RAY_CONFIG[beamAngle];
  const blurPx = 6 + (focus / 100) * 20;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // 1. 넓은 배경 앰비언트 글로우 (매우 흐릿하게)
  ctx.filter = `blur(${blurPx * 2.8}px)`;
  const ambHalf = ((spreadDeg * 1.35) / 2) * (Math.PI / 180);
  const ambGrad = ctx.createLinearGradient(src.x, src.y, dstRx, dstRy);
  ambGrad.addColorStop(0, `rgba(${r},${g},${b},${alpha * 0.32})`);
  ambGrad.addColorStop(0.7, `rgba(${r},${g},${b},${alpha * 0.12})`);
  ambGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.beginPath();
  ctx.moveTo(src.x, src.y);
  ctx.lineTo(src.x + Math.cos(baseAngle - ambHalf) * len, src.y + Math.sin(baseAngle - ambHalf) * len);
  ctx.lineTo(src.x + Math.cos(baseAngle + ambHalf) * len, src.y + Math.sin(baseAngle + ambHalf) * len);
  ctx.closePath();
  ctx.fillStyle = ambGrad;
  ctx.fill();

  // 2. 개별 햇살 줄기
  ctx.filter = `blur(${blurPx}px)`;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
    const rayAngle = baseAngle + t * (spreadDeg / 2) * (Math.PI / 180);
    const halfW = (rayWidthDeg / 2) * (Math.PI / 180);
    const brightness = RAY_BRIGHTNESS[i % RAY_BRIGHTNESS.length];
    const rayAlpha = alpha * brightness;

    const endX = src.x + Math.cos(rayAngle) * len;
    const endY = src.y + Math.sin(rayAngle) * len;

    const grad = ctx.createLinearGradient(src.x, src.y, endX, endY);
    grad.addColorStop(0,   `rgba(${r},${g},${b},${rayAlpha * 0.92})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${rayAlpha * 0.5})`);
    grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);

    ctx.beginPath();
    ctx.moveTo(src.x, src.y);
    ctx.lineTo(
      src.x + Math.cos(rayAngle - halfW) * len,
      src.y + Math.sin(rayAngle - halfW) * len
    );
    ctx.lineTo(
      src.x + Math.cos(rayAngle + halfW) * len,
      src.y + Math.sin(rayAngle + halfW) * len
    );
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // 3. 소스 포인트 헤일로 (햇빛 원천 광원)
  ctx.filter = `blur(${blurPx * 3.5}px)`;
  const haloR = len * 0.18;
  const haloGrad = ctx.createRadialGradient(src.x, src.y, 0, src.x, src.y, haloR);
  haloGrad.addColorStop(0,   `rgba(${r},${g},${b},${alpha * 1.0})`);
  haloGrad.addColorStop(0.3, `rgba(${r},${g},${b},${alpha * 0.6})`);
  haloGrad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
  ctx.beginPath();
  ctx.arc(src.x, src.y, haloR, 0, Math.PI * 2);
  ctx.fillStyle = haloGrad;
  ctx.fill();

  // 4. 바닥 확산 광
  ctx.filter = `blur(${blurPx * 2}px)`;
  const floorR = len * 0.22;
  const floorGrad = ctx.createRadialGradient(dstRx, dstRy, 0, dstRx, dstRy, floorR);
  floorGrad.addColorStop(0,   `rgba(${r},${g},${b},${alpha * 0.55})`);
  floorGrad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha * 0.2})`);
  floorGrad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
  ctx.beginPath();
  ctx.ellipse(dstRx, dstRy, floorR * 1.4, floorR * 0.45, 0, 0, Math.PI * 2);
  ctx.fillStyle = floorGrad;
  ctx.fill();

  ctx.restore();
}

export function renderLight(
  ctx: CanvasRenderingContext2D,
  fixture: Fixture,
  w: number,
  h: number
) {
  if (!fixture.enabled || fixture.intensity === 0) return;

  // Sun Ray는 별도 렌더러
  if (fixture.type === 'Sun Ray') {
    renderSunRay(ctx, fixture, w, h);
    return;
  }

  const { x, y, z, targetY, focus, beamAngle, intensity, color, type, rotation } = fixture;
  const [r, g, b] = hexToRgb(color);
  const alpha = intensity / 100;
  const chars = TYPE_CHARS[type] ?? TYPE_CHARS['Fresnel'];

  const src = applyDepth(x, y, z, w, h, 1.0);
  const dst = applyDepth(x, targetY, z, w, h, 0.7);
  const srcX = src.x;
  const srcY = src.y;

  // Apply rotation (tilt left/right around source point)
  const rotRad = (rotation * Math.PI) / 180;
  const rdx0 = dst.x - srcX;
  const rdy0 = dst.y - srcY;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const dstX = srcX + rdx0 * cosR - rdy0 * sinR;
  const dstY = srcY + rdx0 * sinR + rdy0 * cosR;

  const dx = dstX - srcX;
  const dy = dstY - srcY;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1) return;

  const nx = dx / len;
  const ny = dy / len;
  const perpX = -ny;
  const perpY = nx;

  const halfAngleRad = (BEAM_HALF_ANGLES[beamAngle] * Math.PI) / 180;
  const beamRadius = Math.tan(halfAngleRad) * len;

  const leftX = dstX + perpX * beamRadius;
  const leftY = dstY + perpY * beamRadius;
  const rightX = dstX - perpX * beamRadius;
  const rightY = dstY - perpY * beamRadius;

  const effectiveFocus = Math.max(0, Math.min(1, focus / 100 + chars.focusBoost));
  const blurPx = effectiveFocus * 14;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  if (blurPx > 0.5) ctx.filter = `blur(${blurPx}px)`;

  const grad = ctx.createLinearGradient(srcX, srcY, dstX, dstY);
  grad.addColorStop(0,    `rgba(${r},${g},${b},${alpha * 0.88})`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},${alpha * 0.52})`);
  grad.addColorStop(1,    `rgba(${r},${g},${b},0.02)`);

  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  const coreR = beamRadius * chars.coreRatio;
  const coreGrad = ctx.createLinearGradient(srcX, srcY, dstX, dstY);
  coreGrad.addColorStop(0, `rgba(${r},${g},${b},${alpha * 0.75})`);
  coreGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);

  ctx.beginPath();
  ctx.moveTo(srcX, srcY);
  ctx.lineTo(dstX + perpX * coreR, dstY + perpY * coreR);
  ctx.lineTo(dstX - perpX * coreR, dstY - perpY * coreR);
  ctx.closePath();
  ctx.fillStyle = coreGrad;
  ctx.fill();

  ctx.filter = blurPx > 0.5 ? `blur(${blurPx * 1.8}px)` : 'blur(3px)';
  const floorRX = beamRadius * 0.85 * chars.floorScale;
  const floorRY = beamRadius * 0.28 * chars.floorScale;
  const floorGrad = ctx.createRadialGradient(dstX, dstY, 0, dstX, dstY, floorRX);
  floorGrad.addColorStop(0,    `rgba(${r},${g},${b},${alpha * 0.95})`);
  floorGrad.addColorStop(0.35, `rgba(${r},${g},${b},${alpha * 0.5})`);
  floorGrad.addColorStop(1,    `rgba(${r},${g},${b},0)`);

  ctx.beginPath();
  ctx.ellipse(dstX, dstY, floorRX, floorRY, 0, 0, Math.PI * 2);
  ctx.fillStyle = floorGrad;
  ctx.fill();

  ctx.restore();
}

export function renderHandle(
  ctx: CanvasRenderingContext2D,
  fixture: Fixture,
  w: number,
  h: number,
  isSelected: boolean
) {
  const src = applyDepth(fixture.x, fixture.y, fixture.z, w, h, 1.0);
  const dst = applyDepth(fixture.x, fixture.targetY, fixture.z, w, h, 0.7);
  const srcX = src.x;
  const srcY = src.y;
  const dstX = dst.x;
  const dstY = dst.y;

  // Sun Ray는 태양 모양 핸들
  const isSun = fixture.type === 'Sun Ray';
  const R = 11;
  const CX = 17;

  ctx.save();
  ctx.strokeStyle = isSelected ? fixture.color : 'rgba(255,255,255,0.7)';
  ctx.lineWidth = isSelected ? 2.5 : 1.5;
  ctx.fillStyle = isSelected ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0)';

  ctx.beginPath();
  ctx.arc(srcX, srcY, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isSun) {
    // 햇살 방사선 핸들
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(srcX + Math.cos(a) * (R + 3), srcY + Math.sin(a) * (R + 3));
      ctx.lineTo(srcX + Math.cos(a) * (R + 8), srcY + Math.sin(a) * (R + 8));
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(srcX - CX, srcY);
    ctx.lineTo(srcX + CX, srcY);
    ctx.moveTo(srcX, srcY - CX);
    ctx.lineTo(srcX, srcY + CX);
    ctx.stroke();
  }
  ctx.restore();

  if (isSelected) {
    ctx.save();
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(dstX, dstY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
