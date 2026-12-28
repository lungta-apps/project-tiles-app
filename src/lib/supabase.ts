import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Project {
  id: string;
  user_id: string | null;
  name: string;
  color: string;
  position: number;
  created_at: string;
  updated_at: string;
  board_id: string;
  completed?: boolean;
  notes?: string;
  tasks?: Task[];
  start_date?: string | null;
  end_date?: string | null;
  /** YYYY-MM-DD of the last logged work session */
  last_worked_on?: string | null;
  /** "Where did you leave off, and what's next?" */
  left_off_note?: string | null;
}

export interface Board {
  id: string;
  user_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string;
  /** YYYY-MM-DD fading was switched on; null/undefined = tiles don't fade */
  fade_started_on?: string | null;
}

export interface Task {
  id: string;
  project_id: string;
  description: string;
  status: 'todo' | 'in_progress' | 'done';
  position: number;
  created_at: string;
  updated_at: string;
  start_date?: string | null;
  end_date?: string | null;
  is_next?: boolean;
}

