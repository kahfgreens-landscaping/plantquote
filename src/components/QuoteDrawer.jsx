import { useState } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  FileDown,
  MessageCircle,
  Mail,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import DirhamPrice from './DirhamPrice';
import {
  buildPlainTextQuote,
  calculateQuoteTotals,
  downloadQuotePdf,
  generateQuoteRef,
} from '../lib/quoteUtils';
import { supabase } from '../lib/supabase';

export default function QuoteDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  addonsList,
  selectedAddons,
  onToggleAddon,
  settings,
  spaceType,
}) {
  const showPrices = settings.show_prices !== false;
  const includeVat = showPrices;
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [generatedQuote, setGeneratedQuote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const activeAddons = addonsList
    .filter((a) => (selectedAddons[a.id] || 0) > 0)
    .map((a) => ({ ...a, qty: selectedAddons[a.id] }));

  const totals = calculateQuoteTotals({
    items,
    addons: activeAddons,
    serviceFee: settings.default_service_fee_aed,
    includeVat,
    vatRate: settings.vat_rate_percent,
  });

  async function handleGenerateQuote(e) {
    e.preventDefault();
    if (!items.length) return;
    setSaving(true);

    const payload = {
      reference_id: generateQuoteRef(),
      customer_name: customerName.trim() || null,
      customer_phone: customerPhone.trim() || null,
      customer_email: customerEmail.trim() || null,
      space_type: spaceType || 'balcony',
      items,
      addons: activeAddons.map((a) => ({
        id: a.id,
        name: a.name,
        qty: a.qty,
        price_aed: a.price_aed,
      })),
      service_fee_aed: showPrices ? totals.serviceFee : 0,
      include_vat: showPrices,
      vat_amount_aed: showPrices ? totals.vatAmount : 0,
      total_aed: showPrices ? totals.total : 0,
      show_prices: showPrices,
      status: 'new',
      created_at: new Date().toISOString(),
    };

    if (supabase) {
      await supabase.from('quotes').insert([
        {
          reference_id: payload.reference_id,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          customer_email: payload.customer_email,
          space_type: payload.space_type,
          items: payload.items,
          addons: payload.addons,
          service_fee_aed: payload.service_fee_aed,
          include_vat: payload.include_vat,
          vat_amount_aed: payload.vat_amount_aed,
          total_aed: payload.total_aed,
        },
      ]);
    }

    setGeneratedQuote(payload);
    setSaving(false);
  }

  const plainText = generatedQuote ? buildPlainTextQuote(generatedQuote) : '';
  const whatsappUrl = generatedQuote
    ? `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(plainText)}`
    : '#';
  const mailtoUrl = generatedQuote
    ? `mailto:${settings.contact_email}?subject=${encodeURIComponent(
        `Kahf Greens Quote ${generatedQuote.reference_id}`
      )}&body=${encodeURIComponent(plainText)}`
    : '#';

  async function handleCopy() {
    await navigator.clipboard.writeText(plainText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs" onClick={onClose}>
      <div
        className="bg-[#F7F4EF] w-full max-w-lg h-full flex flex-col shadow-2xl border-l border-[#E2D9C8]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white border-b border-[#E2D9C8] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#1B4332]">Your Quote Builder</h2>
            <p className="text-xs text-[#52796F]">
              {items.reduce((s, i) => s + i.qty, 0)} plants selected • Instant Dubai estimate
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="w-9 h-9 rounded-full hover:bg-[#EFEAE1] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!items.length ? (
            <div className="text-center py-14 bg-white rounded-2xl border border-[#E2D9C8] p-6">
              <p className="font-serif text-xl text-[#1C2822] mb-1">Your quote is empty</p>
              <p className="text-sm text-[#6B726E]">
                Add balcony or villa plants from the catalog to build an instant itemized estimate.
              </p>
            </div>
          ) : generatedQuote ? (
            <div className="bg-white rounded-2xl border border-[#1B4332]/25 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-3">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#52796F] font-semibold">
                    Quote Ready
                  </span>
                  <h3 className="font-serif text-2xl font-bold text-[#1B4332]">
                    {generatedQuote.reference_id}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGeneratedQuote(null)}
                  className="text-xs underline text-[#52796F] hover:text-[#1B4332] cursor-pointer"
                >
                  Edit items
                </button>
              </div>

              <div className="space-y-1.5 text-sm">
                {generatedQuote.items.map((i) => (
                  <div key={`${i.plant_id}-${i.size_label}`} className="flex justify-between">
                    <span className="text-[#45524B]">
                      {i.qty}× {i.name} <span className="text-xs text-[#6B726E]">({i.size_label})</span>
                    </span>
                    {showPrices && <DirhamPrice amount={i.unit_price * i.qty} className="font-medium" />}
                  </div>
                ))}
                {generatedQuote.addons.map((a) => (
                  <div key={a.id} className="flex justify-between text-[#45524B]">
                    <span>
                      {a.qty}× {a.name}
                    </span>
                    {showPrices && <DirhamPrice amount={a.price_aed * a.qty} className="font-medium" />}
                  </div>
                ))}
                {showPrices && (
                  <>
                    <div className="flex justify-between pt-2 border-t border-[#EFEAE1]">
                      <span>Landscaping & Delivery Service</span>
                      <DirhamPrice amount={generatedQuote.service_fee_aed} className="font-medium" />
                    </div>
                    {generatedQuote.include_vat && (
                      <div className="flex justify-between text-[#52796F]">
                        <span>UAE VAT ({settings.vat_rate_percent}%)</span>
                        <DirhamPrice amount={generatedQuote.vat_amount_aed} />
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#E2D9C8] text-base font-bold text-[#1B4332]">
                      <span>Total Estimate</span>
                      <DirhamPrice amount={generatedQuote.total_aed} />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => downloadQuotePdf(generatedQuote)}
                  className="w-full py-3 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileDown className="w-4 h-4" /> Download Quote (PDF)
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" /> Send via WhatsApp
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={mailtoUrl}
                    className="py-2.5 rounded-xl bg-[#EFEAE1] hover:bg-[#E2D9C8] text-[#1C2822] text-sm font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" /> Email Quote
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="py-2.5 rounded-xl bg-[#EFEAE1] hover:bg-[#E2D9C8] text-[#1C2822] text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied!' : 'Copy Text'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Plant Items */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={`${item.plant_id}-${item.size_label}`}
                    className="bg-white p-3.5 rounded-2xl border border-[#E2D9C8] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#1C2822] truncate">{item.name}</p>
                      <p className="text-xs text-[#6B726E] truncate">{item.size_label}</p>
                      {showPrices && (
                        <DirhamPrice
                          amount={item.unit_price * item.qty}
                          className="text-sm font-bold text-[#1B4332] mt-1"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.plant_id, item.size_label, -1)}
                        className="w-7 h-7 rounded-lg bg-[#EFEAE1] flex items-center justify-center hover:bg-[#E2D9C8] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.plant_id, item.size_label, 1)}
                        className="w-7 h-7 rounded-lg bg-[#EFEAE1] flex items-center justify-center hover:bg-[#E2D9C8] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.plant_id, item.size_label)}
                        className="w-7 h-7 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center ml-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Add-ons */}
              <div className="bg-white p-4 rounded-2xl border border-[#E2D9C8] space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52796F]">
                  Optional Pots, Soil & Irrigation
                </h3>
                {addonsList.map((addon) => {
                  const qty = selectedAddons[addon.id] || 0;
                  return (
                    <div key={addon.id} className="flex items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-medium text-[#1C2822]">{addon.name}</p>
                        {showPrices ? (
                          <p className="text-xs text-[#6B726E]">
                            <DirhamPrice amount={addon.price_aed} /> {addon.unit_label}
                          </p>
                        ) : (
                          <p className="text-xs text-[#6B726E]">{addon.unit_label}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleAddon(addon.id, -1)}
                          className="w-7 h-7 rounded-lg bg-[#EFEAE1] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">{qty}</span>
                        <button
                          type="button"
                          onClick={() => onToggleAddon(addon.id, 1)}
                          className="w-7 h-7 rounded-lg bg-[#EFEAE1] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Totals + Customer Form */}
              <form onSubmit={handleGenerateQuote} className="bg-white p-4 rounded-2xl border border-[#E2D9C8] space-y-3">
                {showPrices ? (
                  <div className="space-y-1.5 text-sm border-b border-[#EFEAE1] pb-3">
                    <div className="flex justify-between text-[#45524B]">
                      <span>Plants & Add-ons</span>
                      <DirhamPrice amount={totals.plantsSubtotal + totals.addonsSubtotal} />
                    </div>
                    <div className="flex justify-between text-[#45524B]">
                      <span>Landscaping & Delivery Service</span>
                      <DirhamPrice amount={totals.serviceFee} />
                    </div>
                    <div className="flex justify-between text-[#45524B]">
                      <span>UAE VAT ({settings.vat_rate_percent}%)</span>
                      <DirhamPrice amount={totals.vatAmount} />
                    </div>
                    <div className="flex justify-between pt-2 text-base font-bold text-[#1B4332]">
                      <span>Estimated Total</span>
                      <DirhamPrice amount={totals.total} />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#52796F] border-b border-[#EFEAE1] pb-3">
                    Submit your selected plants &amp; sizes — our team will reply with custom pricing.
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    placeholder="Your Name (optional)"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      placeholder="UAE Mobile (+971...)"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
                    />
                    <input
                      type="email"
                      placeholder="Email (optional)"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3.5 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  {saving ? 'Generating Quote...' : 'Generate Instant Quote'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
