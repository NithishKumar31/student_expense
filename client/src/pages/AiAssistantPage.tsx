import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Lightbulb,
  Bot,
  User,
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

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'assistant',
      text: "Hello! I'm SmartSpend AI, your personal financial advisor. I analyze your real transaction data, spot opportunities to save, and help you stay comfortably within your budgets. How can I help you today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchAiData = async () => {
    try {
      const res = await apiService.getAiInsights();
      if (res.data?.success) {
        setMetrics(res.data.metrics);
        setInsights(res.data.insights || []);
        setRecommendations(res.data.recommendations || []);
      }
    } catch (err) {
      console.error('Failed to load AI insights:', err);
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
        setMessages((prev) => [
          ...prev,
          {
            sender: 'assistant',
            text: res.data.reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: "I'm having a brief issue contacting the assistant service, but your data is secure. Please try again in a moment.",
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
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300 inline-flex items-center gap-1.5">
            <Sparkles className="w-3 h-3" />
            <span>AI Spending Assistant</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            Smart Financial Advisor
          </h2>
          <p className="text-xs text-neutral-300 mt-1 max-w-xl">
            Exact calculations computed by backend logic combined with practical savings insights.
          </p>
        </div>

        <span className="text-[11px] font-semibold px-3.5 py-1.5 rounded-full bg-white/10 text-neutral-200 w-fit">
          Backend-Verified Math
        </span>
      </div>

      {/* Verified Analytics Highlights */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="surface-card p-5 flex flex-col justify-between">
            <div>
              <span className="text-xs font-medium text-neutral-400">Month-over-Month Velocity</span>
              <div className="flex items-baseline gap-2 mt-2">
                <span
                  className={`text-2xl font-bold ${
                    metrics.expenseChangePercent > 0
                      ? 'text-rose-600'
                      : metrics.expenseChangePercent < 0
                      ? 'text-emerald-600'
                      : 'text-neutral-950 dark:text-white'
                  }`}
                >
                  {metrics.expenseChangePercent > 0 ? '+' : ''}
                  {metrics.expenseChangePercent}%
                </span>
                <span className="text-xs text-neutral-400">vs {metrics.previousMonthName}</span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
                {insights[0] || 'Expenses are tracking consistently.'}
              </p>
            </div>
            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-400 mt-3">
              Last month: {formatCurrency(metrics.previousMonthExpenses)}
            </div>
          </div>

          <div className="surface-card p-5 flex flex-col justify-between">
            <div>
              <span className="text-xs font-medium text-neutral-400">Top Spending Category</span>
              <p className="text-xl font-bold text-neutral-950 dark:text-white mt-2">
                {metrics.topSpendingCategories[0]?.name || 'N/A'}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {metrics.topSpendingCategories[0]
                  ? `${formatCurrency(metrics.topSpendingCategories[0].amount)} (${metrics.topSpendingCategories[0].percentage}% of monthly expenses)`
                  : 'No major expenses recorded yet.'}
              </p>
            </div>
            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-300 font-semibold mt-3">
              Total monthly spend: {formatCurrency(metrics.totalExpenses)}
            </div>
          </div>

          <div className="surface-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-white">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                <span>Actionable Opportunity</span>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-2 leading-relaxed">
                {recommendations[0] || 'Keep recording expenses daily to unlock personalized budget patterns.'}
              </p>
            </div>
            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-400 mt-3">
              Savings Rate: {metrics.savingsRate}%
            </div>
          </div>
        </div>
      )}

      {/* Interactive Chat Console */}
      <div className="surface-card overflow-hidden flex flex-col h-[520px]">
        <div className="px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#1F2125] dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                <span>SmartSpend Financial Chat</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </h3>
              <p className="text-[11px] text-neutral-400">Contextualized with your live financial records</p>
            </div>
          </div>

          <button
            onClick={() =>
              setMessages([
                {
                  sender: 'assistant',
                  text: 'Conversation reset. Ask me anything about your income, spending, or savings goals!',
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
              ])
            }
            className="text-xs font-medium text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          >
            Clear chat
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg, index) => {
            const isUser = msg.sender === 'user';
            return (
              <div key={index} className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                    isUser
                      ? 'bg-[#73767C] text-white'
                      : 'bg-[#1F2125] dark:bg-white text-white dark:text-neutral-950'
                  }`}
                >
                  {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[#1F2125] text-white rounded-tr-none'
                      : 'bg-[#F3F4F6] dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-tl-none'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span className={`block text-[9px] mt-1.5 text-right ${isUser ? 'text-neutral-400' : 'text-neutral-400'}`}>
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            );
          })}

          {isTyping && (
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-[#1F2125] text-white flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="bg-[#F3F4F6] dark:bg-neutral-800 rounded-2xl px-4 py-3 text-xs flex items-center gap-1.5 text-neutral-500">
                <span>Analyzing financial logs...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Prompt Chips */}
        <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2 overflow-x-auto bg-neutral-50/50 dark:bg-neutral-900/30">
          <Compass className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          {samplePrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(undefined, prompt)}
              className="px-3.5 py-1 bg-white dark:bg-neutral-800 hover:border-neutral-400 border border-neutral-200 dark:border-neutral-700 rounded-full text-[11px] text-neutral-700 dark:text-neutral-300 whitespace-nowrap transition"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => handleSendMessage(e)}
          className="p-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder="Ask about your financial habits, budget limits, or savings..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            className="flex-1 px-4 py-2.5 text-xs sm:text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-full focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || isTyping}
            className="p-3 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 disabled:opacity-40 text-white rounded-full shadow-sm transition active:scale-95"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
