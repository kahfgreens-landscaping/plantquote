/**
 * Kahf Greens — Catalog Unification & Supabase Seeder
 * Unifies balcony-landscaping-catalog + uae-landscaping into supabase/unified-seed.json
 * and optionally seeds Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPS_DIR = path.resolve(ROOT, '..');

function mapBalconyCategory(cat = '') {
  const c = cat.toLowerCase();
  if (c.includes('tree')) return 'Trees';
  if (c.includes('climber')) return 'Climbers';
  if (c.includes('shrub')) return 'Shrubs';
  if (c.includes('palm')) return 'Palms';
  return 'Indoor/Balcony';
}

function mapVillaCategory(cat = '') {
  const c = cat.toLowerCase();
  if (c.includes('palm')) return 'Palms';
  if (c.includes('climber')) return 'Climbers';
  if (c.includes('soil cover') || c.includes('turf')) return 'Groundcovers';
  if (c.includes('flower')) return 'Shrubs';
  return 'Trees';
}

function mapSunlight(spec = '') {
  const s = spec.toLowerCase();
  if (s.includes('full')) return 'Full Dubai Sun';
  if (s.includes('partial') || s.includes('filtered')) return 'Partial Shade';
  return 'Shaded Balcony';
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function run() {
  const balconyMod = await import(
    pathToFileURL(path.join(APPS_DIR, 'balcony-landscaping-catalog/src/data/plantsData.js')).href
  );
  const villaMod = await import(
    pathToFileURL(path.join(APPS_DIR, 'uae-landscaping/src/data/plants.js')).href
  );

  const seenSlugs = new Set();
  const unified = [];

  for (const p of balconyMod.plantsData || []) {
    const slug = slugify(`${p.commonName}-${p.id}`);
    if (seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    unified.push({
      slug,
      common_name: p.commonName,
      scientific_name: p.scientificName || null,
      arabic_name: null,
      category: mapBalconyCategory(p.category),
      space_fit: 'balcony',
      sunlight: mapSunlight(p.lightSpec),
      water_needs: 'Moderate',
      pet_friendly: false,
      base_price_aed: Number(p.minPrice) || 45,
      size_variants: (p.sizes || []).map((s) => ({
        label: s.size,
        price: Number(String(s.priceAED).split('–')[0].replace(/[^\d.]/g, '')) || Number(p.minPrice) || 45,
      })),
      description: p.description || '',
      image_urls: p.images || [],
      source_app: 'balcony',
      price_benchmark_source: 'local_market',
      is_available: true,
    });
  }

  for (const p of villaMod.allPlants || []) {
    const slug = slugify(`${p.commonName}-${p.id}`);
    if (seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    unified.push({
      slug,
      common_name: p.commonName,
      scientific_name: p.scientificName || null,
      arabic_name: p.arabicName || null,
      category: mapVillaCategory(p.category),
      space_fit: 'backyard',
      sunlight: 'Full Dubai Sun',
      water_needs: 'Low',
      pet_friendly: false,
      base_price_aed: 85, // Default villa baseline; adjust in /admin
      size_variants: [{ label: 'Standard Nursery Pot', price: 85 }],
      description: p.description || '',
      image_urls: p.image ? [p.image] : [],
      source_app: 'villa',
      price_benchmark_source: 'local_market',
      is_available: true,
    });
  }

  const outPath = path.join(ROOT, 'supabase/unified-seed.json');
  fs.writeFileSync(outPath, JSON.stringify(unified, null, 2));
  console.log(`Generated ${unified.length} unified plant records at ${outPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
