import { useRef } from 'react';
import type { Fixture, FixtureType, BeamAngle } from '../types';
import CIEColorPicker from './CIEColorPicker';

interface Props {
  fixture: Fixture | null;
  onChange: (changes: Partial<Fixture>) => void;
}

const FIXTURE_TYPES: { value: FixtureType; label: string; desc: string }[] = [
  { value: 'Fresnel',      label: 'Fresnel',     desc: '부드러운 경계, 넓은 확산' },
  { value: 'Ellipsoidal',  label: 'Ellipsoidal', desc: '선명한 경계, 집중 빔 (ERS)' },
  { value: 'PAR',          label: 'PAR Can',     desc: '타원형 빔, 중간 확산' },
  { value: 'Wall Sconce',  label: 'Wall Sconce', desc: '벽등, 넓고 부드러운 확산' },
  { value: 'Sun Ray',      label: '☀ Sun Ray',   desc: '햇살 느낌 — 여러 갈래 빛줄기' },
];

const BEAM_ANGLES: BeamAngle[] = ['Narrow', 'Medium', 'Wide'];


interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  thumbColor?: string;
  leftLabel?: string;
  rightLabel?: string;
  unit?: string;
  onChange: (v: number) => void;
}

function Slider({
  label, value, min = 0, max = 100,
  thumbColor = '#7c4dff', leftLabel, rightLabel, unit = '%', onChange,
}: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  const trackRef = useRef<HTMLDivElement>(null);

  const compute = (clientX: number): number => {
    const track = trackRef.current;
    if (!track) return value;
    const rect = track.getBoundingClientRect();
    const raw = (clientX - rect.left) / rect.width;
    return Math.round(min + Math.max(0, Math.min(1, raw)) * (max - min));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onChange(compute(e.clientX));

    const onMove = (ev: MouseEvent) => onChange(compute(ev.clientX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-2">
        <span className="text-[10px] font-bold tracking-[0.12em] text-gray-400 uppercase">{label}</span>
        <span className="text-xs text-gray-300 tabular-nums">{Math.round(value)}{unit}</span>
      </div>
      <div
        ref={trackRef}
        className="relative h-5 flex items-center cursor-pointer select-none"
        onMouseDown={handleMouseDown}
      >
        <div className="absolute w-full h-1 rounded-full bg-[#3a3b48] overflow-hidden pointer-events-none">
          <div
            className="h-full rounded-full"
            style={{ width: `${pct}%`, backgroundColor: thumbColor }}
          />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow pointer-events-none"
          style={{ left: `calc(${pct}% - 7px)`, backgroundColor: thumbColor }}
        />
      </div>
      {(leftLabel || rightLabel) && (
        <div className="flex justify-between mt-1.5">
          <span className="text-[10px] text-gray-500">{leftLabel ?? ''}</span>
          <span className="text-[10px] text-gray-500">{rightLabel ?? ''}</span>
        </div>
      )}
    </div>
  );
}

export default function FixtureControls({ fixture, onChange }: Props) {
  if (!fixture) {
    return (
      <aside className="w-64 border-l border-[#2a2b35] shrink-0 flex flex-col">
        <div className="px-4 py-3 border-b border-[#2a2b35]">
          <span className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase">Properties</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <span className="text-3xl opacity-20">🎛</span>
          <p className="text-gray-600 text-xs leading-relaxed">
            Fixture를 선택하면<br />속성을 편집할 수 있어요
          </p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-64 border-l border-[#2a2b35] overflow-y-auto shrink-0">
      <div className="px-4 py-3 border-b border-[#2a2b35]">
        <span className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase">Properties</span>
      </div>
      <div className="p-4">
        {/* Name + power toggle */}
        <div className="mb-4">
          <label className="text-[10px] font-bold tracking-[0.12em] text-gray-400 uppercase block mb-2">
            Fixture Name
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={fixture.name}
              onChange={e => onChange({ name: e.target.value })}
              className="flex-1 bg-[#2a2b38] rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500 border border-[#3a3b48]"
            />
            <button
              onClick={() => onChange({ enabled: !fixture.enabled })}
              title={fixture.enabled ? 'Turn off' : 'Turn on'}
              className={`w-9 h-9 rounded flex items-center justify-center text-sm transition border ${
                fixture.enabled
                  ? 'bg-green-600 hover:bg-green-700 border-green-500 text-white'
                  : 'bg-[#2a2b38] hover:bg-[#3a3b48] border-[#3a3b48] text-gray-400'
              }`}
            >
              ⏻
            </button>
          </div>
        </div>

        {/* Fixture Type */}
        <div className="mb-5">
          <label className="text-[10px] font-bold tracking-[0.12em] text-gray-400 uppercase block mb-2">
            Fixture Type
          </label>
          <select
            value={fixture.type}
            onChange={e => onChange({ type: e.target.value as FixtureType })}
            className="w-full bg-[#2a2b38] border border-[#3a3b48] rounded px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500 cursor-pointer"
          >
            {FIXTURE_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <p className="mt-1 text-[10px] text-gray-600">
            {FIXTURE_TYPES.find(t => t.value === fixture.type)?.desc}
          </p>
        </div>

        <div className="border-t border-[#2a2b35] pt-4">
          <Slider label="Position X"          value={fixture.x}       thumbColor="#7c4dff" onChange={v => onChange({ x: v })} />
          <Slider label="Position Y (Height)" value={fixture.y}       thumbColor="#7c4dff" onChange={v => onChange({ y: v })} />
          <Slider label="Position Z (Depth)"  value={fixture.z}        thumbColor="#06b6d4" leftLabel="Front" rightLabel="Back" onChange={v => onChange({ z: v })} />
          <Slider label="Rotation"            value={fixture.rotation} thumbColor="#f97316" min={-70} max={70} unit="°" leftLabel="Left" rightLabel="Right" onChange={v => onChange({ rotation: v })} />
          <Slider label="Target Y (Floor)"    value={fixture.targetY}  thumbColor="#f59e0b" onChange={v => onChange({ targetY: v })} />
          <Slider label="Focus (Hard/Soft)"   value={fixture.focus}   thumbColor="#7c4dff" leftLabel="Hard Edge" rightLabel="Soft Edge" onChange={v => onChange({ focus: v })} />
        </div>

        {/* Beam Angle */}
        <div className="mb-5">
          <label className="text-[10px] font-bold tracking-[0.12em] text-gray-400 uppercase block mb-2">
            Beam Angle
          </label>
          <div className="flex gap-1.5">
            {BEAM_ANGLES.map(angle => (
              <button
                key={angle}
                onClick={() => onChange({ beamAngle: angle })}
                className={`flex-1 py-1.5 rounded text-xs font-medium transition ${
                  fixture.beamAngle === angle
                    ? 'bg-[#3e3f52] text-white border border-[#5a5b72]'
                    : 'text-gray-400 hover:text-white hover:bg-[#2a2b38] border border-transparent'
                }`}
              >
                {angle}
              </button>
            ))}
          </div>
        </div>

        <Slider label="Intensity" value={fixture.intensity} thumbColor="#7c4dff" onChange={v => onChange({ intensity: v })} />

        {/* Color — CIE 1931 Chromaticity */}
        <div className="mb-4">
          <label className="text-[10px] font-bold tracking-[0.12em] text-gray-400 uppercase block mb-2">
            Color — CIE 1931
          </label>
          <CIEColorPicker
            value={fixture.color}
            onChange={color => onChange({ color })}
          />
          <div className="flex items-center gap-2 mt-2">
            <div
              className="w-5 h-5 rounded border border-[#3a3b48] shrink-0"
              style={{ backgroundColor: fixture.color }}
            />
            <span className="text-xs text-gray-400 font-mono">{fixture.color}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
