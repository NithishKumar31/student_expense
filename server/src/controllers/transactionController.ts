import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { roundMoney, formatCurrency } from '../utils/financialCalculations.js';
import { parseVoiceInput } from '../utils/nlpVoiceParser.js';

export const createTransactionSchema = z.object({
  accountId: z.string().min(1, 'Account is required'),
  categoryId: z.string().optional().nullable(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
  amount: z.number().positive('Amount must be greater than zero'),
  date: z.string().optional(),
  description: z.string().min(1, 'Description is required'),
  paymentMethod: z.string().default('CASH'),
  isNecessary: z.boolean().default(true),
  notes: z.string().optional().nullable(),
  destinationAccountId: z.string().optional().nullable(),
});

export const updateTransactionSchema = z.object({
  accountId: z.string().optional(),
  categoryId: z.string().optional().nullable(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']).optional(),
  amount: z.number().positive().optional(),
  date: z.string().optional(),
  description: z.string().optional(),
  paymentMethod: z.string().optional(),
  isNecessary: z.boolean().optional(),
  notes: z.string().optional().nullable(),
});

export const voiceParseSchema = z.object({
  text: z.string().min(1, 'Speech text is required'),
});

export async function parseVoice(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { text } = req.body;

  const parsed = parseVoiceInput(text);

  // Match category suggestion with database categories
  const categories = await prisma.category.findMany({
    where: {
      OR: [{ userId: null }, { userId }],
    },
  });

  const matchedCat = categories.find(
    (c) => c.name.toLowerCase() === parsed.categorySuggestion.toLowerCase()
  ) || categories.find((c) => c.name === 'Others') || categories[0];

  // Find user's default account
  const defaultAccount = await prisma.account.findFirst({
    where: { userId, isDefault: true },
  }) || await prisma.account.findFirst({
    where: { userId },
  });

  res.json({
    success: true,
    preview: {
      ...parsed,
      categoryId: matchedCat?.id || null,
      categoryName: matchedCat?.name || parsed.categorySuggestion,
      accountId: defaultAccount?.id || null,
      accountName: defaultAccount?.name || 'Default Account',
    },
  });
}

export async function getTransactions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const {
    type,
    categoryId,
    accountId,
    startDate,
    endDate,
    isNecessary,
    paymentMethod,
    search,
    limit,
    offset,
  } = req.query;

  const where: any = { userId };

  if (type) where.type = type;
  if (categoryId) where.categoryId = categoryId;
  if (accountId) where.accountId = accountId;
  if (paymentMethod) where.paymentMethod = paymentMethod;
  if (isNecessary !== undefined && isNecessary !== '') {
    where.isNecessary = isNecessary === 'true';
  }

  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate as string);
    if (endDate) {
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);
      where.date.lte = end;
    }
  }

  if (search) {
    where.OR = [
      { description: { contains: String(search) } },
      { notes: { contains: String(search) } },
    ];
  }

  const take = limit ? parseInt(limit as string, 10) : 50;
  const skip = offset ? parseInt(offset as string, 10) : 0;

  const [transactions, totalCount] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { date: 'desc' },
      take,
      skip,
      include: {
        category: true,
        account: true,
        destinationAccount: true,
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  res.json({
    success: true,
    transactions,
    totalCount,
    limit: take,
    offset: skip,
  });
}

export async function createTransaction(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const {
    accountId,
    categoryId,
    type,
    amount,
    date,
    description,
    paymentMethod,
    isNecessary,
    notes,
    destinationAccountId,
  } = req.body;

  const roundedAmount = roundMoney(amount);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const account = await tx.account.findFirst({
        where: { id: accountId, userId },
      });

      if (!account) {
        throw new Error('Selected account not found');
      }

      // Update account balance based on transaction type
      if (type === 'EXPENSE') {
        await tx.account.update({
          where: { id: accountId },
          data: { balance: roundMoney(account.balance - roundedAmount) },
        });
      } else if (type === 'INCOME') {
        await tx.account.update({
          where: { id: accountId },
          data: { balance: roundMoney(account.balance + roundedAmount) },
        });
      } else if (type === 'TRANSFER' && destinationAccountId) {
        const dest = await tx.account.findFirst({
          where: { id: destinationAccountId, userId },
        });
        if (!dest) throw new Error('Destination account not found');

        await tx.account.update({
          where: { id: accountId },
          data: { balance: roundMoney(account.balance - roundedAmount) },
        });
        await tx.account.update({
          where: { id: destinationAccountId },
          data: { balance: roundMoney(dest.balance + roundedAmount) },
        });
      }

      const txRecord = await tx.transaction.create({
        data: {
          userId,
          accountId,
          categoryId: categoryId || null,
          destinationAccountId: destinationAccountId || null,
          type,
          amount: roundedAmount,
          date: date ? new Date(date) : new Date(),
          description,
          paymentMethod: paymentMethod || 'CASH',
          isNecessary: isNecessary !== undefined ? isNecessary : true,
          notes: notes || null,
        },
        include: {
          category: true,
          account: true,
        },
      });

      return txRecord;
    });

    // Generate constructive suggestion for unnecessary expenses
    let smartSuggestion: string | null = null;
    if (type === 'EXPENSE' && !isNecessary) {
      // Calculate this week's unnecessary expense total
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      const recentUnnecessary = await prisma.transaction.aggregate({
        where: {
          userId,
          type: 'EXPENSE',
          isNecessary: false,
          date: { gte: oneWeekAgo },
        },
        _sum: { amount: true },
      });

      const weeklyTotal = recentUnnecessary._sum.amount || roundedAmount;
      const catName = result.category?.name || 'miscellaneous';
      smartSuggestion = `You spent ${formatCurrency(weeklyTotal)} on non-essential purchases this week (including ${result.description}). Consider reviewing your ${catName} budget next week to boost your savings.`;
    }

    res.status(201).json({
      success: true,
      message: `${type === 'INCOME' ? 'Income' : 'Expense'} recorded successfully`,
      transaction: result,
      smartSuggestion,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Transaction recording failed' });
  }
}

