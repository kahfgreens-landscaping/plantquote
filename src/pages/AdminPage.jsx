import { useState } from 'react';
import { Link } from 'react-router-dom';
import imageCompression from 'browser-image-compression';
import {
  ArrowLeft,
  LogOut,
  Plus,
  Upload,
  CheckCircle2,
  Settings,
  Leaf,
  FileText,
  Download,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileDown,
  MessageCircle,
  Mail,
  Copy,
  Check,
} from 'lucide-react';
import catalogData from '../data/catalog.json';
import { DEFAULT_SETTINGS, PLANT_CATEGORIES } from '../data/seedCatalog';
import {
  deleteQuote,
  isLocalAdminSignedIn,
  loadPlants,
  loadQuotes,
  loadSettings,
  savePlants,
  saveSettings,
  setLocalAdminSignedIn,
  updateQuoteStatus,
} from '../lib/localStore';
import {
  buildPlainTextQuote,
  calculateQuoteTotals,
  downloadQuotePdf,
} from '../lib/quoteUtils';
import DirhamPrice from '../components/DirhamPrice';

const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || 'info@kahfgreens.ae';
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'Kahfgreens25*';

export default function AdminPage() {
  const [signedIn, setSignedIn] = useState(() => isLocalAdminSignedIn());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('plants');

  const [plants, setPlants] = useState(() => loadPlants(catalogData));
  const [quotes, setQuotes] = useState(() => loadQuotes());
  const [settings, setSettings] = useState(() => loadSettings(DEFAULT_SETTINGS));
  const [statusMsg, setStatusMsg] = useState('');
  const [expandedQuoteId, setExpandedQuoteId] = useState(null);
  const [copiedQuoteId, setCopiedQuoteId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null); // { type: 'plant' | 'quote', item }

  const [newPlant, setNewPlant] = useState({
    common_name: '',
    scientific_name: '',
    arabic_name: '',
    category: 'Shrubs',
    space_fit: 'both',
    sunlight: 'Full UAE Sun',
    water_needs: 'Low',
    pet_friendly: false,
    base_price_aed: 50,
    description: '',
    image_url: '',
  });
  const [uploading, setUploading] = useState(false);

  function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    if (email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase() && password === ADMIN_PASSWORD) {
      setLocalAdminSignedIn(true);
      setSignedIn(true);
    } else {
      setAuthError('Invalid email or password.');
    }
  }

  function handleSignOut() {
    setLocalAdminSignedIn(false);
    setSignedIn(false);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.15,
        maxWidthOrHeight: 700,
        fileType: 'image/webp',
        useWebWorker: true,
      });
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(compressed);
      });
      setNewPlant((prev) => ({ ...prev, image_url: dataUrl }));
      setStatusMsg('Image compressed to WebP (<150KB).');
    } catch (err) {
      setStatusMsg(`Image error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  function handleCreatePlant(e) {
    e.preventDefault();
    if (!newPlant.common_name.trim()) return;
    const slug = `${newPlant.common_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const record = {
      id: slug,
      slug,
      common_name: newPlant.common_name.trim(),
      scientific_name: newPlant.scientific_name.trim() || null,
      arabic_name: newPlant.arabic_name.trim() || null,
      category: newPlant.category,
      space_fit: newPlant.space_fit,
      sunlight: newPlant.sunlight,
      water_needs: newPlant.water_needs,
      pet_friendly: newPlant.pet_friendly,
      base_price_aed: Number(newPlant.base_price_aed),
      size_variants: [{ label: 'Standard Nursery Pot', price: Number(newPlant.base_price_aed) }],
      description: newPlant.description,
      image_urls: newPlant.image_url ? [newPlant.image_url] : ['/logo.png'],
      is_available: true,
    };
    const next = [record, ...plants];
    setPlants(next);
    savePlants(next);
    setNewPlant({ ...newPlant, common_name: '', scientific_name: '', arabic_name: '', description: '', image_url: '' });
    setStatusMsg('Plant added and saved locally.');
  }

  function handleToggleAvailability(plant) {
    const next = plants.map((p) =>
      p.id === plant.id ? { ...p, is_available: !p.is_available } : p
    );
    setPlants(next);
    savePlants(next);
  }

  function handleUpdateSpaceFit(plant, space_fit) {
    const next = plants.map((p) => (p.id === plant.id ? { ...p, space_fit } : p));
    setPlants(next);
    savePlants(next);
  }

  function handleUpdatePrice(plant, price) {
    const val = Number(price);
    if (Number.isNaN(val) || val < 0) return;
    const next = plants.map((p) => (p.id === plant.id ? { ...p, base_price_aed: val } : p));
    setPlants(next);
    savePlants(next);
    setStatusMsg(`Updated ${plant.common_name} base price to AED ${val}.`);
  }

  function handleToggleShowPrices() {
    const nextVal = settings.show_prices === false;
    const next = { ...settings, show_prices: nextVal };
    setSettings(next);
    saveSettings(next);
    setStatusMsg(
      nextVal
        ? 'Customer prices are now ON.'
        : 'Customer prices are now OFF (inquiry-only by name & size).'
    );
  }

  function handleSaveSettings(e) {
    e.preventDefault();
    saveSettings(settings);
    setStatusMsg('Settings saved.');
  }

  function handleQuoteStatus(id, status) {
    setQuotes(updateQuoteStatus(id, status));
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'plant') {
      const plant = pendingDelete.item;
      const next = plants.filter((p) => p.id !== plant.id);
      setPlants(next);
      savePlants(next);
      setStatusMsg(`Deleted "${plant.common_name}" from catalog.`);
    } else if (pendingDelete.type === 'quote') {
      const q = pendingDelete.item;
      setQuotes(deleteQuote(q.id));
      if (expandedQuoteId === q.id) setExpandedQuoteId(null);
      setStatusMsg(`Deleted quote ${q.reference_id}.`);
    }
    setPendingDelete(null);
  }

  function buildPricedAdminQuote(q) {
    const serviceFee =
      Number(q.service_fee_aed) > 0
        ? Number(q.service_fee_aed)
        : Number(settings.default_service_fee_aed || 300);
    const totals = calculateQuoteTotals({
      items: q.items || [],
      addons: q.addons || [],
      serviceFee,
      includeVat: true,
      vatRate: settings.vat_rate_percent || 5,
    });
    return {
      ...q,
      service_fee_aed: totals.serviceFee,
      include_vat: true,
      vat_amount_aed: totals.vatAmount,
      total_aed: totals.total,
      show_prices: true,
    };
  }

  async function handleCopyQuote(pricedQuote) {
    await navigator.clipboard.writeText(buildPlainTextQuote(pricedQuote));
    setCopiedQuoteId(pricedQuote.id);
    setTimeout(() => setCopiedQuoteId(null), 2000);
  }

  function handleExportCatalog() {
    const blob = new Blob([JSON.stringify(plants, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!signedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF8F2]">
        <form
          onSubmit={handleLogin}
          className="bg-white w-full max-w-sm p-7 rounded-3xl border border-[#E2D9C8] shadow-sm space-y-4"
        >
          <div>
            <Link to="/" className="text-xs text-[#52796F] inline-flex items-center gap-1 mb-3">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
            </Link>
            <h1 className="font-serif text-2xl font-bold text-[#1B4332]">Kahf Greens Admin</h1>
            <p className="text-xs text-[#6B726E]">Sign in to manage plants, prices &amp; quotes</p>
          </div>
          {authError && <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl">{authError}</p>}
          <input
            type="email"
            required
            placeholder="Admin Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2D9C8] text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2D9C8] text-sm"
          />
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#1B4332] text-white font-semibold text-sm cursor-pointer"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F2] pb-16">
      <header className="bg-white border-b border-[#E2D9C8] px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="p-2 rounded-xl hover:bg-[#EFEAE1] text-[#1B4332]">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="font-serif text-xl font-bold text-[#1B4332]">Kahf Greens Admin</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCatalog}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFEAE1] text-xs font-semibold text-[#1B4332] hover:bg-[#E2D9C8] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export catalog.json
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52796F] hover:text-[#1C2822] cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {statusMsg}
          </div>
        )}

        <div className="flex gap-2">
          {[
            { id: 'plants', label: `Plants Catalog (${plants.length})`, icon: Leaf },
            { id: 'quotes', label: `Quote Inquiries (${quotes.length})`, icon: FileText },
            { id: 'settings', label: 'Service Fee & Settings', icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === id ? 'bg-[#1B4332] text-white' : 'bg-white border border-[#E2D9C8] text-[#1C2822]'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {tab === 'plants' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreatePlant}
              className="bg-white p-5 rounded-3xl border border-[#E2D9C8] space-y-4"
            >
              <h2 className="font-serif text-xl font-bold text-[#1B4332]">Add New Plant</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Common Name *"
                  value={newPlant.common_name}
                  onChange={(e) => setNewPlant({ ...newPlant, common_name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                />
                <input
                  placeholder="Scientific Name"
                  value={newPlant.scientific_name}
                  onChange={(e) => setNewPlant({ ...newPlant, scientific_name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                />
                <input
                  placeholder="Arabic Name"
                  dir="rtl"
                  value={newPlant.arabic_name}
                  onChange={(e) => setNewPlant({ ...newPlant, arabic_name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                />
                <select
                  value={newPlant.category}
                  onChange={(e) => setNewPlant({ ...newPlant, category: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                >
                  {PLANT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={newPlant.space_fit}
                  onChange={(e) => setNewPlant({ ...newPlant, space_fit: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                >
                  <option value="balcony">Balcony</option>
                  <option value="backyard">Backyard</option>
                  <option value="both">Both</option>
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Base Price (AED)"
                  value={newPlant.base_price_aed}
                  onChange={(e) => setNewPlant({ ...newPlant, base_price_aed: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFEAE1] text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Compressing WebP...' : 'Upload Image (Auto-WebP)'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Save Plant
                </button>
              </div>
            </form>

            <div className="bg-white rounded-3xl border border-[#E2D9C8] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF8F2] text-xs uppercase text-[#52796F]">
                  <tr>
                    <th className="p-4">Plant</th>
                    <th className="p-4">Space Fit</th>
                    <th className="p-4">Base Price</th>
                    <th className="p-4">Available</th>
                    <th className="p-4 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE1]">
                  {plants.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4">
                        <p className="font-semibold text-[#1C2822]">{p.common_name}</p>
                        <p className="text-xs text-[#6B726E]">{p.category}</p>
                      </td>
                      <td className="p-4">
                        <select
                          value={p.space_fit}
                          onChange={(e) => handleUpdateSpaceFit(p, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#E2D9C8] text-xs"
                        >
                          <option value="balcony">Balcony</option>
                          <option value="backyard">Backyard</option>
                          <option value="both">Both</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <input
                          type="number"
                          defaultValue={p.base_price_aed}
                          onBlur={(e) => handleUpdatePrice(p, e.target.value)}
                          className="w-24 px-2.5 py-1 rounded-lg border border-[#E2D9C8] text-xs"
                        />
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(p)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                            p.is_available !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {p.is_available !== false ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ type: 'plant', item: p })}
                          aria-label={`Delete ${p.common_name}`}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'quotes' && (
          <div className="bg-white rounded-3xl border border-[#E2D9C8] p-5 space-y-3">
            <h2 className="font-serif text-xl font-bold text-[#1B4332]">Saved Quote Inquiries (This Browser)</h2>
            {!quotes.length ? (
              <p className="text-sm text-[#6B726E]">No quotes generated in this browser yet.</p>
            ) : (
              quotes.map((q) => {
                const priced = buildPricedAdminQuote(q);
                const isExpanded = expandedQuoteId === q.id;
                const plainText = buildPlainTextQuote(priced);
                const waTarget = q.customer_phone
                  ? q.customer_phone.replace(/[^\d]/g, '')
                  : settings.whatsapp_number;
                const waUrl = `https://wa.me/${waTarget}?text=${encodeURIComponent(plainText)}`;
                const mailUrl = `mailto:${q.customer_email || settings.contact_email}?subject=${encodeURIComponent(
                  `Kahf Greens Quote ${q.reference_id}`
                )}&body=${encodeURIComponent(plainText)}`;

                return (
                  <div key={q.id} className="rounded-2xl border border-[#EFEAE1] overflow-hidden">
                    <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <button
                        type="button"
                        onClick={() => setExpandedQuoteId(isExpanded ? null : q.id)}
                        className="text-left flex items-center gap-2.5 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#52796F]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#52796F]" />
                        )}
                        <div>
                          <p className="font-bold text-[#1B4332]">{q.reference_id}</p>
                          <p className="text-xs text-[#6B726E]">
                            {q.customer_name || 'Guest'} • {q.customer_phone || 'No phone'} • {q.space_type}
                            {q.created_at ? ` • ${new Date(q.created_at).toLocaleDateString('en-GB')}` : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2.5">
                        <DirhamPrice amount={priced.total_aed} className="font-bold text-[#1B4332]" />
                        {Number(q.total_aed) === 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold">
                            Client Inquiry
                          </span>
                        )}
                        <select
                          value={q.status}
                          onChange={(e) => handleQuoteStatus(q.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#E2D9C8] text-xs"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="archived">Archived</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ type: 'quote', item: q })}
                          aria-label={`Delete quote ${q.reference_id}`}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 bg-[#FAF8F2] border-t border-[#EFEAE1] space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#45524B]">
                          <div>
                            <span className="text-[#6B726E]">Customer:</span>{' '}
                            <strong>{q.customer_name || 'Guest'}</strong>
                          </div>
                          <div>
                            <span className="text-[#6B726E]">Phone:</span>{' '}
                            <strong>{q.customer_phone || '—'}</strong>
                          </div>
                          <div>
                            <span className="text-[#6B726E]">Email:</span>{' '}
                            <strong>{q.customer_email || '—'}</strong>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl border border-[#E2D9C8] p-3.5 space-y-1.5 text-xs">
                          <p className="font-semibold uppercase tracking-wider text-[#52796F] text-[11px] mb-2">
                            Itemized Breakdown (Admin View — Prices Included)
                          </p>
                          {(q.items || []).map((i) => (
                            <div key={`${i.plant_id}-${i.size_label}`} className="flex justify-between gap-2">
                              <span>
                                {i.qty}× {i.name}{' '}
                                <span className="text-[#6B726E]">({i.size_label})</span>
                              </span>
                              <span className="font-medium shrink-0">
                                <DirhamPrice amount={i.unit_price} /> × {i.qty} ={' '}
                                <DirhamPrice amount={i.unit_price * i.qty} className="font-bold" />
                              </span>
                            </div>
                          ))}
                          {(q.addons || []).map((a) => (
                            <div key={a.id} className="flex justify-between gap-2 text-[#45524B]">
                              <span>{a.qty}× {a.name} (Add-on)</span>
                              <DirhamPrice amount={a.price_aed * a.qty} className="font-medium" />
                            </div>
                          ))}
                          <div className="flex justify-between pt-2 border-t border-[#EFEAE1]">
                            <span>Landscaping &amp; Delivery Service</span>
                            <DirhamPrice amount={priced.service_fee_aed} className="font-medium" />
                          </div>
                          <div className="flex justify-between text-[#52796F]">
                            <span>UAE VAT ({settings.vat_rate_percent}%)</span>
                            <DirhamPrice amount={priced.vat_amount_aed} />
                          </div>
                          <div className="flex justify-between pt-2 border-t border-[#E2D9C8] text-sm font-bold text-[#1B4332]">
                            <span>Total Estimate</span>
                            <DirhamPrice amount={priced.total_aed} />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => downloadQuotePdf(priced)}
                            className="px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" /> Send / Export PDF
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Send WhatsApp
                          </a>
                          <a
                            href={mailUrl}
                            className="px-3.5 py-2 rounded-xl bg-white border border-[#E2D9C8] hover:bg-[#EFEAE1] text-[#1C2822] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Mail className="w-3.5 h-3.5" /> Email Quote
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyQuote(priced)}
                            className="px-3.5 py-2 rounded-xl bg-white border border-[#E2D9C8] hover:bg-[#EFEAE1] text-[#1C2822] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedQuoteId === q.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedQuoteId === q.id ? 'Copied!' : 'Copy Quote'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-3xl border border-[#E2D9C8] p-6 max-w-lg space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-[#1B4332]">Pricing &amp; Contact Settings</h2>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F2] border border-[#E2D9C8]">
              <div>
                <p className="text-sm font-bold text-[#1C2822]">Show Prices to Customers</p>
                <p className="text-xs text-[#52796F]">
                  {settings.show_prices !== false
                    ? 'ON — Clients see plant prices, service fee, VAT & totals.'
                    : 'OFF — Prices hidden; clients request quotes by plant name & size only.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.show_prices !== false}
                onClick={handleToggleShowPrices}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition cursor-pointer ${
                  settings.show_prices !== false ? 'bg-[#1B4332]' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${
                    settings.show_prices !== false ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#52796F] mb-1">
                Default Landscaping Service Charge (AED)
              </label>
              <input
                type="number"
                value={settings.default_service_fee_aed}
                onChange={(e) =>
                  setSettings({ ...settings, default_service_fee_aed: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2D9C8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52796F] mb-1">
                UAE VAT Rate (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={settings.vat_rate_percent}
                onChange={(e) =>
                  setSettings({ ...settings, vat_rate_percent: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2D9C8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52796F] mb-1">
                Business WhatsApp Number (no +)
              </label>
              <input
                type="text"
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2D9C8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52796F] mb-1">
                Business Email
              </label>
              <input
                type="email"
                value={settings.contact_email}
                onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2D9C8] text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold cursor-pointer"
            >
              Save Settings
            </button>
          </form>
        )}
      </main>

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-3xl border border-[#E2D9C8] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-xl font-bold text-[#1C2822]">
              Confirm Deletion
            </h3>
            <p className="text-sm text-[#52796F]">
              {pendingDelete.type === 'plant'
                ? `Are you sure you want to delete "${pendingDelete.item.common_name}" from the catalog?`
                : `Are you sure you want to delete quote "${pendingDelete.item.reference_id}"?`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl border border-[#E2D9C8] text-xs font-semibold text-[#1C2822] hover:bg-[#EFEAE1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
