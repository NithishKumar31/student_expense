import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';

export const startChallengeSchema = z.object({
  type: z.enum(['SEVEN_DAYS', 'THIRTY_DAYS']),
});

export async function getChallenges(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const challenges = await prisma.challenge.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();

  // Evaluate active challenge live status
  const evaluated = await Promise.all(
    challenges.map(async (c) => {
      const targetDays = c.type === 'SEVEN_DAYS' ? 7 : 30;
      const start = new Date(c.startDate);
      const diffTime = Math.max(0, now.getTime() - start.getTime());
      const elapsedDays = Math.min(targetDays, Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1);

      // Check if any unnecessary expense occurred since challenge start
      const unnecessaryTxCount = await prisma.transaction.count({
        where: {
          userId,
          type: 'EXPENSE',
          isNecessary: false,
          date: { gte: start, lte: c.endDate },
        },
      });

      let status = c.status;
      if (c.status === 'IN_PROGRESS') {
        if (unnecessaryTxCount > 0) {
          status = 'FAILED';
          await prisma.challenge.update({ where: { id: c.id }, data: { status: 'FAILED' } });
        } else if (now >= new Date(c.endDate)) {
          status = 'COMPLETED';
          await prisma.challenge.update({
            where: { id: c.id },
            data: { status: 'COMPLETED', daysCompleted: targetDays },
          });
        }
      }

      return {
        ...c,
        targetDays,
        daysCompleted: status === 'COMPLETED' ? targetDays : elapsedDays,
        progressPercent: Math.min(100, Math.round((elapsedDays / targetDays) * 100)),
        unnecessarySpendsDuringChallenge: unnecessaryTxCount,
        status,
      };
    })
  );

  const activeChallenge = evaluated.find((c) => c.status === 'IN_PROGRESS') || null;

  res.json({
    success: true,
    activeChallenge,
    history: evaluated,
  });
}

export async function startChallenge(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { type } = req.body;

  // Check if an active challenge already exists
  const existingActive = await prisma.challenge.findFirst({
    where: { userId, status: 'IN_PROGRESS' },
  });

  if (existingActive) {
    res.status(400).json({
      success: false,
      message: 'You already have an ongoing challenge. Complete or cancel it first.',
    });
    return;
  }

  const startDate = new Date();
  const endDate = new Date(startDate);
  const daysToAdd = type === 'SEVEN_DAYS' ? 7 : 30;
  endDate.setDate(endDate.getDate() + daysToAdd);

  const challenge = await prisma.challenge.create({
    data: {
      userId,
      type,
      startDate,
      endDate,
      status: 'IN_PROGRESS',
      daysCompleted: 1,
    },
  });

  res.status(201).json({
    success: true,
    message: `${type === 'SEVEN_DAYS' ? '7-Day' : '30-Day'} No-Spend Challenge started! Keep zero unnecessary expenses to win.`,
    challenge,
  });
}

export async function cancelChallenge(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const existing = await prisma.challenge.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Challenge not found' });
    return;
  }

  await prisma.challenge.delete({ where: { id } });

  res.json({ success: true, message: 'Challenge cancelled' });
}
