import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { DEFAULT_SETTINGS, PLANT_CATEGORIES, SEED_PLANTS } from '../data/seedCatalog';
import DirhamPrice from '../components/DirhamPrice';

export default function AdminPage() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('plants');

  const [plants, setPlants] = useState(SEED_PLANTS);
  const [quotes, setQuotes] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [statusMsg, setStatusMsg] = useState('');

  const [newPlant, setNewPlant] = useState({
    common_name: '',
    scientific_name: '',
    arabic_name: '',
    category: 'Shrubs',
    space_fit: 'both',
    sunlight: 'Full Dubai Sun',
    water_needs: 'Low',
    pet_friendly: false,
    base_price_aed: 50,
    description: '',
    image_url: '',
  });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session) return;
    loadAdminData();
  }, [session]);

  async function loadAdminData() {
    const [{ data: p }, { data: q }, { data: s }] = await Promise.all([
      supabase.from('plants').select('*').order('created_at', { ascending: false }),
      supabase.from('quotes').select('*').order('created_at', { ascending: false }),
      supabase.from('site_settings').select('*').eq('id', 1).single(),
    ]);
    if (p) setPlants(p);
    if (q) setQuotes(q);
    if (s) setSettings(s);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setUploading(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.19,
        maxWidthOrHeight: 800,
        fileType: 'image/webp',
        useWebWorker: true,
      });
      const filePath = `${Date.now()}-${file.name.replace(/\.[^.]+$/, '')}.webp`;
      const { error } = await supabase.storage.from('plant-images').upload(filePath, compressed, {
        contentType: 'image/webp',
      });
      if (error) throw error;
      const { data } = supabase.storage.from('plant-images').getPublicUrl(filePath);
      setNewPlant((prev) => ({ ...prev, image_url: data.publicUrl }));
      setStatusMsg('Image compressed to WebP (<200KB) and uploaded.');
    } catch (err) {
      setStatusMsg(`Upload error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  async function handleCreatePlant(e) {
    e.preventDefault();
    if (!newPlant.common_name.trim()) return;
    const slug = `${newPlant.common_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const record = {
      slug,
      common_name: newPlant.common_name,
      scientific_name: newPlant.scientific_name || null,
      arabic_name: newPlant.arabic_name || null,
      category: newPlant.category,
      space_fit: newPlant.space_fit,
      sunlight: newPlant.sunlight,
      water_needs: newPlant.water_needs,
      pet_friendly: newPlant.pet_friendly,
      base_price_aed: Number(newPlant.base_price_aed),
      size_variants: [{ label: 'Standard Nursery Pot', price: Number(newPlant.base_price_aed) }],
      description: newPlant.description,
      image_urls: newPlant.image_url ? [newPlant.image_url] : [],
      source_app: 'uae_addition',
      is_available: true,
    };

    if (supabase) {
      const { error } = await supabase.from('plants').insert([record]);
      if (error) return setStatusMsg(error.message);
      await loadAdminData();
    } else {
      setPlants((prev) => [{ id: slug, ...record }, ...prev]);
    }
    setNewPlant({ ...newPlant, common_name: '', scientific_name: '', arabic_name: '', description: '', image_url: '' });
    setStatusMsg('Plant added.');
  }

  async function handleToggleAvailability(plant) {
    const next = !plant.is_available;
    if (supabase) {
      await supabase.from('plants').update({ is_available: next }).eq('id', plant.id);
      await loadAdminData();
    } else {
      setPlants((prev) => prev.map((p) => (p.id === plant.id ? { ...p, is_available: next } : p)));
    }
  }

  async function handleUpdateSpaceFit(plant, space_fit) {
    if (supabase) {
      await supabase.from('plants').update({ space_fit }).eq('id', plant.id);
      await loadAdminData();
    } else {
      setPlants((prev) => prev.map((p) => (p.id === plant.id ? { ...p, space_fit } : p)));
    }
  }

  async function handleUpdatePrice(plant, price) {
    const val = Number(price);
    if (Number.isNaN(val) || val < 0) return;
    if (supabase) {
      await supabase.from('plants').update({ base_price_aed: val }).eq('id', plant.id);
      await loadAdminData();
    } else {
      setPlants((prev) => prev.map((p) => (p.id === plant.id ? { ...p, base_price_aed: val } : p)));
    }
  }

  async function handleToggleShowPrices() {
    const next = settings.show_prices === false;
    setSettings((prev) => ({ ...prev, show_prices: next }));
    if (supabase) {
      const { error } = await supabase
        .from('site_settings')
        .update({ show_prices: next })
        .eq('id', 1);
      if (error) {
        setSettings((prev) => ({ ...prev, show_prices: !next }));
        setStatusMsg(`Failed to update price visibility: ${error.message}`);
        return;
      }
    }
    setStatusMsg(
      next
        ? 'Customer prices are now ON.'
        : 'Customer prices are now OFF (inquiry-only by name & size).'
    );
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    if (supabase) {
      const { error } = await supabase
        .from('site_settings')
        .update({
          default_service_fee_aed: Number(settings.default_service_fee_aed),
          vat_rate_percent: Number(settings.vat_rate_percent),
          whatsapp_number: settings.whatsapp_number,
          contact_email: settings.contact_email,
          show_prices: settings.show_prices !== false,
        })
        .eq('id', 1);
      if (error) {
        setStatusMsg(`Settings error: ${error.message}`);
        return;
      }
    }
    setStatusMsg('Settings saved.');
  }

  async function handleQuoteStatus(id, status) {
    if (supabase) {
      await supabase.from('quotes').update({ status }).eq('id', id);
      await loadAdminData();
    }
  }

  if (isSupabaseConfigured && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F4EF]">
        <form
          onSubmit={handleLogin}
          className="bg-white w-full max-w-sm p-7 rounded-3xl border border-[#E2D9C8] shadow-sm space-y-4"
        >
          <div>
            <Link to="/" className="text-xs text-[#52796F] inline-flex items-center gap-1 mb-3">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
            </Link>
            <h1 className="font-serif text-2xl font-bold text-[#1B4332]">Kahf Greens Admin</h1>
            <p className="text-xs text-[#6B726E]">Sign in with your Supabase Admin account</p>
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
    <div className="min-h-screen bg-[#F7F4EF] pb-16">
      <header className="bg-white border-b border-[#E2D9C8] px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="p-2 rounded-xl hover:bg-[#EFEAE1] text-[#1B4332]">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="font-serif text-xl font-bold text-[#1B4332]">Kahf Greens Admin</h1>
        </div>
        {session && (
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52796F] hover:text-[#1C2822] cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        )}
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {!isSupabaseConfigured && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Local Preview Mode:</strong> Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> to enable live PostgreSQL persistence, Auth, and WebP Storage uploads.
          </div>
        )}

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {statusMsg}
          </div>
        )}

        <div className="flex gap-2">
          {[
            { id: 'plants', label: 'Plants Catalog', icon: Leaf },
            { id: 'quotes', label: 'Quote Inquiries', icon: FileText },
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
                  {uploading ? 'Compressing WebP...' : 'Upload Image (Auto-WebP <200KB)'}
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
                <thead className="bg-[#F7F4EF] text-xs uppercase text-[#52796F]">
                  <tr>
                    <th className="p-4">Plant</th>
                    <th className="p-4">Space Fit</th>
                    <th className="p-4">Base Price</th>
                    <th className="p-4">Available</th>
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
                            p.is_available ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {p.is_available ? 'Active' : 'Hidden'}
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
            <h2 className="font-serif text-xl font-bold text-[#1B4332]">Saved Quote Inquiries</h2>
            {!quotes.length ? (
              <p className="text-sm text-[#6B726E]">No saved quotes yet.</p>
            ) : (
              quotes.map((q) => (
                <div key={q.id} className="p-4 rounded-2xl border border-[#EFEAE1] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#1B4332]">{q.reference_id}</p>
                    <p className="text-xs text-[#6B726E]">
                      {q.customer_name || 'Guest'} • {q.customer_phone || 'No phone'} • {q.space_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {Number(q.total_aed) > 0 ? (
                      <DirhamPrice amount={q.total_aed} className="font-bold text-[#1B4332]" />
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                        Inquiry (No Prices)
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
                  </div>
                </div>
              ))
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
    </div>
  );
}
