import { useState, useRef, useEffect } from 'react';
import {
  MessageSquareHeart,
  X,
  Send,
  Plus,
  Check,
  RotateCcw,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';
import DirhamPrice from './DirhamPrice';
import {
  getNextQuestion,
  parseUserPreferences,
  recommendPlants,
} from '../lib/plantAdvisor';

export default function PlantAdvisorChat({
  plants,
  quoteItems,
  onAddPlant,
  onOpenQuote,
  showPrices = true,
}) {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState({});
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => {
    const first = getNextQuestion({});
    return [
      {
        id: 'init',
        role: 'bot',
        text: first.message,
        options: first.options,
      },
    ];
  });

  const endRef = useRef(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  function isInQuote(plantId) {
    return quoteItems.some((i) => i.plant_id === plantId);
  }

  function advanceConversation(nextPrefs, userLabel) {
    const nextQ = getNextQuestion(nextPrefs);
    const botMsgs = [];

    if (nextQ) {
      botMsgs.push({
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: nextQ.message,
        options: nextQ.options,
      });
    } else {
      const picks = recommendPlants(plants, nextPrefs, 4);
      if (!picks.length) {
        botMsgs.push({
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: 'No exact matches found with those strict filters. Try relaxing pet-safety or sunlight, or tap Reset to start fresh.',
          options: [
            { label: 'Show Pet-Safe & Partial Shade', patch: { sunlight: 'Partial Shade' } },
            { label: 'Reset Advisor', reset: true },
          ],
        });
      } else {
        botMsgs.push({
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: `Here are ${picks.length} top Dubai-ready picks matched to your space. Tap "+ Add" on any plant or add all to build your instant quote:`,
          recommendations: picks,
          options: [
            { label: 'More Flowering', patch: { style: 'flowering' } },
            { label: 'More Palms', patch: { style: 'palms' } },
            { label: 'Start Over', reset: true },
          ],
        });
      }
    }

    setMessages((prev) => [
      ...prev,
      ...(userLabel ? [{ id: `usr-${Date.now()}`, role: 'user', text: userLabel }] : []),
      ...botMsgs,
    ]);
  }

  function handleOptionClick(opt) {
    if (opt.reset) {
      handleReset();
      return;
    }
    const nextPrefs = { ...prefs, ...opt.patch };
    setPrefs(nextPrefs);
    advanceConversation(nextPrefs, opt.label);
  }

  function handleSend(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');

    const nextPrefs = parseUserPreferences(trimmed, prefs);
    // If user typed a rich sentence with space + at least one other preference, jump straight to results
    const hasRichIntent = nextPrefs.space && (nextPrefs.sunlight || nextPrefs.style || nextPrefs.petFriendly);
    if (hasRichIntent && nextPrefs.petFriendly === undefined) {
      nextPrefs.petFriendly = false;
    }
    if (hasRichIntent && !nextPrefs.water) {
      nextPrefs.water = 'Low';
    }
    if (hasRichIntent && !nextPrefs.sunlight) {
      nextPrefs.sunlight = nextPrefs.space === 'balcony' ? 'Partial Shade' : 'Full Dubai Sun';
    }
    setPrefs(nextPrefs);
    advanceConversation(nextPrefs, trimmed);
  }

  function handleReset() {
    const first = getNextQuestion({});
    setPrefs({});
    setMessages([
      {
        id: `init-${Date.now()}`,
        role: 'bot',
        text: first.message,
        options: first.options,
      },
    ]);
  }

  function handleAddAllAndOpen(picks) {
    picks.forEach((p) => {
      if (!isInQuote(p.id)) onAddPlant(p);
    });
    setOpen(false);
    onOpenQuote();
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-40 px-4 py-3 rounded-full bg-gradient-to-r from-[#14452F] to-[#1E6B47] text-white shadow-xl hover:shadow-2xl flex items-center gap-2.5 text-sm font-semibold transition cursor-pointer border border-white/20"
        >
          <MessageSquareHeart className="w-5 h-5 text-amber-300" />
          <span>Plant Advisor</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] z-50 bg-white rounded-3xl shadow-2xl border border-emerald-900/15 flex flex-col max-h-[82vh] overflow-hidden">
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#14452F] to-[#1E6B47] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight">Kahf Plant Advisor</p>
                <p className="text-[11px] text-emerald-100">Instant Dubai space &amp; quote guide</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Restart chat"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close advisor"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F2]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#1B4332] text-white rounded-br-xs'
                      : 'bg-white border border-[#E2D9C8] text-[#1C2822] rounded-bl-xs shadow-2xs'
                  }`}
                >
                  {m.text}
                </div>

                {m.recommendations?.length > 0 && (
                  <div className="w-full mt-2 space-y-2">
                    {m.recommendations.map((p) => {
                      const added = isInQuote(p.id);
                      return (
                        <div
                          key={p.id}
                          className="bg-white p-2.5 rounded-2xl border border-[#E2D9C8] flex items-center gap-2.5 shadow-2xs"
                        >
                          <img
                            src={p.image_urls?.[0] || '/logo.png'}
                            alt={p.common_name}
                            className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#EFEAE1]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#1C2822] truncate">{p.common_name}</p>
                            <p className="text-[10px] text-[#52796F] truncate">
                              {p.sunlight} • {p.water_needs} Water
                            </p>
                            {showPrices && (
                              <DirhamPrice
                                amount={p.base_price_aed}
                                className="text-xs font-bold text-[#1B4332] mt-0.5"
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddPlant(p)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                              added
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-[#1B4332] text-white hover:bg-[#23533E]'
                            }`}
                          >
                            {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                            {added ? 'Added' : 'Add'}
                          </button>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleAddAllAndOpen(m.recommendations)}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Add All &amp; Review Quote →
                    </button>
                  </div>
                )}

                {m.options?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.options.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleOptionClick(opt)}
                        className="px-3 py-1.5 rounded-full bg-white border border-emerald-700/25 hover:border-[#1B4332] hover:bg-emerald-50 text-[#1B4332] text-[11px] font-semibold transition cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#E2D9C8] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. sunny balcony, pet safe, flowers..."
              className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F2] border border-[#E2D9C8] text-xs focus:outline-none focus:border-[#1B4332]"
            />
            <button
              type="submit"
              aria-label="Send"
              className="px-3 py-2 rounded-xl bg-[#1B4332] text-white hover:bg-[#23533E] cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
