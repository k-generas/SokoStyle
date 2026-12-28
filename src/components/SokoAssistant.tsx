import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, RotateCcw, Send, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SokoAssistantProps {
  contextLabel: string;
  suggestions?: string[];
  hasBottomNav?: boolean;
}

const AVATAR_SRC = '/src/assets/images/soko_concierge_portrait_1798414697700.jpg';

const DEFAULT_SUGGESTIONS = [
  'How do walk-in queues work?',
  'Compare SokoStyle pricing in RWF',
  'Mbwira uko natangira salon yanjye',
  'How does My Chair work for stylists?',
];

export function SokoAssistant({
  contextLabel,
  suggestions = DEFAULT_SUGGESTIONS,
  hasBottomNav = true,
}: SokoAssistantProps) {
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, loading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: contextLabel,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Soko AI needs the server connection to respond. Please try again from the app server.',
        );
      }

      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach Soko AI right now.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Soko AI right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const renderAvatar = (sizeClass: string) =>
    imgFailed ? (
      <div
        className={`${sizeClass} rounded-full bg-[#006e51] text-white font-display font-extrabold text-sm flex items-center justify-center`}
      >
        SA
      </div>
    ) : (
      <img
        src={AVATAR_SRC}
        alt="Soko AI assistant"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover object-top bg-slate-100`}
      />
    );

  const fabBottomClass = hasBottomNav
    ? 'bottom-[calc(74px+env(safe-area-inset-bottom,0px))] md:bottom-6'
    : 'bottom-[calc(20px+env(safe-area-inset-bottom,0px))] md:bottom-6';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Soko AI assistant"
        aria-expanded={open}
        className={`fixed ${fabBottomClass} right-4 z-[44] transform-gpu will-change-transform w-14 h-14 rounded-full p-[3px] bg-gradient-to-tr from-[#006e51] via-[#19c35b] to-[#f59e0b] shadow-[0_8px_24px_rgba(11,21,38,0.28)] hover:scale-[1.04] active:scale-[0.96] transition-transform cursor-pointer`}
      >
        <span className="block w-full h-full rounded-full overflow-hidden bg-white p-[1.5px]">
          {renderAvatar('w-full h-full')}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Soko AI Assistant"
        >
          <div
            className="fixed inset-0 bg-[#0b1526]/45 backdrop-blur-[2px] md:bg-[#0b1526]/20"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 w-full md:w-[390px] h-[82dvh] md:h-[560px] md:mr-4 md:mb-6 bg-white rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="md:hidden w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-2.5 shrink-0" />

            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-[#006e51] via-[#19c35b] to-[#f59e0b] shrink-0">
                  <div className="w-full h-full rounded-full overflow-hidden bg-white">
                    {renderAvatar('w-full h-full')}
                  </div>
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-extrabold text-[#0b1526] truncate">
                    Soko AI
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    English · Kinyarwanda · Français
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setError(null);
                    }}
                    title="Start new chat"
                    aria-label="Start new chat"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-[#0b1526] hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Soko AI"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:text-[#0b1526] hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#f8fafc]">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 text-[13.5px] leading-relaxed text-[#0b1526]">
                    <p className="font-display font-bold text-[#006e51] mb-1">
                      Muraho! Welcome to SokoStyle.
                    </p>
                    <p className="text-slate-600">
                      Ask me anything about setting up your barbershop or salon, managing walk-in
                      queues, RWF pricing, or finding a salon near you.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {suggestions.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#006e51]/50 hover:bg-[#ecfdf5]/40 text-[13px] font-medium text-[#0b1526] transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-[#006e51] text-white rounded-br-md'
                          : 'bg-white border border-slate-200 text-[#0b1526] rounded-bl-md'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-md bg-white border border-slate-200 text-xs font-medium text-slate-500">
                    Thinking...
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask Soko AI..."
                maxLength={1200}
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-300 bg-[#f8fafc] text-sm text-[#0b1526] placeholder:text-slate-400 focus:bg-white"
              />
              <button
                type="submit"
                disabled={loading || !draft.trim()}
                aria-label="Send message"
                className="w-11 h-11 rounded-xl bg-[#006e51] hover:bg-[#005841] disabled:opacity-45 text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
