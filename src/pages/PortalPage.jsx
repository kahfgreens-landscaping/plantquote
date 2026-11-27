import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Trees,
  Search,
  ShoppingBag,
  Sun,
  Droplets,
  PawPrint,
  Plus,
  SlidersHorizontal,
  Phone,
  Mail,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_ADDONS,
  DEFAULT_SETTINGS,
  PLANT_CATEGORIES,
  SEED_PLANTS,
} from '../data/seedCatalog';
import { supabase } from '../lib/supabase';
import { calculateQuoteTotals } from '../lib/quoteUtils';
import { getPlantCarePoints } from '../lib/plantCare';
import DirhamPrice from '../components/DirhamPrice';
import PlantModal from '../components/PlantModal';
import QuoteDrawer from '../components/QuoteDrawer';
import PlantAdvisorChat from '../components/PlantAdvisorChat';

const QUOTE_STORAGE_KEY = 'kahfgreens_quote_v1';
const PAGE_SIZE = 24;

const CATEGORY_BADGE_COLORS = {
  Palms: 'bg-emerald-100/95 text-emerald-900',
  Trees: 'bg-teal-100/95 text-teal-900',
  Shrubs: 'bg-amber-100/95 text-amber-900',
  Climbers: 'bg-rose-100/95 text-rose-900',
  Groundcovers: 'bg-lime-100/95 text-lime-900',
  Succulents: 'bg-cyan-100/95 text-cyan-900',
  'Indoor/Balcony': 'bg-green-100/95 text-green-900',
};

