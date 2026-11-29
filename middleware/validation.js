const { validationResult } = require('express-validator');

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const message = errors.array().map((error) => error.msg).join(' ');
  if (req.xhr || req.is('application/json')) {
    return res.status(422).json({ error: message });
  }

  req.session.flash = {
    type: 'error',
    message
  };
  const returnTo = req.get('referer');
  return res.redirect(returnTo && returnTo.startsWith(`${req.protocol}://${req.get('host')}`)
    ? returnTo
    : '/');
}

module.exports = { validateRequest };
