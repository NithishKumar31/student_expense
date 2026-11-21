import prisma from '../prisma.js';
import { parseVoiceInput } from '../utils/nlpVoiceParser.js';
import { roundMoney, formatCurrency } from '../utils/financialCalculations.js';

async function runTests() {
  console.log('--- Running SmartSpend Integration & Financial Accuracy Tests ---');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      failed++;
    }
  }

  // 1. Financial Rounding Tests
  assert(roundMoney(100.456) === 100.46, 'Monetary rounding to 2 decimal places');
  assert(roundMoney(0.1 + 0.2) === 0.3, 'Floating point drift elimination (0.1 + 0.2 = 0.3)');
  assert(formatCurrency(1500, 'INR').includes('1,500'), 'INR formatting');

  // 2. Voice Parser Tests
  const voice1 = parseVoiceInput('I spent 150 rupees on food today');
  assert(voice1.amount === 150, 'Voice parser extracted amount 150');
  assert(voice1.categorySuggestion === 'Food', 'Voice parser identified Food category');
  assert(voice1.type === 'EXPENSE', 'Voice parser identified EXPENSE type');

  const voice2 = parseVoiceInput('Received 5000 pocket money from dad');
  assert(voice2.amount === 5000, 'Voice parser extracted 5000');
  assert(voice2.type === 'INCOME', 'Voice parser identified INCOME type');
  assert(voice2.categorySuggestion === 'Pocket Money', 'Voice parser identified Pocket Money');

  const voice3 = parseVoiceInput('Paid 450 for petrol by cash');
  assert(voice3.amount === 450, 'Voice parser extracted 450 petrol');
  assert(voice3.categorySuggestion === 'Travel', 'Voice parser identified Travel');
  assert(voice3.paymentMethod === 'CASH', 'Voice parser identified CASH');

  // 3. Database Check
  const categoriesCount = await prisma.category.count();
  assert(categoriesCount >= 10, `Database has ${categoriesCount} seeded categories (expected >= 10)`);

  const demoUser = await prisma.user.findUnique({
    where: { email: 'demo@smartspend.io' },
    include: { accounts: true, transactions: true },
  });
  assert(!!demoUser, 'Demo user exists in database');
  assert(demoUser!.accounts.length >= 3, `Demo user has ${demoUser?.accounts.length} accounts`);
  assert(demoUser!.transactions.length >= 8, `Demo user has ${demoUser?.transactions.length} transactions`);

  // 4. Multi-Account Accounting Rules Verification
  // Rule: Transfers between accounts must not change total user balance
  const initialTotalBalance = demoUser!.accounts.reduce((s, a) => s + a.balance, 0);
  const cashAcc = demoUser!.accounts.find((a) => a.type === 'CASH')!;
  const bankAcc = demoUser!.accounts.find((a) => a.type === 'BANK')!;

  const transferAmount = 500;
  await prisma.$transaction(async (tx) => {
    await tx.account.update({
      where: { id: bankAcc.id },
      data: { balance: roundMoney(bankAcc.balance - transferAmount) },
    });
    await tx.account.update({
      where: { id: cashAcc.id },
      data: { balance: roundMoney(cashAcc.balance + transferAmount) },
    });
    await tx.transaction.create({
      data: {
        userId: demoUser!.id,
        accountId: bankAcc.id,
        destinationAccountId: cashAcc.id,
        type: 'TRANSFER',
        amount: transferAmount,
        description: 'Test Account Transfer',
        paymentMethod: 'TRANSFER',
        isNecessary: true,
      },
    });
  });

  const refreshedAccounts = await prisma.account.findMany({ where: { userId: demoUser!.id } });
  const postTransferTotalBalance = refreshedAccounts.reduce((s, a) => s + a.balance, 0);
  assert(
    roundMoney(initialTotalBalance) === roundMoney(postTransferTotalBalance),
    'Transfer between accounts preserved total balance exactly without leakage'
  );

  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  await prisma.$disconnect();

  if (failed > 0) process.exit(1);
}

runTests().catch((e) => {
  console.error(e);
  process.exit(1);
});