function loadStoredQuote() {
  try {
    const raw = localStorage.getItem(QUOTE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { items: [], addons: {} };
  } catch {
    return { items: [], addons: {} };
  }
}

export default function PortalPage() {
  const [plants, setPlants] = useState(SEED_PLANTS);
  const [addons, setAddons] = useState(DEFAULT_ADDONS);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const [spaceFit, setSpaceFit] = useState('all');
  const [sunlight, setSunlight] = useState('All');
  const [water, setWater] = useState('All');
  const [petFriendlyOnly, setPetFriendlyOnly] = useState(false);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [activePlant, setActivePlant] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteItems, setQuoteItems] = useState(() => loadStoredQuote().items || []);
  const [selectedAddons, setSelectedAddons] = useState(() => loadStoredQuote().addons || {});

  useEffect(() => {
    try {
      localStorage.setItem(
        QUOTE_STORAGE_KEY,
        JSON.stringify({ items: quoteItems, addons: selectedAddons })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [quoteItems, selectedAddons]);

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const [{ data: pData }, { data: aData }, { data: sData }] = await Promise.all([
        supabase.from('plants').select('*').eq('is_available', true).order('common_name'),
        supabase.from('addons').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('site_settings').select('*').eq('id', 1).single(),
      ]);
      if (pData?.length) setPlants(pData);
      if (aData?.length) setAddons(aData);
      if (sData) setSettings(sData);
    })();
  }, []);

  const hasActiveFilters =
    spaceFit !== 'all' ||
    sunlight !== 'All' ||
    water !== 'All' ||
    petFriendlyOnly ||
    category !== 'All' ||
    search.trim() !== '';

  function resetFilters() {
    setSpaceFit('all');
    setSunlight('All');
    setWater('All');
    setPetFriendlyOnly(false);
    setCategory('All');
    setSearch('');
    setVisibleCount(PAGE_SIZE);
  }

  const filteredPlants = useMemo(() => {
    const list = plants.filter((p) => {
      if (spaceFit === 'balcony' && !['balcony', 'both'].includes(p.space_fit)) return false;
      if (spaceFit === 'backyard' && !['backyard', 'both'].includes(p.space_fit)) return false;
      if (sunlight !== 'All' && p.sunlight !== sunlight) return false;
      if (water !== 'All' && p.water_needs !== water) return false;
      if (petFriendlyOnly && !p.pet_friendly) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${p.common_name} ${p.scientific_name || ''} ${p.arabic_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => Number(a.base_price_aed) - Number(b.base_price_aed));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => Number(b.base_price_aed) - Number(a.base_price_aed));
    }
    if (sortBy === 'name_asc') {
      return [...list].sort((a, b) => a.common_name.localeCompare(b.common_name));
    }
    return list;
  }, [plants, spaceFit, sunlight, water, petFriendlyOnly, category, search, sortBy]);

  const visiblePlants = filteredPlants.slice(0, visibleCount);

  function selectSpace(space) {
    setSpaceFit(space);
    setVisibleCount(PAGE_SIZE);
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleAddToQuote(plant, variant) {
    const chosen = variant || plant.size_variants?.[0] || {
      label: 'Standard Pot',
      price: plant.base_price_aed,
    };
    setQuoteItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.plant_id === plant.id && i.size_label === chosen.label
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          plant_id: plant.id,
          name: plant.common_name,
          size_label: chosen.label,
          unit_price: Number(chosen.price),
          qty: 1,
        },
      ];
    });
  }

  function handleUpdateQty(plantId, sizeLabel, delta) {
    setQuoteItems((prev) =>
      prev
        .map((i) =>
          i.plant_id === plantId && i.size_label === sizeLabel
            ? { ...i, qty: i.qty + delta }
            : i
        )
        .filter((i) => i.qty > 0)
    );
  }

  function handleRemoveItem(plantId, sizeLabel) {
    setQuoteItems((prev) =>
      prev.filter((i) => !(i.plant_id === plantId && i.size_label === sizeLabel))
    );
  }

  function handleToggleAddon(addonId, delta) {
    setSelectedAddons((prev) => ({
      ...prev,
      [addonId]: Math.max(0, (prev[addonId] || 0) + delta),
    }));
  }

  const activeAddonsList = addons
    .filter((a) => (selectedAddons[a.id] || 0) > 0)
    .map((a) => ({ ...a, qty: selectedAddons[a.id] }));

  const totals = calculateQuoteTotals({
    items: quoteItems,
    addons: activeAddonsList,
    serviceFee: settings.default_service_fee_aed,
    includeVat: true,
    vatRate: settings.vat_rate_percent,
  });

  const showPrices = settings.show_prices !== false;
  const itemCount = quoteItems.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="min-h-screen flex flex-col botanical-bg">
      {/* Top Navbar (No /admin link — direct URL only) */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-emerald-900/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Kahf Greens Logo"
              className="h-10 w-auto object-contain"
            />
            <div className="hidden sm:block">
              <span className="font-serif text-lg font-bold text-[#1B4332] tracking-tight block leading-none">
                Kahf Greens
              </span>
              <span className="text-[11px] text-[#52796F]">
                Al Kahf Al Akhdar Landscaping • Since 2004
              </span>
            </div>
          </a>

          <button
            type="button"
            onClick={() => setQuoteOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#23533E] transition cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Quote</span>
            {itemCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white text-[#1B4332] text-xs font-bold">
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Step 1: Compact Landscaped Hero Gate */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-7">
          <div className="relative rounded-3xl overflow-hidden shadow-lg border border-emerald-950/15">
            <img
              src="/hero-garden.webp"
              alt="Dubai landscaped garden sanctuary"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0C261B]/92 via-[#123828]/80 to-[#123828]/55" />

            <div className="relative z-10 p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left: Headline + Inline 3-Step Pills */}
              <div className="lg:col-span-6 space-y-4 text-white">
                <span className="inline-block px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-emerald-200 text-[11px] font-bold tracking-wider uppercase border border-white/15">
                  Dubai Climate-Tested Botanicals • Instant Quote
                </span>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight">
                  Bring living <span className="text-amber-300">greens &amp; blooms</span> to your Dubai space.
                </h1>
                <p className="text-emerald-100/90 text-sm max-w-lg">
                  Pick your space to filter heat-hardy plants matched to your sunlight and build an instant quote.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/15 font-medium">
                    <span className="w-4 h-4 rounded-full bg-emerald-400 text-[#0C261B] text-[10px] font-bold flex items-center justify-center">1</span>
                    Pick Space
                  </span>
                  <span className="text-white/50">→</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/15 font-medium">
                    <span className="w-4 h-4 rounded-full bg-lime-300 text-[#0C261B] text-[10px] font-bold flex items-center justify-center">2</span>
                    Select Plants
                  </span>
                  <span className="text-white/50">→</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/15 font-medium">
                    <span className="w-4 h-4 rounded-full bg-amber-300 text-[#0C261B] text-[10px] font-bold flex items-center justify-center">3</span>
                    Instant Quote
                  </span>
                </div>
              </div>

              {/* Right: Compact Modern Space Gate Cards */}
              <div className="lg:col-span-6 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  Start Here — Choose Your Space
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => selectSpace('balcony')}
                    className={`group text-left p-4 sm:p-5 rounded-2xl border backdrop-blur-md transition cursor-pointer flex flex-col justify-between ${
                      spaceFit === 'balcony'
                        ? 'bg-emerald-500/30 text-white border-emerald-300 shadow-lg'
                        : 'bg-white/95 hover:bg-white text-[#1C2822] border-white/40 shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            spaceFit === 'balcony' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#1B4332]'
                          }`}
                        >
                          <Building2 className="w-4 h-4" />
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            spaceFit === 'balcony'
                              ? 'bg-white/20 text-white'
                              : 'bg-[#EFEAE1] text-[#1B4332]'
                          }`}
                        >
                          Apartments
                        </span>
                      </div>
                      <h2 className="font-serif text-xl font-bold leading-snug mb-1">
                        Balcony &amp; Terrace
                      </h2>
                      <p className={`text-xs leading-relaxed ${spaceFit === 'balcony' ? 'text-white/85' : 'text-[#52796F]'}`}>
                        Wind-tolerant foliage, compact pots &amp; shaded balcony plants.
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-current/10 flex items-center justify-between text-[11px] font-bold">
                      <span>Balcony Plants</span>
                      <span className="group-hover:translate-x-1 transition">Browse →</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectSpace('backyard')}
                    className={`group text-left p-4 sm:p-5 rounded-2xl border backdrop-blur-md transition cursor-pointer flex flex-col justify-between ${
                      spaceFit === 'backyard'
                        ? 'bg-emerald-500/30 text-white border-emerald-300 shadow-lg'
                        : 'bg-white/95 hover:bg-white text-[#1C2822] border-white/40 shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            spaceFit === 'backyard' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          <Trees className="w-4 h-4" />
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            spaceFit === 'backyard'
                              ? 'bg-white/20 text-white'
                              : 'bg-[#EFEAE1] text-[#1B4332]'
                          }`}
                        >
                          Villas
                        </span>
                      </div>
                      <h2 className="font-serif text-xl font-bold leading-snug mb-1">
                        Villa &amp; Backyard
                      </h2>
                      <p className={`text-xs leading-relaxed ${spaceFit === 'backyard' ? 'text-white/85' : 'text-[#52796F]'}`}>
                        Heat-hardy palms, privacy hedges, climbers &amp; groundcovers.
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-current/10 flex items-center justify-between text-[11px] font-bold">
                      <span>Villa Plants</span>
                      <span className="group-hover:translate-x-1 transition">Browse →</span>
                    </div>
                  </button>
                </div>

                <div className="text-xs text-emerald-100/90 pt-0.5">
                  Not sure yet?{' '}
                  <button
                    type="button"
                    onClick={() => selectSpace('all')}
                    className="font-semibold text-amber-300 underline cursor-pointer"
                  >
                    Browse all {plants.length} Dubai plants ↓
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Catalog & Filters */}
        <section id="catalog-section" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 pb-16">
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-[#E2D9C8] space-y-4">
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Search by plant name, botanical name, or Arabic name..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <SlidersHorizontal className="w-4 h-4 text-[#52796F] hidden sm:block" />
                <select
                  value={spaceFit}
                  onChange={(e) => setSpaceFit(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F7F4EF] border border-[#E2D9C8] text-xs font-medium"
                >
                  <option value="all">Space: All</option>
                  <option value="balcony">Balcony Fit</option>
                  <option value="backyard">Backyard Fit</option>
                </select>

                <select
                  value={sunlight}
                  onChange={(e) => setSunlight(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F7F4EF] border border-[#E2D9C8] text-xs font-medium"
                >
                  <option value="All">Sunlight: Any</option>
                  <option value="Full Dubai Sun">Full Dubai Sun</option>
                  <option value="Partial Shade">Partial Shade</option>
                  <option value="Shaded Balcony">Shaded Balcony</option>
                </select>

                <select
                  value={water}
                  onChange={(e) => setWater(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F7F4EF] border border-[#E2D9C8] text-xs font-medium"
                >
                  <option value="All">Water: Any</option>
                  <option value="Low">Low Water</option>
                  <option value="Moderate">Moderate Water</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F7F4EF] border border-[#E2D9C8] text-xs font-medium"
                >
                  <option value="featured">Sort: Featured</option>
                  {showPrices && <option value="price_asc">Price: Low to High</option>}
                  {showPrices && <option value="price_desc">Price: High to Low</option>}
                  <option value="name_asc">Name: A–Z</option>
                </select>

                <button
                  type="button"
                  onClick={() => setPetFriendlyOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    petFriendlyOnly
                      ? 'bg-[#1B4332] text-white border-[#1B4332]'
                      : 'bg-[#F7F4EF] text-[#1C2822] border-[#E2D9C8]'
                  }`}
                >
                  <PawPrint className="w-3.5 h-3.5" /> Pet-Friendly
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#52796F] hover:text-[#1B4332] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {['All', ...PLANT_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      category === cat
                        ? 'bg-[#1B4332] text-white'
                        : 'bg-[#EFEAE1] text-[#1C2822] hover:bg-[#E2D9C8]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[#6B726E] whitespace-nowrap hidden sm:block">
                {filteredPlants.length} plants
              </span>
            </div>
          </div>

          {!filteredPlants.length ? (
            <div className="bg-white rounded-3xl border border-[#E2D9C8] p-12 text-center space-y-3">
              <p className="font-serif text-2xl text-[#1C2822]">No matching plants found</p>
              <p className="text-sm text-[#6B726E]">
                Try clearing one or more filters to explore all {plants.length} Dubai-tested plants.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold cursor-pointer"
              >
                Show All Plants
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visiblePlants.map((plant) => {
                  const carePoints = getPlantCarePoints(plant);
                  return (
                    <div
                      key={plant.id}
                      className="bg-white rounded-3xl border border-[#E2D9C8] overflow-hidden flex flex-col hover:shadow-md transition"
                    >
                      <div
                        className="relative h-52 bg-[#EFEAE1] cursor-pointer"
                        onClick={() => setActivePlant(plant)}
                      >
                        <img
                          src={plant.image_urls?.[0] || '/logo.png'}
                          alt={plant.common_name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = '/logo.png';
                            e.currentTarget.className = 'w-full h-full object-contain p-8 opacity-40';
                          }}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs ${
                            CATEGORY_BADGE_COLORS[plant.category] || 'bg-white/90 text-[#1B4332]'
                          }`}
                        >
                          {plant.category}
                        </span>
                        {plant.pet_friendly && (
                          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-600 text-white inline-flex items-center gap-1">
                            <PawPrint className="w-3 h-3" /> Pet-Safe
                          </span>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3
                              onClick={() => setActivePlant(plant)}
                              className="font-serif text-xl font-bold text-[#1C2822] cursor-pointer hover:text-[#1B4332]"
                            >
                              {plant.common_name}
                            </h3>
                            {plant.arabic_name && (
                              <span className="text-xs text-[#52796F]" dir="rtl">
                                {plant.arabic_name}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6B726E] italic">{plant.scientific_name}</p>

                          {/* Care & Requirements Points */}
                          <ul className="mt-3 space-y-1 text-[11px] text-[#45524B]">
                            <li className="flex items-center gap-1.5">
                              <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span className="truncate">{carePoints[0].value}</span>
                            </li>
                            <li className="flex items-center gap-1.5">
                              <Droplets className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                              <span className="truncate">{carePoints[1].value}</span>
                            </li>
                          </ul>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-[#EFEAE1]">
                          {showPrices ? (
                            <div>
                              <span className="text-[11px] text-[#6B726E] block">From</span>
                              <DirhamPrice
                                amount={plant.base_price_aed}
                                className="text-lg font-bold text-[#1B4332]"
                              />
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-[#52796F]">
                              Quote on Request
                            </span>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setActivePlant(plant)}
                              className="px-3 py-2 rounded-xl border border-[#E2D9C8] text-xs font-semibold hover:bg-[#EFEAE1] cursor-pointer"
                            >
                              Care &amp; Sizes
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddToQuote(plant)}
                              className="px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {visibleCount < filteredPlants.length && (
                <div className="text-center pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="px-6 py-3 rounded-2xl bg-white border border-[#E2D9C8] hover:border-[#1B4332] text-sm font-semibold text-[#1B4332] cursor-pointer"
                  >
                    Load More Plants ({filteredPlants.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Footer with Kahf Greens details from kahfgreens.ae */}
      <footer className="bg-[#1B4332] text-white/90 border-t border-[#143326] pb-24 sm:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <img
              src="/logo-white.png"
              alt="Kahf Greens"
              className="h-11 w-auto object-contain"
            />
            <p className="text-xs text-white/75 leading-relaxed">
              Al Kahf Al Akhdar Landscaping and Gardening Works LLC — Sustainable desert
              landscaping, balcony sky gardens, and smart irrigation across Dubai &amp; the UAE
              since 2004.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <h4 className="font-semibold uppercase tracking-wider text-white mb-3">
              Services &amp; Compliance
            </h4>
            <p className="text-white/75">Balcony &amp; Terrace Oasis Design</p>
            <p className="text-white/75">Villa Gardens, Pergolas &amp; Smart Drip Irrigation</p>
            <p className="text-white/75">Dubai Municipality &amp; DEWA-Compliant Plantings</p>
            <a
              href="https://kahfgreens.ae"
              target="_blank"
              rel="noreferrer"
              className="inline-block text-emerald-300 hover:underline pt-1"
            >
              Visit kahfgreens.ae →
            </a>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="font-semibold uppercase tracking-wider text-white mb-3">
              Contact Dubai HQ
            </h4>
            <p className="flex items-start gap-2 text-white/80">
              <MapPin className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>Ras Al Khor Industrial 2, Dubai, United Arab Emirates</span>
            </p>
            <p className="flex items-center gap-2 text-white/80">
              <Phone className="w-4 h-4 shrink-0 text-emerald-300" />
              <a href="tel:+97142240733" className="hover:underline">+971 4 224 0733</a>
              <span>•</span>
              <a href="tel:+971565096880" className="hover:underline">+971 56 509 6880</a>
            </p>
            <p className="flex items-center gap-2 text-white/80">
              <Mail className="w-4 h-4 shrink-0 text-emerald-300" />
              <a href="mailto:info@kahfgreens.ae" className="hover:underline">info@kahfgreens.ae</a>
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 border-t border-white/10 text-[11px] text-white/60 flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} Al Kahf Al Akhdar Landscaping and Gardening Works LLC. All rights reserved.</span>
          <span>Serving all 7 Emirates • Free-Tier Instant Quote Portal</span>
        </div>
      </footer>

      {/* Sticky Bottom Quote Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => setQuoteOpen(true)}
            className="w-full px-5 py-3.5 rounded-2xl bg-[#1B4332] text-white shadow-xl flex items-center justify-between hover:bg-[#23533E] transition cursor-pointer border border-white/15"
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="w-5 h-5" />
              <div className="text-left">
                <p className="text-sm font-bold">{itemCount} plant(s) in quote</p>
                <p className="text-[11px] text-white/80">
                  {showPrices ? (
                    <>
                      Includes <DirhamPrice amount={settings.default_service_fee_aed} /> service charge
                    </>
                  ) : (
                    'Ready to request pricing by name & size'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 font-bold text-base">
              {showPrices && <DirhamPrice amount={totals.total} />}
              <span className="text-xs bg-white/15 px-2.5 py-1 rounded-lg">Review →</span>
            </div>
          </button>
        </div>
      )}

      {activePlant && (
        <PlantModal
          plant={activePlant}
          onClose={() => setActivePlant(null)}
          onAdd={handleAddToQuote}
          showPrices={showPrices}
        />
      )}

      <QuoteDrawer
        isOpen={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        items={quoteItems}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        addonsList={addons}
        selectedAddons={selectedAddons}
        onToggleAddon={handleToggleAddon}
        settings={settings}
        spaceType={spaceFit === 'backyard' ? 'backyard' : 'balcony'}
      />

      <PlantAdvisorChat
        plants={plants}
        quoteItems={quoteItems}
        onAddPlant={handleAddToQuote}
        onOpenQuote={() => setQuoteOpen(true)}
        showPrices={showPrices}
      />
    </div>
  );
}
