export interface VoiceParseResult {
  rawText: string;
  amount: number | null;
  type: 'EXPENSE' | 'INCOME';
  categorySuggestion: string;
  description: string;
  date: string; // ISO date
  paymentMethod: string;
  isNecessary: boolean;
  confidence: number;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Food: ['food', 'lunch', 'dinner', 'breakfast', 'tea', 'coffee', 'snacks', 'restaurant', 'cafe', 'swiggy', 'zomato', 'groceries', 'burger', 'pizza', 'biryani', 'meal', 'eating'],
  Travel: ['travel', 'petrol', 'diesel', 'fuel', 'cab', 'uber', 'ola', 'auto', 'metro', 'train', 'bus', 'flight', 'ticket', 'parking', 'toll'],
  Shopping: ['shopping', 'clothes', 'dress', 'shoes', 'amazon', 'flipkart', 'myntra', 'mall', 'electronics', 'gadget', 't-shirt', 'shirt', 'jeans'],
  Education: ['education', 'college', 'school', 'tuition', 'books', 'course', 'exam', 'fees', 'stationery', 'notes'],
  Entertainment: ['entertainment', 'movie', 'cinema', 'theatre', 'game', 'gaming', 'party', 'club', 'concert', 'outing', 'fun'],
  Medical: ['medical', 'medicine', 'doctor', 'hospital', 'pharmacy', 'clinic', 'dentist', 'health', 'tablets', 'syrup'],
  'Mobile Recharge': ['recharge', 'mobile', 'airtel', 'jio', 'vi', 'data pack', 'phone bill'],
  Subscriptions: ['subscription', 'netflix', 'spotify', 'prime', 'youtube', 'gym', 'membership'],
  'Personal Expenses': ['personal', 'haircut', 'salon', 'grooming', 'spa', 'cosmetics'],
  'Pocket Money': ['pocket money', 'allowance', 'money from dad', 'money from mom', 'parents', 'gift'],
  Salary: ['salary', 'stipend', 'paycheck', 'freelance', 'bonus', 'income', 'consulting'],
  Others: ['other', 'misc', 'miscellaneous', 'general'],
};

export function parseVoiceInput(text: string): VoiceParseResult {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // 1. Detect Type (Income vs Expense)
  const isIncome = /\b(received|got|pocket money|earned|salary|credited|allowance|stipend|bonus|gift)\b/i.test(lower);
  const type: 'EXPENSE' | 'INCOME' = isIncome ? 'INCOME' : 'EXPENSE';

  // 2. Extract Amount
  // Matches: "100 rupees", "100 rs", "rs 100", "₹100", "100 bucks", "spent 100 on", "100.50"
  let amount: number | null = null;
  const amountRegex = /(?:rs\.?|inr|rupees|₹)?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:rs\.?|inr|rupees|₹|bucks)?/i;
  
  // Try pattern with explicit currency context first
  const explicitMatch = lower.match(/(?:spent|paid|received|got|of|for|\₹|rs\.?|rupees)\s+(\d+(?:\.\d{1,2})?)/i) ||
                        lower.match(/(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees|inr|₹)/i) ||
                        lower.match(/\b\d+(?:\.\d{1,2})?\b/);

  if (explicitMatch && explicitMatch[1]) {
    amount = parseFloat(explicitMatch[1]);
  } else if (explicitMatch && explicitMatch[0]) {
    const num = parseFloat(explicitMatch[0]);
    if (!isNaN(num)) amount = num;
  }

  // 3. Category Detection
  let detectedCategory = type === 'INCOME' ? 'Pocket Money' : 'Others';
  let bestMatchScore = 0;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        if (kw.length > bestMatchScore) {
          bestMatchScore = kw.length;
          detectedCategory = category;
        }
      }
    }
  }

  // 4. Date Detection
  const dateObj = new Date();
  if (lower.includes('yesterday')) {
    dateObj.setDate(dateObj.getDate() - 1);
  } else if (lower.includes('day before yesterday')) {
    dateObj.setDate(dateObj.getDate() - 2);
  }
  const dateIso = dateObj.toISOString();

  // 5. Payment Method
  let paymentMethod = 'CASH';
  if (/\b(upi|gpay|google pay|phonepe|paytm)\b/i.test(lower)) {
    paymentMethod = 'UPI';
  } else if (/\b(card|credit card|debit card)\b/i.test(lower)) {
    paymentMethod = 'CARD';
  } else if (/\b(net banking|bank transfer|online)\b/i.test(lower)) {
    paymentMethod = 'NET_BANKING';
  } else if (/\b(cash)\b/i.test(lower)) {
    paymentMethod = 'CASH';
  }

  // 6. Necessary vs Unnecessary heuristic
  let isNecessary = true;
  if (type === 'EXPENSE') {
    if (['Entertainment', 'Shopping'].includes(detectedCategory)) {
      isNecessary = false;
    }
    if (/\b(unnecessary|wasted|luxury|junk|party|splurge)\b/i.test(lower)) {
      isNecessary = false;
    }
    if (/\b(necessary|essential|need|urgent|bill)\b/i.test(lower)) {
      isNecessary = true;
    }
  }

  // 7. Clean Description
  let description = clean
    .replace(/(?:i\s+spent|spent|paid|received|got|i\s+got)\s+/i, '')
    .replace(/(?:on|for)\s+/i, '')
    .trim();
  if (!description || description.length < 3) {
    description = `${detectedCategory} ${type.toLowerCase()}`;
  }
  // Capitalize first letter
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return {
    rawText: clean,
    amount: amount ? Math.round((amount + Number.EPSILON) * 100) / 100 : null,
    type,
    categorySuggestion: detectedCategory,
    description,
    date: dateIso,
    paymentMethod,
    isNecessary,
    confidence: amount !== null ? 0.9 : 0.5,
  };
}
