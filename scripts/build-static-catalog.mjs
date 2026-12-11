/**
 * Kahf Greens — Build 100% Static Standalone Catalog + Local WebP Images
 * Combines:
 *  1. Desert Oasis Nursery (supabase/desert-nursery-raw.json + G:\My Drive\...\Plants Images)
 *  2. Unified Balcony + Villa Catalog (supabase/unified-seed.json)
 *  3. Curated UAE Additions (src/data/seedCatalog.js)
 * Compresses all photos to WebP (< 180 KB) into public/plants/ and outputs src/data/catalog.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SEED_PLANTS } from '../src/data/seedCatalog.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPS_DIR = path.resolve(ROOT, '..');
const DESERT_DIR = 'G:\\My Drive\\ALKAHF LANDSCAPING\\Plants\\Desert Nursery';
const OUT_IMG_DIR = path.join(ROOT, 'public/plants');
const OUT_JSON = path.join(ROOT, 'src/data/catalog.json');

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function classifyPlant(name) {
  const n = name.toLowerCase();
  if (/\b(phoenix|washingtonia|cycas|bismarckia|copernicia|cocos|livistona|veitchia|rhapis|dypsis|areca|chamaedorea|ravenea|roystonea|syagrus|wodyetia|pritchardia|brahea|sabal|archontophoenix|caryota|hyophorbe|howea|palm)\b/.test(n)) {
    const isBalconyPalm = /\b(rhapis|dypsis|areca|chamaedorea|cycas|livistona)\b/.test(n);
    return {
      category: 'Palms',
      space_fit: isBalconyPalm ? 'both' : 'backyard',
      sunlight: /\b(rhapis|chamaedorea|howea)\b/.test(n) ? 'Partial Shade' : 'Full Dubai Sun',
      water_needs: 'Low',
      pet_friendly: !/\b(cycas)\b/.test(n),
    };
  }
  if (/\b(agave|aloe|yucca|sansevieria|dracaena|beaucarnea|euphorbia|opuntia|crassula|portulacaria|haworthia|kalanchoe|nolina|dasylirion|furcraea|pachypodium|adenium)\b/.test(n)) {
    return {
      category: 'Succulents',
      space_fit: /\b(sansevieria|haworthia|kalanchoe|crassula|portulacaria|aloe)\b/.test(n) ? 'both' : 'backyard',
      sunlight: /\b(sansevieria|haworthia)\b/.test(n) ? 'Partial Shade' : 'Full Dubai Sun',
      water_needs: 'Low',
      pet_friendly: /\b(haworthia|beaucarnea|portulacaria)\b/.test(n),
    };
  }
  if (/\b(bougainvillea|jasminum|thunbergia|ipomoea|quisqualis|combretum|antigonon|allamanda|passiflora|campsis|trachelospermum|hedera|petrea|beaumontia|lonicera|mandevilla|clerodendrum)\b/.test(n)) {
    return {
      category: 'Climbers',
      space_fit: 'both',
      sunlight: 'Full Dubai Sun',
      water_needs: 'Moderate',
      pet_friendly: /\b(jasminum)\b/.test(n),
    };
  }
  if (/\b(wedelia|sphagneticola|evolvulus|setcreasea|tradescantia|portulaca|aptenia|alternanthera|asparagus|rhoeo|liriope|ophiopogon|zoysia|paspalum|cynodon|dianthus|pansy|gazania|osteospermum|ruellia|asystasia|cuphea|vinca|catharanthus|coleus|plectranthus)\b/.test(n)) {
    return {
      category: 'Groundcovers',
      space_fit: /\b(setcreasea|tradescantia|asparagus|coleus|pansy|dianthus|evolvulus)\b/.test(n) ? 'both' : 'backyard',
      sunlight: /\b(coleus|asparagus)\b/.test(n) ? 'Partial Shade' : 'Full Dubai Sun',
      water_needs: 'Moderate',
      pet_friendly: /\b(liriope|ophiopogon)\b/.test(n),
    };
  }
  if (/\b(monstera|epipremnum|philodendron|spathiphyllum|anthurium|calathea|maranta|zamioculcas|pachira|schefflera|dieffenbachia|aglaonema|peperomia|chlorophytum|nephrolepis|starlight|pandanus)\b/.test(n)) {
    return {
      category: 'Indoor/Balcony',
      space_fit: 'balcony',
      sunlight: 'Shaded Balcony',
      water_needs: 'Moderate',
      pet_friendly: /\b(calathea|maranta|peperomia|chlorophytum|nephrolepis|pachira)\b/.test(n),
    };
  }
  if (/\b(tabebuia|azadirachta|terminalia|delonix|olea|bucida|cassia|cordia|pongamia|bauhinia|plumeria|prosopis|acacia|ziziphus|moringa|albizia|jacaranda|peltophorum|spathodea|conocarpus|eucalyptus|grevillea|mimusops|thespesia|lagerstroemia|coccoloba|parkinsonia|swietenia|khaya|chorisia|ceiba|brachychiton|fraxinus|morus|mangifera|citrus|punica|psidium|ficus religiosa|ficus infectoria|ficus microcarpa|ficus retusa|ficus benjamina|ficus triangularis|ficus diversifolia|tecoma)\b/.test(n)) {
    const balconyOk = /\b(olea|plumeria|ficus benjamina|ficus triangularis|ficus diversifolia|ficus retusa|coccoloba)\b/.test(n);
    return {
      category: 'Trees',
      space_fit: balconyOk ? 'both' : 'backyard',
      sunlight: 'Full Dubai Sun',
      water_needs: /\b(prosopis|acacia|olea|ziziphus|azadirachta|moringa|bucida|conocarpus)\b/.test(n) ? 'Low' : 'Moderate',
      pet_friendly: false,
    };
  }
  return {
    category: 'Shrubs',
    space_fit: /\b(gardenia|lavender|lavandula|rosa|hibiscus|ixora|codiaeum|wrightia)\b/.test(n) ? 'both' : 'backyard',
    sunlight: /\b(gardenia|codiaeum|iresine)\b/.test(n) ? 'Partial Shade' : 'Full Dubai Sun',
    water_needs: /\b(nerium|thevetia|ehretia|dodonaea|leucophyllum|carissa)\b/.test(n) ? 'Low' : 'Moderate',
    pet_friendly: /\b(rosa|hibiscus|lavender|lavandula|helianthus)\b/.test(n),
  };
}

async function compressToPublicWebP(srcPath, relOutPath) {
  if (!srcPath || !fs.existsSync(srcPath)) return null;
  const absOut = path.join(OUT_IMG_DIR, relOutPath);
  if (fs.existsSync(absOut)) return `/plants/${relOutPath.replace(/\\/g, '/')}`;

  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  try {
    let quality = 74;
    let buf = await sharp(srcPath)
      .rotate()
      .resize({ width: 700, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();

    while (buf.byteLength > 150 * 1024 && quality > 40) {
      quality -= 12;
      buf = await sharp(srcPath)
        .rotate()
        .resize({ width: 640, withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();
    }
    fs.writeFileSync(absOut, buf);
    return `/plants/${relOutPath.replace(/\\/g, '/')}`;
  } catch {
    return null;
  }
}

function resolveExistingLocalPath(relUrl, sourceApp) {
  const clean = String(relUrl || '').replace(/^\/+/, '');
  if (sourceApp === 'balcony') {
    return path.join(APPS_DIR, 'balcony-landscaping-catalog/public', clean);
  }
  if (sourceApp === 'villa') {
    return path.join(APPS_DIR, 'uae-landscaping/public', clean);
  }
  return null;
}

async function main() {
  fs.mkdirSync(OUT_IMG_DIR, { recursive: true });

  const unified = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'supabase/unified-seed.json'), 'utf8')
  );
  const desertRaw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'supabase/desert-nursery-raw.json'), 'utf8')
  );

  // 1. Build base map from unified-seed.json (deduped by scientific/common name)
  const catalogMap = new Map();
  const nameToKey = new Map();

  for (const p of unified) {
    const sci = (p.scientific_name || '').trim().toLowerCase();
    const com = (p.common_name || '').trim().toLowerCase();
    const existingKey = (sci && nameToKey.get(sci)) || (com && nameToKey.get(com));

    const localImgs = [];
    for (let j = 0; j < Math.min((p.image_urls || []).length, 2); j++) {
      const src = resolveExistingLocalPath(p.image_urls[j], p.source_app);
      const outUrl = await compressToPublicWebP(src, `${p.source_app}/${p.slug}-${j}.webp`);
      if (outUrl) localImgs.push(outUrl);
    }

    if (existingKey) {
      const prev = catalogMap.get(existingKey);
      if (prev.space_fit !== p.space_fit) prev.space_fit = 'both';
      prev.arabic_name = prev.arabic_name || p.arabic_name || null;
      prev.image_urls = Array.from(new Set([...prev.image_urls, ...localImgs])).slice(0, 4);
      continue;
    }

    const record = {
      id: p.slug,
      slug: p.slug,
      common_name: p.common_name,
      scientific_name: p.scientific_name || null,
      arabic_name: p.arabic_name || null,
      category: p.category,
      space_fit: p.space_fit,
      sunlight: p.sunlight,
      water_needs: p.water_needs,
      pet_friendly: Boolean(p.pet_friendly),
      base_price_aed: Number(p.base_price_aed) || 45,
      size_variants: p.size_variants?.length
        ? p.size_variants
        : [{ label: 'Standard Nursery Pot', price: Number(p.base_price_aed) || 45 }],
      description: p.description || '',
      image_urls: localImgs,
      is_available: true,
    };

    catalogMap.set(p.slug, record);
    if (sci) nameToKey.set(sci, p.slug);
    if (com) nameToKey.set(com, p.slug);
  }

  // 2. Merge curated SEED_PLANTS metadata (pet_friendly, space_fit) without Unsplash URLs
  const curatedMap = {
    'bougainvillea-glabra': 'bougainvillea-151',
    'plumeria-frangipani': 'frangipani-120',
    'ficus-microcarpa-nitida': 'indian-laurel-104',
    'sansevieria-trifasciata': 'snake-plant-mother-in-law-s-tongue-6',
    'monstera-deliciosa': 'swiss-cheese-plant-21',
    'dypsis-lutescens-areca': 'areca-palm-20',
    'washingtonia-robusta': 'washington-palm-52',
    'jasminum-sambac': 'arabian-jasmine-full-motia-10',
    'portulacaria-afra': 'trailing-elephant-bush-2',
    'epipremnum-aureum': 'golden-pothos-money-plant-1',
    'sphagneticola-trilobata': 'bay-biscayne-creeping-oxeye-180',
  };
  for (const sp of SEED_PLANTS) {
    const target = catalogMap.get(curatedMap[sp.slug]);
    if (target) {
      target.space_fit = sp.space_fit;
      target.pet_friendly = sp.pet_friendly;
      target.arabic_name = target.arabic_name || sp.arabic_name;
    }
  }

  // 3. Group & merge Desert Oasis Nursery (176 unique species, 227 entries)
  const dnGrouped = new Map();
  for (const r of desertRaw) {
    const k = r.plant_name.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!dnGrouped.has(k)) dnGrouped.set(k, []);
    dnGrouped.get(k).push(r);
  }

  let dnInserted = 0;
  let dnUpdated = 0;
  for (const [key, items] of dnGrouped.entries()) {
    const displayName = items[0].plant_name;
    const slug = `dn-${slugify(displayName)}`;
    const meta = classifyPlant(displayName);

    const variants = [];
    const seenLabels = new Set();
    const dnImgs = [];

    for (let i = 0; i < items.length; i++) {
      const row = items[i];
      if (row.photo_rel && dnImgs.length < 3) {
        const src = path.join(DESERT_DIR, row.photo_rel.replace(/\//g, path.sep));
        const outUrl = await compressToPublicWebP(src, `desert-nursery/${slug}-${i}.webp`);
        if (outUrl && !dnImgs.includes(outUrl)) dnImgs.push(outUrl);
      }
      if (row.price_aed !== null && !Number.isNaN(row.price_aed)) {
        const label =
          [row.pot_size, row.height, row.caliper, row.form].filter(Boolean).join(' • ') ||
          row.full_tag ||
          'Standard Nursery Size';
        if (!seenLabels.has(label)) {
          seenLabels.add(label);
          variants.push({ label, price: Number(row.price_aed) });
        }
      }
    }

    variants.sort((a, b) => a.price - b.price);
    const basePrice = variants.length ? variants[0].price : 50;
    const finalVariants = variants.length
      ? variants
      : [{ label: 'Standard Nursery Size', price: basePrice }];

    const matchKey = nameToKey.get(key);
    if (matchKey && catalogMap.has(matchKey)) {
      const existing = catalogMap.get(matchKey);
      existing.category = meta.category;
      existing.base_price_aed = basePrice;
      existing.size_variants = finalVariants;
      existing.image_urls = Array.from(new Set([...dnImgs, ...existing.image_urls])).slice(0, 4);
      dnUpdated++;
    } else {
      const rec = {
        id: slug,
        slug,
        common_name: displayName,
        scientific_name: displayName,
        arabic_name: null,
        category: meta.category,
        space_fit: meta.space_fit,
        sunlight: meta.sunlight,
        water_needs: meta.water_needs,
        pet_friendly: meta.pet_friendly,
        base_price_aed: basePrice,
        size_variants: finalVariants,
        description: `${displayName} — Desert Oasis Nursery (Khawaneej), available in ${finalVariants.length} size option(s) for Dubai landscaping.`,
        image_urls: dnImgs,
        is_available: true,
      };
      catalogMap.set(slug, rec);
      nameToKey.set(key, slug);
      dnInserted++;
    }
  }

  const finalCatalog = Array.from(catalogMap.values()).filter((p) => p.image_urls.length > 0);
  fs.writeFileSync(OUT_JSON, JSON.stringify(finalCatalog));
  console.log(
    `Built static catalog.json: ${finalCatalog.length} plants (Desert Nursery merged: ${dnUpdated}, new: ${dnInserted})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
