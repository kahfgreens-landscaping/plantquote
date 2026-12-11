const KEYS = {
  PLANTS: 'kahfgreens_plants_override_v1',
  SETTINGS: 'kahfgreens_settings_v1',
  QUOTES: 'kahfgreens_quotes_v1',
  ADMIN_AUTH: 'kahfgreens_admin_auth_v1',
};

export function loadPlants(baseCatalog) {
  try {
    const raw = localStorage.getItem(KEYS.PLANTS);
    if (!raw) return baseCatalog;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : baseCatalog;
  } catch {
    return baseCatalog;
  }
}

export function savePlants(plants) {
  try {
    localStorage.setItem(KEYS.PLANTS, JSON.stringify(plants));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(defaults) {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadQuotes() {
  try {
    const raw = localStorage.getItem(KEYS.QUOTES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function appendQuote(quote) {
  const existing = loadQuotes();
  const next = [{ ...quote, id: quote.reference_id }, ...existing].slice(0, 100);
  try {
    localStorage.setItem(KEYS.QUOTES, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function updateQuoteStatus(id, status) {
  const next = loadQuotes().map((q) => (q.id === id ? { ...q, status } : q));
  try {
    localStorage.setItem(KEYS.QUOTES, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteQuote(id) {
  const next = loadQuotes().filter((q) => q.id !== id);
  try {
    localStorage.setItem(KEYS.QUOTES, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function isLocalAdminSignedIn() {
  return localStorage.getItem(KEYS.ADMIN_AUTH) === '1';
}

export function setLocalAdminSignedIn(val) {
  if (val) localStorage.setItem(KEYS.ADMIN_AUTH, '1');
  else localStorage.removeItem(KEYS.ADMIN_AUTH);
}
