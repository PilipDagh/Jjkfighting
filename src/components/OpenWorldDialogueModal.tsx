import React from 'react';
import { MessageSquare, ShieldAlert, Sparkles, Users, X } from 'lucide-react';
import type { OpenWorldDialogueView } from '../shared/openWorldNpcQuestTypes';

interface OpenWorldDialogueModalProps {
  dialogue: OpenWorldDialogueView;
  onSelectOption: (npcId: string, nodeId: string, optionId: string) => void;
  onClose: (npcId: string) => void;
}

const MOOD_COLORS: Record<string, string> = {
  warm: 'text-emerald-300',
  calm: 'text-sky-300',
  focused: 'text-indigo-300',
  amused: 'text-purple-300',
  guarded: 'text-amber-300',
  uneasy: 'text-amber-400',
  impatient: 'text-orange-300',
  suspicious: 'text-orange-400',
  hostile: 'text-red-400',
};

const CATEGORY_LABELS: Record<string, string> = {
  instructor: 'Instructor',
  student: 'Apprentice Sorcerer',
  shopkeeper: 'Night Café Proprietor',
  investigator: 'Bureau Investigator',
  experienced_sorcerer: 'Senior Barrier Sorcerer',
  independent_sorcerer: 'Independent Fixer',
  organization_rep: 'Logistics Representative',
  civilian: 'Station Attendant',
  supernatural: 'Boundary Phenomenon',
};

function renderAxisBar(
  label: string,
  value: number,
  min: number,
  max: number,
  colorClass: string,
) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div key={label} className="space-y-0.5">
      <div className="flex items-center justify-between text-[11px] font-mono-num">
        <span className="text-slate-300">{label}</span>
        <span className="text-white font-bold tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden border border-slate-800">
        <div className={`h-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export const OpenWorldDialogueModal: React.FC<OpenWorldDialogueModalProps> = ({
  dialogue,
  onSelectOption,
  onClose,
}) => {
  const rel = dialogue.relationship;
  const moodClass = MOOD_COLORS[dialogue.mood] ?? 'text-slate-200';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Dialogue with ${dialogue.npcName}`}
      data-testid="open-world-dialogue-modal"
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center bg-[#060912]/80 p-3 sm:p-6 pointer-events-auto overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#0e1324] border border-slate-700 rounded-md p-4 sm:p-5 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              <span>{CATEGORY_LABELS[dialogue.category] ?? dialogue.category}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">{dialogue.faction}</span>
              <span className="text-slate-600">·</span>
              <span className={moodClass}>Mood: {dialogue.mood}</span>
            </div>
            <h2
              data-testid="ow-dialogue-npc-name"
              className="font-display text-2xl sm:text-3xl font-bold text-white uppercase truncate"
            >
              {dialogue.npcName}
            </h2>
            <p className="text-xs text-slate-400">
              {dialogue.npcTitle} · <span className="text-slate-300">{dialogue.activityLabel}</span>
            </p>
            <p className="text-[11px] text-slate-400">
              Traits: {dialogue.personalityTraits.join(' · ')}
            </p>
          </div>
          <button
            type="button"
            data-testid="ow-dialogue-close-btn"
            aria-label="End conversation"
            onClick={() => onClose(dialogue.npcId)}
            className="p-2 rounded bg-[#171f38] hover:bg-[#222d4f] text-slate-200 border border-slate-700 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Dialogue + Relationship Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Dialogue & Choices */}
          <div className="lg:col-span-2 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{dialogue.npcName}</span>
                </div>
                <p
                  data-testid="ow-dialogue-text"
                  className="text-sm sm:text-[15px] text-slate-100 leading-relaxed"
                >
                  {dialogue.text}
                </p>

                {dialogue.reactiveNotes.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    {dialogue.reactiveNotes.map((note, idx) => (
                      <div
                        key={`rn-${idx}`}
                        className="pl-2.5 border-l-2 border-amber-400/70 text-xs text-amber-100/95 leading-snug flex items-start gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Choices */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Responses
              </div>
              <div className="space-y-1.5">
                {dialogue.options.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`ow-dialogue-opt-${opt.id}`}
                    onClick={() => onSelectOption(dialogue.npcId, dialogue.nodeId, opt.id)}
                    className="w-full px-3.5 py-2.5 rounded bg-[#10172b] hover:bg-[#1a2544] border border-slate-700 hover:border-sky-400 text-left flex items-center justify-between gap-3 transition-colors"
                  >
                    <span className="text-xs sm:text-sm text-white font-medium">
                      <span className="font-mono-num text-sky-400 mr-2">{idx + 1}.</span>
                      {opt.label}
                    </span>
                    {opt.toneTag && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 shrink-0">
                        {opt.toneTag}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 6-Axis Relationship & Social Ties */}
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-sky-300">
                  Relationship Standing
                </span>
                <span className="font-mono-num text-[11px] text-slate-400 tabular-nums">
                  Talks: {rel.talkCount}
                </span>
              </div>

              <div className="space-y-1.5">
                {renderAxisBar('Trust', rel.trust, -100, 100, 'bg-sky-400')}
                {renderAxisBar('Familiarity', rel.familiarity, 0, 100, 'bg-indigo-400')}
                {renderAxisBar('Respect', rel.respect, -100, 100, 'bg-emerald-400')}
                {renderAxisBar('Affinity', rel.affinity, -100, 100, 'bg-teal-400')}
                {renderAxisBar('Suspicion', rel.suspicion, 0, 100, 'bg-amber-400')}
                {renderAxisBar('Hostility', rel.hostility, 0, 100, 'bg-red-500')}
              </div>

              {(rel.keptPromises > 0 || rel.brokenPromises > 0) && (
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono-num tabular-nums">
                  <span className="text-emerald-300">Kept: {rel.keptPromises}</span>
                  <span className="text-red-400">Broken: {rel.brokenPromises}</span>
                </div>
              )}
            </div>

            {rel.memories.length > 0 && (
              <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Remembered Actions ({rel.memories.length})</span>
                </div>
                <div className="text-[11px] text-slate-300 leading-snug space-y-1 max-h-24 overflow-y-auto">
                  {rel.memories.map((m) => (
                    <div key={m} className="border-l-2 border-slate-700 pl-2">
                      {m.replace(/_/g, ' ')}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dialogue.socialTies.length > 0 && (
              <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  <span>Shibuya Connections</span>
                </div>
                <div className="space-y-1.5 text-[11px] text-slate-300">
                  {dialogue.socialTies.map((t) => (
                    <div key={`${t.targetNpcId}-${t.kind}`}>
                      <span className="font-semibold text-white">{t.targetName}</span>
                      <span className="text-slate-500"> · {t.kind.replace(/_/g, ' ')}</span>
                      <div className="text-slate-400 leading-snug">{t.summary}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
