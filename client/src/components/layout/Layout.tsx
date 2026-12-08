import React, { useState, useEffect } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { Navbar } from './Navbar.js';
import { VoiceExpenseModal } from '../voice/VoiceExpenseModal.js';
import { apiService } from '../../services/api.js';
import { Account, Category } from '../../types/index.js';
import {
  Home,
  ArrowLeftRight,
  Wallet,
  Sparkles,
  Mic,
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
    <div className="flex min-h-screen bg-[#F3F4F6] dark:bg-[#0D0E11] text-neutral-900 dark:text-neutral-100 font-sans transition-colors duration-200">
      {/* Desktop Sidebar */}
      <Sidebar onOpenVoiceModal={() => setIsVoiceModalOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <Navbar onOpenVoiceModal={() => setIsVoiceModalOpen(true)} />

        <main className="flex-1 px-4 sm:px-8 pb-10 max-w-7xl mx-auto w-full">
          <Outlet context={{ refreshGlobalData: fetchGlobalData, onOpenVoiceModal: () => setIsVoiceModalOpen(true) }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#17181C]/95 backdrop-blur-lg border-t border-neutral-200 dark:border-neutral-800 px-3 py-2 flex items-center justify-around shadow-lg">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-neutral-950 dark:text-white' : 'text-neutral-400'
            }`
          }
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/transactions"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-neutral-950 dark:text-white' : 'text-neutral-400'
            }`
          }
        >
          <ArrowLeftRight className="w-5 h-5" />
          <span>Activity</span>
        </NavLink>

        {/* Center Voice Trigger */}
        <button
          onClick={() => setIsVoiceModalOpen(true)}
          className="-mt-6 w-12 h-12 rounded-full bg-[#1F2125] dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center shadow-lg active:scale-95 transition"
          title="Voice Entry"
        >
          <Mic className="w-5 h-5" />
        </button>

        <NavLink
          to="/accounts"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-neutral-950 dark:text-white' : 'text-neutral-400'
            }`
          }
        >
          <Wallet className="w-5 h-5" />
          <span>Accounts</span>
        </NavLink>

        <NavLink
          to="/ai-assistant"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              isActive ? 'text-neutral-950 dark:text-white' : 'text-neutral-400'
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
