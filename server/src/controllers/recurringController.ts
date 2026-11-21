import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export const createRecurringSchema = z.object({
  accountId: z.string().min(1, 'Account is required'),
  categoryId: z.string().min(1, 'Category is required'),
  name: z.string().min(1, 'Name is required'),
  amount: z.number().positive('Amount must be greater than zero'),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
  startDate: z.string(),
  endDate: z.string().optional().nullable(),
});

export const updateRecurringSchema = z.object({
  accountId: z.string().optional(),
  categoryId: z.string().optional(),
  name: z.string().optional(),
  amount: z.number().positive().optional(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']).optional(),
  endDate: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

function calculateNextDueDate(startDate: Date, frequency: string, lastProcessed?: Date | null): Date {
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

export async function getRecurringExpenses(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const recurring = await prisma.recurringExpense.findMany({
    where: { userId },
    include: { account: true, category: true },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();
  const withNextDue = recurring.map((item) => {
    const nextDue = calculateNextDueDate(item.startDate, item.frequency, item.lastProcessed);
    const isDue = item.isActive && nextDue <= now;

    return {
      ...item,
      nextDueDate: nextDue.toISOString(),
      isDue,
    };
  });

  res.json({ success: true, recurringExpenses: withNextDue });
}

export async function createRecurringExpense(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { accountId, categoryId, name, amount, frequency, startDate, endDate } = req.body;

  const item = await prisma.recurringExpense.create({
    data: {
      userId,
      accountId,
      categoryId,
      name,
      amount: roundMoney(amount),
      frequency,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      isActive: true,
    },
    include: { account: true, category: true },
  });

  res.status(201).json({ success: true, message: 'Recurring expense scheduled', recurringExpense: item });
}

export async function updateRecurringExpense(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const data = req.body;

  const existing = await prisma.recurringExpense.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Recurring expense not found' });
    return;
  }

  const updated = await prisma.recurringExpense.update({
    where: { id },
    data: {
      ...(data.accountId ? { accountId: data.accountId } : {}),
      ...(data.categoryId ? { categoryId: data.categoryId } : {}),
      ...(data.name ? { name: data.name } : {}),
      ...(data.amount ? { amount: roundMoney(data.amount) } : {}),
      ...(data.frequency ? { frequency: data.frequency } : {}),
      ...(data.endDate !== undefined ? { endDate: data.endDate ? new Date(data.endDate) : null } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: { account: true, category: true },
  });

  res.json({ success: true, message: 'Recurring expense updated', recurringExpense: updated });
}

export async function deleteRecurringExpense(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const existing = await prisma.recurringExpense.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Recurring expense not found' });
    return;
  }

  await prisma.recurringExpense.delete({ where: { id } });

  res.json({ success: true, message: 'Recurring expense deleted successfully' });
}

export async function processDueRecurring(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  try {
    const transaction = await prisma.$transaction(async (tx) => {
      const item = await tx.recurringExpense.findFirst({
        where: { id, userId, isActive: true },
        include: { account: true },
      });

      if (!item) throw new Error('Active recurring expense not found');

      const now = new Date();
      if (item.account.balance < item.amount) {
        throw new Error(`Insufficient balance in ${item.account.name} to process ${item.name}`);
      }

      // Deduct account balance
      await tx.account.update({
        where: { id: item.accountId },
        data: { balance: roundMoney(item.account.balance - item.amount) },
      });

      // Record transaction
      const newTx = await tx.transaction.create({
        data: {
          userId,
          accountId: item.accountId,
          categoryId: item.categoryId,
          type: 'EXPENSE',
          amount: item.amount,
          date: now,
          description: `Recurring: ${item.name}`,
          paymentMethod: 'AUTO_DEBIT',
          isNecessary: true,
        },
      });

      // Update recurring expense lastProcessed
      await tx.recurringExpense.update({
        where: { id },
        data: { lastProcessed: now },
      });

      return newTx;
    });

    res.json({ success: true, message: 'Recurring payment processed successfully', transaction });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Failed to process recurring expense' });
  }
}
