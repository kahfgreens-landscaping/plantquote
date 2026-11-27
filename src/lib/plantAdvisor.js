/**
 * Kahf Greens — Zero-Cost Client-Side Plant & Quote Advisor
 * Parses natural-language needs + guided quick-replies and scores the live 279-plant catalog.
 */

export function parseUserPreferences(text = '', currentPrefs = {}) {
  const t = text.toLowerCase();
  const next = { ...currentPrefs };

  if (/\b(balcon(?:y|ies)|terraces?|apartments?|flats?|patios?|penthouses?)\b/.test(t)) next.space = 'balcony';
  if (/\b(villas?|backyards?|gardens?|yards?|lawns?|courtyards?)\b/.test(t)) next.space = 'backyard';

  if (/\b(full sun|direct sun|very sunny|hot sun|sunny)\b/.test(t)) next.sunlight = 'Full Dubai Sun';
  else if (/\b(partial|morning sun|filtered|half sun)\b/.test(t)) next.sunlight = 'Partial Shade';
  else if (/\b(shade|shaded|indoor|no sun|dark)\b/.test(t)) next.sunlight = 'Shaded Balcony';

  if (/\b(low water|drought|easy|minimal|rarely|busy|travel)\b/.test(t)) next.water = 'Low';
  else if (/\b(moderate|regular|lush|tropical)\b/.test(t)) next.water = 'Moderate';

  if (/\b(pets?|cats?|dogs?|safe for pets|non[- ]?toxic)\b/.test(t)) next.petFriendly = true;
  if (/\b(no pets|doesn't matter|any pet)\b/.test(t)) next.petFriendly = false;

  if (/\b(flowers?|blooms?|colou?rs?|bougainvillea|jasmine|hibiscus|frangipani)\b/.test(t)) {
    next.style = 'flowering';
  } else if (/\b(privacy|hedges?|screens?|ficus|wall)\b/.test(t)) {
    next.style = 'privacy';
  } else if (/\b(palms?|tropical|resort)\b/.test(t)) {
    next.style = 'palms';
  } else if (/\b(trees?|shade trees?|ghaf|neem|fruit)\b/.test(t)) {
    next.style = 'trees';
  } else if (/\b(succulents?|cact(?:us|i)|aloe|jade)\b/.test(t)) {
    next.style = 'succulents';
  }

  const budgetMatch = t.match(/(?:under|below|max|budget)\s*(?:aed)?\s*(\d{2,5})/i);
  if (budgetMatch) next.maxUnitPrice = Number(budgetMatch[1]);

  return next;
}

export function recommendPlants(plants = [], prefs = {}, limit = 4) {
  const scored = plants
    .filter((p) => {
      if (!p.is_available) return false;
      if (prefs.space === 'balcony' && !['balcony', 'both'].includes(p.space_fit)) return false;
      if (prefs.space === 'backyard' && !['backyard', 'both'].includes(p.space_fit)) return false;
      if (prefs.petFriendly && !p.pet_friendly) return false;
      if (prefs.maxUnitPrice && Number(p.base_price_aed) > prefs.maxUnitPrice) return false;
      return true;
    })
    .map((p) => {
      let score = 0;
      if (prefs.sunlight && p.sunlight === prefs.sunlight) score += 5;
      if (prefs.water && p.water_needs === prefs.water) score += 3;

      const text = `${p.common_name} ${p.category} ${p.description || ''}`.toLowerCase();
      if (prefs.style === 'flowering' && /flower|bloom|bougainvillea|jasmine|hibiscus|plumeria|frangipani|shrub|climber/.test(text)) {
        score += 6;
      }
      if (prefs.style === 'privacy' && /hedge|screen|ficus|bamboo|privacy|climber/.test(text)) {
        score += 6;
      }
      if (prefs.style === 'palms' && p.category === 'Palms') score += 7;
      if (prefs.style === 'trees' && p.category === 'Trees') score += 7;
      if (prefs.style === 'succulents' && (p.category === 'Succulents' || /aloe|jade|agave|cactus/.test(text))) {
        score += 7;
      }

      // Slight preference for plants with multiple size options
      if ((p.size_variants || []).length >= 2) score += 1;
      return { plant: p, score };
    })
    .sort((a, b) => b.score - a.score || Number(a.plant.base_price_aed) - Number(b.plant.base_price_aed));

  return scored.slice(0, limit).map((s) => s.plant);
}

export function getNextQuestion(prefs = {}) {
  if (!prefs.space) {
    return {
      key: 'space',
      message: 'Welcome to Kahf Greens! To recommend the best Dubai-hardy plants, where are we planting?',
      options: [
        { label: 'Balcony / Terrace', patch: { space: 'balcony' } },
        { label: 'Villa Garden / Backyard', patch: { space: 'backyard' } },
      ],
    };
  }
  if (!prefs.sunlight) {
    return {
      key: 'sunlight',
      message: `Got it — ${prefs.space === 'balcony' ? 'a balcony or terrace' : 'a villa garden'}. How much sunlight does the spot get?`,
      options: [
        { label: 'Full Dubai Sun (6+ hrs)', patch: { sunlight: 'Full Dubai Sun' } },
        { label: 'Partial Shade', patch: { sunlight: 'Partial Shade' } },
        { label: 'Mostly Shaded', patch: { sunlight: 'Shaded Balcony' } },
      ],
    };
  }
  if (!prefs.water) {
    return {
      key: 'water',
      message: 'How often would you like to water or maintain these plants?',
      options: [
        { label: 'Low Maintenance (1–2×/wk)', patch: { water: 'Low' } },
        { label: 'Moderate (Lush, 3–4×/wk)', patch: { water: 'Moderate' } },
      ],
    };
  }
  if (prefs.petFriendly === undefined) {
    return {
      key: 'petFriendly',
      message: 'Do you have pets (cats/dogs) that might nibble on leaves, and what style do you prefer?',
      options: [
        { label: 'Yes — Pet-Safe Only', patch: { petFriendly: true } },
        { label: 'No Pets — Show All', patch: { petFriendly: false } },
        { label: 'Flowering & Colorful', patch: { petFriendly: false, style: 'flowering' } },
        { label: 'Privacy Hedge / Palms', patch: { petFriendly: false, style: 'privacy' } },
      ],
    };
  }
  return null;
}
