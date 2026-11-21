import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PREDEFINED_CATEGORIES = [
  // Expense Categories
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
  // Income Categories
  { name: 'Pocket Money', icon: 'Wallet', color: '#10b981', type: 'INCOME' },
  { name: 'Salary', icon: 'Briefcase', color: '#22c55e', type: 'INCOME' },
  { name: 'Freelance & Projects', icon: 'Laptop', color: '#0ea5e9', type: 'INCOME' },
  { name: 'Gifts & Rewards', icon: 'Gift', color: '#f59e0b', type: 'INCOME' },
];

async function main() {
  console.log('Seeding predefined categories...');

  for (const cat of PREDEFINED_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: { name: cat.name, userId: null },
    });
    if (!existing) {
      await prisma.category.create({
        data: {
          name: cat.name,
          icon: cat.icon,
          color: cat.color,
          type: cat.type,
          budgetLimit: cat.budgetLimit || null,
          userId: null,
        },
      });
    }
  }

  console.log('Seeding demo user and realistic test data...');
  const demoEmail = 'demo@smartspend.io';
  const existingUser = await prisma.user.findUnique({
    where: { email: demoEmail },
  });

  if (!existingUser) {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user = await prisma.user.create({
      data: {
        name: 'Alex Johnson',
        email: demoEmail,
        passwordHash,
      },
    });

    await prisma.userPreference.create({
      data: {
        userId: user.id,
        currency: 'INR',
        theme: 'dark',
        dailyReminder: true,
        budgetAlertThreshold: 0.85,
      },
    });

    // Create 3 Accounts: Cash, Bank, Savings
    const cashAcc = await prisma.account.create({
      data: {
        userId: user.id,
        name: 'Cash Wallet',
        type: 'CASH',
        balance: 3450,
        isDefault: true,
        color: '#10b981',
      },
    });

    const bankAcc = await prisma.account.create({
      data: {
        userId: user.id,
        name: 'HDFC Bank',
        type: 'BANK',
        balance: 24500,
        isDefault: false,
        color: '#3b82f6',
      },
    });

    const savingsAcc = await prisma.account.create({
      data: {
        userId: user.id,
        name: 'Emergency Savings',
        type: 'SAVINGS',
        balance: 15000,
        isDefault: false,
        color: '#8b5cf6',
      },
    });

    // Predefined category lookup
    const allCategories = await prisma.category.findMany({ where: { userId: null } });
    const catLookup = new Map(allCategories.map((c) => [c.name, c.id]));

    // Add Income
    const now = new Date();
    await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId: bankAcc.id,
        categoryId: catLookup.get('Pocket Money'),
        type: 'INCOME',
        amount: 15000,
        date: new Date(now.getFullYear(), now.getMonth(), 1, 10, 0, 0),
        description: 'Monthly Pocket Money from Parents',
        paymentMethod: 'UPI',
        isNecessary: true,
      },
    });

    await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId: bankAcc.id,
        categoryId: catLookup.get('Freelance & Projects'),
        type: 'INCOME',
        amount: 8000,
        date: new Date(now.getFullYear(), now.getMonth(), 5, 14, 0, 0),
        description: 'Web Design Freelance Project',
        paymentMethod: 'NET_BANKING',
        isNecessary: true,
      },
    });

    // Add Expenses
    const expenses = [
      {
        accountId: cashAcc.id,
        cat: 'Food',
        amount: 180,
        desc: 'Lunch with College Friends',
        method: 'CASH',
        daysAgo: 0,
        necessary: true,
      },
      {
        accountId: bankAcc.id,
        cat: 'Mobile Recharge',
        amount: 399,
        desc: 'Airtel Unlimited Monthly Plan',
        method: 'UPI',
        daysAgo: 1,
        necessary: true,
      },
      {
        accountId: bankAcc.id,
        cat: 'Shopping',
        amount: 1499,
        desc: 'Branded Hoodie from Myntra',
        method: 'UPI',
        daysAgo: 2,
        necessary: false,
      },
      {
        accountId: cashAcc.id,
        cat: 'Travel',
        amount: 250,
        desc: 'Metro Card Recharge',
        method: 'CASH',
        daysAgo: 3,
        necessary: true,
      },
      {
        accountId: bankAcc.id,
        cat: 'Entertainment',
        amount: 650,
        desc: 'Weekend Movie & Popcorn',
        method: 'CARD',
        daysAgo: 4,
        necessary: false,
      },
      {
        accountId: bankAcc.id,
        cat: 'Education',
        amount: 850,
        desc: 'Computer Science Textbooks',
        method: 'UPI',
        daysAgo: 5,
        necessary: true,
      },
      {
        accountId: bankAcc.id,
        cat: 'Subscriptions',
        amount: 299,
        desc: 'Spotify & Cloud Storage',
        method: 'UPI',
        daysAgo: 6,
        necessary: true,
      },
      {
        accountId: cashAcc.id,
        cat: 'Food',
        amount: 420,
        desc: 'Dinner Pizza Delivery',
        method: 'CASH',
        daysAgo: 7,
        necessary: false,
      },
    ];

    for (const exp of expenses) {
      const expDate = new Date();
      expDate.setDate(expDate.getDate() - exp.daysAgo);
      await prisma.transaction.create({
        data: {
          userId: user.id,
          accountId: exp.accountId,
          categoryId: catLookup.get(exp.cat),
          type: 'EXPENSE',
          amount: exp.amount,
          date: expDate,
          description: exp.desc,
          paymentMethod: exp.method,
          isNecessary: exp.necessary,
        },
      });
    }

    // Set Budgets
    await prisma.budget.create({
      data: {
        userId: user.id,
        period: 'MONTHLY',
        amount: 12000,
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
      },
    });

    await prisma.budget.create({
      data: {
        userId: user.id,
        categoryId: catLookup.get('Food'),
        period: 'MONTHLY',
        amount: 3500,
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
      },
    });

    await prisma.budget.create({
      data: {
        userId: user.id,
        categoryId: catLookup.get('Shopping'),
        period: 'MONTHLY',
        amount: 2000,
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
      },
    });

    // Create Savings Goals
    await prisma.savingsGoal.create({
      data: {
        userId: user.id,
        name: 'New Laptop Fund',
        targetAmount: 50000,
        currentAmount: 22000,
        targetDate: new Date(now.getFullYear() + 1, 3, 1),
        category: 'Technology',
        status: 'ACTIVE',
      },
    });

    await prisma.savingsGoal.create({
      data: {
        userId: user.id,
        name: 'Goa Trip with Friends',
        targetAmount: 15000,
        currentAmount: 9500,
        targetDate: new Date(now.getFullYear(), now.getMonth() + 2, 15),
        category: 'Travel',
        status: 'ACTIVE',
      },
    });

    // Recurring Expenses
    await prisma.recurringExpense.create({
      data: {
        userId: user.id,
        accountId: bankAcc.id,
        categoryId: catLookup.get('Subscriptions')!,
        name: 'Netflix Premium',
        amount: 649,
        frequency: 'MONTHLY',
        startDate: new Date(now.getFullYear(), now.getMonth(), 10),
        isActive: true,
      },
    });

    // No-Spend Challenge
    const challengeEnd = new Date();
    challengeEnd.setDate(challengeEnd.getDate() + 5);
    await prisma.challenge.create({
      data: {
        userId: user.id,
        type: 'SEVEN_DAYS',
        startDate: new Date(),
        endDate: challengeEnd,
        status: 'IN_PROGRESS',
        daysCompleted: 2,
      },
    });

    // Notifications
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Welcome to SmartSpend! 🎉',
        message: 'Your personal finance command center is ready. Start by logging your daily expenses or try voice entry.',
        type: 'SYSTEM',
        isRead: false,
      },
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
