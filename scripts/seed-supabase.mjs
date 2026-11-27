/**
 * Kahf Greens — Full Image WebP Compression + Supabase Seeder
 * Usage:
 *   node --env-file=.env scripts/seed-supabase.mjs
 * Requires SUPABASE_SERVICE_ROLE_KEY (or ADMIN_EMAIL + ADMIN_PASSWORD) in .env
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_ADDONS, SEED_PLANTS } from '../src/data/seedCatalog.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPS_DIR = path.resolve(ROOT, '..');

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const skipUpload = process.env.SKIP_UPLOAD === '1';

if (!url || (!serviceKey && !anonKey)) {
  console.error('Missing VITE_SUPABASE_URL or keys in .env');
  process.exit(1);
}

// Use anonKey + Admin sign-in when ADMIN_EMAIL/ADMIN_PASSWORD are set, else serviceKey
const useAdminAuth = Boolean(anonKey && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
const supabase = createClient(url, useAdminAuth ? anonKey : serviceKey || anonKey);

async function ensureAuth() {
  if (!useAdminAuth && serviceKey) return;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.error('Set ADMIN_EMAIL + ADMIN_PASSWORD or SUPABASE_SERVICE_ROLE_KEY in .env');
    process.exit(1);
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error('Admin sign-in failed:', error.message);
    process.exit(1);
  }
  console.log('Signed in as Admin:', email);
}

function resolveLocalImagePath(relUrl, sourceApp) {
  const clean = relUrl.replace(/^\/+/, '');
  if (sourceApp === 'balcony') {
    return path.join(APPS_DIR, 'balcony-landscaping-catalog/public', clean);
  }
  if (sourceApp === 'villa') {
    return path.join(APPS_DIR, 'uae-landscaping/public', clean);
  }
  return null;
}

async function uploadCompressedWebP(localPath, storageKey) {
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

  const { error } = await supabase.storage
    .from('plant-images')
    .upload(storageKey, buf, { contentType: 'image/webp', upsert: true });

  if (error) {
    console.warn(`Upload failed for ${storageKey}:`, error.message);
    return null;
  }

  const { data } = supabase.storage.from('plant-images').getPublicUrl(storageKey);
  return data.publicUrl;
}

async function main() {
  await ensureAuth();

  // 1. Seed Add-ons (insert if table is empty)
  const { count: existingAddons } = await supabase
    .from('addons')
    .select('*', { count: 'exact', head: true });
  if (!existingAddons) {
    const { error: addonErr } = await supabase
      .from('addons')
      .insert(DEFAULT_ADDONS.map(({ id: _id, ...rest }) => rest));
    if (addonErr) console.warn('Addons seed note:', addonErr.message);
    else console.log('Seeded default add-ons.');
  }

  // 2. Load unified-seed.json + curated SEED_PLANTS
  const unifiedPath = path.join(ROOT, 'supabase/unified-seed.json');
  const unified = JSON.parse(fs.readFileSync(unifiedPath, 'utf8'));

  const curated = SEED_PLANTS.map(({ id: _id, ...rest }) => rest);
  const bySlug = new Map();
  for (const p of [...unified, ...curated]) {
    bySlug.set(p.slug, p);
  }

  const allPlants = Array.from(bySlug.values());
  console.log(`Preparing ${allPlants.length} plants (skipUpload=${skipUpload})...`);

  // 3. Compress & upload local images (or map existing Storage URLs if SKIP_UPLOAD=1)
  for (let i = 0; i < allPlants.length; i++) {
    const p = allPlants[i];
    if (p.source_app === 'balcony' || p.source_app === 'villa') {
      const uploadedUrls = [];
      for (let j = 0; j < Math.min((p.image_urls || []).length, 2); j++) {
        const localPath = resolveLocalImagePath(p.image_urls[j], p.source_app);
        if (!localPath || !fs.existsSync(localPath)) continue;
        const storageKey = `${p.source_app}/${p.slug}-${j}.webp`;
        if (skipUpload) {
          const { data } = supabase.storage.from('plant-images').getPublicUrl(storageKey);
          uploadedUrls.push(data.publicUrl);
        } else {
          const pubUrl = await uploadCompressedWebP(localPath, storageKey);
          if (pubUrl) uploadedUrls.push(pubUrl);
        }
      }
      if (uploadedUrls.length) p.image_urls = uploadedUrls;
    }
    if (!skipUpload && (i + 1) % 25 === 0) {
      console.log(`Processed images for ${i + 1}/${allPlants.length} plants...`);
    }
  }

  // 4. Upsert plants in chunks of 50
  for (let i = 0; i < allPlants.length; i += 50) {
    const chunk = allPlants.slice(i, i + 50);
    const { error } = await supabase.from('plants').upsert(chunk, { onConflict: 'slug' });
    if (error) {
      console.error(`Upsert error at ${i}:`, error.message);
      process.exit(1);
    }
  }

  console.log(`Successfully seeded ${allPlants.length} plants to Supabase!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
