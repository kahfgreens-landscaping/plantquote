/**
 * Kahf Greens — Import Desert Oasis Nursery (Khawaneej) Catalog
 * Reads supabase/desert-nursery-raw.json, classifies categories & care attributes,
 * compresses photos to WebP (< 200 KB), uploads to Supabase Storage, and
 * merges/inserts all 176 unique plants into public.plants.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_DIR = 'G:\\My Drive\\ALKAHF LANDSCAPING\\Plants\\Desert Nursery';
const RAW_PATH = path.join(ROOT, 'supabase/desert-nursery-raw.json');

const sb = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

function slugify(str) {
  return str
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

function buildSizeLabel(row) {
  const parts = [row.pot_size, row.height, row.caliper, row.form].filter(Boolean);
  return parts.join(' • ') || row.full_tag || 'Standard Nursery Size';
}

async function uploadWebP(localPath, storageKey) {
  if (!fs.existsSync(localPath)) return null;
  let quality = 78;
  let buf = await sharp(localPath)
    .rotate()
    .resize({ width: 800, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  while (buf.byteLength > 200 * 1024 && quality > 40) {
    quality -= 10;
    buf = await sharp(localPath)
      .rotate()
      .resize({ width: 720, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }

  const { error } = await sb.storage
    .from('plant-images')
    .upload(storageKey, buf, { contentType: 'image/webp', upsert: true });

  if (error) {
    console.warn(`Upload warn (${storageKey}):`, error.message);
    return null;
  }
  const { data } = sb.storage.from('plant-images').getPublicUrl(storageKey);
  return data.publicUrl;
}

async function main() {
  const { error: authErr } = await sb.auth.signInWithPassword({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (authErr) throw authErr;

  const rawRows = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));

  // Group by normalized plant_name
  const grouped = new Map();
  for (const r of rawRows) {
    const key = r.plant_name.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(r);
  }

  const { data: existingPlants, error: fetchErr } = await sb.from('plants').select('*');
  if (fetchErr) throw fetchErr;

  const existingByName = new Map();
  for (const p of existingPlants) {
    if (p.scientific_name) existingByName.set(p.scientific_name.toLowerCase().trim(), p);
    existingByName.set(p.common_name.toLowerCase().trim(), p);
  }

  let updatedCount = 0;
  let insertedCount = 0;
  let processed = 0;
  const total = grouped.size;

  for (const [key, items] of grouped.entries()) {
    processed++;
    const displayName = items[0].plant_name;
    const slug = `dn-${slugify(displayName)}`;
    const meta = classifyPlant(displayName);

    // Build size variants from rows that have a valid price
    const variants = [];
    const seenLabels = new Set();
    const uploadedImages = [];

    for (let i = 0; i < items.length; i++) {
      const row = items[i];
      if (row.photo_rel && uploadedImages.length < 3) {
        const localPath = path.join(SOURCE_DIR, row.photo_rel.replace(/\//g, path.sep));
        const storageKey = `desert-nursery/${slug}-${i}.webp`;
        const url = await uploadWebP(localPath, storageKey);
        if (url && !uploadedImages.includes(url)) uploadedImages.push(url);
      }

      if (row.price_aed !== null && !Number.isNaN(row.price_aed)) {
        const label = buildSizeLabel(row);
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
      : [{ label: buildSizeLabel(items[0]), price: basePrice }];

    const match = existingByName.get(key);
    if (match) {
      const mergedImages = Array.from(
        new Set([...uploadedImages, ...(match.image_urls || [])])
      ).slice(0, 4);

      const { error: upErr } = await sb
        .from('plants')
        .update({
          category: meta.category,
          base_price_aed: basePrice,
          size_variants: finalVariants,
          image_urls: mergedImages,
          price_benchmark_source: 'Desert Oasis Nursery (Khawaneej)',
        })
        .eq('id', match.id);
      if (upErr) throw upErr;
      updatedCount++;
    } else {
      const newRecord = {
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
        description: `${displayName} — sourced from Desert Oasis Nursery (Khawaneej), available in ${finalVariants.length} size option(s) suited for Dubai landscaping.`,
        image_urls: uploadedImages,
        source_app: meta.space_fit === 'balcony' ? 'balcony' : 'villa',
        price_benchmark_source: 'Desert Oasis Nursery (Khawaneej)',
        is_available: true,
      };
      const { error: insErr } = await sb
        .from('plants')
        .upsert([newRecord], { onConflict: 'slug' });
      if (insErr) throw insErr;
      insertedCount++;
    }

    if (processed % 25 === 0 || processed === total) {
      console.log(`Processed ${processed}/${total} Desert Nursery species (updated: ${updatedCount}, inserted: ${insertedCount})`);
    }
  }

  const { count } = await sb.from('plants').select('id', { count: 'exact', head: true });
  console.log(`Done! Total plants in Supabase: ${count}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
