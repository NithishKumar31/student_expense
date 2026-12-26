import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { db, auth, googleProvider } from './firebase.js';
import { formatCurrency } from '../utils/formatters.js';
import { parseVoiceInput } from '../utils/voiceParser.js';

export const API_BASE_URL = 'Firebase Cloud Firestore (expensetracker-babf0)';

const PREDEFINED_CATEGORIES = [
  { name: 'Food', icon: 'Utensils', color: '#f97316', type: 'EXPENSE', budgetLimit: 5000 },
  { name: 'Travel', icon: 'Bus', color: '#3b82f6', type: 'EXPENSE', budgetLimit: 3000 },
  { name: 'Shopping', icon: 'ShoppingBag', color: '#ec4899', type: 'EXPENSE', budgetLimit: 4000 },
  { name: 'Education', icon: 'GraduationCap', color: '#8b5cf6', type: 'EXPENSE', budgetLimit: 2500 },
  { name: 'Entertainment', icon: 'Film', color: '#a855f7', type: 'EXPENSE', budgetLimit: 2000 },
  { name: 'Medical', icon: 'Stethoscope', color: '#ef4444', type: 'EXPENSE', budgetLimit: 2000 },
  { name: 'Mobile Recharge', icon: 'Smartphone', color: '#06b6d4', type: 'EXPENSE', budgetLimit: 800 },
  { name: 'Subscriptions', icon: 'Tv', color: '#6366f1', type: 'EXPENSE', budgetLimit: 1200 },
  { name: 'Personal Expenses', icon: 'UserCheck', color: '#14b8a6', type: 'EXPENSE', budgetLimit: 2000 },
  { name: 'Others', icon: 'MoreHorizontal', color: '#64748b', type: 'EXPENSE', budgetLimit: 2000 },
  { name: 'Pocket Money', icon: 'Wallet', color: '#10b981', type: 'INCOME', budgetLimit: null },
  { name: 'Salary', icon: 'Briefcase', color: '#22c55e', type: 'INCOME', budgetLimit: null },
  { name: 'Freelance & Projects', icon: 'Laptop', color: '#0ea5e9', type: 'INCOME', budgetLimit: null },
  { name: 'Gifts & Rewards', icon: 'Gift', color: '#f59e0b', type: 'INCOME', budgetLimit: null },
];

