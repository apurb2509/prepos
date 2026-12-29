import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { HOME_NAV_ITEM, NAVBAR_GROUPS, STANDALONE_NAV_ITEMS } from './TopBar';

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  if (!mobileOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 lg:hidden flex">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 flex flex-col h-full bg-sidebar border-r border-subtle w-72">
        <div className="flex items-center justify-between px-4 h-16 border-b border-subtle">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-subtle bg-white shrink-0">
              <img src="/POS_logo.png" alt="PrepOS logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-main font-mono">
                Prep<span className="text-[#12165c] dark:text-[#818CF8]">OS</span>
              </p>
              <p className="text-[10px] text-muted leading-none">Prepare, Practice, Perform</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-main"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Mobile navigation">
          {NAVBAR_GROUPS.map((group) => (
            <div key={group.key} className="space-y-5">
              {group.key === 'preparation' && (
                <div>
                  <NavLink
                    to={HOME_NAV_ITEM.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold ${
                        isActive
                          ? 'bg-[#3730A3] text-white'
                          : 'text-muted hover:text-main hover:bg-app/60'
                      }`
                    }
                  >
                    <span>{HOME_NAV_ITEM.label}</span>
                  </NavLink>
                </div>
              )}
              <div>
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted/80">
                  {group.label}
                </p>
                <ul className="space-y-1">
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
            </div>
          ))}

          <div className="pt-2 border-t border-subtle">
            <ul className="space-y-1">
              {STANDALONE_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium ${
                        isActive
                          ? 'bg-[#3730A3] text-white'
                          : 'text-muted hover:text-main hover:bg-app/60'
                      }`
                    }
                  >
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
    </div>
  );
}
