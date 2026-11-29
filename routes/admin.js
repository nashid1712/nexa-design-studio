const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const { requireAdmin } = require('../middleware/auth');
const imageUpload = require('../middleware/upload');
const { validateRequest } = require('../middleware/validation');
const admin = require('../controllers/adminController');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.'
});

router.get('/login', admin.renderLogin);
router.post(
  '/login',
  loginLimiter,
  [
    body('identity').trim().isLength({ min: 1, max: 254 }).withMessage('Enter your username or email.'),
    body('password').isLength({ min: 1, max: 200 }).withMessage('Enter your password.'),
    validateRequest
  ],
  admin.login
);

router.use(requireAdmin);
router.get('/', admin.dashboard);
router.post('/logout', admin.logout);
router.get('/designs', admin.listDesigns);
router.get('/designs/new', admin.renderNewDesign);
router.post('/designs', imageUpload, (req, res, next) =>
  req.app.locals.csrfProtection(req, res, next), admin.designFields, admin.createDesign);
router.get('/designs/:id/edit', admin.renderEditDesign);
router.post('/designs/:id/edit', imageUpload, (req, res, next) =>
  req.app.locals.csrfProtection(req, res, next), admin.designFields, admin.updateDesign);
router.post('/designs/:id/delete', admin.removeDesign);
router.get('/categories', admin.listCategories);
router.post('/categories', admin.categoryValidation, admin.createCategory);
router.post('/categories/:id/delete', admin.removeCategory);
router.get('/contacts', admin.listContacts);
router.post('/contacts/:id/status', admin.updateContactStatus);
router.post('/contacts/:id/delete', admin.deleteContact);
router.get('/settings', admin.renderSettings);
router.post('/settings', admin.settingsValidation, admin.saveSettings);
router.post('/settings/username', admin.usernameChangeValidation, admin.changeAdminUsername);
router.post('/settings/password', admin.passwordChangeValidation, admin.changeAdminPassword);

module.exports = router;
