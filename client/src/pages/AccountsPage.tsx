import React, { useState, useEffect } from 'react';
import {
  Building2,
  Wallet,
  PiggyBank,
  Plus,
  ArrowLeftRight,
  Trash2,
  Edit2,
  History,
  AlertCircle,
  X,
  ShieldCheck,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Account, Transaction } from '../types/index.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export const AccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [totalBalance, setTotalBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDesc, setTransferDesc] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<'CASH' | 'BANK' | 'SAVINGS' | 'WALLET' | 'OTHER'>('BANK');
  const [initialBalance, setInitialBalance] = useState('');
  const [accountColor, setAccountColor] = useState('#1F2125');
  const [isDefault, setIsDefault] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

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
      setAccountColor('#1F2125');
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
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Multi-Account Balance Management
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            {formatCurrency(totalBalance)}
          </h2>
          <p className="text-xs text-neutral-300 mt-1">
            Net worth across {accounts.length} active accounts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenTransfer}
            className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs rounded-full transition"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transfer Money</span>
          </button>
          <button
            onClick={() => handleOpenAccountModal()}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* Double-Entry Integrity Notice */}
      <div className="surface-card p-3.5 flex items-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-300">
        <ShieldCheck className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
        <span>
          <strong>Double-Entry Integrity:</strong> Inter-account transfers update source and destination balances atomically without inflating income or expense totals.
        </span>
      </div>

      {/* Account Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <p className="col-span-3 text-center py-10 text-neutral-400">Loading accounts...</p>
        ) : (
          accounts.map((acc) => {
            const isCash = acc.type === 'CASH';
            const isSavings = acc.type === 'SAVINGS';

            return (
              <div
                key={acc.id}
                className="surface-card p-5 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-2xl bg-[#1F2125] dark:bg-neutral-800 text-white flex items-center justify-center">
                        {isCash ? (
                          <Wallet className="w-4 h-4" />
                        ) : isSavings ? (
                          <PiggyBank className="w-4 h-4" />
                        ) : (
                          <Building2 className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
                          {acc.name}
                          {acc.isDefault && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold">
                              Default
                            </span>
                          )}
                        </h4>
                        <span className="text-[10px] text-neutral-400 uppercase tracking-wider font-medium">
                          {acc.type}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition">
                      <button
                        onClick={() => handleOpenAccountModal(acc)}
                        className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    <span className="text-xs text-neutral-400 font-medium">Available Balance</span>
                    <p className="text-2xl font-bold text-neutral-950 dark:text-white tracking-tight mt-0.5">
                      {formatCurrency(acc.balance)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                  <span className="text-neutral-400">
                    {acc._count?.transactions || 0} linked transactions
                  </span>
                  <button
                    onClick={() => handleViewHistory(acc)}
                    className="text-neutral-900 dark:text-white font-semibold hover:underline flex items-center gap-1"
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

      {/* Transfer Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2 text-neutral-900 dark:text-white font-semibold">
                <ArrowLeftRight className="w-4 h-4" />
                <span>Inter-Account Transfer</span>
              </div>
              <button onClick={() => setIsTransferModalOpen(false)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {transferError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            <form onSubmit={handleExecuteTransfer} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Transfer Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 1000"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold text-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">From Account</label>
                  <select
                    value={sourceAccountId}
                    onChange={(e) => setSourceAccountId(e.target.value)}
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
                  <label className="block font-medium text-neutral-500 mb-1">To Account</label>
                  <select
                    value={destinationAccountId}
                    onChange={(e) => setDestinationAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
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
                <label className="block font-medium text-neutral-500 mb-1">Description / Reason</label>
                <input
                  type="text"
                  placeholder="e.g. ATM cash withdrawal"
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Create / Edit Modal */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                {editingAccount ? 'Edit Account' : 'Add New Account'}
              </h3>
              <button onClick={() => setIsAccountModalOpen(false)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {accountError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{accountError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. State Bank of India, Paytm Wallet"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Account Type</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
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
                    <label className="block font-medium text-neutral-500 mb-1">Initial Balance (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={initialBalance}
                      onChange={(e) => setInitialBalance(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="defaultCheck"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded text-neutral-900"
                />
                <label htmlFor="defaultCheck" className="text-neutral-700 dark:text-neutral-300 font-medium">
                  Set as default account for transactions
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {selectedHistoryAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                  {selectedHistoryAccount.name} — Transaction History
                </h3>
                <p className="text-xs text-neutral-400">
                  Current balance: {formatCurrency(selectedHistoryAccount.balance)}
                </p>
              </div>
              <button onClick={() => setSelectedHistoryAccount(null)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {historyLoading ? (
                <p className="py-8 text-center text-neutral-400">Loading history...</p>
              ) : historyTransactions.length === 0 ? (
                <p className="py-8 text-center text-neutral-400">No transactions for this account.</p>
              ) : (
                historyTransactions.map((tx) => {
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';

                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-neutral-900 dark:text-white">{tx.description}</p>
                        <p className="text-[10px] text-neutral-400">{formatDate(tx.date)} • {tx.paymentMethod}</p>
                      </div>
                      <span
                        className={`font-bold ${
                          isIncome ? 'text-emerald-600' : isExpense ? 'text-neutral-900 dark:text-white' : 'text-neutral-500'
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
