import { Request, Response } from 'express';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export async function createBackup(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const [
    user,
    preferences,
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    recurringExpenses,
    challenges,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.account.findMany({ where: { userId } }),
    prisma.category.findMany({ where: { userId } }), // Custom categories
    prisma.transaction.findMany({ where: { userId } }),
    prisma.budget.findMany({ where: { userId } }),
    prisma.savingsGoal.findMany({ where: { userId } }),
    prisma.recurringExpense.findMany({ where: { userId } }),
    prisma.challenge.findMany({ where: { userId } }),
  ]);

  const backupData = {
    version: '1.0',
    exportTimestamp: new Date().toISOString(),
    user,
    preferences,
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    recurringExpenses,
    challenges,
  };

  const jsonString = JSON.stringify(backupData, null, 2);
  const sizeBytes = Buffer.byteLength(jsonString, 'utf8');
  const filename = `smartspend_backup_${userId.substring(0, 8)}_${Date.now()}.json`;

  await prisma.backupRecord.create({
    data: {
      userId,
      filename,
      sizeBytes,
    },
  });

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
  res.send(jsonString);
}

export async function restoreBackup(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const backup = req.body;

  if (!backup || !backup.version || !Array.isArray(backup.accounts) || !Array.isArray(backup.transactions)) {
    res.status(400).json({ success: false, message: 'Invalid backup file format' });
    return;
  }

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Clear existing user records
      await tx.transaction.deleteMany({ where: { userId } });
      await tx.recurringExpense.deleteMany({ where: { userId } });
      await tx.budget.deleteMany({ where: { userId } });
      await tx.savingsGoal.deleteMany({ where: { userId } });
      await tx.challenge.deleteMany({ where: { userId } });
      await tx.account.deleteMany({ where: { userId } });
      await tx.category.deleteMany({ where: { userId } });

      // 2. Map old IDs to newly created IDs to preserve relational consistency
      const accountIdMap = new Map<string, string>();
      for (const acc of backup.accounts) {
        const created = await tx.account.create({
          data: {
            userId,
            name: acc.name,
            type: acc.type,
            balance: roundMoney(acc.balance),
            isDefault: acc.isDefault || false,
            color: acc.color || '#10b981',
          },
        });
        accountIdMap.set(acc.id, created.id);
      }

      // Map custom categories
      const categoryIdMap = new Map<string, string>();
      if (Array.isArray(backup.categories)) {
        for (const cat of backup.categories) {
          const created = await tx.category.create({
            data: {
              userId,
              name: cat.name,
              icon: cat.icon,
              color: cat.color,
              type: cat.type || 'EXPENSE',
              budgetLimit: cat.budgetLimit ? roundMoney(cat.budgetLimit) : null,
            },
          });
          categoryIdMap.set(cat.id, created.id);
        }
      }

      // 3. Restore Transactions
      for (const t of backup.transactions) {
        const targetAccountId = accountIdMap.get(t.accountId) || accountIdMap.values().next().value;
        const targetDestAccountId = t.destinationAccountId ? accountIdMap.get(t.destinationAccountId) || null : null;
        const targetCatId = t.categoryId ? (categoryIdMap.get(t.categoryId) || t.categoryId) : null;

        if (targetAccountId) {
          await tx.transaction.create({
            data: {
              userId,
              accountId: targetAccountId,
              destinationAccountId: targetDestAccountId,
              categoryId: targetCatId,
              type: t.type,
              amount: roundMoney(t.amount),
              date: new Date(t.date),
              description: t.description,
              paymentMethod: t.paymentMethod || 'CASH',
              isNecessary: t.isNecessary !== undefined ? t.isNecessary : true,
              notes: t.notes || null,
            },
          });
        }
      }

      // 4. Restore Savings Goals
      if (Array.isArray(backup.savingsGoals)) {
        for (const g of backup.savingsGoals) {
          await tx.savingsGoal.create({
            data: {
              userId,
              name: g.name,
              targetAmount: roundMoney(g.targetAmount),
              currentAmount: roundMoney(g.currentAmount || 0),
              targetDate: new Date(g.targetDate),
              category: g.category || null,
              status: g.status || 'ACTIVE',
            },
          });
        }
      }

      // 5. Restore Budgets
      if (Array.isArray(backup.budgets)) {
        for (const b of backup.budgets) {
          const catId = b.categoryId ? (categoryIdMap.get(b.categoryId) || b.categoryId) : null;
          await tx.budget.create({
            data: {
              userId,
              categoryId: catId,
              period: b.period,
              amount: roundMoney(b.amount),
              startDate: new Date(b.startDate || Date.now()),
            },
          });
        }
      }
    });

    res.json({ success: true, message: 'Data restored successfully from backup!' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Failed to restore backup' });
  }
}

export async function getBackupRecords(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const records = await prisma.backupRecord.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  res.json({ success: true, records });
}
