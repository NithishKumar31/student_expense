import React, { useState, useEffect } from 'react';
import {
  Mic,
  Bell,
  Sun,
  Moon,
  LogOut,
  Trash2,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { useTheme } from '../../context/ThemeContext.js';
import { apiService } from '../../services/api.js';
import { NotificationItem } from '../../types/index.js';

interface NavbarProps {
  onOpenVoiceModal: () => void;
  onToggleSidebar?: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/transactions': 'Transactions',
  '/income': 'Income',
  '/expenses': 'Expenses',
  '/accounts': 'Accounts',
  '/budgets': 'Budgets',
  '/savings': 'Savings Goals',
  '/analytics': 'Analytics',
  '/calendar': 'Calendar',
  '/ai-assistant': 'AI Assistant',
  '/settings': 'Settings',
};

export const Navbar: React.FC<NavbarProps> = ({ onOpenVoiceModal }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [showUserMenu, setShowUserMenu] = useState<boolean>(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'SmartSpend';

  const fetchNotifications = async () => {
    try {
      const res = await apiService.getNotifications();
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (e) {
      console.warn('Failed to load notifications');
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await apiService.markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      console.warn('Error marking read');
    }
  };

  const handleClearNotifications = async () => {
    try {
      await apiService.clearNotifications();
      setNotifications([]);
      setUnreadCount(0);
    } catch (e) {
      console.warn('Error clearing notifications');
    }
  };

  return (
    <header className="sticky top-0 z-30 h-20 bg-[#F3F4F6]/90 dark:bg-[#0D0E11]/90 backdrop-blur-md transition-colors duration-200">
      <div className="flex items-center justify-between h-full px-4 sm:px-8 max-w-7xl mx-auto">
        {/* Left: Dynamic Page Title */}
        <div className="flex items-center gap-3">
          <div className="md:hidden w-8 h-8 rounded-xl bg-carbon-card text-white flex items-center justify-center font-extrabold text-sm">
            S
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            {pageTitle}
          </h1>
        </div>

        {/* Right: Circular Icon Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Voice Entry Pill */}
          <button
            onClick={onOpenVoiceModal}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-semibold rounded-full shadow-sm transition active:scale-95"
            title="Log expense with voice"
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Voice</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="w-9 h-9 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/80 dark:border-neutral-800 shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowUserMenu(false);
              }}
              className="relative w-9 h-9 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/80 dark:border-neutral-800 shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#17181C]" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#17181C] rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-800 py-3 z-50">
                <div className="flex items-center justify-between px-4 pb-2 border-b border-neutral-100 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-neutral-900 dark:text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-semibold">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={handleMarkAllRead}
                      className="text-neutral-700 hover:underline dark:text-neutral-300 font-medium"
                    >
                      Mark all read
                    </button>
                    <button
                      onClick={handleClearNotifications}
                      className="text-neutral-400 hover:text-rose-500 transition"
                      title="Clear all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/60">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-neutral-400">
                      No notifications yet. You're all caught up!
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 text-xs transition ${
                          n.isRead ? 'opacity-70' : 'bg-neutral-50 dark:bg-neutral-800/40 font-medium'
                        }`}
                      >
                        <p className="font-semibold text-neutral-900 dark:text-neutral-100">{n.title}</p>
                        <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-neutral-400 mt-1">
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Circular User Avatar */}
          <div className="relative">
            <button
              onClick={() => {
                setShowUserMenu(!showUserMenu);
                setShowNotifications(false);
              }}
              className="w-9 h-9 rounded-full bg-[#1F2125] dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center font-bold text-xs shadow-sm ring-2 ring-white dark:ring-neutral-800 transition hover:scale-105"
              title={user?.name || 'Profile'}
            >
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#17181C] rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-800 py-2 z-50">
                <div className="px-4 py-2.5 border-b border-neutral-100 dark:border-neutral-800">
                  <p className="font-semibold text-xs text-neutral-900 dark:text-white truncate">{user?.name}</p>
                  <p className="text-[11px] text-neutral-400 truncate">{user?.email}</p>
                </div>
                <div className="py-1">
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