export async function updateTransaction(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const data = req.body;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId },
      });

      if (!existing) throw new Error('Transaction not found');

      const oldAccount = await tx.account.findUnique({ where: { id: existing.accountId } });
      if (!oldAccount) throw new Error('Original account not found');

      // 1. Revert previous transaction's effect on account balance
      if (existing.type === 'EXPENSE') {
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: roundMoney(oldAccount.balance + existing.amount) },
        });
      } else if (existing.type === 'INCOME') {
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: roundMoney(oldAccount.balance - existing.amount) },
        });
      }

      // 2. Target account and target amount
      const targetAccountId = data.accountId || existing.accountId;
      const targetAmount = data.amount !== undefined ? roundMoney(data.amount) : existing.amount;
      const targetType = data.type || existing.type;

      // Reload target account to get fresh reverted balance
      const freshTargetAccount = await tx.account.findUnique({ where: { id: targetAccountId } });
      if (!freshTargetAccount) throw new Error('Target account not found');

      // 3. Apply new effect
      if (targetType === 'EXPENSE') {
        await tx.account.update({
          where: { id: targetAccountId },
          data: { balance: roundMoney(freshTargetAccount.balance - targetAmount) },
        });
      } else if (targetType === 'INCOME') {
        await tx.account.update({
          where: { id: targetAccountId },
          data: { balance: roundMoney(freshTargetAccount.balance + targetAmount) },
        });
      }

      // 4. Update the transaction record
      const updatedTx = await tx.transaction.update({
        where: { id },
        data: {
          accountId: targetAccountId,
          categoryId: data.categoryId !== undefined ? data.categoryId : existing.categoryId,
          type: targetType,
          amount: targetAmount,
          date: data.date ? new Date(data.date) : existing.date,
          description: data.description !== undefined ? data.description : existing.description,
          paymentMethod: data.paymentMethod !== undefined ? data.paymentMethod : existing.paymentMethod,
          isNecessary: data.isNecessary !== undefined ? data.isNecessary : existing.isNecessary,
          notes: data.notes !== undefined ? data.notes : existing.notes,
        },
        include: {
          category: true,
          account: true,
        },
      });

      return updatedTx;
    });

    res.json({ success: true, message: 'Transaction updated successfully', transaction: updated });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Failed to update transaction' });
  }
}

export async function deleteTransaction(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId },
      });

      if (!existing) throw new Error('Transaction not found');

      const account = await tx.account.findUnique({ where: { id: existing.accountId } });
      if (account) {
        if (existing.type === 'EXPENSE') {
          // Revert: add back
          await tx.account.update({
            where: { id: account.id },
            data: { balance: roundMoney(account.balance + existing.amount) },
          });
        } else if (existing.type === 'INCOME') {
          // Revert: subtract
          await tx.account.update({
            where: { id: account.id },
            data: { balance: roundMoney(account.balance - existing.amount) },
          });
        } else if (existing.type === 'TRANSFER') {
          // Revert transfer (both account-to-account transfers and savings goal contributions)
          await tx.account.update({
            where: { id: account.id },
            data: { balance: roundMoney(account.balance + existing.amount) },
          });
          if (existing.destinationAccountId) {
            const dest = await tx.account.findUnique({ where: { id: existing.destinationAccountId } });
            if (dest) {
              await tx.account.update({
                where: { id: dest.id },
                data: { balance: roundMoney(dest.balance - existing.amount) },
              });
            }
          }
        }
      }

      await tx.transaction.delete({ where: { id } });
    });

    res.json({ success: true, message: 'Transaction deleted and balance restored successfully' });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Failed to delete transaction' });
  }
}
