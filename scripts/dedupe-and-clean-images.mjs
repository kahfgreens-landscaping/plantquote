/**
 * Kahf Greens — Deduplicate Plants & Clean Off-Topic/Missing Images
 * Usage: node --env-file=.env scripts/dedupe-and-clean-images.mjs
 */
import { createClient } from '@supabase/supabase-js';
import { SEED_PLANTS } from '../src/data/seedCatalog.js';

const sb = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

const CURATED_TO_EXISTING = {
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

async function main() {
  const { error: authErr } = await sb.auth.signInWithPassword({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (authErr) throw authErr;

  const { data: all, error } = await sb.from('plants').select('*').order('created_at');
  if (error) throw error;

  const bySlug = new Map(all.map((p) => [p.slug, p]));
  const curatedBySlug = new Map(SEED_PLANTS.map((p) => [p.slug, p]));
  const idsToDelete = new Set();

  // 1. Merge curated UAE_ADDITION / SEED_PLANTS metadata into real botanical counterparts & remove Unsplash dupes
  for (const [curatedSlug, targetSlug] of Object.entries(CURATED_TO_EXISTING)) {
    const curatedRow = bySlug.get(curatedSlug);
    const curatedMeta = curatedBySlug.get(curatedSlug);
    const targetRow = bySlug.get(targetSlug);

    if (targetRow && curatedMeta) {
      const updates = {
        space_fit: curatedMeta.space_fit,
        pet_friendly: curatedMeta.pet_friendly,
        base_price_aed: curatedMeta.base_price_aed,
        size_variants: curatedMeta.size_variants,
        price_benchmark_source: curatedMeta.price_benchmark_source,
      };
      if (curatedMeta.arabic_name && !targetRow.arabic_name) {
        updates.arabic_name = curatedMeta.arabic_name;
      }
      await sb.from('plants').update(updates).eq('id', targetRow.id);
      Object.assign(targetRow, updates);
    }

    if (curatedRow) {
      idsToDelete.add(curatedRow.id);
      bySlug.delete(curatedSlug);
    }
  }

  // Replace Ghaf Unsplash URL with verified native Prosopis image from Supabase Storage
  const ghafRow = bySlug.get('prosopis-cineraria-ghaf');
  const mesquiteRow = bySlug.get('mesquite-146');
  if (ghafRow && mesquiteRow?.image_urls?.length) {
    await sb
      .from('plants')
      .update({ image_urls: mesquiteRow.image_urls })
      .eq('id', ghafRow.id);
    ghafRow.image_urls = mesquiteRow.image_urls;
  }

  // 2. Deduplicate remaining plants by normalized scientific_name, then common_name
  const remaining = Array.from(bySlug.values());
  const seenSci = new Map();
  const seenCommon = new Map();

  for (const p of remaining) {
    if (idsToDelete.has(p.id)) continue;
    const sci = (p.scientific_name || '').trim().toLowerCase();
    const com = (p.common_name || '').trim().toLowerCase();

    const dup = (sci && seenSci.get(sci)) || (com && seenCommon.get(com));
    if (dup) {
      // Merge space_fit -> 'both' if one is balcony and one is backyard
      const mergedFit =
        dup.space_fit !== p.space_fit ? 'both' : dup.space_fit;
      const mergedImages = Array.from(
        new Set([...(dup.image_urls || []), ...(p.image_urls || [])])
      ).slice(0, 4);
      const mergedArabic = dup.arabic_name || p.arabic_name || null;

      await sb
        .from('plants')
        .update({
          space_fit: mergedFit,
          image_urls: mergedImages,
          arabic_name: mergedArabic,
        })
        .eq('id', dup.id);

      dup.space_fit = mergedFit;
      dup.image_urls = mergedImages;
      dup.arabic_name = mergedArabic;
      idsToDelete.add(p.id);
    } else {
      if (sci) seenSci.set(sci, p);
      if (com) seenCommon.set(com, p);
    }
  }

  const delIds = Array.from(idsToDelete);
  console.log(`Deleting ${delIds.length} duplicate/off-topic rows...`);
  for (let i = 0; i < delIds.length; i += 50) {
    const chunk = delIds.slice(i, i + 50);
    const { error: delErr } = await sb.from('plants').delete().in('id', chunk);
    if (delErr) throw delErr;
  }

  const { count } = await sb.from('plants').select('id', { count: 'exact', head: true });
  console.log(`Cleanup complete! Remaining unique plants in Supabase: ${count}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
