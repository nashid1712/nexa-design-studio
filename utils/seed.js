const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Category = require('../models/Category');
const SiteSettings = require('../models/SiteSettings');
const slugify = require('./slugify');

const defaultCategories = [
  'Posters',
  'Visiting Cards',
  'Instagram Posts',
  'Event Posters',
  'Invitations',
  'YouTube Thumbnails'
];

async function seedInitialData() {
  for (const [index, name] of defaultCategories.entries()) {
    await Category.updateOne(
      { slug: slugify(name) },
      { $setOnInsert: { name, slug: slugify(name), sortOrder: index } },
      { upsert: true }
    );
  }

  await SiteSettings.updateOne(
    { key: 'primary' },
    { $setOnInsert: { key: 'primary' } },
    { upsert: true }
  );

  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (![ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD].every(Boolean)) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD are required in production.');
    }
    console.warn('Admin account not seeded: set ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD.');
    return;
  }
  if (ADMIN_PASSWORD.length < 12) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');
    }
    console.warn('Admin account not seeded: ADMIN_PASSWORD must contain at least 12 characters.');
    return;
  }

  const existingAdmin = await Admin.findOne({
    $or: [{ username: ADMIN_USERNAME }, { email: ADMIN_EMAIL.toLowerCase() }]
  });
  if (existingAdmin) return;

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await Admin.create({
    username: ADMIN_USERNAME,
    email: ADMIN_EMAIL,
    passwordHash
  });
  console.log('Initial admin account created from environment settings.');
}

module.exports = seedInitialData;
