import { Request, Response } from 'express';
import prisma from '../prisma.js';
import { roundMoney, formatCurrency } from '../utils/financialCalculations.js';

export async function getNotifications(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  // Real-time check for budget warnings
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

  const budgets = await prisma.budget.findMany({
    where: { userId, period: 'MONTHLY' },
    include: { category: true },
  });

  for (const b of budgets) {
    const spentAgg = await prisma.transaction.aggregate({
      where: {
        userId,
        type: 'EXPENSE',
        date: { gte: startOfMonth },
        ...(b.categoryId ? { categoryId: b.categoryId } : {}),
      },
      _sum: { amount: true },
    });

    const spent = roundMoney(spentAgg._sum.amount || 0);
    const catName = b.category ? b.category.name : 'Overall';
    const percent = roundMoney((spent / b.amount) * 100);

    if (spent > b.amount) {
      // Check if notification already logged today
      const existing = await prisma.notification.findFirst({
        where: {
          userId,
          title: `Budget Exceeded: ${catName}`,
          createdAt: { gte: new Date(now.setHours(0, 0, 0, 0)) },
        },
      });

      if (!existing) {
        await prisma.notification.create({
          data: {
            userId,
            title: `Budget Exceeded: ${catName}`,
            message: `You have exceeded your ${catName} budget of ${formatCurrency(b.amount)} by ${formatCurrency(spent - b.amount)} (${percent}%).`,
            type: 'BUDGET_WARNING',
          },
        });
      }
    }
  }

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  const unreadCount = await prisma.notification.count({
    where: { userId, isRead: false },
  });

  res.json({ success: true, notifications, unreadCount });
}

export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  await prisma.notification.updateMany({
    where: { id, userId },
    data: { isRead: true },
  });

  res.json({ success: true, message: 'Notification marked as read' });
}

export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  res.json({ success: true, message: 'All notifications marked as read' });
}

export async function clearNotifications(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  await prisma.notification.deleteMany({
    where: { userId },
  });

  res.json({ success: true, message: 'Notifications cleared' });
}
