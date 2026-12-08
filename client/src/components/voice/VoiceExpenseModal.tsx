import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  Check,
  X,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { apiService } from '../../services/api.js';
import { Account, Category } from '../../types/index.js';

interface VoiceExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accounts: Account[];
  categories: Category[];
}

export const VoiceExpenseModal: React.FC<VoiceExpenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  accounts,
  categories,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [smartTip, setSmartTip] = useState<string | null>(null);

  const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [amount, setAmount] = useState<number | string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [isNecessary, setIsNecessary] = useState<boolean>(true);

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen) {
      setTranscript('');
      setPreviewData(null);
      setError(null);
      setSmartTip(null);

      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-IN';

        recognition.onstart = () => {
          setIsListening(true);
          setError(null);
        };

        recognition.onresult = (event: any) => {
          const speechResult = event.results[0][0].transcript;
          setTranscript(speechResult);
          setIsListening(false);
          handleProcessVoice(speechResult);
        };

        recognition.onerror = (event: any) => {
          setIsListening(false);
          if (event.error === 'not-allowed') {
            setError('Microphone access was denied. You can type your command below.');
          } else {
            setError(`Speech recognition paused (${event.error}). Please type below or try again.`);
          }
        };

        recognition.onend = () => setIsListening(false);
        recognitionRef.current = recognition;
      }
    } else if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
  }, [isOpen]);

  const startListening = () => {
    setError(null);
    setTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch {
        recognitionRef.current.stop();
        setTimeout(() => recognitionRef.current?.start(), 200);
      }
    } else {
      setError('Web Speech API is not supported in this browser. Please type your phrase below.');
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const handleProcessVoice = async (textToParse: string) => {
    if (!textToParse.trim()) return;
    setIsProcessing(true);
    setError(null);

    try {
      const res = await apiService.parseVoice(textToParse);
      if (res.data?.success && res.data?.preview) {
        const p = res.data.preview;
        setPreviewData(p);
        setType(p.type || 'EXPENSE');
        setAmount(p.amount || '');
        setCategoryId(p.categoryId || (categories.length > 0 ? categories[0].id : ''));
        setAccountId(p.accountId || (accounts.length > 0 ? accounts[0].id : ''));
        setDate(p.date ? p.date.substring(0, 10) : new Date().toISOString().substring(0, 10));
        setDescription(p.description || '');
        setPaymentMethod(p.paymentMethod || 'CASH');
        setIsNecessary(p.isNecessary !== undefined ? p.isNecessary : true);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not parse voice command. Please enter manually.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!amount || Number(amount) <= 0) {
      setError('Please provide a valid amount.');
      return;
    }
    if (!accountId) {
      setError('Please select an account.');
      return;
    }

    try {
      const payload = {
        accountId,
        categoryId: categoryId || null,
        type,
        amount: Number(amount),
        date: date ? new Date(date).toISOString() : new Date().toISOString(),
        description: description || `${type} Entry`,
        paymentMethod,
        isNecessary,
        notes: null,
      };

      const res = await apiService.createTransaction(payload);
      if (res.data?.success) {
        if (res.data?.smartSuggestion) {
          setSmartTip(res.data.smartSuggestion);
          setTimeout(() => {
            onSuccess();
            onClose();
          }, 3500);
        } else {
          onSuccess();
          onClose();
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save transaction');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-neutral-900 dark:text-white font-semibold text-base">
            <Sparkles className="w-4 h-4" />
            <span>Voice Expense Entry</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {smartTip && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-3">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Transaction Saved!</p>
                <p className="mt-1 opacity-90">{smartTip}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Voice Mic Card */}
          <div className="flex flex-col items-center justify-center text-center p-6 bg-[#F3F4F6] dark:bg-neutral-900/60 rounded-2xl border border-neutral-200/70 dark:border-neutral-800">
            <button
              onClick={isListening ? stopListening : startListening}
              className={`flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 shadow-md ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse ring-8 ring-rose-500/20'
                  : 'bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white hover:scale-105'
              }`}
            >
              {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>

            <p className="mt-4 font-semibold text-sm text-neutral-900 dark:text-white">
              {isListening ? 'Listening... Speak clearly now' : 'Tap microphone and speak'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              e.g., <span className="italic">"I spent 150 rupees on food today"</span>
            </p>

            {/* Text fallback */}
            <div className="w-full mt-4 flex items-center gap-2">
              <input
                type="text"
                placeholder="Or type voice phrase here..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleProcessVoice(transcript)}
                className="w-full px-4 py-2 text-xs bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-full focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
              />
              <button
                type="button"
                onClick={() => handleProcessVoice(transcript)}
                disabled={isProcessing || !transcript.trim()}
                className="px-4 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 disabled:opacity-40 text-white text-xs font-semibold rounded-full flex items-center gap-1 transition"
              >
                <span>Parse</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Preview Section */}
          {previewData && (
            <div className="space-y-4 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Review & Edit Preview
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  Requires Confirmation
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="EXPENSE">Expense</option>
                    <option value="INCOME">Income</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Account</label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (₹{a.balance.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-medium text-neutral-500 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              {type === 'EXPENSE' && (
                <div className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl text-xs">
                  <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300 font-medium">
                    <ShieldAlert className="w-4 h-4 text-neutral-500" />
                    <span>Classification:</span>
                  </div>
                  <div className="flex items-center gap-1 bg-neutral-200 dark:bg-neutral-700 p-0.5 rounded-full">
                    <button
                      type="button"
                      onClick={() => setIsNecessary(true)}
                      className={`px-3 py-1 rounded-full font-medium transition ${
                        isNecessary ? 'bg-[#1F2125] text-white' : 'text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      Necessary
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsNecessary(false)}
                      className={`px-3 py-1 rounded-full font-medium transition ${
                        !isNecessary ? 'bg-[#1F2125] text-white' : 'text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      Unnecessary
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewData(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full transition"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  className="px-5 py-2 text-xs font-semibold text-white dark:text-neutral-950 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white rounded-full shadow-sm transition flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirm & Save</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
