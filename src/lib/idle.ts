import { supabase, type Project } from './supabase';

// How long since a project was last worked on, and how that dims its tile.
// Only used on boards that have fading switched on (boards.fade_started_on).

/** 0 = worked on this week ... 3 = three weeks or more. See tileLines for the look. */
export type IdleLevel = 0 | 1 | 2 | 3;

export interface IdleInfo {
  days: number;
  level: IdleLevel;
  /** e.g. "Today", "9 days ago", "Not logged yet" */
  label: string;
}

// Days without work before each step down: one week, two weeks, three weeks
const SOFT_AFTER = 7;
const DIM_AFTER = 14;
const FAINT_AFTER = 21;

/** Wording for the Fade guide. Keep in step with the day counts above and tileLines below. */
export const IDLE_STAGES: { level: IdleLevel; when: string; look: string }[] = [
  { level: 0, when: '0-6 days', look: 'Two bright lines' },
  { level: 1, when: '1-2 weeks', look: 'Outer line dims' },
  { level: 2, when: '2-3 weeks', look: 'One bright line' },
  { level: 3, when: '3+ weeks', look: 'One dim line' },
];

/** A date as YYYY-MM-DD in the user's own time zone (today by default) */
export function localDate(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Whole calendar days between two YYYY-MM-DD dates (never negative) */
function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));
}

/** Returns null when the tile should not fade (board not fading, or project completed) */
export function getIdleInfo(
  project: Project,
  fadeStartedOn: string | null | undefined,
  today: string
): IdleInfo | null {
  if (!fadeStartedOn || project.completed) return null;

  // Never logged: count from when fading was switched on, or from when the
  // project was created if that was later, so nothing starts out faded.
  const created = localDate(new Date(project.created_at));
  const since = project.last_worked_on ?? (created > fadeStartedOn ? created : fadeStartedOn);
  const days = daysBetween(since, today);

  const level: IdleLevel =
    days >= FAINT_AFTER ? 3 : days >= DIM_AFTER ? 2 : days >= SOFT_AFTER ? 1 : 0;

  const label = !project.last_worked_on
    ? 'Not logged yet'
    : days === 0
    ? 'Today'
    : days === 1
    ? 'Yesterday'
    : `${days} days ago`;

  return { days, level, label };
}

interface LineStyle {
  borderColor: string;
  boxShadow: string;
}

// Colors are 6-digit hex, so an alpha pair is appended
const brightLine = (color: string): LineStyle => ({
  borderColor: color,
  boxShadow: `0 0 8px ${color}80, 0 0 16px ${color}60, 0 0 24px ${color}40`,
});
const dimLine = (color: string): LineStyle => ({ borderColor: `${color}73`, boxShadow: 'none' });

/**
 * The two border lines around a tile. The stages differ by how many lines
 * there are, not just by shade, so they're easy to tell apart:
 * 0 = two bright, 1 = bright + dim outer, 2 = one bright, 3 = one dim.
 */
export function tileLines(color: string, level: IdleLevel): { inner: LineStyle; outer: LineStyle | null } {
  return {
    inner: level === 3 ? dimLine(color) : brightLine(color),
    outer: level === 0 ? brightLine(color) : level === 1 ? dimLine(color) : null,
  };
}

/** Finishing a task counts as working on the project. Never blocks the task save itself. */
export async function recordWorkedToday(projectId: string): Promise<void> {
  const { error } = await supabase
    .from('projects')
    .update({ last_worked_on: localDate(), updated_at: new Date().toISOString() })
    .eq('id', projectId);
  if (error) console.error('Error recording work date:', error);
}
