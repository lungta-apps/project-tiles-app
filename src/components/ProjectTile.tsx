import React, { useState, useRef, useEffect } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { Project } from '../lib/supabase';
import { getIdleInfo, tileLines, localDate } from '../lib/idle';
import { useIsMobile } from '@/hooks/useIsMobile';

// Rainbow gradient for a post-it. Seeded by the task id, so each note gets its
// own starting color and direction, and keeps the same look every time it loads.
function rainbowGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const startHue = hash % 360;
  const angle = 100 + ((hash >>> 9) % 140); // 100–239deg: mostly diagonal
  const stops = [0, 60, 120, 180, 240, 300].map(
    (offset, i) => `hsl(${(startHue + offset) % 360} 90% 72%) ${i * 20}%`
  );
  return `linear-gradient(${angle}deg, ${stops.join(', ')})`;
}

// Combines props for both features
interface ProjectTileProps {
  project: Project;
  onDelete: (id: string) => void;
  onChangeColor: (id: string) => void;
  onShowTasks: (project: Project) => void;
  onShowNotes: (project: Project) => void;
  onToggleCompleted: (id: string) => void;
  onOpenKanban?: (project: Project) => void;
  onRequestMove?: (project: Project) => void;
  /** Opens the "Worked on it" dialog (only shown on fading boards) */
  onLogWork?: (project: Project) => void;
  /** Date this board's fading was switched on; empty = no fading */
  fadeStartedOn?: string | null;
  /** Today as YYYY-MM-DD */
  today?: string;
  /** Smaller post-it for short tiles (e.g. 3-up landscape phone carousel) */
  compactPostIt?: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  dragListeners?: React.HTMLAttributes<HTMLDivElement>;
  dragAttributes?: React.HTMLAttributes<HTMLDivElement>;
}

