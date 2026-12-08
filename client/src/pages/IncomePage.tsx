import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  AlertCircle,
  X,
  TrendingUp,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Transaction, Account, Category } from '../types/index.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';

export const IncomePage: React.FC = () => {
  const [incomes, setIncomes] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Transaction | null>(null);
  const [amount, setAmount] = useState('');
  const [sourceCatId, setSourceCatId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [error, setError] = useState<string | null>(null);

  const [isCustomSourceOpen, setIsCustomSourceOpen] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');

  const fetchIncomeData = async () => {
    try {
      setLoading(true);
      const [txRes, accRes, catRes] = await Promise.all([
        apiService.getTransactions({ type: 'INCOME', limit: 100 }),
        apiService.getAccounts(),
        apiService.getCategories(),
      ]);

      if (txRes.data?.success) setIncomes(txRes.data.transactions || []);
      if (accRes.data?.success) setAccounts(accRes.data.accounts || []);
      if (catRes.data?.success) setCategories(catRes.data.categories || []);
    } catch (err) {
      console.error('Failed to load income data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncomeData();
  }, []);

  const incomeCategories = categories.filter((c) => c.type === 'INCOME');
  const totalIncome = incomes.reduce((s, t) => s + t.amount, 0);

  const handleOpenModal = (income?: Transaction) => {
    if (income) {
      setEditingIncome(income);
      setAmount(income.amount.toString());
      setSourceCatId(income.categoryId || '');
      setAccountId(income.accountId);
      setDate(income.date.substring(0, 10));
      setDescription(income.description);
      setPaymentMethod(income.paymentMethod);
    } else {
      setEditingIncome(null);
      setAmount('');
      setSourceCatId(incomeCategories[0]?.id || '');
      setAccountId(accounts.find((a) => a.isDefault)?.id || (accounts[0]?.id || ''));
      setDate(new Date().toISOString().substring(0, 10));
      setDescription('Pocket Money');
      setPaymentMethod('UPI');
    }
    setError(null);
    setIsModalOpen(true);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setError('Please enter a valid amount.');
      return;
    }
    if (!accountId) {
      setError('Please select an account.');
      return;
    }

    try {
      const payload = {
        accountId,
        categoryId: sourceCatId || null,
        type: 'INCOME',
        amount: Number(amount),
        date: new Date(date).toISOString(),
        description: description || 'Income received',
        paymentMethod,
        isNecessary: true,
      };

      if (editingIncome) {
        await apiService.updateTransaction(editingIncome.id, payload);
      } else {
        await apiService.createTransaction(payload);
      }

      setIsModalOpen(false);
      fetchIncomeData();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to record income');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this income? The added amount will be deducted from the account balance.')) {
      return;
    }
    try {
      await apiService.deleteTransaction(id);
      fetchIncomeData();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete income');
    }
  };

  const handleCreateCustomSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim()) return;

    try {
      const res = await apiService.createCategory({
        name: newSourceName.trim(),
        icon: 'CircleDollarSign',
        color: '#1F2125',
        type: 'INCOME',
      });
      if (res.data?.success) {
        setIsCustomSourceOpen(false);
        setNewSourceName('');
        fetchIncomeData();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create income source');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Income Streams & Pocket Money
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            {formatCurrency(totalIncome)}
          </h2>
          <p className="text-xs text-neutral-300 mt-1 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Total inflow across {incomes.length} recorded deposits</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsCustomSourceOpen(true)}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs rounded-full transition"
          >
            + Custom Source
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Income</span>
          </button>
        </div>
      </div>

      {/* Income Source Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {incomeCategories.map((source) => {
          const Icon = getCategoryIcon(source.icon);
          const sourceSum = incomes
            .filter((i) => i.categoryId === source.id)
            .reduce((s, i) => s + i.amount, 0);

          return (
            <div key={source.id} className="surface-card p-4">
              <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400 text-xs">
                <div className="w-7 h-7 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200">
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="font-medium truncate">{source.name}</span>
              </div>
              <p className="text-xl font-bold text-neutral-950 dark:text-white mt-3">
                {formatCurrency(sourceSum)}
              </p>
              <p className="text-[11px] text-neutral-400 mt-1">
                {incomes.filter((i) => i.categoryId === source.id).length} deposits
              </p>
            </div>
          );
        })}
      </div>

      {/* Income History Table */}
      <div className="surface-card p-6 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-base text-neutral-900 dark:text-white">Income History</h3>
          <span className="text-xs text-neutral-400">{incomes.length} records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 dark:border-neutral-800 text-neutral-400 font-medium">
                <th className="py-3 px-3 font-medium">Date</th>
                <th className="py-3 px-3 font-medium">Description</th>
                <th className="py-3 px-3 font-medium">Source</th>
                <th className="py-3 px-3 font-medium">Account</th>
                <th className="py-3 px-3 font-medium">Method</th>
                <th className="py-3 px-3 font-medium text-right">Amount</th>
                <th className="py-3 px-3 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-400">Loading income records...</td>
                </tr>
              ) : incomes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-400">
                    No income records found. Add your pocket money or earnings above.
                  </td>
                </tr>
              ) : (
                incomes.map((inc) => {
                  const Icon = getCategoryIcon(inc.category?.icon || 'Wallet');
                  return (
                    <tr key={inc.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition">
                      <td className="py-3.5 px-3 text-neutral-500 whitespace-nowrap">{formatDate(inc.date)}</td>
                      <td className="py-3.5 px-3 font-semibold text-neutral-900 dark:text-white">{inc.description}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                          <Icon className="w-3 h-3" />
                          <span>{inc.category?.name || 'Inflow'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-neutral-600 dark:text-neutral-400">{inc.account?.name || 'Account'}</td>
                      <td className="py-3.5 px-3 uppercase text-[10px] text-neutral-400 font-semibold">{inc.paymentMethod}</td>
                      <td className="py-3.5 px-3 text-right font-bold text-sm text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(inc.amount)}
                      </td>
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenModal(inc)}
                            className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(inc.id)}
                            className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Income Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                {editingIncome ? 'Edit Income' : 'Record Income / Pocket Money'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSaveIncome} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold text-base"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Income Source</label>
                <select
                  value={sourceCatId}
                  onChange={(e) => setSourceCatId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {incomeCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Deposit Into Account</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (₹{a.balance.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Date Received</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="NET_BANKING">Net Banking</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. Monthly Pocket Money"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
                >
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Source Modal */}
      {isCustomSourceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
              Add Custom Income Source
            </h3>
            <form onSubmit={handleCreateCustomSource} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Source Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Freelance, Dividend, Bonus"
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCustomSourceOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
                >
                  Create Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
