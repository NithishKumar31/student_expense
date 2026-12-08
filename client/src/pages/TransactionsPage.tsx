import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Mic,
  Trash2,
  Edit2,
  AlertCircle,
  X,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Transaction, Account, Category } from '../types/index.js';
import { formatCurrency, formatDateTime, getCategoryIcon } from '../utils/formatters.js';
import { useOutletContext, useSearchParams } from 'react-router-dom';

export const TransactionsPage: React.FC = () => {
  const { onOpenVoiceModal } = useOutletContext<{ onOpenVoiceModal: () => void }>();
  const [searchParams] = useSearchParams();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [selectedNecessity, setSelectedNecessity] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalForm, setModalForm] = useState({
    accountId: '',
    categoryId: '',
    type: 'EXPENSE',
    amount: '',
    date: new Date().toISOString().substring(0, 10),
    description: '',
    paymentMethod: 'CASH',
    isNecessary: true,
    notes: '',
  });
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (search) params.search = search;
      if (selectedType) params.type = selectedType;
      if (selectedCategory) params.categoryId = selectedCategory;
      if (selectedAccount) params.accountId = selectedAccount;
      if (selectedNecessity) params.isNecessary = selectedNecessity;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [txRes, accRes, catRes] = await Promise.all([
        apiService.getTransactions(params),
        apiService.getAccounts(),
        apiService.getCategories(),
      ]);

      if (txRes.data?.success) setTransactions(txRes.data.transactions || []);
      if (accRes.data?.success) setAccounts(accRes.data.accounts || []);
      if (catRes.data?.success) setCategories(catRes.data.categories || []);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedType, selectedCategory, selectedAccount, selectedNecessity, startDate, endDate, searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const handleOpenAddModal = (defaultType: 'EXPENSE' | 'INCOME' = 'EXPENSE') => {
    setEditingTx(null);
    setModalForm({
      accountId: accounts.find((a) => a.isDefault)?.id || (accounts[0]?.id || ''),
      categoryId: categories[0]?.id || '',
      type: defaultType,
      amount: '',
      date: new Date().toISOString().substring(0, 10),
      description: '',
      paymentMethod: 'CASH',
      isNecessary: true,
      notes: '',
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalForm({
      accountId: tx.accountId,
      categoryId: tx.categoryId || '',
      type: tx.type,
      amount: tx.amount.toString(),
      date: tx.date.substring(0, 10),
      description: tx.description,
      paymentMethod: tx.paymentMethod,
      isNecessary: tx.isNecessary,
      notes: tx.notes || '',
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this transaction? Its effect on the account balance will be reversed.')) {
      return;
    }
    try {
      await apiService.deleteTransaction(id);
      fetchData();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete transaction');
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!modalForm.amount || Number(modalForm.amount) <= 0) {
      setModalError('Please enter a valid amount.');
      return;
    }
    if (!modalForm.accountId) {
      setModalError('Please select an account.');
      return;
    }

    try {
      const payload = {
        ...modalForm,
        amount: Number(modalForm.amount),
        date: new Date(modalForm.date).toISOString(),
        categoryId: modalForm.categoryId || null,
        notes: modalForm.notes || null,
      };

      if (editingTx) {
        await apiService.updateTransaction(editingTx.id, payload);
      } else {
        await apiService.createTransaction(payload);
      }

      setIsModalOpen(false);
      fetchData();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Failed to save transaction');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Complete ledger of your income, expenses, and account transfers
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenVoiceModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-[#17181C] border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 text-neutral-800 dark:text-white font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voice Entry</span>
          </button>
          <button
            onClick={() => handleOpenAddModal('EXPENSE')}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
          <button
            onClick={() => handleOpenAddModal('INCOME')}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#73767C] hover:bg-neutral-600 text-white font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Income</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="surface-card p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-neutral-400" />
            <input
              type="text"
              placeholder="Search by description or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-full focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold text-xs rounded-full transition"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          >
            <option value="">All Types</option>
            <option value="EXPENSE">Expenses</option>
            <option value="INCOME">Income</option>
            <option value="TRANSFER">Transfers</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>

          <select
            value={selectedNecessity}
            onChange={(e) => setSelectedNecessity(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          >
            <option value="">All Spending</option>
            <option value="true">Necessary Only</option>
            <option value="false">Discretionary</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 rounded-xl"
          />
        </div>
      </div>

      {/* Table */}
      <div className="surface-card p-6 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 dark:border-neutral-800 text-neutral-400 font-medium">
                <th className="py-3 px-3 font-medium">Date & Time</th>
                <th className="py-3 px-3 font-medium">Description</th>
                <th className="py-3 px-3 font-medium">Category</th>
                <th className="py-3 px-3 font-medium">Account</th>
                <th className="py-3 px-3 font-medium">Method</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-3 font-medium text-right">Amount</th>
                <th className="py-3 px-3 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-neutral-400">Loading transactions...</td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-neutral-400">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const Icon = getCategoryIcon(tx.category?.icon || 'Tag');
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';

                  return (
                    <tr key={tx.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition group">
                      <td className="py-3.5 px-3 text-neutral-500 whitespace-nowrap">
                        {formatDateTime(tx.date)}
                      </td>
                      <td className="py-3.5 px-3 text-neutral-900 dark:text-white font-semibold max-w-[200px] truncate">
                        {tx.description}
                        {tx.notes && (
                          <span className="block text-[10px] text-neutral-400 font-normal truncate">
                            {tx.notes}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                          <Icon className="w-3 h-3" />
                          <span>{tx.category?.name || tx.type}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-neutral-600 dark:text-neutral-400">
                        {tx.account?.name || 'Account'}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 uppercase">
                          {tx.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {isExpense ? (
                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                              tx.isNecessary
                                ? 'bg-neutral-200/80 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {tx.isNecessary ? 'Necessary' : 'Discretionary'}
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#73767C] text-white">
                            {isIncome ? 'Income' : 'Transfer'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-bold whitespace-nowrap text-sm ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isExpense
                            ? 'text-neutral-900 dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition">
                          <button
                            onClick={() => handleOpenEditModal(tx)}
                            className="p-1.5 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            className="p-1.5 rounded-full hover:bg-rose-100 dark:hover:bg-rose-950 text-neutral-500 hover:text-rose-600"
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

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                {editingTx ? 'Edit Transaction' : `Add ${modalForm.type === 'INCOME' ? 'Income' : 'Expense'}`}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveModal} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Type</label>
                  <select
                    value={modalForm.type}
                    onChange={(e) => setModalForm({ ...modalForm, type: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="EXPENSE">Expense</option>
                    <option value="INCOME">Income</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={modalForm.amount}
                    onChange={(e) => setModalForm({ ...modalForm, amount: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Category</label>
                  <select
                    value={modalForm.categoryId}
                    onChange={(e) => setModalForm({ ...modalForm, categoryId: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Account</label>
                  <select
                    value={modalForm.accountId}
                    onChange={(e) => setModalForm({ ...modalForm, accountId: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (₹{a.balance.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={modalForm.date}
                    onChange={(e) => setModalForm({ ...modalForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Payment Method</label>
                  <select
                    value={modalForm.paymentMethod}
                    onChange={(e) => setModalForm({ ...modalForm, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grocery items or dinner"
                  value={modalForm.description}
                  onChange={(e) => setModalForm({ ...modalForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              {modalForm.type === 'EXPENSE' && (
                <div className="flex items-center justify-between p-3 bg-[#F3F4F6] dark:bg-neutral-800 rounded-xl">
                  <span className="font-medium text-neutral-700 dark:text-neutral-300">Classification</span>
                  <div className="flex gap-1 bg-neutral-200 dark:bg-neutral-700 p-0.5 rounded-full">
                    <button
                      type="button"
                      onClick={() => setModalForm({ ...modalForm, isNecessary: true })}
                      className={`px-3 py-1 rounded-full font-semibold transition ${
                        modalForm.isNecessary ? 'bg-[#1F2125] text-white shadow-sm' : 'text-neutral-500'
                      }`}
                    >
                      Necessary
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalForm({ ...modalForm, isNecessary: false })}
                      className={`px-3 py-1 rounded-full font-semibold transition ${
                        !modalForm.isNecessary ? 'bg-[#1F2125] text-white shadow-sm' : 'text-neutral-500'
                      }`}
                    >
                      Unnecessary
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Additional context or remarks..."
                  value={modalForm.notes}
                  onChange={(e) => setModalForm({ ...modalForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full font-semibold text-white dark:text-neutral-950 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white shadow-sm transition"
                >
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