function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`smartspend:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCurrentUserId(): string {
  const token = localStorage.getItem('smartspend_token');
  if (token) {
    try {
      const parsed = JSON.parse(atob(token));
      if (parsed?.id) return parsed.id;
    } catch {
      // Fallback to raw user object
    }
  }
  const savedUser = localStorage.getItem('smartspend_user');
  if (savedUser) {
    try {
      const parsed = JSON.parse(savedUser);
      if (parsed?.id) return parsed.id;
    } catch {
      // ignore
    }
  }
  throw createApiError(401, 'Authentication required.');
}

function makeToken(user: { id: string; email: string; name: string }): string {
  return btoa(JSON.stringify({ id: user.id, email: user.email, name: user.name }));
}

function createApiError(status: number, message: string) {
  const err: any = new Error(message);
  err.response = {
    status,
    data: {
      success: false,
      message,
    },
  };
  return err;
}

function handleFirestoreError(err: any): never {
  if (err?.response) throw err;
  const code = err?.code || '';
  if (code === 'permission-denied') {
    throw createApiError(
      403,
      'Firebase Firestore permission denied. In Firebase Console -> Firestore Database -> Rules, allow read/write access and publish.'
    );
  }
  if (code === 'unavailable') {
    throw createApiError(503, 'Firebase Firestore is temporarily unreachable. Check your internet connection.');
  }
  throw createApiError(400, err?.message || 'Operation failed');
}

function ok<T>(payload: T) {
  return { data: { success: true, ...payload } };
}

async function ensureSystemCategories() {
  const q = query(collection(db, 'categories'), where('userId', '==', null));
  const snap = await getDocs(q);
  if (snap.empty) {
    const batch = writeBatch(db);
    for (const cat of PREDEFINED_CATEGORIES) {
      const ref = doc(collection(db, 'categories'));
      batch.set(ref, {
        ...cat,
        userId: null,
        createdAt: new Date().toISOString(),
      });
    }
    await batch.commit();
  }
}

async function fetchUserDocs(colName: string, userId: string): Promise<any[]> {
  const q = query(collection(db, colName), where('userId', '==', userId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function fetchCategoriesForUser(userId: string): Promise<any[]> {
  await ensureSystemCategories();
  const [sysSnap, userSnap] = await Promise.all([
    getDocs(query(collection(db, 'categories'), where('userId', '==', null))),
    getDocs(query(collection(db, 'categories'), where('userId', '==', userId))),
  ]);
  const sysCats = sysSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const userCats = userSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return [...sysCats, ...userCats].sort((a: any, b: any) => a.name.localeCompare(b.name));
}

function calculateNextDueDate(startDate: string, frequency: string, lastProcessed?: string | null): Date {
  const base = lastProcessed ? new Date(lastProcessed) : new Date(startDate);
  const next = new Date(base);
  if (lastProcessed) {
    if (frequency === 'DAILY') next.setDate(next.getDate() + 1);
    else if (frequency === 'WEEKLY') next.setDate(next.getDate() + 7);
    else if (frequency === 'MONTHLY') next.setMonth(next.getMonth() + 1);
    else if (frequency === 'YEARLY') next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

async function seedDemoUserInFirestore(): Promise<any> {
  const email = 'demo@smartspend.io';
  const passwordHash = await hashPassword('Password123!');
  const now = new Date();
  const nowIso = now.toISOString();

  const userRef = doc(collection(db, 'users'));
  const userId = userRef.id;
  const preferences = {
    id: `pref_${userId}`,
    userId,
    currency: 'INR',
    theme: 'light',
    dailyReminder: true,
    budgetAlertThreshold: 0.85,
  };

  await setDoc(userRef, {
    name: 'Alex Johnson',
    email,
    passwordHash,
    preferences,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await ensureSystemCategories();
  const categories = await fetchCategoriesForUser(userId);
  const catLookup = new Map(categories.map((c) => [c.name, c.id]));

  const cashRef = doc(collection(db, 'accounts'));
  const bankRef = doc(collection(db, 'accounts'));
  const savingsRef = doc(collection(db, 'accounts'));

  await Promise.all([
    setDoc(cashRef, {
      userId,
      name: 'Cash Wallet',
      type: 'CASH',
      balance: 3450,
      isDefault: true,
      color: '#1f2125',
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
    setDoc(bankRef, {
      userId,
      name: 'HDFC Bank',
      type: 'BANK',
      balance: 24500,
      isDefault: false,
      color: '#3b82f6',
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
    setDoc(savingsRef, {
      userId,
      name: 'Emergency Savings',
      type: 'SAVINGS',
      balance: 15000,
      isDefault: false,
      color: '#8b5cf6',
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
  ]);

  const batch = writeBatch(db);
  const demoTxs = [
    {
      accountId: bankRef.id,
      categoryId: catLookup.get('Pocket Money') || null,
      type: 'INCOME',
      amount: 15000,
      date: new Date(now.getFullYear(), now.getMonth(), 1, 10, 0, 0).toISOString(),
      description: 'Monthly Pocket Money from Parents',
      paymentMethod: 'UPI',
      isNecessary: true,
    },
    {
      accountId: bankRef.id,
      categoryId: catLookup.get('Freelance & Projects') || null,
      type: 'INCOME',
      amount: 8000,
      date: new Date(now.getFullYear(), now.getMonth(), 5, 14, 0, 0).toISOString(),
      description: 'Web Design Freelance Project',
      paymentMethod: 'NET_BANKING',
      isNecessary: true,
    },
    {
      accountId: cashRef.id,
      categoryId: catLookup.get('Food') || null,
      type: 'EXPENSE',
      amount: 180,
      date: nowIso,
      description: 'Lunch with College Friends',
      paymentMethod: 'CASH',
      isNecessary: true,
    },
    {
      accountId: bankRef.id,
      categoryId: catLookup.get('Shopping') || null,
      type: 'EXPENSE',
      amount: 1499,
      date: new Date(Date.now() - 2 * 86400000).toISOString(),
      description: 'Branded Hoodie from Myntra',
      paymentMethod: 'UPI',
      isNecessary: false,
    },
    {
      accountId: cashRef.id,
      categoryId: catLookup.get('Travel') || null,
      type: 'EXPENSE',
      amount: 250,
      date: new Date(Date.now() - 3 * 86400000).toISOString(),
      description: 'Metro Card Recharge',
      paymentMethod: 'CASH',
      isNecessary: true,
    },
    {
      accountId: bankRef.id,
      categoryId: catLookup.get('Entertainment') || null,
      type: 'EXPENSE',
      amount: 650,
      date: new Date(Date.now() - 4 * 86400000).toISOString(),
      description: 'Weekend Movie & Popcorn',
      paymentMethod: 'CARD',
      isNecessary: false,
    },
  ];

  for (const t of demoTxs) {
    batch.set(doc(collection(db, 'transactions')), {
      ...t,
      userId,
      destinationAccountId: null,
      notes: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  batch.set(doc(collection(db, 'budgets')), {
    userId,
    categoryId: null,
    period: 'MONTHLY',
    amount: 12000,
    startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    endDate: null,
    createdAt: nowIso,
  });

  batch.set(doc(collection(db, 'savings_goals')), {
    userId,
    name: 'New Laptop Fund',
    targetAmount: 50000,
    currentAmount: 22000,
    targetDate: new Date(now.getFullYear() + 1, 3, 1).toISOString(),
    category: 'Technology',
    status: 'ACTIVE',
    createdAt: nowIso,
  });

  batch.set(doc(collection(db, 'notifications')), {
    userId,
    title: 'Connected to Firebase Firestore',
    message: 'Your demo data is stored live in Firebase Cloud Firestore (expensetracker-babf0).',
    type: 'SYSTEM',
    isRead: false,
    createdAt: nowIso,
  });

  await batch.commit();

  const accountsSnap = await fetchUserDocs('accounts', userId);
  return { id: userId, name: 'Alex Johnson', email, preferences, accounts: accountsSnap };
}

async function computeFinancialMetrics(userId: string) {
  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const currentMonthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthName = prevMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const [transactions, categories, budgets] = await Promise.all([
    fetchUserDocs('transactions', userId),
    fetchCategoriesForUser(userId),
    fetchUserDocs('budgets', userId),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const currentMonthTx = transactions.filter((t) => new Date(t.date) >= currentMonthStart);
  const prevMonthExpenses = transactions.filter((t) => {
    const d = new Date(t.date);
    return t.type === 'EXPENSE' && d >= prevMonthStart && d <= prevMonthEnd;
  });

  const totalIncome = roundMoney(
    currentMonthTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0)
  );
  const totalExpenses = roundMoney(
    currentMonthTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0)
  );
  const unnecessaryExpenseTotal = roundMoney(
    currentMonthTx
      .filter((t) => t.type === 'EXPENSE' && !t.isNecessary)
      .reduce((s, t) => s + Number(t.amount), 0)
  );
  const netSavings = roundMoney(Math.max(0, totalIncome - totalExpenses));
  const savingsRate = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100) : 0;

  const previousMonthExpenses = roundMoney(
    prevMonthExpenses.reduce((s, t) => s + Number(t.amount), 0)
  );
  const expenseChangePercent =
    previousMonthExpenses > 0
      ? roundMoney(((totalExpenses - previousMonthExpenses) / previousMonthExpenses) * 100)
      : 0;
  const unnecessaryPercent =
    totalExpenses > 0 ? roundMoney((unnecessaryExpenseTotal / totalExpenses) * 100) : 0;

  const catTotals = new Map<string, number>();
  for (const t of currentMonthTx) {
    if (t.type === 'EXPENSE') {
      const name = t.categoryId ? catMap.get(t.categoryId) || 'Other' : 'Uncategorized';
      catTotals.set(name, roundMoney((catTotals.get(name) || 0) + Number(t.amount)));
    }
  }

  const topSpendingCategories = Array.from(catTotals.entries())
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: totalExpenses > 0 ? roundMoney((amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const budgetAlerts: string[] = [];
  for (const b of budgets.filter((item) => item.period === 'MONTHLY')) {
    const spent = roundMoney(
      currentMonthTx
        .filter((t) => t.type === 'EXPENSE' && (!b.categoryId || t.categoryId === b.categoryId))
        .reduce((s, t) => s + Number(t.amount), 0)
    );
    const label = b.categoryId ? catMap.get(b.categoryId) || 'Category' : 'Overall Monthly Budget';
    if (spent > b.amount) {
      budgetAlerts.push(
        `${label} exceeded by ${formatCurrency(spent - b.amount)} (${roundMoney((spent / b.amount) * 100)}% utilized)`
      );
    } else if (spent >= b.amount * 0.85) {
      budgetAlerts.push(`${label} has reached ${roundMoney((spent / b.amount) * 100)}% of limit`);
    }
  }

  return {
    currentMonthName,
    previousMonthName,
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRate,
    previousMonthExpenses,
    expenseChangePercent,
    unnecessaryExpenseTotal,
    unnecessaryPercent,
    topSpendingCategories,
    budgetAlerts,
  };
}

export const apiService = {
  // Auth
  signup: async (data: { name: string; email: string; password: string; initialPocketMoney?: number }) => {
    try {
      const email = data.email.trim().toLowerCase();
      if (!data.name || data.name.trim().length < 2) {
        throw createApiError(400, 'Name must be at least 2 characters');
      }
      if (!data.password || data.password.length < 6) {
        throw createApiError(400, 'Password must be at least 6 characters');
      }

      const existing = await getDocs(query(collection(db, 'users'), where('email', '==', email)));
      if (!existing.empty) {
        throw createApiError(409, 'An account with this email already exists');
      }

      await ensureSystemCategories();

      const nowIso = new Date().toISOString();
      const passwordHash = await hashPassword(data.password);
      const userRef = doc(collection(db, 'users'));
      const userId = userRef.id;
      const openingAmount = roundMoney(Number(data.initialPocketMoney) || 0);

      const preferences = {
        id: `pref_${userId}`,
        userId,
        currency: 'INR',
        theme: 'light',
        dailyReminder: true,
        budgetAlertThreshold: 0.85,
      };

      await setDoc(userRef, {
        name: data.name.trim(),
        email,
        passwordHash,
        preferences,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const cashRef = doc(collection(db, 'accounts'));
      const bankRef = doc(collection(db, 'accounts'));
      const savingsRef = doc(collection(db, 'accounts'));

      await Promise.all([
        setDoc(cashRef, {
          userId,
          name: 'Cash Wallet',
          type: 'CASH',
          balance: openingAmount > 0 ? openingAmount : 0,
          isDefault: true,
          color: '#1f2125',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        setDoc(bankRef, {
          userId,
          name: 'Bank Account',
          type: 'BANK',
          balance: 0,
          isDefault: false,
          color: '#3b82f6',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        setDoc(savingsRef, {
          userId,
          name: 'Savings Account',
          type: 'SAVINGS',
          balance: 0,
          isDefault: false,
          color: '#8b5cf6',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
      ]);

      if (openingAmount > 0) {
        await addDoc(collection(db, 'transactions'), {
          userId,
          accountId: cashRef.id,
          destinationAccountId: null,
          categoryId: null,
          type: 'INCOME',
          amount: openingAmount,
          date: nowIso,
          description: 'Initial Pocket Money / Opening Balance',
          paymentMethod: 'CASH',
          isNecessary: true,
          notes: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      const user = { id: userId, name: data.name.trim(), email, preferences };
      return ok({ message: 'User registered successfully', token: makeToken(user), user });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  login: async (data: { email: string; password: string }) => {
    try {
      const email = data.email.trim().toLowerCase();
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email)));

      if (snap.empty) {
        if (email === 'demo@smartspend.io' && data.password === 'Password123!') {
          const demoUser = await seedDemoUserInFirestore();
          return ok({ message: 'Login successful', token: makeToken(demoUser), user: demoUser });
        }
        throw createApiError(401, 'Invalid email or password');
      }

      const userDoc = snap.docs[0];
      const userData = userDoc.data();
      const expectedHash = await hashPassword(data.password);

      if (userData.passwordHash !== expectedHash) {
        throw createApiError(401, 'Invalid email or password');
      }

      const accounts = await fetchUserDocs('accounts', userDoc.id);
      const user = {
        id: userDoc.id,
        name: userData.name,
        email: userData.email,
        preferences: userData.preferences,
        accounts,
      };
      return ok({ message: 'Login successful', token: makeToken(user), user });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  googleLogin: async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const email = (fbUser.email || '').trim().toLowerCase();
      if (!email) {
        throw createApiError(400, 'Google account did not return an email address.');
      }

      await ensureSystemCategories();
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email)));

      if (!snap.empty) {
        const userDoc = snap.docs[0];
        const userData = userDoc.data();
        const nowIso = new Date().toISOString();
        await updateDoc(userDoc.ref, {
          googleUid: fbUser.uid,
          photoURL: fbUser.photoURL || userData.photoURL || null,
          updatedAt: nowIso,
        });
        const accounts = await fetchUserDocs('accounts', userDoc.id);
        const user = {
          id: userDoc.id,
          name: userData.name || fbUser.displayName || email.split('@')[0],
          email: userData.email,
          preferences: userData.preferences,
          accounts,
        };
        return ok({ message: 'Signed in with Google', token: makeToken(user), user });
      }

      const nowIso = new Date().toISOString();
      const userRef = doc(collection(db, 'users'));
      const userId = userRef.id;
      const displayName = (fbUser.displayName || email.split('@')[0]).trim();
      const preferences = {
        id: `pref_${userId}`,
        userId,
        currency: 'INR',
        theme: 'light',
        dailyReminder: true,
        budgetAlertThreshold: 0.85,
      };

      await setDoc(userRef, {
        name: displayName,
        email,
        googleUid: fbUser.uid,
        photoURL: fbUser.photoURL || null,
        passwordHash: '',
        preferences,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const cashRef = doc(collection(db, 'accounts'));
      const bankRef = doc(collection(db, 'accounts'));
      const savingsRef = doc(collection(db, 'accounts'));

      await Promise.all([
        setDoc(cashRef, {
          userId,
          name: 'Cash Wallet',
          type: 'CASH',
          balance: 0,
          isDefault: true,
          color: '#1f2125',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        setDoc(bankRef, {
          userId,
          name: 'Bank Account',
          type: 'BANK',
          balance: 0,
          isDefault: false,
          color: '#3b82f6',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        setDoc(savingsRef, {
          userId,
          name: 'Savings Account',
          type: 'SAVINGS',
          balance: 0,
          isDefault: false,
          color: '#8b5cf6',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
      ]);

      const accounts = await fetchUserDocs('accounts', userId);
      const user = { id: userId, name: displayName, email, preferences, accounts };
      return ok({ message: 'Signed in with Google', token: makeToken(user), user });
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        throw createApiError(400, 'Google sign-in popup was closed. Please try again.');
      }
      if (code === 'auth/popup-blocked') {
        throw createApiError(400, 'Popup was blocked by your browser. Please allow popups and try again.');
      }
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        throw createApiError(
          400,
          'Google Sign-In is not enabled in Firebase Console yet. Go to Firebase Console -> Authentication -> Sign-in method -> enable Google.'
        );
      }
      if (code === 'auth/unauthorized-domain') {
        throw createApiError(
          400,
          `This domain (${window.location.hostname}) is not authorized. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`
        );
      }
      handleFirestoreError(err);
    }
  },

  logoutFirebase: async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut errors when not signed in via Firebase Auth
    }
  },

  getMe: async () => {
    try {
      const userId = getCurrentUserId();
      const userSnap = await getDoc(doc(db, 'users', userId));
      if (!userSnap.exists()) throw createApiError(401, 'User session expired');
      const data = userSnap.data();
      const accounts = await fetchUserDocs('accounts', userId);
      accounts.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      return ok({
        user: {
          id: userSnap.id,
          name: data.name,
          email: data.email,
          createdAt: data.createdAt,
          preferences: data.preferences,
          accounts,
        },
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  resetPassword: async (data: { email: string; newPassword: string }) => {
    try {
      if (!data.newPassword || data.newPassword.length < 6) {
        throw createApiError(400, 'New password must be at least 6 characters');
      }
      const email = data.email.trim().toLowerCase();
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email)));
      if (snap.empty) throw createApiError(404, 'No account found with this email');
      const passwordHash = await hashPassword(data.newPassword);
      await updateDoc(snap.docs[0].ref, {
        passwordHash,
        updatedAt: new Date().toISOString(),
      });
      return ok({ message: 'Password has been reset successfully. Please log in.' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updatePreferences: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'users', userId);
      const snap = await getDoc(ref);
      const currentPrefs = snap.exists() ? snap.data().preferences || {} : {};
      const updatedPrefs = { ...currentPrefs, ...data, userId };
      await updateDoc(ref, { preferences: updatedPrefs, updatedAt: new Date().toISOString() });
      return ok({ message: 'Preferences updated successfully', preferences: updatedPrefs });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Accounts
  getAccounts: async () => {
    try {
      const userId = getCurrentUserId();
      const [accounts, transactions] = await Promise.all([
        fetchUserDocs('accounts', userId),
        fetchUserDocs('transactions', userId),
      ]);
      accounts.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      const enriched = accounts.map((acc) => ({
        ...acc,
        _count: {
          transactions: transactions.filter(
            (t) => t.accountId === acc.id || t.destinationAccountId === acc.id
          ).length,
        },
      }));
      const totalBalance = roundMoney(enriched.reduce((sum, a) => sum + Number(a.balance || 0), 0));
      return ok({ accounts: enriched, totalBalance });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createAccount: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      if (data.isDefault) {
        const existing = await fetchUserDocs('accounts', userId);
        await Promise.all(
          existing
            .filter((a) => a.isDefault)
            .map((a) => updateDoc(doc(db, 'accounts', a.id), { isDefault: false }))
        );
      }
      const nowIso = new Date().toISOString();
      const docData = {
        userId,
        name: data.name,
        type: data.type,
        balance: roundMoney(Number(data.balance) || 0),
        color: data.color || '#1f2125',
        isDefault: !!data.isDefault,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const ref = await addDoc(collection(db, 'accounts'), docData);
      return ok({ message: 'Account created successfully', account: { id: ref.id, ...docData } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateAccount: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'accounts', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Account not found');
      }
      if (data.isDefault) {
        const existing = await fetchUserDocs('accounts', userId);
        await Promise.all(
          existing
            .filter((a) => a.isDefault && a.id !== id)
            .map((a) => updateDoc(doc(db, 'accounts', a.id), { isDefault: false }))
        );
      }
      await updateDoc(ref, { ...data, updatedAt: new Date().toISOString() });
      return ok({ message: 'Account updated successfully', account: { id, ...snap.data(), ...data } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteAccount: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'accounts', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Account not found');
      }
      const txs = await fetchUserDocs('transactions', userId);
      const linked = txs.filter((t) => t.accountId === id || t.destinationAccountId === id);
      if (linked.length > 0) {
        throw createApiError(
          400,
          `Cannot delete account with ${linked.length} linked transactions. Please reassign or delete transactions first.`
        );
      }
      await deleteDoc(ref);
      return ok({ message: 'Account deleted successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  transfer: async (data: {
    sourceAccountId: string;
    destinationAccountId: string;
    amount: number;
    description?: string;
    date?: string;
  }) => {
    try {
      const userId = getCurrentUserId();
      if (data.sourceAccountId === data.destinationAccountId) {
        throw createApiError(400, 'Source and destination accounts must be different');
      }
      const amount = roundMoney(Number(data.amount));
      if (amount <= 0) throw createApiError(400, 'Transfer amount must be greater than zero');

      const result = await runTransaction(db, async (tx) => {
        const srcRef = doc(db, 'accounts', data.sourceAccountId);
        const dstRef = doc(db, 'accounts', data.destinationAccountId);
        const [srcSnap, dstSnap] = await Promise.all([tx.get(srcRef), tx.get(dstRef)]);

        if (!srcSnap.exists() || !dstSnap.exists()) {
          throw createApiError(404, 'One or both accounts were not found');
        }
        const src = srcSnap.data();
        const dst = dstSnap.data();
        if (src.userId !== userId || dst.userId !== userId) {
          throw createApiError(403, 'Unauthorized account access');
        }
        if (src.balance < amount) {
          throw createApiError(400, `Insufficient balance in ${src.name}. Available: ${src.balance}, Required: ${amount}`);
        }

        const nowIso = new Date().toISOString();
        tx.update(srcRef, { balance: roundMoney(src.balance - amount), updatedAt: nowIso });
        tx.update(dstRef, { balance: roundMoney(dst.balance + amount), updatedAt: nowIso });

        const txRef = doc(collection(db, 'transactions'));
        const txRecord = {
          userId,
          accountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
          categoryId: null,
          type: 'TRANSFER',
          amount,
          date: data.date ? new Date(data.date).toISOString() : nowIso,
          description: data.description || `Transfer from ${src.name} to ${dst.name}`,
          paymentMethod: 'TRANSFER',
          isNecessary: true,
          notes: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.set(txRef, txRecord);
        return { id: txRef.id, ...txRecord };
      });

      return ok({ message: 'Transfer completed successfully', data: result });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  getAccountHistory: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const [txs, accounts, categories] = await Promise.all([
        fetchUserDocs('transactions', userId),
        fetchUserDocs('accounts', userId),
        fetchCategoriesForUser(userId),
      ]);
      const accMap = new Map(accounts.map((a) => [a.id, a]));
      const catMap = new Map(categories.map((c) => [c.id, c]));

      const filtered = txs
        .filter((t) => t.accountId === id || t.destinationAccountId === id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .map((t) => ({
          ...t,
          account: accMap.get(t.accountId) || null,
          destinationAccount: t.destinationAccountId ? accMap.get(t.destinationAccountId) || null : null,
          category: t.categoryId ? catMap.get(t.categoryId) || null : null,
        }));

      return ok({ transactions: filtered });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Categories
  getCategories: async () => {
    try {
      const userId = getCurrentUserId();
      const categories = await fetchCategoriesForUser(userId);
      return ok({ categories });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createCategory: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const existing = await fetchCategoriesForUser(userId);
      if (existing.some((c) => c.name.toLowerCase() === data.name.trim().toLowerCase())) {
        throw createApiError(409, 'A category with this name already exists');
      }
      const docData = {
        userId,
        name: data.name.trim(),
        icon: data.icon || 'Tag',
        color: data.color || '#1f2125',
        type: data.type || 'EXPENSE',
        budgetLimit: data.budgetLimit ? Number(data.budgetLimit) : null,
        createdAt: new Date().toISOString(),
      };
      const ref = await addDoc(collection(db, 'categories'), docData);
      return ok({ message: 'Category created successfully', category: { id: ref.id, ...docData } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateCategory: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'categories', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Category not found or cannot edit system category');
      }
      await updateDoc(ref, data);
      return ok({ message: 'Category updated successfully', category: { id, ...snap.data(), ...data } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteCategory: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'categories', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Category not found or cannot delete system category');
      }
      await deleteDoc(ref);
      return ok({ message: 'Category deleted successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Transactions
  getTransactions: async (params: any = {}) => {
    try {
      const userId = getCurrentUserId();
      const [txs, accounts, categories] = await Promise.all([
        fetchUserDocs('transactions', userId),
        fetchUserDocs('accounts', userId),
        fetchCategoriesForUser(userId),
      ]);
      const accMap = new Map(accounts.map((a) => [a.id, a]));
      const catMap = new Map(categories.map((c) => [c.id, c]));

      let list = txs.map((t) => ({
        ...t,
        account: accMap.get(t.accountId) || null,
        destinationAccount: t.destinationAccountId ? accMap.get(t.destinationAccountId) || null : null,
        category: t.categoryId ? catMap.get(t.categoryId) || null : null,
      }));

      if (params.type) list = list.filter((t) => t.type === params.type);
      if (params.categoryId) list = list.filter((t) => t.categoryId === params.categoryId);
      if (params.accountId) list = list.filter((t) => t.accountId === params.accountId);
      if (params.paymentMethod) list = list.filter((t) => t.paymentMethod === params.paymentMethod);
      if (params.isNecessary !== undefined && params.isNecessary !== '') {
        const want = String(params.isNecessary) === 'true';
        list = list.filter((t) => Boolean(t.isNecessary) === want);
      }
      if (params.startDate) {
        const s = new Date(params.startDate);
        list = list.filter((t) => new Date(t.date) >= s);
      }
      if (params.endDate) {
        const e = new Date(params.endDate);
        e.setHours(23, 59, 59, 999);
        list = list.filter((t) => new Date(t.date) <= e);
      }
      if (params.search) {
        const q = String(params.search).toLowerCase();
        list = list.filter(
          (t) =>
            (t.description || '').toLowerCase().includes(q) ||
            (t.notes || '').toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const totalCount = list.length;
      const limit = params.limit ? parseInt(params.limit, 10) : 50;
      const offset = params.offset ? parseInt(params.offset, 10) : 0;

      return ok({
        transactions: list.slice(offset, offset + limit),
        totalCount,
        limit,
        offset,
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createTransaction: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const amount = roundMoney(Number(data.amount));
      if (!amount || amount <= 0) throw createApiError(400, 'Amount must be greater than zero');

      const txRecord = await runTransaction(db, async (tx) => {
        const accRef = doc(db, 'accounts', data.accountId);
        const accSnap = await tx.get(accRef);
        if (!accSnap.exists() || accSnap.data().userId !== userId) {
          throw createApiError(404, 'Selected account not found');
        }
        const account = accSnap.data();
        const nowIso = new Date().toISOString();

        if (data.type === 'EXPENSE') {
          tx.update(accRef, { balance: roundMoney(account.balance - amount), updatedAt: nowIso });
        } else if (data.type === 'INCOME') {
          tx.update(accRef, { balance: roundMoney(account.balance + amount), updatedAt: nowIso });
        } else if (data.type === 'TRANSFER' && data.destinationAccountId) {
          const dstRef = doc(db, 'accounts', data.destinationAccountId);
          const dstSnap = await tx.get(dstRef);
          if (!dstSnap.exists()) throw createApiError(404, 'Destination account not found');
          tx.update(accRef, { balance: roundMoney(account.balance - amount), updatedAt: nowIso });
          tx.update(dstRef, { balance: roundMoney(dstSnap.data().balance + amount), updatedAt: nowIso });
        }

        const newTxRef = doc(collection(db, 'transactions'));
        const payload = {
          userId,
          accountId: data.accountId,
          destinationAccountId: data.destinationAccountId || null,
          categoryId: data.categoryId || null,
          type: data.type,
          amount,
          date: data.date ? new Date(data.date).toISOString() : nowIso,
          description: data.description,
          paymentMethod: data.paymentMethod || 'CASH',
          isNecessary: data.isNecessary !== undefined ? Boolean(data.isNecessary) : true,
          notes: data.notes || null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.set(newTxRef, payload);
        return { id: newTxRef.id, ...payload };
      });

      let smartSuggestion: string | null = null;
      if (data.type === 'EXPENSE' && data.isNecessary === false) {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        const [allTxs, categories] = await Promise.all([
          fetchUserDocs('transactions', userId),
          fetchCategoriesForUser(userId),
        ]);
        const weeklyTotal = roundMoney(
          allTxs
            .filter(
              (t) => t.type === 'EXPENSE' && !t.isNecessary && new Date(t.date) >= oneWeekAgo
            )
            .reduce((s, t) => s + Number(t.amount), 0)
        );
        const cat = categories.find((c) => c.id === data.categoryId);
        smartSuggestion = `You spent ${formatCurrency(weeklyTotal)} on non-essential purchases this week (including ${data.description}). Consider reviewing your ${cat?.name || 'miscellaneous'} budget next week to boost your savings.`;
      }

      return ok({
        message: `${data.type === 'INCOME' ? 'Income' : 'Expense'} recorded successfully`,
        transaction: txRecord,
        smartSuggestion,
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateTransaction: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const updated = await runTransaction(db, async (tx) => {
        const txRef = doc(db, 'transactions', id);
        const txSnap = await tx.get(txRef);
        if (!txSnap.exists() || txSnap.data().userId !== userId) {
          throw createApiError(404, 'Transaction not found');
        }
        const existing = txSnap.data();
        const oldAccRef = doc(db, 'accounts', existing.accountId);
        const oldAccSnap = await tx.get(oldAccRef);
        if (!oldAccSnap.exists()) throw createApiError(404, 'Original account not found');

        let oldBalanceAfterRevert = oldAccSnap.data().balance;
        if (existing.type === 'EXPENSE') {
          oldBalanceAfterRevert = roundMoney(oldBalanceAfterRevert + existing.amount);
        } else if (existing.type === 'INCOME') {
          oldBalanceAfterRevert = roundMoney(oldBalanceAfterRevert - existing.amount);
        }

        const targetAccountId = data.accountId || existing.accountId;
        const targetAmount = data.amount !== undefined ? roundMoney(Number(data.amount)) : existing.amount;
        const targetType = data.type || existing.type;
        const nowIso = new Date().toISOString();

        if (targetAccountId === existing.accountId) {
          let finalBalance = oldBalanceAfterRevert;
          if (targetType === 'EXPENSE') finalBalance = roundMoney(finalBalance - targetAmount);
          else if (targetType === 'INCOME') finalBalance = roundMoney(finalBalance + targetAmount);
          tx.update(oldAccRef, { balance: finalBalance, updatedAt: nowIso });
        } else {
          const newAccRef = doc(db, 'accounts', targetAccountId);
          const newAccSnap = await tx.get(newAccRef);
          if (!newAccSnap.exists()) throw createApiError(404, 'Target account not found');
          tx.update(oldAccRef, { balance: oldBalanceAfterRevert, updatedAt: nowIso });
          let targetBalance = newAccSnap.data().balance;
          if (targetType === 'EXPENSE') targetBalance = roundMoney(targetBalance - targetAmount);
          else if (targetType === 'INCOME') targetBalance = roundMoney(targetBalance + targetAmount);
          tx.update(newAccRef, { balance: targetBalance, updatedAt: nowIso });
        }

        const nextFields = {
          accountId: targetAccountId,
          categoryId: data.categoryId !== undefined ? data.categoryId : existing.categoryId,
          type: targetType,
          amount: targetAmount,
          date: data.date ? new Date(data.date).toISOString() : existing.date,
          description: data.description !== undefined ? data.description : existing.description,
          paymentMethod: data.paymentMethod !== undefined ? data.paymentMethod : existing.paymentMethod,
          isNecessary: data.isNecessary !== undefined ? data.isNecessary : existing.isNecessary,
          notes: data.notes !== undefined ? data.notes : existing.notes,
          updatedAt: nowIso,
        };
        tx.update(txRef, nextFields);
        return { id, ...existing, ...nextFields };
      });

      return ok({ message: 'Transaction updated successfully', transaction: updated, smartSuggestion: null as string | null });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteTransaction: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      await runTransaction(db, async (tx) => {
        const txRef = doc(db, 'transactions', id);
        const txSnap = await tx.get(txRef);
        if (!txSnap.exists() || txSnap.data().userId !== userId) {
          throw createApiError(404, 'Transaction not found');
        }
        const existing = txSnap.data();
        const accRef = doc(db, 'accounts', existing.accountId);
        const accSnap = await tx.get(accRef);
        const nowIso = new Date().toISOString();

        if (accSnap.exists()) {
          const acc = accSnap.data();
          if (existing.type === 'EXPENSE') {
            tx.update(accRef, { balance: roundMoney(acc.balance + existing.amount), updatedAt: nowIso });
          } else if (existing.type === 'INCOME') {
            tx.update(accRef, { balance: roundMoney(acc.balance - existing.amount), updatedAt: nowIso });
          } else if (existing.type === 'TRANSFER') {
            tx.update(accRef, { balance: roundMoney(acc.balance + existing.amount), updatedAt: nowIso });
            if (existing.destinationAccountId) {
              const dstRef = doc(db, 'accounts', existing.destinationAccountId);
              const dstSnap = await tx.get(dstRef);
              if (dstSnap.exists()) {
                tx.update(dstRef, {
                  balance: roundMoney(dstSnap.data().balance - existing.amount),
                  updatedAt: nowIso,
                });
              }
            }
          }
        }
        tx.delete(txRef);
      });
      return ok({ message: 'Transaction deleted and balance restored successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  parseVoice: async (text: string) => {
    try {
      const userId = getCurrentUserId();
      const parsed = parseVoiceInput(text);
      const [categories, accounts] = await Promise.all([
        fetchCategoriesForUser(userId),
        fetchUserDocs('accounts', userId),
      ]);
      const matchedCat =
        categories.find((c) => c.name.toLowerCase() === parsed.categorySuggestion.toLowerCase()) ||
        categories.find((c) => c.name === 'Others') ||
        categories[0];
      const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];

      return ok({
        preview: {
          ...parsed,
          categoryId: matchedCat?.id || null,
          categoryName: matchedCat?.name || parsed.categorySuggestion,
          accountId: defaultAcc?.id || null,
          accountName: defaultAcc?.name || 'Default Account',
        },
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Dashboard
  getDashboardData: async () => {
    try {
      const userId = getCurrentUserId();
      const [accounts, transactions, categories, budgets, savingsGoals] = await Promise.all([
        fetchUserDocs('accounts', userId),
        fetchUserDocs('transactions', userId),
        fetchCategoriesForUser(userId),
        fetchUserDocs('budgets', userId),
        fetchUserDocs('savings_goals', userId),
      ]);

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const dayOfWeek = now.getDay();
      const diffToMonday = (dayOfWeek + 6) % 7;
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

      const totalBalance = roundMoney(accounts.reduce((s, a) => s + Number(a.balance || 0), 0));
      const totalSavings = roundMoney(
        accounts.filter((a) => a.type === 'SAVINGS').reduce((s, a) => s + Number(a.balance || 0), 0)
      );

      const sumTx = (predicate: (t: any) => boolean) =>
        roundMoney(transactions.filter(predicate).reduce((s, t) => s + Number(t.amount), 0));

      const todayExpenses = sumTx((t) => t.type === 'EXPENSE' && new Date(t.date) >= startOfToday);
      const weeklyExpenses = sumTx((t) => t.type === 'EXPENSE' && new Date(t.date) >= startOfWeek);
      const monthlyExpenses = sumTx((t) => t.type === 'EXPENSE' && new Date(t.date) >= startOfMonth);
      const lastMonthExpenses = sumTx(
        (t) => t.type === 'EXPENSE' && new Date(t.date) >= startOfLastMonth && new Date(t.date) <= endOfLastMonth
      );
      const monthlyIncome = sumTx((t) => t.type === 'INCOME' && new Date(t.date) >= startOfMonth);
      const totalIncome = sumTx((t) => t.type === 'INCOME');
      const monthlyUnnecessary = sumTx(
        (t) => t.type === 'EXPENSE' && !t.isNecessary && new Date(t.date) >= startOfMonth
      );
      const monthlyNecessary = roundMoney(monthlyExpenses - monthlyUnnecessary);

      const totalMonthlyBudgetLimit = roundMoney(
        budgets.filter((b) => b.period === 'MONTHLY').reduce((s, b) => s + Number(b.amount), 0)
      );
      const remainingBudget =
        totalMonthlyBudgetLimit > 0 ? roundMoney(Math.max(0, totalMonthlyBudgetLimit - monthlyExpenses)) : 0;
      const budgetUtilization =
        totalMonthlyBudgetLimit > 0 ? roundMoney((monthlyExpenses / totalMonthlyBudgetLimit) * 100) : 0;

      const catMap = new Map(categories.map((c) => [c.id, c]));
      const accMap = new Map(accounts.map((a) => [a.id, a]));

      const catTotals = new Map<string, number>();
      for (const t of transactions) {
        if (t.type === 'EXPENSE' && new Date(t.date) >= startOfMonth) {
          const cid = t.categoryId || 'uncategorized';
          catTotals.set(cid, roundMoney((catTotals.get(cid) || 0) + Number(t.amount)));
        }
      }

      const categoryBreakdown = Array.from(catTotals.entries())
        .map(([categoryId, amount]) => {
          const cat = categoryId !== 'uncategorized' ? catMap.get(categoryId) : null;
          return {
            categoryId,
            name: cat ? cat.name : 'Uncategorized',
            icon: cat ? cat.icon : 'HelpCircle',
            color: cat ? cat.color : '#94a3b8',
            amount,
            percentage: monthlyExpenses > 0 ? roundMoney((amount / monthlyExpenses) * 100) : 0,
          };
        })
        .sort((a, b) => b.amount - a.amount);

      const highestSpendingCategory = categoryBreakdown[0] || null;

      const recentTransactions = [...transactions]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 8)
        .map((t) => ({
          ...t,
          category: t.categoryId ? catMap.get(t.categoryId) || null : null,
          account: accMap.get(t.accountId) || null,
          destinationAccount: t.destinationAccountId ? accMap.get(t.destinationAccountId) || null : null,
        }));

      const dailySpending: any[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
        const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        dailySpending.push({
          date: dayStart.toISOString().split('T')[0],
          day: d.toLocaleDateString('en-US', { weekday: 'short' }),
          expense: sumTx((t) => t.type === 'EXPENSE' && new Date(t.date) >= dayStart && new Date(t.date) <= dayEnd),
          income: sumTx((t) => t.type === 'INCOME' && new Date(t.date) >= dayStart && new Date(t.date) <= dayEnd),
        });
      }

      const monthlyTrend: any[] = [];
      for (let i = 5; i >= 0; i--) {
        const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0);
        const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        const inc = sumTx((t) => t.type === 'INCOME' && new Date(t.date) >= mStart && new Date(t.date) <= mEnd);
        const exp = sumTx((t) => t.type === 'EXPENSE' && new Date(t.date) >= mStart && new Date(t.date) <= mEnd);
        monthlyTrend.push({
          month: mStart.toLocaleDateString('en-US', { month: 'short' }),
          income: inc,
          expense: exp,
          savings: roundMoney(Math.max(0, inc - exp)),
        });
      }

      const activeGoals = savingsGoals
        .filter((g) => g.status === 'ACTIVE')
        .sort((a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime())
        .slice(0, 4);

      return ok({
        data: {
          metrics: {
            totalBalance,
            totalIncome,
            monthlyIncome,
            todayExpenses,
            weeklyExpenses,
            monthlyExpenses,
            lastMonthExpenses,
            totalSavings,
            totalMonthlyBudgetLimit,
            remainingBudget,
            budgetUtilization,
            monthlyNecessary,
            monthlyUnnecessary,
            highestSpendingCategory,
          },
          accounts,
          categoryBreakdown,
          dailySpending,
          monthlyTrend,
          recentTransactions,
          savingsGoals: activeGoals,
        },
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Budgets
  getBudgets: async () => {
    try {
      const userId = getCurrentUserId();
      const [budgets, transactions, categories] = await Promise.all([
        fetchUserDocs('budgets', userId),
        fetchUserDocs('transactions', userId),
        fetchCategoriesForUser(userId),
      ]);
      const catMap = new Map(categories.map((c) => [c.id, c]));

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((dayOfWeek + 6) % 7), 0, 0, 0);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

      const enriched = budgets
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((b) => {
          const periodStart = b.period === 'DAILY' ? startOfToday : b.period === 'WEEKLY' ? startOfWeek : startOfMonth;
          const spent = roundMoney(
            transactions
              .filter(
                (t) =>
                  t.type === 'EXPENSE' &&
                  new Date(t.date) >= periodStart &&
                  (!b.categoryId || t.categoryId === b.categoryId)
              )
              .reduce((s, t) => s + Number(t.amount), 0)
          );
          const remaining = roundMoney(Math.max(0, b.amount - spent));
          const percentage = roundMoney((spent / b.amount) * 100);
          return {
            ...b,
            category: b.categoryId ? catMap.get(b.categoryId) || null : null,
            spent,
            remaining,
            percentage,
            isExceeded: spent > b.amount,
            isWarning: percentage >= 85 && spent <= b.amount,
          };
        });

      return ok({ budgets: enriched });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createBudget: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      const payload = {
        userId,
        categoryId: data.categoryId || null,
        period: data.period,
        amount: roundMoney(Number(data.amount)),
        startDate: data.startDate ? new Date(data.startDate).toISOString() : nowIso,
        endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const ref = await addDoc(collection(db, 'budgets'), payload);
      return ok({ message: 'Budget set successfully', budget: { id: ref.id, ...payload } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateBudget: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'budgets', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Budget not found');
      }
      const next = {
        ...(data.amount !== undefined ? { amount: roundMoney(Number(data.amount)) } : {}),
        ...(data.period ? { period: data.period } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId || null } : {}),
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(ref, next);
      return ok({ message: 'Budget updated successfully', budget: { id, ...snap.data(), ...next } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteBudget: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'budgets', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Budget not found');
      }
      await deleteDoc(ref);
      return ok({ message: 'Budget removed successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Savings Goals
  getSavingsGoals: async () => {
    try {
      const userId = getCurrentUserId();
      const goals = await fetchUserDocs('savings_goals', userId);
      const enriched = goals
        .sort((a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime())
        .map((g) => ({
          ...g,
          percentage: roundMoney(Math.min(100, (g.currentAmount / g.targetAmount) * 100)),
          remaining: roundMoney(Math.max(0, g.targetAmount - g.currentAmount)),
          isCompleted: g.currentAmount >= g.targetAmount || g.status === 'COMPLETED',
        }));
      return ok({ goals: enriched });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createSavingsGoal: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      const currentAmount = roundMoney(Number(data.currentAmount) || 0);
      const targetAmount = roundMoney(Number(data.targetAmount));
      const payload = {
        userId,
        name: data.name,
        targetAmount,
        currentAmount,
        targetDate: new Date(data.targetDate).toISOString(),
        category: data.category || null,
        status: currentAmount >= targetAmount ? 'COMPLETED' : 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const ref = await addDoc(collection(db, 'savings_goals'), payload);
      return ok({ message: 'Savings goal created successfully', goal: { id: ref.id, ...payload } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateSavingsGoal: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'savings_goals', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Savings goal not found');
      }
      const existing = snap.data();
      const newCurrent = data.currentAmount !== undefined ? roundMoney(Number(data.currentAmount)) : existing.currentAmount;
      const newTarget = data.targetAmount !== undefined ? roundMoney(Number(data.targetAmount)) : existing.targetAmount;
      const next = {
        ...(data.name ? { name: data.name } : {}),
        targetAmount: newTarget,
        currentAmount: newCurrent,
        ...(data.targetDate ? { targetDate: new Date(data.targetDate).toISOString() } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        status: data.status || (newCurrent >= newTarget ? 'COMPLETED' : existing.status),
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(ref, next);
      return ok({ message: 'Savings goal updated successfully', goal: { id, ...existing, ...next } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  contributeToGoal: async (id: string, data: { amount: number; accountId?: string }) => {
    try {
      const userId = getCurrentUserId();
      const contribution = roundMoney(Number(data.amount));
      if (!contribution || contribution <= 0) {
        throw createApiError(400, 'Contribution amount must be greater than zero');
      }

      const result = await runTransaction(db, async (tx) => {
        const goalRef = doc(db, 'savings_goals', id);
        const goalSnap = await tx.get(goalRef);
        if (!goalSnap.exists() || goalSnap.data().userId !== userId) {
          throw createApiError(404, 'Savings goal not found');
        }
        const goal = goalSnap.data();
        const nowIso = new Date().toISOString();

        if (data.accountId) {
          const accRef = doc(db, 'accounts', data.accountId);
          const accSnap = await tx.get(accRef);
          if (!accSnap.exists() || accSnap.data().userId !== userId) {
            throw createApiError(404, 'Deduction account not found');
          }
          const acc = accSnap.data();
          if (acc.balance < contribution) {
            throw createApiError(400, `Insufficient funds in ${acc.name}. Available: ${acc.balance}`);
          }
          tx.update(accRef, { balance: roundMoney(acc.balance - contribution), updatedAt: nowIso });

          const txRef = doc(collection(db, 'transactions'));
          tx.set(txRef, {
            userId,
            accountId: data.accountId,
            destinationAccountId: null,
            categoryId: null,
            type: 'TRANSFER',
            amount: contribution,
            date: nowIso,
            description: `Savings contribution: ${goal.name}`,
            paymentMethod: 'TRANSFER',
            isNecessary: true,
            notes: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        const updatedCurrent = roundMoney(goal.currentAmount + contribution);
        const isCompleted = updatedCurrent >= goal.targetAmount;
        tx.update(goalRef, {
          currentAmount: updatedCurrent,
          status: isCompleted ? 'COMPLETED' : goal.status,
          updatedAt: nowIso,
        });

        return {
          updatedGoal: { id, ...(goal as any), currentAmount: updatedCurrent, status: isCompleted ? 'COMPLETED' : goal.status },
          isCompleted,
        };
      });

      return ok({
        message: `Contributed ${contribution} to ${result.updatedGoal.name}!`,
        goal: result.updatedGoal,
        isCompleted: result.isCompleted,
      });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteSavingsGoal: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'savings_goals', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Savings goal not found');
      }
      await deleteDoc(ref);
      return ok({ message: 'Savings goal deleted successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Recurring
  getRecurring: async () => {
    try {
      const userId = getCurrentUserId();
      const [recurring, accounts, categories] = await Promise.all([
        fetchUserDocs('recurring_expenses', userId),
        fetchUserDocs('accounts', userId),
        fetchCategoriesForUser(userId),
      ]);
      const accMap = new Map(accounts.map((a) => [a.id, a]));
      const catMap = new Map(categories.map((c) => [c.id, c]));
      const now = new Date();

      const list = recurring
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((item) => {
          const nextDue = calculateNextDueDate(item.startDate, item.frequency, item.lastProcessed);
          return {
            ...item,
            account: accMap.get(item.accountId) || null,
            category: catMap.get(item.categoryId) || null,
            nextDueDate: nextDue.toISOString(),
            isDue: item.isActive && nextDue <= now,
          };
        });
      return ok({ recurringExpenses: list });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  createRecurring: async (data: any) => {
    try {
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      const payload = {
        userId,
        accountId: data.accountId,
        categoryId: data.categoryId,
        name: data.name,
        amount: roundMoney(Number(data.amount)),
        frequency: data.frequency,
        startDate: new Date(data.startDate).toISOString(),
        endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
        lastProcessed: null,
        isActive: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const ref = await addDoc(collection(db, 'recurring_expenses'), payload);
      return ok({ message: 'Recurring expense scheduled', recurringExpense: { id: ref.id, ...payload } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  updateRecurring: async (id: string, data: any) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'recurring_expenses', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Recurring expense not found');
      }
      await updateDoc(ref, { ...data, updatedAt: new Date().toISOString() });
      return ok({ message: 'Recurring expense updated' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  deleteRecurring: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'recurring_expenses', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Recurring expense not found');
      }
      await deleteDoc(ref);
      return ok({ message: 'Recurring expense deleted successfully' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  processRecurring: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const txRecord = await runTransaction(db, async (tx) => {
        const recRef = doc(db, 'recurring_expenses', id);
        const recSnap = await tx.get(recRef);
        if (!recSnap.exists() || recSnap.data().userId !== userId || !recSnap.data().isActive) {
          throw createApiError(404, 'Active recurring expense not found');
        }
        const item = recSnap.data();
        const accRef = doc(db, 'accounts', item.accountId);
        const accSnap = await tx.get(accRef);
        if (!accSnap.exists()) throw createApiError(404, 'Account not found');
        const acc = accSnap.data();
        if (acc.balance < item.amount) {
          throw createApiError(400, `Insufficient balance in ${acc.name} to process ${item.name}`);
        }

        const nowIso = new Date().toISOString();
        tx.update(accRef, { balance: roundMoney(acc.balance - item.amount), updatedAt: nowIso });
        const txRef = doc(collection(db, 'transactions'));
        const newTx = {
          userId,
          accountId: item.accountId,
          destinationAccountId: null,
          categoryId: item.categoryId,
          type: 'EXPENSE',
          amount: item.amount,
          date: nowIso,
          description: `Recurring: ${item.name}`,
          paymentMethod: 'AUTO_DEBIT',
          isNecessary: true,
          notes: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.set(txRef, newTx);
        tx.update(recRef, { lastProcessed: nowIso, updatedAt: nowIso });
        return { id: txRef.id, ...newTx };
      });
      return ok({ message: 'Recurring payment processed successfully', transaction: txRecord });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // AI Assistant
  getAiInsights: async () => {
    try {
      const userId = getCurrentUserId();
      const metrics = await computeFinancialMetrics(userId);
      const insights: string[] = [];
      const recommendations: string[] = [];

      if (metrics.previousMonthExpenses > 0) {
        if (metrics.expenseChangePercent > 0) {
          insights.push(
            `Your expenses increased by ${Math.abs(metrics.expenseChangePercent)}% compared with ${metrics.previousMonthName} (${formatCurrency(metrics.totalExpenses)} vs ${formatCurrency(metrics.previousMonthExpenses)}).`
          );
        } else if (metrics.expenseChangePercent < 0) {
          insights.push(
            `Great discipline! Your expenses decreased by ${Math.abs(metrics.expenseChangePercent)}% compared with ${metrics.previousMonthName}.`
          );
        } else {
          insights.push('Your spending is virtually flat compared with last month.');
        }
      } else {
        insights.push(`Logged ${formatCurrency(metrics.totalExpenses)} in total expenses so far for ${metrics.currentMonthName}.`);
      }

      if (metrics.topSpendingCategories.length > 0) {
        const top = metrics.topSpendingCategories[0];
        insights.push(
          `Your largest expense category is ${top.name}, taking up ${top.percentage}% (${formatCurrency(top.amount)}) of your total spending.`
        );
      }

      if (metrics.unnecessaryExpenseTotal > 0) {
        recommendations.push(
          `Redirecting 20% of non-essential purchases could add ${formatCurrency(metrics.unnecessaryExpenseTotal * 0.2)} directly into your savings goals this month.`
        );
      } else {
        recommendations.push('You have kept discretionary impulse expenses to a minimum this month!');
      }

      if (metrics.budgetAlerts.length > 0) {
        recommendations.push(...metrics.budgetAlerts.map((b) => `Budget Alert: ${b}.`));
      }

      const summary = `Financial Overview for ${metrics.currentMonthName}: Income ${formatCurrency(metrics.totalIncome)} | Expenses ${formatCurrency(metrics.totalExpenses)} | Net Savings ${formatCurrency(metrics.netSavings)} (${metrics.savingsRate}%).`;
      return ok({ metrics, summary, insights, recommendations });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  askAiAssistant: async (_message: string) => {
    try {
      const userId = getCurrentUserId();
      const metrics = await computeFinancialMetrics(userId);
      const top = metrics.topSpendingCategories[0];
      const reply = `Here is your spending analysis based on your live Firebase transactions for ${metrics.currentMonthName}:

