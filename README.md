# SmartSpend — Smart Personal Finance & Expense Management System

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)](https://www.prisma.io/)

A modern, responsive full-stack personal finance management web application designed to help users track income, control expenses, manage multi-account balances, and unlock intelligent spending suggestions.

---

## 🌟 Key Features

1. **Dashboard Command Center**
   - Live Total Available Balance, Monthly Income, Today's Spend, Weekly Spend, and Monthly Spend.
   - Budget burn rate indicator with warning thresholds.
   - Interactive charts: Income vs Expenses (6-month bar chart), Daily velocity (7-day trend), Category distribution (Pie chart).
   - Customizable dashboard cards & widget toggles.

2. **Voice Expense Entry**
   - Natural speech parsing powered by Web Speech API & NLP pattern recognizer.
   - Example voice phrases:
     - *"I spent 150 rupees on food today"*
     - *"Received 5000 pocket money from dad yesterday"*
     - *"Paid 450 for petrol by cash"*
   - **Transaction Preview Modal**: User can inspect and edit the extracted amount, category, date, and payment method.
   - **Mandatory User Confirmation**: Never saves without explicit confirmation.
   - Full manual text entry fallback when microphone is unavailable.

3. **Multi-Account Balance Tracking**
   - Independent balances for Cash Wallet, Bank Accounts, and Savings Accounts.
   - **Atomic Inter-Account Transfers**: Transfers update balances without counting as income or expenses.
   - Transaction history per account.

4. **Income & Pocket Money Management**
   - Dedicated pocket money management with custom income sources (Salary, Freelance, Gifts).
   - Date, description, and target account tracking.

5. **Expense Management & Necessity Analysis**
   - Classification of every expense as **Necessary** or **Unnecessary (Discretionary)**.
   - Constructive, non-shaming spending feedback:
     > *"You spent ₹800 on shopping this week. Consider reviewing your shopping budget next week to boost your savings."*
   - Filter by date range, category, necessity, and account.

6. **Budget Management**
   - Daily, Weekly, and Monthly budgets.
   - Category-specific spending limits (Food, Shopping, Travel, etc.).
   - Warning notifications when 85% is reached or limits are exceeded.

7. **Savings Goals & Milestones**
   - Track targets, saved amounts, target dates, and progress bars.
   - Optional automatic account balance deduction when contributing to savings.
   - Confetti celebration upon 100% goal completion.

8. **AI Financial Assistant**
   - Spend pattern analysis, high-spending category alerts, and month-over-month comparisons (e.g. *"Expenses increased by 20% compared with last month"*).
   - Exact mathematical calculations executed on the backend with zero AI hallucinations.
   - Integrated conversational chat with automatic fallback when AI API keys are not supplied.

9. **Financial Calendar**
   - Interactive month calendar displaying daily income (green) and expense (rose) totals.
   - Day click drawer showing all individual transactions on that specific date.

10. **No-Spend Challenge**
    - 7-Day and 30-Day challenges.
    - Tracks streaks and automatically checks for zero unnecessary expenses during the challenge window.

11. **Reports, Export & Data Backup**
    - Instant PDF statement generation (`jspdf` + `jspdf-autotable`).
    - Excel workbook export (`xlsx`).
    - Complete JSON backup download and one-click data restore.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Tailwind CSS, Lucide Icons, Recharts, Canvas Confetti |
| **Backend** | Node.js, Express.js, TypeScript, Prisma ORM, Bcrypt.js, JSON Web Tokens (JWT), Zod |
| **Database** | SQLite (zero-config local runtime) / PostgreSQL (production-ready via Prisma) |
| **Monetary Arithmetic** | Exact 2-decimal rounded arithmetic to eliminate floating-point drift |

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js v18+ (tested on v20.18.0)
- npm v9+

### 1. Installation
Install dependencies across both client and server:
```bash
npm install --prefix server
npm install --prefix client
npm install -D concurrently
```

### 2. Database Setup & Seeding
Generate Prisma client, synchronize SQLite schema, and populate predefined categories & demo user:
```bash
cd server
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
cd ..
```

### 3. Run the Full Application
Start both the backend server (port 5000) and frontend client (port 5173):
```bash
npm run dev
```

Open your browser at `http://localhost:5173`.

---

## 👤 Demo Account Credentials

For quick evaluation, click **"One-Click Demo"** on the login page, or sign in with:
- **Email:** `demo@smartspend.io`
- **Password:** `Password123!`

---

## 🔒 Security & Privacy Architecture
- Passwords hashed with bcrypt (salt rounds: 10).
- Stateless JWT authentication with Bearer token authorization headers.
- User ownership guards on every SQL query (`where: { userId }`).
- Backups only contain the authenticated user's records.
- Helmet security headers and CORS origin controls.
