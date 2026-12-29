import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Code2,
  ClipboardCheck,
  Trophy,
  ListTodo,
  BookOpen,
  Briefcase,
  Calendar,
  Flame,
  BarChart3,
  BookMarked,
  Library,
  Bell,
  Settings,
  X,
} from 'lucide-react';

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

const navGroups = [
  {
    label: 'Core',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/dsa', label: 'DSA Library', icon: Code2 },
      { to: '/planner', label: 'Question Planner', icon: ListTodo },
      { to: '/exams', label: '3-Day Exams', icon: ClipboardCheck },
      { to: '/contests', label: 'CP Contests', icon: Trophy },
    ],
  },
  {
    label: 'Preparation',
    items: [
      { to: '/calendar', label: 'Calendar', icon: Calendar },
      { to: '/cs-fundamentals', label: 'CS Fundamentals', icon: BookOpen },
      { to: '/placement', label: 'Placement', icon: Briefcase },
    ],
  },
  {
    label: 'Productivity',
    items: [
      { to: '/habits', label: 'Habits & Focus', icon: Flame },
      { to: '/journal', label: 'Journal', icon: BookMarked },
      { to: '/knowledge-base', label: 'Knowledge Base', icon: Library },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-sidebar border-r border-subtle w-64">
      <div className="flex items-center justify-between px-5 h-16 border-b border-subtle">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/40 flex items-center justify-center text-primary font-bold text-sm">
            P
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-main">PrepOS</p>
            <p className="text-[11px] text-muted leading-none">Placement OS</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-muted hover:text-main"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted/80">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium ${
                          isActive
                            ? 'bg-primary/15 text-primary'
                            : 'text-muted hover:text-main hover:bg-app/60'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={onClose} />
          <div className="relative z-50">{navContent}</div>
        </div>
      )}
    </>
  );
}

