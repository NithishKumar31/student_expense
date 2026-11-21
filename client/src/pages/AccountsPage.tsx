import React, { useState, useEffect } from 'react';
import {
  Building2,
  Wallet,
  PiggyBank,
  Plus,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Trash2,
  Edit2,
  History,
  AlertCircle,
  X,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Account, Transaction } from '../types/index.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export const AccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [totalBalance, setTotalBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Transfer Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDesc, setTransferDesc] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);

  // Create / Edit Account Modal State
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<'CASH' | 'BANK' | 'SAVINGS' | 'WALLET' | 'OTHER'>('BANK');
  const [initialBalance, setInitialBalance] = useState('');
  const [accountColor, setAccountColor] = useState('#10b981');
  const [isDefault, setIsDefault] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // History Drawer State
  const [selectedHistoryAccount, setSelectedHistoryAccount] = useState<Account | null>(null);
  const [historyTransactions, setHistoryTransactions] = useState<Transaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const res = await apiService.getAccounts();
      if (res.data?.success) {
        setAccounts(res.data.accounts || []);
        setTotalBalance(res.data.totalBalance || 0);
      }
    } catch (err) {
      console.error('Failed to load accounts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleOpenTransfer = () => {
    if (accounts.length < 2) {
      alert('You need at least 2 accounts to make a transfer.');
      return;
    }
    setSourceAccountId(accounts[0].id);
    setDestinationAccountId(accounts[1].id);
    setTransferAmount('');
    setTransferDesc('');
    setTransferError(null);
    setIsTransferModalOpen(true);
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);

    if (!transferAmount || Number(transferAmount) <= 0) {
      setTransferError('Please enter a valid transfer amount.');
      return;
    }
    if (sourceAccountId === destinationAccountId) {
      setTransferError('Source and destination accounts must be different.');
      return;
    }

    const source = accounts.find((a) => a.id === sourceAccountId);
    if (source && source.balance < Number(transferAmount)) {
      setTransferError(`Insufficient funds in ${source.name}. Available: ₹${source.balance}`);
      return;
    }

    try {
      const res = await apiService.transfer({
        sourceAccountId,
        destinationAccountId,
        amount: Number(transferAmount),
        description: transferDesc || undefined,
      });

      if (res.data?.success) {
        setIsTransferModalOpen(false);
        fetchAccounts();
        window.dispatchEvent(new CustomEvent('smartspend_refresh'));
      }
    } catch (err: any) {
      setTransferError(err.response?.data?.message || 'Transfer failed');
    }
  };

  const handleOpenAccountModal = (acc?: Account) => {
    if (acc) {
      setEditingAccount(acc);
      setAccountName(acc.name);
      setAccountType(acc.type);
      setInitialBalance(acc.balance.toString());
      setAccountColor(acc.color);
      setIsDefault(acc.isDefault);
    } else {
      setEditingAccount(null);
      setAccountName('');
      setAccountType('BANK');
      setInitialBalance('0');
      setAccountColor('#10b981');
      setIsDefault(false);
    }
    setAccountError(null);
    setIsAccountModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError(null);

    if (!accountName.trim()) {
      setAccountError('Account name is required.');
      return;
    }

    try {
      if (editingAccount) {
        await apiService.updateAccount(editingAccount.id, {
          name: accountName,
          type: accountType,
          color: accountColor,
          isDefault,
        });
      } else {
        await apiService.createAccount({
          name: accountName,
          type: accountType,
          balance: Number(initialBalance) || 0,
          color: accountColor,
          isDefault,
        });
      }

      setIsAccountModalOpen(false);
      fetchAccounts();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setAccountError(err.response?.data?.message || 'Failed to save account');
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this account?')) return;
    try {
      await apiService.deleteAccount(id);
      fetchAccounts();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete account');
    }
  };

  const handleViewHistory = async (acc: Account) => {
    setSelectedHistoryAccount(acc);
    setHistoryLoading(true);
    try {
      const res = await apiService.getAccountHistory(acc.id);
      if (res.data?.success) {
        setHistoryTransactions(res.data.transactions || []);
      }
    } catch (err) {
      console.error('Failed to load history');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-950/60 border border-blue-600 text-blue-300">
            Multi-Account Balance Management
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Net Worth: {formatCurrency(totalBalance)}
          </h1>
          <p className="text-xs text-blue-100 mt-1">
            Maintain independent balances for Cash, Bank, and Savings with atomic reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenTransfer}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl transition"
          >
            <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
            <span>Transfer Money</span>
          </button>
          <button
            onClick={() => handleOpenAccountModal()}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* Accounting Compliance Rule Banner */}
      <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-2xl flex items-center gap-2.5 text-xs text-blue-800 dark:text-blue-300">
        <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
        <span>
          <strong>Double-Entry Integrity:</strong> Inter-account transfers update source and destination balances atomically without inflating income or expense totals.
        </span>
      </div>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <p className="col-span-3 text-center py-10 text-slate-400">Loading accounts...</p>
        ) : (
          accounts.map((acc) => {
            const isCash = acc.type === 'CASH';
            const isSavings = acc.type === 'SAVINGS';

            return (
              <div
                key={acc.id}
                className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between relative overflow-hidden group"
              >
                <div
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: acc.color }}
                />

                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold"
                        style={{ backgroundColor: acc.color }}
                      >
                        {isCash ? (
                          <Wallet className="w-4 h-4" />
                        ) : isSavings ? (
                          <PiggyBank className="w-4 h-4" />
                        ) : (
                          <Building2 className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                          {acc.name}
                          {acc.isDefault && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                              Default
                            </span>
                          )}
                        </h4>
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                          {acc.type}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition">
                      <button
                        onClick={() => handleOpenAccountModal(acc)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    <span className="text-xs text-slate-400 font-medium">Available Balance</span>
                    <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
                      {formatCurrency(acc.balance)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {acc._count?.transactions || 0} linked transactions
                  </span>
                  <button
                    onClick={() => handleViewHistory(acc)}
                    className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inter-Account Transfer Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-emerald-600 font-bold">
                <ArrowLeftRight className="w-5 h-5" />
                <span>Inter-Account Transfer</span>
              </div>
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {transferError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            <form onSubmit={handleExecuteTransfer} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Transfer Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 1000"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-emerald-600 text-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    From Account
                  </label>
                  <select
                    value={sourceAccountId}
                    onChange={(e) => setSourceAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (₹{a.balance.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    To Account
                  </label>
                  <select
                    value={destinationAccountId}
                    onChange={(e) => setDestinationAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (₹{a.balance.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Description / Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. ATM cash withdrawal or wallet reload"
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Account Modal */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingAccount ? 'Edit Account' : 'Add New Account'}
              </h3>
              <button
                onClick={() => setIsAccountModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {accountError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{accountError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. State Bank of India, Paytm Wallet"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Account Type
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="BANK">Bank Account</option>
                    <option value="CASH">Cash</option>
                    <option value="SAVINGS">Savings Account</option>
                    <option value="WALLET">Digital Wallet</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                {!editingAccount && (
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Initial Balance (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={initialBalance}
                      onChange={(e) => setInitialBalance(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Card Accent Color
                </label>
                <div className="flex items-center gap-2">
                  {['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#64748b'].map(
                    (color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAccountColor(color)}
                        className={`w-6 h-6 rounded-full transition ${
                          accountColor === color ? 'ring-2 ring-offset-2 ring-emerald-500 scale-110' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    )
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="defaultCheck"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded text-emerald-600"
                />
                <label htmlFor="defaultCheck" className="text-slate-700 dark:text-slate-300 font-medium">
                  Set as default account for transactions
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account History Modal */}
      {selectedHistoryAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {selectedHistoryAccount.name} — Transaction History
                </h3>
                <p className="text-xs text-slate-400">
                  Current balance: {formatCurrency(selectedHistoryAccount.balance)}
                </p>
              </div>
              <button
                onClick={() => setSelectedHistoryAccount(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {historyLoading ? (
                <p className="py-8 text-center text-slate-400">Loading history...</p>
              ) : historyTransactions.length === 0 ? (
                <p className="py-8 text-center text-slate-400">No transactions for this account.</p>
              ) : (
                historyTransactions.map((tx) => {
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';
                  const isTransfer = tx.type === 'TRANSFER';

                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {tx.description}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {formatDate(tx.date)} • {tx.paymentMethod}
                        </p>
                      </div>
                      <span
                        className={`font-bold ${
                          isIncome
                            ? 'text-emerald-600'
                            : isExpense
                            ? 'text-rose-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
