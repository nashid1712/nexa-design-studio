const express = require('express');
const {
  renderHome,
  renderAbout,
  renderContact,
  contactValidation,
  submitContact
} = require('../controllers/publicController');

const router = express.Router();

router.get('/', renderHome);
router.get('/about', renderAbout);
router.get('/contact', renderContact);
router.post('/contact', contactValidation, submitContact);

module.exports = router;
