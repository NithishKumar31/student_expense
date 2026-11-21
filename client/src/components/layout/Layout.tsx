import React, { useState, useEffect } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { Navbar } from './Navbar.js';
import { VoiceExpenseModal } from '../voice/VoiceExpenseModal.js';
import { apiService } from '../../services/api.js';
import { Account, Category } from '../../types/index.js';
import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingDown,
  Building2,
  Sparkles,
} from 'lucide-react';

export const Layout: React.FC = () => {
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const fetchGlobalData = async () => {
    try {
      const [accRes, catRes] = await Promise.all([
        apiService.getAccounts(),
        apiService.getCategories(),
      ]);
      if (accRes.data?.success) setAccounts(accRes.data.accounts || []);
      if (catRes.data?.success) setCategories(catRes.data.categories || []);
    } catch (e) {
      console.warn('Failed to fetch initial accounts or categories');
    }
  };

  useEffect(() => {
    fetchGlobalData();
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <Navbar onOpenVoiceModal={() => setIsVoiceModalOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet context={{ refreshGlobalData: fetchGlobalData, onOpenVoiceModal: () => setIsVoiceModalOpen(true) }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-around shadow-lg">
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/transactions"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <ArrowLeftRight className="w-5 h-5" />
          <span>Activity</span>
        </NavLink>

        {/* Floating Center Voice Button on Mobile */}
        <button
          onClick={() => setIsVoiceModalOpen(true)}
          className="-mt-5 w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30 active:scale-95 transition"
        >
          <span className="text-xl">🎙️</span>
        </button>

        <NavLink
          to="/accounts"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <Building2 className="w-5 h-5" />
          <span>Accounts</span>
        </NavLink>

        <NavLink
          to="/ai-assistant"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <Sparkles className="w-5 h-5" />
          <span>AI</span>
        </NavLink>
      </nav>

      {/* Global Voice Expense Modal */}
      <VoiceExpenseModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onSuccess={() => {
          fetchGlobalData();
          window.dispatchEvent(new CustomEvent('smartspend_refresh'));
        }}
        accounts={accounts}
        categories={categories}
      />
    </div>
  );
};
