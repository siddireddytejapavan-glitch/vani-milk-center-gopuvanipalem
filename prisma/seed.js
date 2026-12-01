const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const adminEmail = process.env.ADMIN_EMAIL || 'siddreddylakshmankumar@gmail.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'VANI@MILK';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      name: 'Lakshman Kumar Siddireddy',
      role: 'ADMIN',
    },
    create: {
      name: 'Lakshman Kumar Siddireddy',
      email: adminEmail,
      passwordHash,
      role: 'ADMIN',
    },
  });
  console.log(`Admin user ready: ${admin.email}`);

  const whatsappNumber = process.env.SHOP_WHATSAPP_NUMBER || '917995597719';
  await prisma.shopSettings.upsert({
    where: { id: 'default-settings' },
    update: {
      shopName: 'Vani Milk Center, Gopuvanipalem',
      phone: '7995597719',
      whatsappNumber,
      address: 'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (Plus Code: 659J+CX2)',
      landmark: 'Main Road, Near Village Center, Gopuvanipalem',
      openingHours: '5:00 AM – 10:00 PM',
      openHour: 5,
      closeHour: 22,
      todayMilkPrice: 70,
      todayCurdPrice: 70,
      freeDeliveryKm: 1,
      perKmRate: 8,
      minDeliveryCharge: 10,
      maxDeliveryKm: 10,
      repeatFreeZoneCharge: 0,
    },
    create: {
      id: 'default-settings',
      shopName: 'Vani Milk Center, Gopuvanipalem',
      phone: '7995597719',
      whatsappNumber,
      address: 'Main Road, Gopuvanipalem, Andhra Pradesh 521002 (Plus Code: 659J+CX2)',
      landmark: 'Main Road, Near Village Center, Gopuvanipalem',
      openingHours: '5:00 AM – 10:00 PM',
      openHour: 5,
      closeHour: 22,
      todayMilkPrice: 70,
      todayCurdPrice: 70,
      freeDeliveryKm: 1,
      perKmRate: 8,
      minDeliveryCharge: 10,
      maxDeliveryKm: 10,
      repeatFreeZoneCharge: 0,
    },
  });
  console.log('Shop settings seeded.');

  const categories = [
    { name: 'Milk', slug: 'milk', displayOrder: 1 },
    { name: 'Curd', slug: 'curd', displayOrder: 2 },
    { name: 'Buttermilk', slug: 'buttermilk', displayOrder: 3 },
    { name: 'Lassi', slug: 'lassi', displayOrder: 4 },
    { name: 'Ghee & More', slug: 'other', displayOrder: 5 },
  ];

  const categoryMap = {};
  for (const cat of categories) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, displayOrder: cat.displayOrder },
      create: { name: cat.name, slug: cat.slug, displayOrder: cat.displayOrder },
    });
    categoryMap[cat.slug] = record.id;
  }

  const productsData = [
    {
      name: 'Fresh Farm Milk',
      slugCategory: 'milk',
      description: '100% pure cow and buffalo milk collected fresh twice daily.',
      quality: 'Fresh Daily',
      imageUrl: '/images/products/fresh-milk.jpg',
      isFeatured: true,
      variants: [
        { packSize: '250 ml', unit: 'packet', price: 18, stockQuantity: 100, isAvailable: true },
        { packSize: '500 ml', unit: 'packet', price: 35, stockQuantity: 150, isAvailable: true },
        { packSize: '1 Litre', unit: 'packet', price: 70, stockQuantity: 120, isAvailable: true },
      ],
    },
    {
      name: 'Traditional Thick Curd',
      slugCategory: 'curd',
      description: 'Rich, thick, naturally set curd prepared fresh every day.',
      quality: 'Thick Set',
      imageUrl: '/images/products/fresh-curd.jpg',
      isFeatured: true,
      variants: [
        { packSize: '250 ml', unit: 'cup', price: 20, stockQuantity: 80, isAvailable: true },
        { packSize: '500 ml', unit: 'packet', price: 35, stockQuantity: 100, isAvailable: true },
        { packSize: '1 kg', unit: 'packet', price: 70, stockQuantity: 60, isAvailable: true },
      ],
    },
    {
      name: 'Curd Buckets (Functions)',
      slugCategory: 'curd',
      description: 'Thick curd in sturdy food-grade buckets for weddings, ceremonies, and catering.',
      quality: 'Function Pack',
      imageUrl: '/images/products/curd-bucket.jpg',
      isFeatured: true,
      variants: [
        { packSize: '5 kg bucket', unit: 'bucket', price: 350, stockQuantity: 30, isAvailable: true },
        { packSize: '10 kg bucket', unit: 'bucket', price: 700, stockQuantity: 25, isAvailable: true },
        { packSize: '20 kg bucket', unit: 'bucket', price: 1380, stockQuantity: 15, isAvailable: true },
      ],
    },
    {
      name: 'Spiced Buttermilk',
      slugCategory: 'buttermilk',
      description: 'Freshly churned buttermilk with roasted cumin, ginger, and green chilli.',
      quality: 'Freshly Churned',
      imageUrl: '/images/products/buttermilk.jpg',
      isFeatured: true,
      variants: [
        { packSize: '250 ml', unit: 'pouch', price: 15, stockQuantity: 80, isAvailable: true },
        { packSize: '500 ml', unit: 'bottle', price: 25, stockQuantity: 60, isAvailable: true },
        { packSize: '1 Litre', unit: 'bottle', price: 45, stockQuantity: 40, isAvailable: true },
      ],
    },
    {
      name: 'Sweet Malai Lassi',
      slugCategory: 'lassi',
      description: 'Thick, creamy sweet lassi topped with fresh malai and cardamom.',
      quality: 'Creamy Malai',
      imageUrl: '/images/products/lassi.jpg',
      isFeatured: true,
      variants: [
        { packSize: '250 ml', unit: 'glass', price: 25, stockQuantity: 60, isAvailable: true },
        { packSize: '500 ml', unit: 'bottle', price: 45, stockQuantity: 50, isAvailable: true },
        { packSize: '1 Litre', unit: 'bottle', price: 85, stockQuantity: 30, isAvailable: true },
      ],
    },
    {
      name: 'Fresh Malai Paneer',
      slugCategory: 'other',
      description: 'Soft paneer crafted daily from whole buffalo milk.',
      quality: 'Pure Paneer',
      imageUrl: '/images/products/fresh-paneer.jpg',
      isFeatured: false,
      variants: [
        { packSize: '200 g', unit: 'pack', price: 85, stockQuantity: 40, isAvailable: true },
        { packSize: '500 g', unit: 'pack', price: 200, stockQuantity: 30, isAvailable: true },
        { packSize: '1 kg', unit: 'block', price: 390, stockQuantity: 20, isAvailable: true },
      ],
    },
    {
      name: 'Pure Desi Cow Ghee',
      slugCategory: 'other',
      description: 'Aromatic granular ghee prepared in traditional style.',
      quality: 'Pure Bilona',
      imageUrl: '/images/products/desi-ghee.jpg',
      isFeatured: false,
      variants: [
        { packSize: '250 ml', unit: 'jar', price: 220, stockQuantity: 30, isAvailable: true },
        { packSize: '500 ml', unit: 'jar', price: 420, stockQuantity: 25, isAvailable: true },
        { packSize: '1 Litre', unit: 'tin', price: 820, stockQuantity: 20, isAvailable: true },
      ],
    },
    {
      name: 'Ajay Chapatis',
      slugCategory: 'other',
      description: 'Soft ready-to-heat home-style chapatis with no preservatives.',
      quality: 'Ready to Heat',
      imageUrl: '/images/products/ajay-chapatis.jpg',
      isFeatured: true,
      variants: [
        { packSize: '5 Pieces Pack', unit: 'packet', price: 40, stockQuantity: 50, isAvailable: true },
        { packSize: '10 Pieces Pack', unit: 'packet', price: 75, stockQuantity: 50, isAvailable: true },
      ],
    },
    {
      name: "Nanda's Fruit Sweet Bun",
      slugCategory: 'other',
      description: 'Soft bakery sweet buns with tutti-frutti, great with milk or tea.',
      quality: 'Fresh Bakery',
      imageUrl: '/images/products/fruit-sweet-bun.jpg',
      isFeatured: true,
      variants: [
        { packSize: '6 Pieces Pack', unit: 'box', price: 50, stockQuantity: 40, isAvailable: true },
      ],
    },
  ];

  for (const prod of productsData) {
    let existing = await prisma.product.findFirst({
      where: { name: prod.name },
    });

    if (!existing) {
      existing = await prisma.product.create({
        data: {
          name: prod.name,
          categoryId: categoryMap[prod.slugCategory],
          description: prod.description,
          quality: prod.quality,
          imageUrl: prod.imageUrl,
          isFeatured: prod.isFeatured,
          isActive: true,
        },
      });
    }

    for (const v of prod.variants) {
      const existingVariant = await prisma.productVariant.findFirst({
        where: {
          productId: existing.id,
          packSize: v.packSize,
        },
      });

      if (!existingVariant) {
        await prisma.productVariant.create({
          data: {
            productId: existing.id,
            packSize: v.packSize,
            unit: v.unit,
            price: v.price,
            stockQuantity: v.stockQuantity,
            isAvailable: v.isAvailable,
          },
        });
      }
    }
  }

  console.log('Seed completed.');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
