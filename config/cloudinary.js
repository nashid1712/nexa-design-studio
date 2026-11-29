const cloudinary = require('cloudinary').v2;

const credentials = [
  process.env.CLOUDINARY_CLOUD_NAME,
  process.env.CLOUDINARY_API_KEY,
  process.env.CLOUDINARY_API_SECRET
];

const isConfigured = credentials.every(Boolean);

if (isConfigured) {
  cloudinary.config({
    cloud_name: credentials[0],
    api_key: credentials[1],
    api_secret: credentials[2],
    secure: true
  });
}

function uploadImage(buffer) {
  if (!isConfigured) {
    const error = new Error(
      'Image uploads are unavailable because Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to your .env file, then restart the app.'
    );
    error.status = 503;
    error.expose = true;
    throw error;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'nexa-design-studio/portfolio', resource_type: 'image' },
      (error, result) => {
        if (error) {
          const uploadError = new Error(
            'Cloudinary could not store this image. Check the Cloudinary credentials and account settings, then try again.'
          );
          uploadError.status = 502;
          uploadError.expose = true;
          uploadError.cause = error;
          return reject(uploadError);
        }
        if (!result || !result.secure_url || !result.public_id) {
          return reject(new Error('Cloudinary returned an incomplete image upload result.'));
        }
        return resolve(result);
      }
    );
    stream.end(buffer);
  });
}

async function deleteImage(publicId) {
  if (!isConfigured) {
    throw new Error('Cloudinary credentials are not configured.');
  }
  return cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}

module.exports = { isConfigured, uploadImage, deleteImage };
