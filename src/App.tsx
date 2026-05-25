import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import type { Fixture } from './types';
import StageCanvas from './components/StageCanvas';
import FixtureList from './components/FixtureList';
import FixtureControls from './components/FixtureControls';
import { generatePrompt } from './utils/generatePrompt';
import { renderLight } from './utils/renderLight';

let fixtureCounter = 1;

function makeFixture(): Fixture {
  return {
    id: crypto.randomUUID(),
    name: `Fixture ${fixtureCounter++}`,
    type: 'Fresnel',
    x: 20 + Math.random() * 60,
    y: 5,
    z: 0,
    rotation: 0,
    targetY: 82,
    focus: 40,
    beamAngle: 'Medium',
    intensity: 80,
    color: '#ffffff',
    enabled: true,
  };
}

export default function App() {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stageImage, setStageImage] = useState<HTMLImageElement | null>(null);
  const [ambientLight, setAmbientLight] = useState(100);
  const [promptOpen, setPromptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ambTrackRef = useRef<HTMLDivElement>(null);

  const prompt = useMemo(() => generatePrompt(fixtures, ambientLight), [fixtures, ambientLight]);

  // Auto-select first fixture when deselected but fixtures exist
  useEffect(() => {
    if (selectedId === null && fixtures.length > 0) {
      setSelectedId(fixtures[0].id);
    }
  }, [selectedId, fixtures]);

  const selectedFixture = fixtures.find(f => f.id === selectedId) ?? null;

  const addFixture = () => {
    const base = fixtures.find(f => f.id === selectedId);
    const f: Fixture = base
      ? {
          ...base,
          id: crypto.randomUUID(),
          name: `Fixture ${fixtureCounter++}`,
          x: Math.max(5, Math.min(95, base.x + 10 + Math.random() * 10)), // 살짝 다른 위치
        }
      : makeFixture();
    setFixtures(prev => [...prev, f]);
    setSelectedId(f.id);
  };

  const removeFixture = useCallback((id: string) => {
    setFixtures(prev => prev.filter(f => f.id !== id));
    setSelectedId(prev => (prev === id ? null : prev));
  }, []);

  const updateFixture = useCallback((id: string, changes: Partial<Fixture>) => {
    setFixtures(prev => prev.map(f => f.id === id ? { ...f, ...changes } : f));
  }, []);

  // --- Ambient slider: mouse-handler approach (reliable across all browsers) ---
  const computeAmbient = (clientX: number): number => {
    const track = ambTrackRef.current;
    if (!track) return ambientLight;
    const rect = track.getBoundingClientRect();
    return Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  const handleAmbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setAmbientLight(computeAmbient(e.clientX));
    const onMove = (ev: MouseEvent) => setAmbientLight(computeAmbient(ev.clientX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // --- Image upload: FileReader (no Object URL revoke issues) ---
  const handleImageClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      if (!src) return;
      const img = new Image();
      img.onload = () => setStageImage(img);
      img.src = src;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExport = () => {
    const liveCanvas = document.querySelector('canvas');
    if (!liveCanvas) return;

    // 핸들 없이 별도 오프스크린 캔버스에 다시 렌더링
    const offscreen = document.createElement('canvas');
    offscreen.width = liveCanvas.width;
    offscreen.height = liveCanvas.height;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    const w = offscreen.width;
    const h = offscreen.height;

    if (stageImage) {
      ctx.drawImage(stageImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#111218';
      ctx.fillRect(0, 0, w, h);
    }
    if (ambientLight < 100) {
      ctx.fillStyle = `rgba(0,0,0,${1 - ambientLight / 100})`;
      ctx.fillRect(0, 0, w, h);
    }
    fixtures.forEach(f => renderLight(ctx, f, w, h));

    const a = document.createElement('a');
    a.href = offscreen.toDataURL('image/png');
    a.download = 'stagelight.png';
    a.click();
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-screen bg-[#1a1b22] text-white overflow-hidden">
      {/* Title bar */}
      <header className="flex items-center px-5 py-2.5 border-b border-[#2a2b35] shrink-0">
        <span className="text-yellow-400 mr-2 text-lg">💡</span>
        <span className="font-semibold text-base tracking-wide">StageLight Sim</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setPromptOpen(o => !o)}
            className={`px-3 py-1 rounded text-xs border transition ${
              promptOpen
                ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                : 'border-[#3a3b48] hover:bg-[#2a2b38] text-gray-300'
            }`}
          >
            ✦ Prompt
          </button>
          <button
            onClick={handleExport}
            className="px-3 py-1 rounded text-xs border border-[#3a3b48] hover:bg-[#2a2b38] transition text-gray-300"
          >
            Export PNG
          </button>
        </div>
      </header>

      {/* Main body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <FixtureList
          fixtures={fixtures}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onAdd={addFixture}
          onRemove={removeFixture}
        />

        {/* Center */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex items-center gap-4 px-4 py-2 border-b border-[#2a2b35] shrink-0">
            <span className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase whitespace-nowrap">
              Ambient Light
            </span>

            {/* Ambient slider — pure div + mouse events */}
            <div
              ref={ambTrackRef}
              className="relative flex-1 max-w-[200px] h-5 flex items-center cursor-pointer select-none"
              onMouseDown={handleAmbMouseDown}
            >
              <div className="absolute w-full h-1 rounded-full bg-[#3a3b48] overflow-hidden pointer-events-none">
                <div
                  className="h-full rounded-full bg-purple-500"
                  style={{ width: `${ambientLight}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white bg-purple-500 shadow pointer-events-none"
                style={{ left: `calc(${ambientLight}% - 7px)` }}
              />
            </div>

            <span className="text-sm text-gray-300 tabular-nums w-12">{ambientLight}%</span>

            <div className="ml-auto">
              <button
                onClick={handleImageClick}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border border-[#3a3b48] hover:bg-[#2a2b38] transition text-gray-300"
              >
                <span className="text-base leading-none">↑</span>
                Change Stage Image
              </button>
            </div>
          </div>

          {/* Prompt panel */}
          {promptOpen && (
            <div className="shrink-0 border-b border-[#2a2b35] bg-[#14151c]">
              <div className="flex items-start gap-3 p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold tracking-[0.12em] text-gray-500 uppercase mb-1.5">
                    AI Image Prompt — 현재 조명 설정 기반
                  </p>
                  <p className="text-xs text-gray-300 leading-relaxed font-mono break-words">
                    {prompt}
                  </p>
                </div>
                <button
                  onClick={handleCopyPrompt}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition border ${
                    copied
                      ? 'bg-green-600 border-green-500 text-white'
                      : 'bg-[#2a2b38] border-[#3a3b48] hover:bg-[#3a3b48] text-gray-300'
                  }`}
                >
                  {copied ? '✓ Copied!' : '⎘ Copy Prompt'}
                </button>
              </div>
            </div>
          )}

          {/* Canvas */}
          <StageCanvas
            fixtures={fixtures}
            selectedId={selectedId}
            stageImage={stageImage}
            ambientLight={ambientLight}
            onSelectFixture={setSelectedId}
            onMoveFixture={(id, x, y) => updateFixture(id, { x, y })}
            onMoveTarget={(id, targetY) => updateFixture(id, { targetY })}
          />
        </div>

        {/* Right sidebar */}
        <FixtureControls
          fixture={selectedFixture}
          onChange={changes => selectedId && updateFixture(selectedId, changes)}
        />
      </div>

      {/* File input — off-screen (not display:none) so .click() works reliably */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        style={{ position: 'absolute', left: '-9999px', top: 0, opacity: 0, width: 0, height: 0 }}
      />
    </div>
  );
}
