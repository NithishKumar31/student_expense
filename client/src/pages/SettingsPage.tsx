import React, { useState, useEffect } from 'react';
import {
  Bell,
  Globe,
  Sun,
  Moon,
  Download,
  Upload,
  ShieldCheck,
  Clock,
  Trash2,
  Plus,
  Flame,
  CheckCircle2,
  AlertCircle,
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

  const [challenges, setChallenges] = useState<Challenge[]>([]);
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
    } catch {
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
    } catch {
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
      new Notification('SmartSpend Notifications Enabled', {
        body: 'You will receive reminders to log your expenses and timely budget alerts.',
      });
    }
  };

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
    } catch {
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
    } catch {
      setErrorMsg('Failed to delete recurring expense');
    }
  };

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
    } catch {
      setErrorMsg('Failed to cancel challenge');
    }
  };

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
          setTimeout(() => window.location.reload(), 1500);
        }
      } catch (err: any) {
        setErrorMsg(err.response?.data?.message || 'Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80">
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
          Preferences & System Controls
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
          Settings & Data Management
        </h2>
        <p className="text-xs text-neutral-300 mt-1">
          Configure notifications, currency, recurring subscriptions, no-spend challenges, and backups.
        </p>
      </div>

      {statusMsg && (
        <div className="surface-card p-3.5 border-emerald-300 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="surface-card p-3.5 border-rose-300 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Preferences & Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="surface-card p-6 space-y-4">
          <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-neutral-500" />
            <span>Regional & Display Preferences</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-neutral-500 mb-1">Display Currency</label>
              <select
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  handleUpdatePreferences(e.target.value, undefined);
                }}
                className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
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
                <p className="font-semibold text-neutral-800 dark:text-neutral-200">Color Theme</p>
                <p className="text-[11px] text-neutral-400">Toggle between Light and Dark mode</p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#F3F4F6] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-900 dark:text-white rounded-full font-medium transition"
              >
                {theme === 'dark' ? <Moon className="w-3.5 h-3.5 text-amber-400" /> : <Sun className="w-3.5 h-3.5" />}
                <span className="capitalize">{theme} Mode</span>
              </button>
            </div>
          </div>
        </div>

        <div className="surface-card p-6 space-y-4">
          <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-neutral-500" />
            <span>Browser Push & Reminders</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-neutral-800 dark:text-neutral-200">Notification Permission</p>
                <p className="text-[11px] text-neutral-400">
                  Status: <span className="font-bold uppercase">{notificationPermission}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full transition"
              >
                {notificationPermission === 'granted' ? 'Enabled' : 'Enable Alerts'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="font-semibold text-neutral-800 dark:text-neutral-200">Daily Recording Reminder</p>
                <p className="text-[11px] text-neutral-400">Prompt to record daily expenses every evening</p>
              </div>
              <input
                type="checkbox"
                checked={dailyReminder}
                onChange={(e) => {
                  setDailyReminder(e.target.checked);
                  handleUpdatePreferences(undefined, e.target.checked);
                }}
                className="rounded text-neutral-900 w-4 h-4"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Recurring Subscriptions */}
      <div className="surface-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-neutral-500" />
              <span>Recurring Subscriptions & Fixed Expenses</span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Mobile recharge, subscriptions, gym, rent schedules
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
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold text-xs rounded-full transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Recurring</span>
          </button>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
          {recurringList.length === 0 ? (
            <p className="py-6 text-center text-neutral-400">No recurring expenses scheduled.</p>
          ) : (
            recurringList.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-neutral-900 dark:text-white">{item.name}</p>
                  <p className="text-[11px] text-neutral-400">
                    {item.frequency} • {item.account?.name} • Next due: {formatDate(item.nextDueDate)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-neutral-900 dark:text-white">{formatCurrency(item.amount)}</span>
                  {item.isDue && (
                    <button
                      onClick={() => handleProcessRecurring(item.id)}
                      className="px-3 py-1 bg-[#73767C] hover:bg-neutral-600 text-white font-semibold rounded-full text-[11px]"
                    >
                      Process Now
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteRecurring(item.id)}
                    className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600"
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
      <div className="surface-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-neutral-500" />
              <span>No-Spend Financial Challenge</span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Commit to zero unnecessary expenses for 7 or 30 days.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleStartChallenge('SEVEN_DAYS')}
              className="px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold text-xs rounded-full transition"
            >
              Start 7-Day
            </button>
            <button
              onClick={() => handleStartChallenge('THIRTY_DAYS')}
              className="px-4 py-2 bg-[#73767C] hover:bg-neutral-600 text-white font-semibold text-xs rounded-full transition"
            >
              Start 30-Day
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {challenges.map((c) => (
            <div
              key={c.id}
              className="p-4 bg-[#F3F4F6] dark:bg-neutral-800/50 rounded-2xl flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-semibold text-neutral-900 dark:text-white">
                  {c.type === 'SEVEN_DAYS' ? '7-Day' : '30-Day'} Challenge
                </p>
                <p className="text-[11px] text-neutral-400">
                  {formatDate(c.startDate)} to {formatDate(c.endDate)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-3 py-1 rounded-full font-semibold text-[11px] ${
                    c.status === 'COMPLETED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : c.status === 'FAILED'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-[#73767C] text-white'
                  }`}
                >
                  {c.status === 'IN_PROGRESS' ? `Day ${c.daysCompleted} of ${c.targetDays}` : c.status}
                </span>

                {c.status === 'IN_PROGRESS' && (
                  <button
                    onClick={() => handleCancelChallenge(c.id)}
                    className="text-neutral-400 hover:text-rose-500 font-medium"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-neutral-500" />
            <span>Complete Data Backup & Restore</span>
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Download your financial history as a portable JSON file, or restore anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={async () => {
              await apiService.exportBackup();
              fetchSettingsData();
              setStatusMsg('Backup JSON downloaded and logged to Firebase!');
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold text-xs rounded-full shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Backup (JSON)</span>
          </button>

          <label className="flex items-center gap-2 px-4 py-2 bg-[#F3F4F6] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-semibold text-xs rounded-full cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>Restore From File</span>
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        {backupRecords.length > 0 && (
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800">
            <p className="text-[11px] font-semibold text-neutral-400 mb-2">Previous Backups:</p>
            <div className="space-y-1 text-[11px] text-neutral-500">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
              Schedule Recurring Expense
            </h3>

            <form onSubmit={handleSaveRecurring} className="space-y-3">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Expense Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix Subscription or Mobile Plan"
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Frequency</label>
                  <select
                    value={recFrequency}
                    onChange={(e) => setRecFrequency(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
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
                  <label className="block font-medium text-neutral-500 mb-1">Account</label>
                  <select
                    value={recAccountId}
                    onChange={(e) => setRecAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Category</label>
                  <select
                    value={recCategoryId}
                    onChange={(e) => setRecCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={recStartDate}
                  onChange={(e) => setRecStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRecurringModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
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
