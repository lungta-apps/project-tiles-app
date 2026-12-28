import { useEffect } from 'react';
import { X } from 'lucide-react';
import { IDLE_STAGES, tileLines } from '../lib/idle';

interface FadeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_COLOR = '#34C759';

/** Cheat sheet: what the border lines mean. Drawn with the real tile styles, so it always matches the board. */
export default function FadeGuideModal({ isOpen, onClose }: FadeGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-black border border-zinc-700 rounded-xl shadow-2xl w-full max-w-sm sm:max-w-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fade-guide-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-zinc-800">
          <h2 id="fade-guide-title" className="text-white text-lg font-semibold">Since you last worked on it</h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition-colors"
            aria-label="Close fade guide"
          >
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-8 px-7 pt-8 pb-7">
          {IDLE_STAGES.map(({ level, when, look }) => {
            const lines = tileLines(SAMPLE_COLOR, level);
            return (
              <div key={level} className="text-center">
                <div
                  className="relative h-24 bg-zinc-800 rounded-lg border-2 flex items-center justify-center px-1"
                  style={lines.inner}
                >
                  {lines.outer && (
                    <span
                      className="absolute -inset-2 rounded-[14px] border-2 pointer-events-none"
                      style={lines.outer}
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-white font-bold">{when}</span>
                </div>
                <p className="mt-4 text-sm text-zinc-300">{look}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