export default function ProjectTile({
  project,
  onDelete,
  onChangeColor,
  onShowTasks,
  onShowNotes,
  onToggleCompleted,
  onOpenKanban,
  onRequestMove,
  onLogWork,
  fadeStartedOn,
  today = localDate(),
  compactPostIt = false,
  isDragging,
  isDragOver,
  dragListeners,
  dragAttributes,
}: ProjectTileProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  // Max distance finger can move before long-press is cancelled
  // Must match dnd-kit TouchSensor tolerance so drag start cancels long-press
  const maxTouchMove = 5;

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    longPressTimer.current = setTimeout(() => {
      // On mobile, we'll center the menu, so position doesn't matter
      setMenuPosition({ x: touch.clientX, y: touch.clientY });
      setShowMenu(true);
    }, 500);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    // Cancel long-press if finger moves too far (user is swiping, not long-pressing)
    if (longPressTimer.current && touchStartPos.current) {
      const touch = e.touches[0];
      const deltaX = Math.abs(touch.clientX - touchStartPos.current.x);
      const deltaY = Math.abs(touch.clientY - touchStartPos.current.y);
      if (deltaX > maxTouchMove || deltaY > maxTouchMove) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
    touchStartPos.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    longPressTimer.current = setTimeout(() => {
      setMenuPosition({ x: e.clientX, y: e.clientY });
      setShowMenu(true);
    }, 500);
  };

  const handleMouseUp = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
  };

  // When dnd-kit activates a drag, cancel the long-press timer.
  // dnd-kit calls preventDefault() on touch events after drag starts,
  // so handleTouchMove never fires and the timer must be cleared here.
  useEffect(() => {
    if (isDragging) {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
      setShowMenu(false);
    }
  }, [isDragging]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (tileRef.current && !tileRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    // Esc closes the menu without choosing anything
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMenu(false);
      }
    };
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMenu]);

  const handleDelete = () => {
    console.log('DELETE clicked', project.id);
    setShowMenu(false);
    onDelete(project.id);
  };

  const handleChangeColor = () => {
    setShowMenu(false);
    onChangeColor(project.id);
  };

  // Our handler from the feature branch
  const handleShowTasks = () => {
    setShowMenu(false);
    onShowTasks(project);
  };

  const handleShowNotes = () => {
    setShowMenu(false);
    onShowNotes(project);
  };

  // The handler from the main branch
  const handleToggleCompleted = () => {
    setShowMenu(false);
    onToggleCompleted(project.id);
  };

  const hasIncompleteTasks = project.tasks && project.tasks.some(task => task.status !== 'done');
  const hasNotes = project.notes && project.notes.trim().length > 0;
  // The task pinned as "next" shows as a post-it (hidden on completed projects)
  const nextTask = project.completed
    ? undefined
    : project.tasks?.find((task) => task.is_next && task.status !== 'done');

  // On fading boards, the glow drops the longer the project goes untouched
  const idle = getIdleInfo(project, fadeStartedOn, today);
  const idleLevel = idle?.level ?? 0;
  const lines = tileLines(project.color, idleLevel);
  // Once a tile starts to dim, show where you left off so it's easy to restart
  const leftOffNote = idleLevel > 0 ? project.left_off_note?.trim() : undefined;
  // Bottom padding leaves room for the footer row on fading boards
  const bottomPadding = idle ? (compactPostIt ? 'pb-9' : 'pb-12') : compactPostIt ? 'pb-5' : 'pb-7';

  // Merge our touch handlers with dnd-kit's so neither overrides the other.
  // Spreading dragListeners then defining onTouchStart directly would override dnd-kit's handler.
  const { onTouchStart: dndTouchStart, onTouchMove: dndTouchMove, onTouchEnd: dndTouchEnd, onMouseDown: dndMouseDown, ...otherListeners } =
    (dragListeners ?? {}) as React.HTMLAttributes<HTMLDivElement>;

  return (
    <div
      ref={tileRef}
      className={`relative w-full h-full bg-zinc-800 rounded-lg flex flex-col items-center ${nextTask ? `justify-start ${compactPostIt ? 'pt-2' : 'pt-4'} ${bottomPadding}` : 'justify-center'} transition-opacity duration-300 cursor-pointer select-none ${isDragging ? 'opacity-50' : ''} ${project.completed ? 'opacity-50' : ''}`}
      style={{
        borderWidth: '2px',
        ...lines.inner,
        ...(isDragOver ? { borderColor: '#3B82F6' } : {}),
      }}
      {...otherListeners}
      {...dragAttributes}
      onTouchStart={(e) => { handleTouchStart(e); dndTouchStart?.(e); }}
      onTouchMove={(e) => { handleTouchMove(e); dndTouchMove?.(e); }}
      onTouchEnd={(e) => { handleTouchEnd(); dndTouchEnd?.(e); }}
      onMouseDown={(e) => { handleMouseDown(e); dndMouseDown?.(e); }}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={handleShowTasks}
      role="button"
      tabIndex={0}
      aria-label={`Project: ${project.name}. Long press to show options.`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setShowMenu(true);
        }
      }}
    >
      {/* Second line just outside the border, only on fading boards */}
      {idle && lines.outer && (
        <span
          className="absolute -inset-2 rounded-[14px] border-2 pointer-events-none"
          style={lines.outer}
          aria-hidden="true"
        />
      )}
      {hasNotes && (
        <button
          type="button"
          className="absolute top-3 right-10 w-5 h-5 rounded-full"
          style={{
            backgroundColor: '#F1C40F',
            boxShadow: `0 0 8px #F1C40F80, 0 0 16px #F1C40F60, 0 0 24px #F1C40F40`
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onDragStart={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onShowNotes(project); }}
          aria-label="Open notes"
          title="Open notes"
        />
      )}
      {hasIncompleteTasks && (
        <button
          type="button"
          className="absolute top-3 right-3 w-5 h-5 rounded-full"
          style={{
            backgroundColor: '#1ABC9C',
            boxShadow: `0 0 8px #1ABC9C80, 0 0 16px #1ABC9C60, 0 0 24px #1ABC9C40`
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onDragStart={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onShowTasks(project); }}
          aria-label="Open tasks"
          title="Open tasks"
        />
      )}
      <h2 className={`${nextTask ? `${compactPostIt ? 'text-sm mb-1' : 'text-lg sm:text-xl mb-3'} px-10` : 'text-2xl px-4'} font-bold text-white text-center`}>{project.name}</h2>

      {nextTask && (
        <button
          type="button"
          // Centered "hero" note: the main thing you see on the tile
          className={`postit-wiggle relative my-auto flex items-center justify-center text-center rounded-sm ${
            compactPostIt
              ? 'w-[85%] px-3 pt-4 pb-3'
              : 'w-[80%] max-w-[360px] px-5 pt-7 pb-5'
          } ${leftOffNote ? 'min-h-[38%]' : 'min-h-[55%]'}`}
          style={{
            background: rainbowGradient(nextTask.id),
            color: '#111827',
            // The bright note would hide the fade, so it quiets down with the tile
            filter: idleLevel >= 2 ? `saturate(${idleLevel === 3 ? 0.4 : 0.65}) brightness(${idleLevel === 3 ? 0.75 : 0.88})` : undefined,
            transform: 'rotate(-2deg)',
            boxShadow: '4px 10px 24px rgba(0,0,0,0.75), 0 2px 4px rgba(0,0,0,0.5)',
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onDragStart={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onShowTasks(project); }}
          aria-label={`Next task: ${nextTask.description}. Open tasks`}
          title={nextTask.description}
        >
          {/* Push pin */}
          <span
            className={`absolute left-1/2 -translate-x-1/2 rounded-full ${compactPostIt ? '-top-1.5 w-3.5 h-3.5' : '-top-2.5 w-5 h-5'}`}
            style={{ backgroundColor: '#E74C3C', boxShadow: '0 1px 3px rgba(0,0,0,0.6)' }}
            aria-hidden="true"
          />
          <span
            className={`block ${compactPostIt ? 'text-[15px]' : 'text-[24px] md:text-[19px] lg:text-[24px]'} font-bold leading-snug break-words`}
            style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
          >
            {nextTask.description}
          </span>
        </button>
      )}

      {/* Where you left off, once the tile has started to dim */}
      {leftOffNote && (
        <button
          type="button"
          className={`relative w-[85%] max-w-[380px] text-left border-l-2 pl-2 text-zinc-200 hover:text-white transition-colors ${
            compactPostIt ? 'mt-1 text-xs' : 'mt-3 text-sm'
          }`}
          style={{ borderColor: project.color }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onDragStart={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onLogWork?.(project); }}
          aria-label={`Where you left off: ${leftOffNote}`}
          title={leftOffNote}
        >
          <span
            className={`break-words ${compactPostIt ? 'line-clamp-1' : nextTask ? 'line-clamp-2 lg:line-clamp-4' : 'line-clamp-4'}`}
          >
            {leftOffNote}
          </span>
        </button>
      )}

      {idle && (
        <div className={`absolute flex items-center ${compactPostIt ? 'left-2 right-8 bottom-2 gap-1.5' : 'left-3 right-9 bottom-2.5 gap-2'}`}>
          <button
            type="button"
            className="px-2 py-0.5 rounded-full border border-zinc-600 text-zinc-200 text-xs whitespace-nowrap hover:bg-zinc-700 hover:text-white transition-colors"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onDragStart={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onLogWork?.(project); }}
          >
            Worked on it
          </button>
          <span className="text-xs text-zinc-400 truncate">{idle.label}</span>
        </div>
      )}

      <button
        type="button"
        className="absolute bottom-3 right-3 text-zinc-400 hover:text-white transition-colors"
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onDragStart={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onOpenKanban?.(project);
        }}
        aria-label="Open Kanban board"
        title="Kanban board"
      >
        <LayoutDashboard size={16} />
      </button>

      {project.completed && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <svg
            className="w-[90%] h-[90%] opacity-40"
            viewBox="0 0 100 100"
            stroke="rgb(120,120,120)"
            strokeWidth="10"
            strokeLinecap="round"
          >
            <line x1="10" y1="10" x2="90" y2="90" />
            <line x1="90" y1="10" x2="10" y2="90" />
          </svg>
        </div>
      )}

      {showMenu && (
        <>
          {/* Backdrop for mobile */}
          {isMobile && (
            <div
              className="fixed inset-0 bg-black/50 z-40"
              onClick={() => setShowMenu(false)}
            />
          )}
          <div
            className={`fixed z-50 bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl overflow-hidden ${
              isMobile
                ? 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 min-w-[200px]'
                : ''
            }`}
            style={isMobile ? {} : {
              top: `${menuPosition.y}px`,
              left: `${menuPosition.x}px`,
            }}
            role="menu"
            aria-label="Project options"
          >
            <button
              onClick={handleChangeColor}
              className="w-full px-6 py-3 text-left text-white hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
              role="menuitem"
              aria-label="Edit project"
            >
              Edit Project
            </button>
            <button
              onClick={handleToggleCompleted}
              className="w-full px-6 py-3 text-left text-white hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
              role="menuitem"
              aria-label={project.completed ? "Mark project as not completed" : "Mark project as completed"}
            >
              {project.completed ? "Mark Not Completed" : "Mark Completed"}
            </button>
            <button
              onClick={handleShowTasks}
              className="w-full px-6 py-3 text-left text-white hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
              role="menuitem"
              aria-label="Add tasks to project"
            >
              Tasks
            </button>
            <button
              onClick={handleShowNotes}
              className="w-full px-6 py-3 text-left text-white hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
              role="menuitem"
              aria-label="Add notes to project"
            >
              Notes
            </button>
            {onRequestMove && (
              <button
                onClick={() => { setShowMenu(false); onRequestMove(project); }}
                className="w-full px-6 py-3 text-left text-white hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
                role="menuitem"
                aria-label="Move to position"
              >
                Move to Position
              </button>
            )}
            <button
              onClick={handleDelete}
              className="w-full px-6 py-3 text-left text-red-400 hover:bg-zinc-800 transition-colors duration-200 focus:outline-none focus:bg-zinc-700"
              role="menuitem"
              aria-label="Delete project"
            >
              Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
}