import { useRef, useEffect } from 'react';

interface Props {
  value: string;   // hex color
  onChange: (hex: string) => void;
}

const W = 220;
const H = 196;
const CIE_X_MAX = 0.75;
const CIE_Y_MAX = 0.84;

// CIE xy (Y=1) → sRGB [0–255] or null if outside visible gamut
function xyToRgb(x: number, y: number): [number, number, number] | null {
  if (y < 0.002 || x < 0 || x + y > 1.001) return null;

  const X = x / y;
  const Y = 1.0;
  const Z = (1 - x - y) / y;

  // XYZ D65 → linear sRGB
  let r =  3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b =  0.0557 * X - 0.2040 * Y + 1.0570 * Z;

  // Discard points where all channels are non-positive (no luminance)
  if (Math.max(r, g, b) <= 0) return null;

  // Normalize to max=1 so we see full saturation
  const mx = Math.max(r, g, b);
  r /= mx; g /= mx; b /= mx;

  r = Math.max(0, r);
  g = Math.max(0, g);
  b = Math.max(0, b);

  // sRGB gamma
  const γ = (c: number) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

  return [
    Math.round(γ(r) * 255),
    Math.round(γ(g) * 255),
    Math.round(γ(b) * 255),
  ];
}

// hex → CIE xy via XYZ
function hexToXy(hex: string): { x: number; y: number } {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return { x: 0.3127, y: 0.3290 };

  const inv = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = inv(parseInt(m[1], 16));
  const g = inv(parseInt(m[2], 16));
  const b = inv(parseInt(m[3], 16));

  const X = 0.4124 * r + 0.3576 * g + 0.1805 * b;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = 0.0193 * r + 0.1192 * g + 0.9505 * b;

  const sum = X + Y + Z;
  if (sum < 0.001) return { x: 0.3127, y: 0.3290 };
  return { x: X / sum, y: Y / sum };
}

function xyToPixel(x: number, y: number) {
  return {
    px: (x / CIE_X_MAX) * W,
    py: H - (y / CIE_Y_MAX) * H,
  };
}

function pixelToXy(px: number, py: number) {
  return {
    x: Math.max(0, Math.min(CIE_X_MAX, (px / W) * CIE_X_MAX)),
    y: Math.max(0, Math.min(CIE_Y_MAX, ((H - py) / H) * CIE_Y_MAX)),
  };
}

export default function CIEColorPicker({ value, onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<ImageData | null>(null);

  // Draw the diagram once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imageData = ctx.createImageData(W, H);
    const data = imageData.data;

    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const { x, y } = pixelToXy(px, py);
        const rgb = xyToRgb(x, y);
        const idx = (py * W + px) * 4;
        if (rgb) {
          data[idx]     = rgb[0];
          data[idx + 1] = rgb[1];
          data[idx + 2] = rgb[2];
          data[idx + 3] = 255;
        } else {
          // Outside horseshoe — dark background
          data[idx]     = 22;
          data[idx + 1] = 23;
          data[idx + 2] = 30;
          data[idx + 3] = 255;
        }
      }
    }

    baseImageRef.current = imageData;
    ctx.putImageData(imageData, 0, 0);
  }, []);

  // Redraw dot whenever value changes
  useEffect(() => {
    const canvas = canvasRef.current;
    const base = baseImageRef.current;
    if (!canvas || !base) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.putImageData(base, 0, 0);

    const { x, y } = hexToXy(value);
    const { px, py } = xyToPixel(x, y);

    // Outer ring (white)
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner fill (current color)
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = value;
    ctx.fill();
    ctx.restore();
  }, [value]);

  const handleInteract = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const px = (clientX - rect.left) * scaleX;
    const py = (clientY - rect.top) * scaleY;
    const { x, y } = pixelToXy(px, py);
    const rgb = xyToRgb(x, y);
    if (!rgb) return;
    const hex = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    onChange(hex);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    handleInteract(e.clientX, e.clientY);
    const onMove = (ev: MouseEvent) => handleInteract(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="rounded overflow-hidden border border-[#3a3b48]" style={{ lineHeight: 0 }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="w-full cursor-crosshair block"
        onMouseDown={handleMouseDown}
      />
    </div>
  );
}
