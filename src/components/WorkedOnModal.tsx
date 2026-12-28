import React, { useState } from 'react';
import { supabase, Project } from '../lib/supabase';
import { localDate } from '../lib/idle';

interface WorkedOnModalProps {
  project: Project;
  onClose: () => void;
  onSaved: () => void;
}

const WorkedOnModal: React.FC<WorkedOnModalProps> = ({ project, onClose, onSaved }) => {
  const today = localDate();
  const [date, setDate] = useState(today);
  const [note, setNote] = useState(project.left_off_note ?? '');
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const hasSomethingToClear = !!project.last_worked_on || !!project.left_off_note;

  const handleSave = () => {
    if (!date || date > today) {
      setSaveError('Pick today or an earlier date.');
      return;
    }
    save(date, note.trim() || null);
  };

  // Passing nulls puts the tile back to "Not logged yet"
  const save = async (lastWorkedOn: string | null, leftOffNote: string | null) => {
    setSaving(true);
    setSaveError(null);
    const { error } = await supabase
      .from('projects')
      .update({
        last_worked_on: lastWorkedOn,
        left_off_note: leftOffNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', project.id);
    setSaving(false);

    if (error) {
      console.error('Error saving work session:', error);
      setSaveError(
        /last_worked_on|left_off_note/.test(error.message)
          ? 'Could not save: the new columns are missing. Run the fading glow migration in Supabase.'
          : 'Could not save. Please try again.'
      );
      return;
    }
    onSaved();
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
    >
      <div
        className="bg-gray-800 p-4 sm:p-6 rounded-lg shadow-lg w-full max-w-sm sm:max-w-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="worked-on-title"
      >
        <h2 id="worked-on-title" className="text-white text-xl mb-4 break-words">Worked on {project.name}</h2>

        <label htmlFor="left-off-note" className="block text-sm text-gray-300 mb-2">
          Where did you leave off, and what's next? <span className="text-gray-400">(optional)</span>
        </label>
        <textarea
          id="left-off-note"
          autoFocus
          className="w-full h-24 p-3 rounded bg-gray-600 text-white placeholder-gray-400 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Got as far as... Next: ..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <label htmlFor="worked-on-date" className="block text-sm text-gray-300 mt-4 mb-2">
          When
        </label>
        <input
          id="worked-on-date"
          type="date"
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          style={{ colorScheme: 'dark' }}
          className="p-2 rounded bg-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        {saveError && <p className="mt-3 text-sm text-red-400" role="alert">{saveError}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-y-2">
          {hasSomethingToClear && (
            confirmingClear ? (
              <div className="mr-auto flex w-full items-center gap-1">
                <span className="text-sm text-gray-300 mr-1">Clear date and note?</span>
                <button
                  type="button"
                  onClick={() => save(null, null)}
                  disabled={saving}
                  className="px-2 py-1 text-xs bg-red-600 hover:bg-red-700 text-white rounded transition-colors disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  className="px-2 py-1 text-xs bg-zinc-600 hover:bg-zinc-500 text-white rounded transition-colors"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="mr-auto py-2 text-sm text-gray-400 hover:text-red-400 transition-colors"
              >
                Clear
              </button>
            )
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-2 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default WorkedOnModal;
