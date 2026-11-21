import React, { useState, useEffect } from 'react';
import {
  Settings,
  Bell,
  Globe,
  Sun,
  Moon,
  Download,
  Upload,
  ShieldCheck,
  Calendar,
  Clock,
  Trash2,
  Plus,
  Flame,
  CheckCircle2,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.js';
import { useAuth } from '../context/AuthContext.js';
import { apiService } from '../services/api.js';
import { RecurringExpense, Challenge, Account, Category } from '../types/index.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, refreshMe } = useAuth();

  const [currency, setCurrency] = useState(user?.preferences?.currency || 'INR');
  const [dailyReminder, setDailyReminder] = useState(user?.preferences?.dailyReminder ?? true);
  const [notificationPermission, setNotificationPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Recurring Expenses
  const [recurringList, setRecurringList] = useState<RecurringExpense[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isRecurringModalOpen, setIsRecurringModalOpen] = useState(false);
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recFrequency, setRecFrequency] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [recAccountId, setRecAccountId] = useState('');
  const [recCategoryId, setRecCategoryId] = useState('');
  const [recStartDate, setRecStartDate] = useState(new Date().toISOString().substring(0, 10));

  // No-Spend Challenge
  const [challenges, setChallenges] = useState<Challenge[]>([]);

  // Backup & Restore
  const [backupRecords, setBackupRecords] = useState<any[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSettingsData = async () => {
    try {
      const [recRes, chalRes, accRes, catRes, bkpRes] = await Promise.all([
        apiService.getRecurring(),
        apiService.getChallenges(),
        apiService.getAccounts(),
        apiService.getCategories(),
        apiService.getBackupRecords(),
      ]);

      if (recRes.data?.success) setRecurringList(recRes.data.recurringExpenses || []);
      if (chalRes.data?.success) setChallenges(chalRes.data.history || []);
      if (accRes.data?.success) setAccounts(accRes.data.accounts || []);
      if (catRes.data?.success) setCategories(catRes.data.categories || []);
      if (bkpRes.data?.success) setBackupRecords(bkpRes.data.records || []);
    } catch (e) {
      console.warn('Failed to load settings data');
    }
  };

  useEffect(() => {
    fetchSettingsData();
  }, []);

  const handleUpdatePreferences = async (newCurr?: string, newReminder?: boolean) => {
    try {
      await apiService.updatePreferences({
        currency: newCurr || currency,
        dailyReminder: newReminder !== undefined ? newReminder : dailyReminder,
      });
      await refreshMe();
      setStatusMsg('Preferences saved successfully!');
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (e) {
      setErrorMsg('Failed to update preferences');
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      alert('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      new Notification('SmartSpend Notifications Enabled! 🎉', {
        body: 'You will receive reminders to log your expenses and timely budget threshold alerts.',
      });
    }
  };

  // Recurring Expenses Add
  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim() || !recAmount || Number(recAmount) <= 0) return;

    try {
      await apiService.createRecurring({
        name: recName.trim(),
        amount: Number(recAmount),
        frequency: recFrequency,
        accountId: recAccountId || accounts[0]?.id,
        categoryId: recCategoryId || categories[0]?.id,
        startDate: new Date(recStartDate).toISOString(),
      });
      setIsRecurringModalOpen(false);
      fetchSettingsData();
      setStatusMsg('Recurring schedule created!');
    } catch (e) {
      setErrorMsg('Failed to create recurring expense');
    }
  };

  const handleProcessRecurring = async (id: string) => {
    try {
      const res = await apiService.processRecurring(id);
      if (res.data?.success) {
        setStatusMsg('Payment processed and logged into transactions!');
        fetchSettingsData();
        window.dispatchEvent(new CustomEvent('smartspend_refresh'));
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to process payment');
    }
  };

  const handleDeleteRecurring = async (id: string) => {
    if (!window.confirm('Cancel this recurring schedule?')) return;
    try {
      await apiService.deleteRecurring(id);
      fetchSettingsData();
    } catch (e) {
      setErrorMsg('Failed to delete recurring expense');
    }
  };

  // Challenge
  const handleStartChallenge = async (type: 'SEVEN_DAYS' | 'THIRTY_DAYS') => {
    try {
      await apiService.startChallenge(type);
      fetchSettingsData();
      setStatusMsg(`Started ${type === 'SEVEN_DAYS' ? '7-Day' : '30-Day'} No-Spend Challenge!`);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to start challenge');
    }
  };

  const handleCancelChallenge = async (id: string) => {
    if (!window.confirm('Cancel active challenge?')) return;
    try {
      await apiService.cancelChallenge(id);
      fetchSettingsData();
    } catch (e) {
      setErrorMsg('Failed to cancel challenge');
    }
  };

  // Restore file handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const res = await apiService.restoreBackup(json);
        if (res.data?.success) {
          setStatusMsg('Data successfully restored from backup! Refreshing...');
          setTimeout(() => {
            window.location.reload();
          }, 1500);
        }
      } catch (err: any) {
        setErrorMsg(err.response?.data?.message || 'Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-6 rounded-3xl shadow-xl">
        <h1 className="text-2xl sm:text-3xl font-black">Preferences & System Settings</h1>
        <p className="text-xs text-slate-300 mt-1">
          Configure notifications, currency, recurring subscriptions, and manual data backups.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 rounded-2xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid: Preferences + Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* App Appearance & Currency */}
        <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-500" />
            <span>Regional & Display Preferences</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  handleUpdatePreferences(e.target.value, undefined);
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="INR">₹ INR (Indian Rupee - Default)</option>
                <option value="USD">$ USD (US Dollar)</option>
                <option value="EUR">€ EUR (Euro)</option>
                <option value="GBP">£ GBP (British Pound)</option>
                <option value="CAD">CA$ CAD (Canadian Dollar)</option>
                <option value="AUD">AU$ AUD (Australian Dollar)</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Color Theme</p>
                <p className="text-[11px] text-slate-400">Toggle between Dark and Light mode</p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 rounded-xl font-medium transition"
              >
                {theme === 'dark' ? <Moon className="w-3.5 h-3.5 text-amber-400" /> : <Sun className="w-3.5 h-3.5" />}
                <span className="capitalize">{theme} Mode</span>
              </button>
            </div>
          </div>
        </div>

        {/* Browser Notifications */}
        <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-500" />
            <span>Browser Push & In-App Notifications</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">System Notification Permission</p>
                <p className="text-[11px] text-slate-400">Current status: <span className="font-bold uppercase">{notificationPermission}</span></p>
              </div>
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl transition"
              >
                {notificationPermission === 'granted' ? 'Enabled' : 'Request Permission'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Daily Recording Reminder</p>
                <p className="text-[11px] text-slate-400">Prompt to record daily expenses every evening</p>
              </div>
              <input
                type="checkbox"
                checked={dailyReminder}
                onChange={(e) => {
                  setDailyReminder(e.target.checked);
                  handleUpdatePreferences(undefined, e.target.checked);
                }}
                className="rounded text-emerald-600 w-4 h-4"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Recurring Subscriptions & Regular Payments */}
      <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-500" />
              <span>Recurring Subscriptions & Fixed Expenses</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Netflix, mobile recharge, gym, broadband, rent schedules
            </p>
          </div>
          <button
            onClick={() => {
              setRecName('');
              setRecAmount('');
              setRecAccountId(accounts[0]?.id || '');
              setRecCategoryId(categories[0]?.id || '');
              setIsRecurringModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Recurring</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {recurringList.length === 0 ? (
            <p className="py-6 text-center text-slate-400">No recurring expenses scheduled.</p>
          ) : (
            recurringList.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{item.name}</p>
                  <p className="text-[10px] text-slate-400">
                    {item.frequency} • Paid via {item.account?.name} • Next due: {formatDate(item.nextDueDate)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-rose-600">{formatCurrency(item.amount)}</span>
                  {item.isDue && (
                    <button
                      onClick={() => handleProcessRecurring(item.id)}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[10px]"
                    >
                      Process Now
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteRecurring(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* No-Spend Challenges */}
      <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>No-Spend Financial Challenge</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Challenge yourself to eliminate all discretionary / unnecessary expenses for 7 or 30 days.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleStartChallenge('SEVEN_DAYS')}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl transition"
            >
              Start 7-Day Challenge
            </button>
            <button
              onClick={() => handleStartChallenge('THIRTY_DAYS')}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition"
            >
              Start 30-Day Challenge
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {challenges.map((c) => (
            <div
              key={c.id}
              className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  {c.type === 'SEVEN_DAYS' ? '7-Day' : '30-Day'} Challenge
                </p>
                <p className="text-[10px] text-slate-400">
                  {formatDate(c.startDate)} to {formatDate(c.endDate)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                    c.status === 'COMPLETED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : c.status === 'FAILED'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {c.status === 'IN_PROGRESS'
                    ? `Day ${c.daysCompleted} of ${c.targetDays}`
                    : c.status}
                </span>

                {c.status === 'IN_PROGRESS' && (
                  <button
                    onClick={() => handleCancelChallenge(c.id)}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backup & Restore Data Management */}
      <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Complete Data Backup & System Restore</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Download your entire financial history as a portable JSON file, or restore existing records anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href={apiService.getBackupExportUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition"
          >
            <Download className="w-4 h-4" />
            <span>Download Full Backup (JSON)</span>
          </a>

          <label className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs rounded-xl cursor-pointer transition">
            <Upload className="w-4 h-4" />
            <span>Restore From File</span>
            <input
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {backupRecords.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold text-slate-400 mb-2">Previous Backups:</p>
            <div className="space-y-1 text-[11px] text-slate-500">
              {backupRecords.map((b) => (
                <div key={b.id} className="flex items-center justify-between">
                  <span>{b.filename}</span>
                  <span>{formatDate(b.createdAt)} • {Math.round(b.sizeBytes / 1024)} KB</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Recurring Modal */}
      {isRecurringModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Schedule Recurring Expense
            </h3>

            <form onSubmit={handleSaveRecurring} className="space-y-3">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Expense Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix Subscription or Mobile Plan"
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Frequency
                  </label>
                  <select
                    value={recFrequency}
                    onChange={(e) => setRecFrequency(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="DAILY">Daily</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Account
                  </label>
                  <select
                    value={recAccountId}
                    onChange={(e) => setRecAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={recCategoryId}
                    onChange={(e) => setRecCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={recStartDate}
                  onChange={(e) => setRecStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRecurringModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
