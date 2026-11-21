export interface User {
  id: string;
  name: string;
  email: string;
  preferences?: UserPreference;
  accounts?: Account[];
}

export interface UserPreference {
  id: string;
  userId: string;
  currency: string;
  theme: string;
  dailyReminder: boolean;
  budgetAlertThreshold: number;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: 'CASH' | 'BANK' | 'SAVINGS' | 'WALLET' | 'OTHER';
  balance: number;
  isDefault: boolean;
  color: string;
  createdAt: string;
  _count?: {
    transactions: number;
  };
}

export interface Category {
  id: string;
  userId: string | null;
  name: string;
  icon: string;
  color: string;
  type: 'EXPENSE' | 'INCOME';
  budgetLimit: number | null;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  account?: Account;
  destinationAccountId?: string | null;
  destinationAccount?: Account | null;
  categoryId?: string | null;
  category?: Category | null;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  amount: number;
  date: string;
  description: string;
  paymentMethod: string;
  isNecessary: boolean;
  notes?: string | null;
  createdAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId?: string | null;
  category?: Category | null;
  period: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  amount: number;
  spent: number;
  remaining: number;
  percentage: number;
  isExceeded: boolean;
  isWarning: boolean;
  startDate: string;
  endDate?: string | null;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  percentage: number;
  remaining: number;
  targetDate: string;
  category?: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED';
  isCompleted: boolean;
}

export interface RecurringExpense {
  id: string;
  userId: string;
  accountId: string;
  account?: Account;
  categoryId: string;
  category?: Category;
  name: string;
  amount: number;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  startDate: string;
  endDate?: string | null;
  lastProcessed?: string | null;
  nextDueDate: string;
  isActive: boolean;
  isDue: boolean;
}

export interface Challenge {
  id: string;
  userId: string;
  type: 'SEVEN_DAYS' | 'THIRTY_DAYS';
  targetDays: number;
  daysCompleted: number;
  progressPercent: number;
  startDate: string;
  endDate: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  unnecessarySpendsDuringChallenge: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'BUDGET_WARNING' | 'RECURRING_REMINDER' | 'DAILY_REMINDER' | 'SYSTEM' | 'TIP';
  isRead: boolean;
  createdAt: string;
}
