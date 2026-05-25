import { useRef, useEffect, useState, useCallback } from 'react';
import type { Fixture } from '../types';
import { renderLight, renderHandle, applyDepth } from '../utils/renderLight';

interface Props {
  fixtures: Fixture[];
  selectedId: string | null;
  stageImage: HTMLImageElement | null;
  ambientLight: number;
  onSelectFixture: (id: string | null) => void;
  onMoveFixture: (id: string, x: number, y: number) => void;
  onMoveTarget: (id: string, targetY: number) => void;
}

type DragState =
  | { type: 'source'; id: string; startMX: number; startMY: number; startX: number; startY: number }
  | { type: 'target'; id: string; startMY: number; startTY: number }
  | null;

export default function StageCanvas({
  fixtures, selectedId, stageImage, ambientLight,
  onSelectFixture, onMoveFixture, onMoveTarget,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setCanvasSize({ w: Math.floor(width), h: Math.floor(height) });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvasSize.w === 0 || canvasSize.h === 0) return;
    canvas.width = canvasSize.w;
    canvas.height = canvasSize.h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = canvasSize;

    ctx.clearRect(0, 0, w, h);

    // Background image
    if (stageImage) {
      ctx.drawImage(stageImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#111218';
      ctx.fillRect(0, 0, w, h);
    }

    // Ambient light: 100% = full brightness, 0% = complete darkness
    if (ambientLight < 100) {
      ctx.save();
      // Use multiply blend so it darkens the image naturally
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(0,0,0,${1 - ambientLight / 100})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    fixtures.forEach(f => renderLight(ctx, f, w, h));
    fixtures.forEach(f => renderHandle(ctx, f, w, h, f.id === selectedId));
  }, [canvasSize, fixtures, selectedId, stageImage, ambientLight]);

  const toPercent = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  }, []);

  const hitTest = useCallback((px: number, py: number) => {
    const canvas = canvasRef.current!;
    const w = canvas.width;
    const h = canvas.height;
    const mx = (px / 100) * w;
    const my = (py / 100) * h;

    for (const f of [...fixtures].reverse()) {
      // z 원근감 반영한 실제 화면 위치로 hitTest
      const src = applyDepth(f.x, f.y, f.z, w, h, 1.0);
      if (Math.hypot(mx - src.x, my - src.y) <= 18)
        return { id: f.id, type: 'source' as const };

      if (f.id === selectedId) {
        const dst = applyDepth(f.x, f.targetY, f.z, w, h, 0.7);
        if (Math.hypot(mx - dst.x, my - dst.y) <= 12)
          return { id: f.id, type: 'target' as const };
      }
    }
    return null;
  }, [fixtures, selectedId]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = toPercent(e);
    const hit = hitTest(pos.x, pos.y);
    if (hit) {
      onSelectFixture(hit.id);
      const f = fixtures.find(f => f.id === hit.id)!;
      if (hit.type === 'source') {
        dragRef.current = { type: 'source', id: hit.id, startMX: pos.x, startMY: pos.y, startX: f.x, startY: f.y };
      } else {
        dragRef.current = { type: 'target', id: hit.id, startMY: pos.y, startTY: f.targetY };
      }
    } else {
      onSelectFixture(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pos = toPercent(e);
    if (drag.type === 'source') {
      const nx = Math.max(0, Math.min(100, drag.startX + (pos.x - drag.startMX)));
      const ny = Math.max(0, Math.min(100, drag.startY + (pos.y - drag.startMY)));
      onMoveFixture(drag.id, nx, ny);
    } else {
      const nty = Math.max(0, Math.min(100, drag.startTY + (pos.y - drag.startMY)));
      onMoveTarget(drag.id, nty);
    }
  };

  const handleMouseUp = () => { dragRef.current = null; };

  return (
    <div ref={containerRef} className="relative flex-1 overflow-hidden bg-[#111218]">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ cursor: 'crosshair' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      {!stageImage && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-gray-600 text-sm select-none">이미지를 업로드하세요 — Change Stage Image</p>
        </div>
      )}
    </div>
  );
}
