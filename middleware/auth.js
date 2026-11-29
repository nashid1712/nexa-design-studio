function requireAdmin(req, res, next) {
  if (!req.session.adminId) {
    req.session.flash = { type: 'error', message: 'Please sign in to continue.' };
    return res.redirect('/admin/login');
  }
  return next();
}

module.exports = { requireAdmin };
