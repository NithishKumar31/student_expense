import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  AlertCircle,
  Lightbulb,
  Bot,
  User,
  ArrowRight,
  Compass,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { formatCurrency } from '../utils/formatters.js';

interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const AiAssistantPage: React.FC = () => {
  const [metrics, setMetrics] = useState<any>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [summary, setSummary] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Chat conversation
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'assistant',
      text: "Hello! I'm SmartSpend AI, your personal financial advisor. I analyze your real transaction data, spot opportunities to save, and ensure you stay comfortably within your budgets without any stress or shaming. How can I help you today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchAiData = async () => {
    try {
      setLoading(true);
      const res = await apiService.getAiInsights();
      if (res.data?.success) {
        setMetrics(res.data.metrics);
        setInsights(res.data.insights || []);
        setRecommendations(res.data.recommendations || []);
        setSummary(res.data.summary || '');
      }
    } catch (err) {
      console.error('Failed to load AI insights:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAiData();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSendMessage = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const query = preset || inputMessage;
    if (!query.trim()) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const res = await apiService.askAiAssistant(query.trim());
      if (res.data?.success) {
        const assistantMsg: ChatMessage = {
          sender: 'assistant',
          text: res.data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: "I'm having a brief issue contacting the assistant service, but your data is completely secure. Please try again in a moment.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const samplePrompts = [
    'Where is most of my money going this month?',
    'How do my expenses compare to last month?',
    'What are some practical ways to save more?',
    'Can you give me a summary of my budget status?',
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950 via-teal-900 to-indigo-950 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-900/60 border border-emerald-600 text-emerald-300 flex items-center gap-1.5 w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Spending Assistant & Predictive Analytics</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Smart Financial Advisor
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            Real calculations computed deterministically by backend logic combined with empathetic AI insights.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md text-emerald-300 border border-emerald-500/20">
            Backend-Verified Math
          </span>
        </div>
      </div>

      {/* Verified Analytics Highlights */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Month-over-Month Comparison */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Month-over-Month Velocity
              </span>
              <div className="flex items-baseline gap-2 mt-2">
                <span
                  className={`text-2xl font-black ${
                    metrics.expenseChangePercent > 0
                      ? 'text-rose-600'
                      : metrics.expenseChangePercent < 0
                      ? 'text-emerald-600'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {metrics.expenseChangePercent > 0 ? '+' : ''}
                  {metrics.expenseChangePercent}%
                </span>
                <span className="text-xs text-slate-400">vs {metrics.previousMonthName}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                {insights[0] || 'Expenses are tracking consistently.'}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 mt-3">
              Last month: {formatCurrency(metrics.previousMonthExpenses)}
            </div>
          </div>

          {/* Top Category Impact */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Heavyweight Spend Category
              </span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-2">
                {metrics.topSpendingCategories[0]?.name || 'N/A'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {metrics.topSpendingCategories[0]
                  ? `${formatCurrency(metrics.topSpendingCategories[0].amount)} (${metrics.topSpendingCategories[0].percentage}% of your monthly expenses)`
                  : 'No major expenses recorded yet.'}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-3">
              Total monthly spend: {formatCurrency(metrics.totalExpenses)}
            </div>
          </div>

          {/* Practical Savings Recommendation */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Actionable Opportunity</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                {recommendations[0] || 'Keep recording expenses daily to unlock personalized budget patterns.'}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 mt-3">
              Savings Rate: {metrics.savingsRate}%
            </div>
          </div>
        </div>
      )}

      {/* Interactive Chat Console */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col h-[520px]">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center shadow-md">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span>SmartSpend Financial Chat</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </h3>
              <p className="text-[10px] text-slate-400">Contextualized with your live financial records</p>
            </div>
          </div>

          <button
            onClick={() => {
              setMessages([
                {
                  sender: 'assistant',
                  text: 'Conversation reset. Ask me anything about your income, spending, or savings goals!',
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
              ]);
            }}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            Clear chat
          </button>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg, index) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={index}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    isUser
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-emerald-600 text-white rounded-tr-none'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-200/50 dark:border-slate-700/50'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span
                    className={`block text-[9px] mt-1.5 text-right ${
                      isUser ? 'text-emerald-200' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            );
          })}

          {isTyping && (
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-4 py-3 text-xs flex items-center gap-1.5 text-slate-400">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce delay-150" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce delay-300" />
                <span className="ml-1 text-[11px]">Analyzing financial logs...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompt Chips */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto bg-slate-50/50 dark:bg-slate-800/20">
          <Compass className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {samplePrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(undefined, prompt)}
              className="px-3 py-1 bg-white dark:bg-slate-800 hover:border-emerald-500 border border-slate-200 dark:border-slate-700 rounded-full text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap transition active:scale-95"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => handleSendMessage(e)}
          className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
        >
          <input
            type="text"
            placeholder="Ask about your financial habits, budget limits, or savings..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            className="flex-1 px-4 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || isTyping}
            className="p-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-2xl shadow-md transition active:scale-95"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
