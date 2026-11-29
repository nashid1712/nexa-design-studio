const { body } = require('express-validator');
const Category = require('../models/Category');
const Contact = require('../models/Contact');
const Design = require('../models/Design');
const SiteSettings = require('../models/SiteSettings');
const { validateRequest } = require('../middleware/validation');

async function renderHome(req, res, next) {
  try {
    const [categories, settings] = await Promise.all([
      Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
      SiteSettings.findOne({ key: 'primary' }).lean()
    ]);

    const selectedCategory = typeof req.query.category === 'string' ? req.query.category : '';
    const category = categories.find((item) => item.slug === selectedCategory);
    const designs = await Design.find(category ? { category: category._id } : {})
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    res.render('home', {
      title: 'NEXA Design Studio | Dream. Design. Inspire.',
      categories,
      designs,
      selectedCategory,
      settings
    });
  } catch (error) {
    next(error);
  }
}

async function renderAbout(req, res, next) {
  try {
    const settings = await SiteSettings.findOne({ key: 'primary' }).lean();
    res.render('about', { title: 'About | NEXA Design Studio', settings });
  } catch (error) {
    next(error);
  }
}

async function renderContact(req, res, next) {
  try {
    const [categories, settings] = await Promise.all([
      Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
      SiteSettings.findOne({ key: 'primary' }).lean()
    ]);
    res.render('contact', { title: 'Contact | NEXA Design Studio', categories, settings });
  } catch (error) {
    next(error);
  }
}

const contactValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Enter your name (2–100 characters).'),
  body('email').trim().isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
  body('service').trim().isLength({ min: 2, max: 80 }).withMessage('Choose a service.'),
  body('message').trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be 10–3000 characters.'),
  validateRequest
];

async function submitContact(req, res, next) {
  try {
    const { name, email, service, message } = req.body;
    await Contact.create({ name, email, service, message });
    req.session.flash = { type: 'success', message: 'Thanks for reaching out. Your enquiry has been sent.' };
    res.redirect('/contact');
  } catch (error) {
    next(error);
  }
}

module.exports = { renderHome, renderAbout, renderContact, contactValidation, submitContact };