• **Income vs Expense**: You earned ${formatCurrency(metrics.totalIncome)} and spent ${formatCurrency(metrics.totalExpenses)} (Savings: ${formatCurrency(metrics.netSavings)}, ${metrics.savingsRate}%).
• **Month-over-Month**: ${
        metrics.previousMonthExpenses > 0
          ? `Expenses changed by ${metrics.expenseChangePercent}% compared with ${metrics.previousMonthName}.`
          : 'First active tracking month.'
      }
• **Top Spending Area**: ${
        top
          ? `${top.name} (${formatCurrency(top.amount)}, ${top.percentage}% of total)`
          : 'No expense categories logged yet.'
      }
• **Discretionary Spend**: ${formatCurrency(metrics.unnecessaryExpenseTotal)} (${metrics.unnecessaryPercent}% of expenses).

${metrics.budgetAlerts.length > 0 ? `Attention: ${metrics.budgetAlerts[0]}` : 'All your budgets are currently on track!'}`;

      return ok({ reply, source: 'firestore-analytics-engine', metrics });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Reports & Exports
  getReports: async (params: any = {}) => {
    try {
      const userId = getCurrentUserId();
      const period = params.period || 'month';
      const now = new Date();
      let fromDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      let toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      if (period === 'day') {
        fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      } else if (period === 'week') {
        const diff = (now.getDay() + 6) % 7;
        fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff, 0, 0, 0);
      } else if (period === 'year') {
        fromDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
        toDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      }

      if (params.startDate) fromDate = new Date(params.startDate);
      if (params.endDate) {
        toDate = new Date(params.endDate);
        toDate.setHours(23, 59, 59, 999);
      }

      const [allTxs, categories, accounts] = await Promise.all([
        fetchUserDocs('transactions', userId),
        fetchCategoriesForUser(userId),
        fetchUserDocs('accounts', userId),
      ]);
      const catMap = new Map(categories.map((c) => [c.id, c]));
      const accMap = new Map(accounts.map((a) => [a.id, a]));

      const transactions = allTxs
        .filter((t) => {
          const d = new Date(t.date);
          return d >= fromDate && d <= toDate;
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .map((t) => ({
          ...t,
          category: t.categoryId ? catMap.get(t.categoryId) || null : null,
          account: accMap.get(t.accountId) || null,
        }));

      const totalIncome = roundMoney(
        transactions.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0)
      );
      const totalExpense = roundMoney(
        transactions.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0)
      );
      const necessaryExpense = roundMoney(
        transactions.filter((t) => t.type === 'EXPENSE' && t.isNecessary).reduce((s, t) => s + Number(t.amount), 0)
      );
      const unnecessaryExpense = roundMoney(
        transactions.filter((t) => t.type === 'EXPENSE' && !t.isNecessary).reduce((s, t) => s + Number(t.amount), 0)
      );
      const netSavings = roundMoney(Math.max(0, totalIncome - totalExpense));
      const savingsRate = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100) : 0;

      const catGroup = new Map<string, { name: string; amount: number; color: string; count: number }>();
      for (const t of transactions) {
        if (t.type === 'EXPENSE') {
          const name = t.category?.name || 'Uncategorized';
          const color = t.category?.color || '#1f2125';
          const item = catGroup.get(name) || { name, amount: 0, color, count: 0 };
          item.amount = roundMoney(item.amount + Number(t.amount));
          item.count += 1;
          catGroup.set(name, item);
        }
      }

      const categoryBreakdown = Array.from(catGroup.values())
        .map((c) => ({
          ...c,
          percentage: totalExpense > 0 ? roundMoney((c.amount / totalExpense) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return {
        data: {
          success: true,
          period,
          range: { from: fromDate.toISOString(), to: toDate.toISOString() },
          summary: {
            totalIncome,
            totalExpense,
            netSavings,
            savingsRate,
            necessaryExpense,
            unnecessaryExpense,
            unnecessaryPercentage: totalExpense > 0 ? roundMoney((unnecessaryExpense / totalExpense) * 100) : 0,
            transactionCount: transactions.length,
          },
          categoryBreakdown,
          transactions,
        },
      };
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  exportExcel: async () => {
    const userId = getCurrentUserId();
    const [txs, accounts, categories] = await Promise.all([
      fetchUserDocs('transactions', userId),
      fetchUserDocs('accounts', userId),
      fetchCategoriesForUser(userId),
    ]);
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const accMap = new Map(accounts.map((a) => [a.id, a.name]));

    const txData = txs.map((t) => ({
      Date: String(t.date).split('T')[0],
      Type: t.type,
      Amount: t.amount,
      Description: t.description,
      Category: t.categoryId ? catMap.get(t.categoryId) || 'N/A' : 'N/A',
      Account: accMap.get(t.accountId) || 'N/A',
      PaymentMethod: t.paymentMethod,
      Classification: t.type === 'EXPENSE' ? (t.isNecessary ? 'Necessary' : 'Unnecessary') : 'N/A',
      Notes: t.notes || '',
    }));

    const accountData = accounts.map((a) => ({
      AccountName: a.name,
      Type: a.type,
      Balance: a.balance,
      IsDefault: a.isDefault ? 'Yes' : 'No',
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txData), 'Transactions');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(accountData), 'Accounts');
    XLSX.writeFile(wb, `SmartSpend_Financial_Report_${Date.now()}.xlsx`);
  },

  exportPdf: async () => {
    const userId = getCurrentUserId();
    const [userSnap, txs, accounts, categories] = await Promise.all([
      getDoc(doc(db, 'users', userId)),
      fetchUserDocs('transactions', userId),
      fetchUserDocs('accounts', userId),
      fetchCategoriesForUser(userId),
    ]);
    const user = userSnap.data();
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const accMap = new Map(accounts.map((a) => [a.id, a.name]));

    const sorted = [...txs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 100);
    const totalIncome = roundMoney(sorted.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0));
    const totalExpense = roundMoney(sorted.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0));
    const netSavings = roundMoney(Math.max(0, totalIncome - totalExpense));

    const pdf = new jsPDF();
    pdf.setFontSize(20);
    pdf.setTextColor(31, 33, 37);
    pdf.text('SmartSpend - Financial Summary Report', 14, 20);

    pdf.setFontSize(10);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Generated for: ${user?.name || 'User'} (${user?.email || ''})`, 14, 28);
    pdf.text(`Generated on: ${new Date().toLocaleDateString('en-US', { dateStyle: 'full' })}`, 14, 34);

    (autoTable as any)(pdf, {
      startY: 42,
      head: [['Metric', 'Value']],
      body: [
        ['Total Recorded Income', formatCurrency(totalIncome)],
        ['Total Recorded Expenses', formatCurrency(totalExpense)],
        ['Net Savings', formatCurrency(netSavings)],
        ['Total Transactions Logged', sorted.length.toString()],
      ],
      theme: 'striped',
      headStyles: { fillColor: [31, 33, 37] },
    });

    const lastY = (pdf as any).lastAutoTable?.finalY || 80;
    (autoTable as any)(pdf, {
      startY: lastY + 12,
      head: [['Date', 'Type', 'Description', 'Category', 'Amount', 'Account']],
      body: sorted.map((t) => [
        String(t.date).split('T')[0],
        t.type,
        t.description,
        t.categoryId ? catMap.get(t.categoryId) || 'N/A' : 'N/A',
        formatCurrency(t.amount),
        accMap.get(t.accountId) || 'N/A',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85] },
      styles: { fontSize: 8 },
    });

    pdf.save(`SmartSpend_Statement_${Date.now()}.pdf`);
  },

  getExcelExportUrl: () => '#',
  getPdfExportUrl: () => '#',

  // Challenges
  getChallenges: async () => {
    try {
      const userId = getCurrentUserId();
      const [challenges, txs] = await Promise.all([
        fetchUserDocs('challenges', userId),
        fetchUserDocs('transactions', userId),
      ]);
      const now = new Date();

      const evaluated = await Promise.all(
        challenges
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
          .map(async (c) => {
            const targetDays = c.type === 'SEVEN_DAYS' ? 7 : 30;
            const start = new Date(c.startDate);
            const end = new Date(c.endDate);
            const diffTime = Math.max(0, now.getTime() - start.getTime());
            const elapsedDays = Math.min(targetDays, Math.floor(diffTime / 86400000) + 1);
            const unnecessaryCount = txs.filter(
              (t) => t.type === 'EXPENSE' && !t.isNecessary && new Date(t.date) >= start && new Date(t.date) <= end
            ).length;

            let status = c.status;
            if (c.status === 'IN_PROGRESS') {
              if (unnecessaryCount > 0) {
                status = 'FAILED';
                await updateDoc(doc(db, 'challenges', c.id), { status: 'FAILED' });
              } else if (now >= end) {
                status = 'COMPLETED';
                await updateDoc(doc(db, 'challenges', c.id), { status: 'COMPLETED', daysCompleted: targetDays });
              }
            }

            return {
              ...c,
              targetDays,
              daysCompleted: status === 'COMPLETED' ? targetDays : elapsedDays,
              progressPercent: Math.min(100, Math.round((elapsedDays / targetDays) * 100)),
              unnecessarySpendsDuringChallenge: unnecessaryCount,
              status,
            };
          })
      );

      return ok({ activeChallenge: evaluated.find((c) => c.status === 'IN_PROGRESS') || null, history: evaluated });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  startChallenge: async (type: 'SEVEN_DAYS' | 'THIRTY_DAYS') => {
    try {
      const userId = getCurrentUserId();
      const existing = await fetchUserDocs('challenges', userId);
      if (existing.some((c) => c.status === 'IN_PROGRESS')) {
        throw createApiError(400, 'You already have an ongoing challenge. Complete or cancel it first.');
      }
      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + (type === 'SEVEN_DAYS' ? 7 : 30));

      const payload = {
        userId,
        type,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        status: 'IN_PROGRESS',
        daysCompleted: 1,
        createdAt: startDate.toISOString(),
      };
      const ref = await addDoc(collection(db, 'challenges'), payload);
      return ok({ message: 'Challenge started!', challenge: { id: ref.id, ...payload } });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  cancelChallenge: async (id: string) => {
    try {
      const userId = getCurrentUserId();
      const ref = doc(db, 'challenges', id);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().userId !== userId) {
        throw createApiError(404, 'Challenge not found');
      }
      await deleteDoc(ref);
      return ok({ message: 'Challenge cancelled' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Backup & Restore
  exportBackup: async () => {
    const userId = getCurrentUserId();
    const [userSnap, accounts, categories, transactions, budgets, savingsGoals, recurringExpenses, challenges] =
      await Promise.all([
        getDoc(doc(db, 'users', userId)),
        fetchUserDocs('accounts', userId),
        getDocs(query(collection(db, 'categories'), where('userId', '==', userId))).then((s) =>
          s.docs.map((d) => ({ id: d.id, ...d.data() }))
        ),
        fetchUserDocs('transactions', userId),
        fetchUserDocs('budgets', userId),
        fetchUserDocs('savings_goals', userId),
        fetchUserDocs('recurring_expenses', userId),
        fetchUserDocs('challenges', userId),
      ]);

    const userData = userSnap.data();
    const backupData = {
      version: '1.0',
      exportTimestamp: new Date().toISOString(),
      user: { id: userId, name: userData?.name, email: userData?.email },
      preferences: userData?.preferences || null,
      accounts,
      categories,
      transactions,
      budgets,
      savingsGoals,
      recurringExpenses,
      challenges,
    };

    const jsonString = JSON.stringify(backupData, null, 2);
    const filename = `smartspend_backup_${userId.substring(0, 8)}_${Date.now()}.json`;
    await addDoc(collection(db, 'backup_records'), {
      userId,
      filename,
      sizeBytes: new Blob([jsonString]).size,
      createdAt: new Date().toISOString(),
    });

    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  getBackupExportUrl: () => '#',

  restoreBackup: async (backup: any) => {
    try {
      const userId = getCurrentUserId();
      if (!backup || !backup.version || !Array.isArray(backup.accounts) || !Array.isArray(backup.transactions)) {
        throw createApiError(400, 'Invalid backup file format');
      }

      const cols = ['transactions', 'recurring_expenses', 'budgets', 'savings_goals', 'challenges', 'accounts'];
      for (const colName of cols) {
        const docs = await fetchUserDocs(colName, userId);
        await Promise.all(docs.map((d) => deleteDoc(doc(db, colName, d.id))));
      }

      const accMap = new Map<string, string>();
      for (const acc of backup.accounts) {
        const ref = await addDoc(collection(db, 'accounts'), {
          userId,
          name: acc.name,
          type: acc.type,
          balance: roundMoney(Number(acc.balance) || 0),
          isDefault: Boolean(acc.isDefault),
          color: acc.color || '#1f2125',
          createdAt: acc.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        accMap.set(acc.id, ref.id);
      }

      for (const t of backup.transactions) {
        const accountId = accMap.get(t.accountId) || accMap.values().next().value;
        if (accountId) {
          await addDoc(collection(db, 'transactions'), {
            userId,
            accountId,
            destinationAccountId: t.destinationAccountId ? accMap.get(t.destinationAccountId) || null : null,
            categoryId: t.categoryId || null,
            type: t.type,
            amount: roundMoney(Number(t.amount)),
            date: new Date(t.date).toISOString(),
            description: t.description,
            paymentMethod: t.paymentMethod || 'CASH',
            isNecessary: t.isNecessary !== undefined ? t.isNecessary : true,
            notes: t.notes || null,
            createdAt: t.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (Array.isArray(backup.savingsGoals)) {
        for (const g of backup.savingsGoals) {
          await addDoc(collection(db, 'savings_goals'), {
            userId,
            name: g.name,
            targetAmount: roundMoney(Number(g.targetAmount)),
            currentAmount: roundMoney(Number(g.currentAmount) || 0),
            targetDate: new Date(g.targetDate).toISOString(),
            category: g.category || null,
            status: g.status || 'ACTIVE',
            createdAt: new Date().toISOString(),
          });
        }
      }

      if (Array.isArray(backup.budgets)) {
        for (const b of backup.budgets) {
          await addDoc(collection(db, 'budgets'), {
            userId,
            categoryId: b.categoryId || null,
            period: b.period,
            amount: roundMoney(Number(b.amount)),
            startDate: new Date(b.startDate || Date.now()).toISOString(),
            createdAt: new Date().toISOString(),
          });
        }
      }

      return ok({ message: 'Data restored successfully from backup!' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  getBackupRecords: async () => {
    try {
      const userId = getCurrentUserId();
      const records = await fetchUserDocs('backup_records', userId);
      records.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return ok({ records: records.slice(0, 10) });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  // Notifications
  getNotifications: async () => {
    try {
      const userId = getCurrentUserId();
      const notifications = await fetchUserDocs('notifications', userId);
      notifications.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      return ok({ notifications: notifications.slice(0, 20), unreadCount });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  markNotificationRead: async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
      return ok({ message: 'Notification marked as read' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  markAllNotificationsRead: async () => {
    try {
      const userId = getCurrentUserId();
      const notifs = await fetchUserDocs('notifications', userId);
      await Promise.all(
        notifs.filter((n) => !n.isRead).map((n) => updateDoc(doc(db, 'notifications', n.id), { isRead: true }))
      );
      return ok({ message: 'All notifications marked as read' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },

  clearNotifications: async () => {
    try {
      const userId = getCurrentUserId();
      const notifs = await fetchUserDocs('notifications', userId);
      await Promise.all(notifs.map((n) => deleteDoc(doc(db, 'notifications', n.id))));
      return ok({ message: 'Notifications cleared' });
    } catch (err) {
      handleFirestoreError(err);
    }
  },
};

export default apiService;
