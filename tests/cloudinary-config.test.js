process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isConfigured, uploadImage } = require('../config/cloudinary');

test('missing Cloudinary credentials produce an actionable upload error', () => {
  assert.equal(isConfigured, false);
  assert.throws(
    () => uploadImage(Buffer.from('image')),
    (error) => error.status === 503
      && error.expose === true
      && /CLOUDINARY_CLOUD_NAME.*CLOUDINARY_API_KEY.*CLOUDINARY_API_SECRET/.test(error.message)
  );
});
