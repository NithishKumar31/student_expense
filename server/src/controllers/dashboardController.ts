import { Request, Response } from 'express';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export async function getDashboardData(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const now = new Date();
  
  // Start of today
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  
  // Start of this week (Monday)
  const dayOfWeek = now.getDay();
  const diffToMonday = (dayOfWeek + 6) % 7;
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0);
  
  // Start of this month
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  
  // Start of last month
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  // 1. Fetch Accounts
  const accounts = await prisma.account.findMany({
    where: { userId },
  });

  const totalBalance = roundMoney(accounts.reduce((sum, a) => sum + a.balance, 0));
  const savingsBalance = roundMoney(
    accounts.filter((a) => a.type === 'SAVINGS').reduce((sum, a) => sum + a.balance, 0)
  );

  // 2. Fetch Aggregates
  const [
    todayExpensesAgg,
    weekExpensesAgg,
    monthExpensesAgg,
    lastMonthExpensesAgg,
    monthIncomeAgg,
    totalIncomeAgg,
    monthUnnecessaryAgg,
  ] = await Promise.all([
    // Today's Expenses
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: startOfToday } },
      _sum: { amount: true },
    }),
    // Weekly Expenses
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: startOfWeek } },
      _sum: { amount: true },
    }),
    // Monthly Expenses
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    // Last Month Expenses
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: startOfLastMonth, lte: endOfLastMonth } },
      _sum: { amount: true },
    }),
    // Monthly Income
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    // Total Income
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME' },
      _sum: { amount: true },
    }),
    // Monthly Unnecessary Expenses
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', isNecessary: false, date: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
  ]);

  const todayExpenses = roundMoney(todayExpensesAgg._sum.amount || 0);
  const weeklyExpenses = roundMoney(weekExpensesAgg._sum.amount || 0);
  const monthlyExpenses = roundMoney(monthExpensesAgg._sum.amount || 0);
  const lastMonthExpenses = roundMoney(lastMonthExpensesAgg._sum.amount || 0);
  const monthlyIncome = roundMoney(monthIncomeAgg._sum.amount || 0);
  const totalIncome = roundMoney(totalIncomeAgg._sum.amount || 0);
  const monthlyUnnecessary = roundMoney(monthUnnecessaryAgg._sum.amount || 0);
  const monthlyNecessary = roundMoney(monthlyExpenses - monthlyUnnecessary);

  // 3. Budgets
  const monthlyBudgets = await prisma.budget.findMany({
    where: { userId, period: 'MONTHLY' },
    include: { category: true },
  });

  const totalMonthlyBudgetLimit = roundMoney(
    monthlyBudgets.reduce((sum, b) => sum + b.amount, 0)
  );

  const remainingBudget = totalMonthlyBudgetLimit > 0
    ? roundMoney(Math.max(0, totalMonthlyBudgetLimit - monthlyExpenses))
    : 0;

  const budgetUtilization = totalMonthlyBudgetLimit > 0
    ? roundMoney((monthlyExpenses / totalMonthlyBudgetLimit) * 100)
    : 0;

  // 4. Category-wise Spending this month
  const categoryExpenses = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: startOfMonth } },
    _sum: { amount: true },
    orderBy: { _sum: { amount: 'desc' } },
  });

  const allCategories = await prisma.category.findMany({
    where: { OR: [{ userId: null }, { userId }] },
  });

  const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

  const categoryBreakdown = categoryExpenses.map((ce) => {
    const cat = ce.categoryId ? categoryMap.get(ce.categoryId) : null;
    const amount = roundMoney(ce._sum.amount || 0);
    return {
      categoryId: ce.categoryId || 'uncategorized',
      name: cat ? cat.name : 'Uncategorized',
      icon: cat ? cat.icon : 'HelpCircle',
      color: cat ? cat.color : '#94a3b8',
      amount,
      percentage: monthlyExpenses > 0 ? roundMoney((amount / monthlyExpenses) * 100) : 0,
    };
  });

  const highestSpendingCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0] : null;

  // 5. Recent 8 Transactions
  const recentTransactions = await prisma.transaction.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    take: 8,
    include: {
      category: true,
      account: true,
      destinationAccount: true,
    },
  });

  // 6. Savings Goals
  const savingsGoals = await prisma.savingsGoal.findMany({
    where: { userId, status: 'ACTIVE' },
    orderBy: { targetDate: 'asc' },
    take: 4,
  });

  // 7. Daily Spending Trend (Last 7 Days)
  const dailySpending: { date: string; day: string; expense: number; income: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
    const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

    const [dayExp, dayInc] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: 'EXPENSE', date: { gte: dayStart, lte: dayEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId, type: 'INCOME', date: { gte: dayStart, lte: dayEnd } },
        _sum: { amount: true },
      }),
    ]);

    dailySpending.push({
      date: dayStart.toISOString().split('T')[0],
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      expense: roundMoney(dayExp._sum.amount || 0),
      income: roundMoney(dayInc._sum.amount || 0),
    });
  }

  // 8. Monthly Trend (Last 6 Months)
  const monthlyTrend: { month: string; income: number; expense: number; savings: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0);
    const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);

    const [mExp, mInc] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: 'EXPENSE', date: { gte: mStart, lte: mEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId, type: 'INCOME', date: { gte: mStart, lte: mEnd } },
        _sum: { amount: true },
      }),
    ]);

    const exp = roundMoney(mExp._sum.amount || 0);
    const inc = roundMoney(mInc._sum.amount || 0);

    monthlyTrend.push({
      month: mStart.toLocaleDateString('en-US', { month: 'short' }),
      income: inc,
      expense: exp,
      savings: roundMoney(Math.max(0, inc - exp)),
    });
  }

  res.json({
    success: true,
    data: {
      metrics: {
        totalBalance,
        totalIncome,
        monthlyIncome,
        todayExpenses,
        weeklyExpenses,
        monthlyExpenses,
        lastMonthExpenses,
        totalSavings: savingsBalance,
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
      savingsGoals,
    },
  });
}
