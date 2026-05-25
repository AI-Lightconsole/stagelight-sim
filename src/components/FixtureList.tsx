import type { Fixture } from '../types';

interface Props {
  fixtures: Fixture[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}

export default function FixtureList({ fixtures, selectedId, onSelect, onAdd, onRemove }: Props) {
  return (
    <aside className="w-52 flex flex-col border-r border-[#2a2b35] shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2b35]">
        <span className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase">Fixtures</span>
        <button
          onClick={onAdd}
          className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-[#2e2f3e] transition text-xl leading-none"
          title="Add fixture"
        >
          +
        </button>
      </div>

      {fixtures.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <span className="text-3xl opacity-30">💡</span>
          <p className="text-gray-500 text-xs leading-relaxed">
            + 버튼을 눌러<br />Fixture를 추가하세요
          </p>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto py-1">
          {fixtures.map(f => (
            <li
              key={f.id}
              onClick={() => onSelect(f.id)}
              className={`group flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                f.id === selectedId ? 'bg-[#2a2c45]' : 'hover:bg-[#22232e]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 transition-opacity"
                style={{ backgroundColor: f.enabled ? f.color : '#555' }}
              />
              <span className={`text-sm truncate flex-1 ${f.id === selectedId ? 'text-white' : 'text-gray-300'}`}>
                {f.name}
              </span>
              {/* Delete button — visible on hover or when selected */}
              <button
                onClick={e => { e.stopPropagation(); onRemove(f.id); }}
                className={`w-5 h-5 flex items-center justify-center rounded text-gray-500 hover:text-red-400 hover:bg-[#3a1a1a] transition text-xs opacity-0 group-hover:opacity-100 ${
                  f.id === selectedId ? 'opacity-60' : ''
                }`}
                title="Remove fixture"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
