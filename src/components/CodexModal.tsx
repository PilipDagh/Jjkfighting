import React, { useMemo, useState } from 'react';
import { ALL_CHARACTER_DOSSIERS, CharacterDossier, DomainClassification, PlayableId } from '../game/rosterData';

interface CodexModalProps {
  open: boolean;
  onClose: () => void;
  onSelectPlayable: (id: PlayableId) => void;
}

const DOMAIN_LABELS: Record<DomainClassification, string> = {
  complete: 'Complete Domain',
  incomplete: 'Incomplete Domain',
  unnamed: 'Unnamed Domain',
  attempted: 'Attempted Domain',
  unrevealed: 'Unrevealed Domain',
  none: 'No Domain (Alt Signature)',
};

export const CodexModal: React.FC<CodexModalProps> = ({ open, onClose, onSelectPlayable }) => {
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<'all' | DomainClassification>('all');
  const [selected, setSelected] = useState<CharacterDossier>(ALL_CHARACTER_DOSSIERS[0]);

  const filtered = useMemo(() => {
    return ALL_CHARACTER_DOSSIERS.filter((c) => {
      const matchesQuery =
        !query.trim() ||
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        c.archetype.toLowerCase().includes(query.toLowerCase());
      const matchesDomain = domainFilter === 'all' || c.domainStatus === domainFilter;
      return matchesQuery && matchesDomain;
    });
  }, [query, domainFilter]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="29-Character Cursed Legacy Codex"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#070912]/90 p-4 md:p-8"
    >
      <div className="w-full max-w-5xl h-[86vh] bg-[#0e1220] border border-slate-700 flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white uppercase">
              Cursed Legacy — 29-Character Dossiers
            </h2>
            <p className="text-xs text-slate-400">
              Canon-first Domain classifications, character passives, and combat roles
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#171d32] hover:bg-[#212947] text-slate-200 text-sm font-semibold rounded border border-slate-700 whitespace-nowrap shrink-0"
          >
            Close Codex
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 px-6 py-3 border-b border-slate-800 bg-[#0b0e1a]">
          <label className="sr-only" htmlFor="codex-search">
            Search character dossiers
          </label>
          <input
            id="codex-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sorcerer, curse, or archetype..."
            className="flex-1 min-w-[200px] px-3 py-1.5 bg-[#12172a] border border-slate-700 rounded text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'complete', 'incomplete', 'unnamed', 'attempted', 'none'] as const).map((df) => (
              <button
                key={df}
                type="button"
                onClick={() => setDomainFilter(df)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  domainFilter === df
                    ? 'bg-sky-500 border-sky-400 text-slate-950 font-semibold'
                    : 'bg-[#12172a] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {df === 'all' ? 'All 29' : df.charAt(0).toUpperCase() + df.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Split Content */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[300px_1fr] overflow-hidden">
          {/* Roster List */}
          <div className="overflow-y-auto border-r border-slate-800 divide-y divide-slate-800/60">
            {filtered.map((c) => {
              const isSel = selected.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    isSel ? 'bg-[#1a223b] text-white' : 'hover:bg-[#131829] text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold">
                      {String(c.number).padStart(2, '0')}. {c.name}
                    </span>
                    {c.playableId && (
                      <span className="text-[11px] font-semibold text-emerald-400">Playable</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {c.archetype} · {c.difficulty}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="p-6 text-sm text-slate-400">No dossiers match your filter.</p>
            )}
          </div>

          {/* Dossier Detail Pane */}
          <div className="overflow-y-auto p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-sky-400 font-semibold tracking-wider uppercase">
                  Dossier #{String(selected.number).padStart(2, '0')} · {selected.archetype}
                </p>
                <h3 className="font-display text-3xl font-bold text-white uppercase mt-0.5">
                  {selected.name}
                </h3>
                <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
                  {selected.fantasy}
                </p>
              </div>
              {selected.playableId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectPlayable(selected.playableId!);
                    onClose();
                  }}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold uppercase tracking-wider rounded whitespace-nowrap shrink-0"
                >
                  Select Fighter
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div className="space-y-3">
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Passive Technique
                  </div>
                  <p className="text-slate-200 mt-1">{selected.passive}</p>
                </div>

                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Canonical Domain Classification
                  </div>
                  <p className="text-purple-300 font-medium mt-1">
                    {DOMAIN_LABELS[selected.domainStatus]} — {selected.domainLabel}
                  </p>
                </div>

                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Awakening & Ultimate
                  </div>
                  <p className="text-amber-300 mt-1">
                    Awakening: {selected.awakening}
                  </p>
                  <p className="text-slate-200">Ultimate: {selected.ultimate}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Core Combat Skills
                  </div>
                  <ul className="mt-1 space-y-1 text-slate-200">
                    {selected.moves.map((m, idx) => (
                      <li key={m}>
                        <span className="font-mono-num text-slate-400">0{idx + 1}.</span> {m}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Strengths & Weaknesses
                  </div>
                  <p className="text-emerald-300 mt-1">
                    Strengths: {selected.strengths.join(' · ')}
                  </p>
                  <p className="text-red-300 mt-1">
                    Weaknesses: {selected.weaknesses.join(' · ')}
                  </p>
                  <p className="text-xs text-slate-400 mt-2">
                    Difficulty: {selected.difficulty} · Skill Ceiling: {selected.skillCeiling}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
