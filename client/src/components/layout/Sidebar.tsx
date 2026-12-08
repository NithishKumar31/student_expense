import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  PieChart,
  Target,
  BarChart2,
  CalendarDays,
  Sparkles,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';

interface SidebarProps {
  onOpenVoiceModal: () => void;
}

const PRIMARY_NAV = [
  { name: 'Dashboard', path: '/', icon: Home },
  { name: 'Transactions', path: '/transactions', icon: ArrowLeftRight },
  { name: 'Income', path: '/income', icon: TrendingUp },
  { name: 'Expenses', path: '/expenses', icon: TrendingDown },
  { name: 'Accounts', path: '/accounts', icon: Wallet },
  { name: 'Budgets', path: '/budgets', icon: PieChart },
  { name: 'Savings Goals', path: '/savings', icon: Target },
  { name: 'Analytics', path: '/analytics', icon: BarChart2 },
  { name: 'Calendar', path: '/calendar', icon: CalendarDays },
];

export const Sidebar: React.FC<SidebarProps> = ({ onOpenVoiceModal }) => {
  const { logout } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-60 border-r border-neutral-200/80 dark:border-neutral-800/80 bg-white dark:bg-[#17181C] h-screen sticky top-0 transition-colors duration-200 select-none">
      {/* Clean Minimal Brand Header */}
      <div className="h-16 flex items-center px-6">
        <span className="font-extrabold text-xl tracking-tight text-neutral-950 dark:text-white">
          SmartSpend
        </span>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-4 py-2 space-y-0.5 overflow-y-auto">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all duration-150 ${
                  isActive
                    ? 'text-neutral-950 dark:text-white font-semibold bg-neutral-100 dark:bg-neutral-800/80'
                    : 'text-neutral-500 dark:text-neutral-400 font-medium hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-4 h-4 ${
                      isActive
                        ? 'text-neutral-950 dark:text-white stroke-[2.2]'
                        : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  />
                  <span>{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}

        {/* Signature Dark Carbon Feature Card (matches reference Upgrade card) */}
        <div className="pt-4 pb-2">
          <div className="bg-carbon-card rounded-2xl p-4 text-white text-center shadow-md border border-neutral-800">
            <p className="font-semibold text-sm tracking-tight">SmartSpend Voice</p>
            <p className="text-[11px] text-neutral-300 mt-1 leading-relaxed">
              Log expenses by speaking & get AI spending insights
            </p>
            <button
              type="button"
              onClick={onOpenVoiceModal}
              className="mt-3 w-full py-2 px-4 rounded-full bg-neutral-500/80 hover:bg-neutral-500 text-white text-xs font-semibold transition active:scale-95"
            >
              Voice Entry
            </button>
          </div>
        </div>
      </nav>

      {/* Bottom Utility Navigation */}
      <div className="px-4 py-4 border-t border-neutral-100 dark:border-neutral-800/80 space-y-0.5">
        <NavLink
          to="/ai-assistant"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition ${
              isActive
                ? 'text-neutral-950 dark:text-white font-semibold bg-neutral-100 dark:bg-neutral-800/80'
                : 'text-neutral-500 dark:text-neutral-400 font-medium hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
            }`
          }
        >
          <Sparkles className="w-4 h-4 text-neutral-400" />
          <span>AI Assistant</span>
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition ${
              isActive
                ? 'text-neutral-950 dark:text-white font-semibold bg-neutral-100 dark:bg-neutral-800/80'
                : 'text-neutral-500 dark:text-neutral-400 font-medium hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
            }`
          }
        >
          <Settings className="w-4 h-4 text-neutral-400" />
          <span>Settings</span>
        </NavLink>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/60 dark:hover:bg-rose-950/30 transition"
        >
          <LogOut className="w-4 h-4 text-neutral-400" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
};
