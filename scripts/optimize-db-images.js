const fs = require('fs');
const path = require('path');

for (const envFile of ['.env', '.env.local']) {
  const fullPath = path.join(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    for (const line of fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|(.*))$/);
      if (m) process.env[m[1]] = m[2] ?? m[3] ?? '';
    }
  }
}

const { PrismaClient } = require('@prisma/client');
const { createClient } = require('@supabase/supabase-js');

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL } },
});

async function main() {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await sb.storage.createBucket('product-images', { public: true }).catch(() => {});

  const products = await prisma.product.findMany({
    select: { id: true, name: true, imageUrl: true },
  });

  let migrated = 0;
  for (const prod of products) {
    if (!prod.imageUrl || !prod.imageUrl.startsWith('data:image/')) continue;

    const match = prod.imageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) continue;

    const mime = match[1];
    const b64 = match[2];
    const buffer = Buffer.from(b64, 'base64');
    const ext = mime.includes('png') ? '.png' : mime.includes('webp') ? '.webp' : '.jpg';
    const slug = prod.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
    const storagePath = `products/migrated-${slug}-${prod.id.slice(-6)}${ext}`;

    const { error } = await sb.storage
      .from('product-images')
      .upload(storagePath, buffer, { contentType: mime, upsert: true });

    if (error) {
      console.error(`Failed upload for ${prod.name}:`, error.message);
      continue;
    }

    const { data: pub } = sb.storage.from('product-images').getPublicUrl(storagePath);
    if (pub?.publicUrl) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imageUrl: pub.publicUrl },
      });
      migrated++;
      console.log(`Migrated ${prod.name} (${(buffer.length / 1024).toFixed(1)} KB) -> ${pub.publicUrl}`);
    }
  }

  console.log(`Done! Migrated ${migrated} inline base64 product image(s) to Supabase Storage.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
