(() => {
  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const field = document.getElementById(button.dataset.passwordToggle);
      if (!field) return;
      const isVisible = field.type === 'text';
      field.type = isVisible ? 'password' : 'text';
      button.textContent = isVisible ? 'Show' : 'Hide';
      button.setAttribute('aria-label', `${isVisible ? 'Show' : 'Hide'} ${field.labels[0].textContent.toLowerCase()}`);
      button.setAttribute('aria-pressed', String(!isVisible));
    });
  });

  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  });

  const input = document.querySelector('[data-image-input]');
  const preview = document.querySelector('[data-image-preview]');
  const emptyState = document.querySelector('[data-image-empty]');
  const imageForm = document.querySelector('[data-image-form]');
  const uploadStatus = document.querySelector('[data-upload-status]');
  const uploadProgress = document.querySelector('[data-upload-progress]');
  const uploadError = document.querySelector('[data-upload-error]');
  const submitButton = imageForm && imageForm.querySelector('button[type="submit"]');

  let previewUrl = null;
  function showUploadError(message) {
    if (uploadError) {
      uploadError.textContent = message;
      uploadError.hidden = false;
      uploadError.focus();
    }
    if (uploadStatus) {
      uploadStatus.textContent = 'Upload failed.';
      uploadStatus.hidden = false;
    }
    if (submitButton) submitButton.disabled = false;
    if (uploadProgress) uploadProgress.hidden = true;
  }

  if (input && preview && emptyState) input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      input.setCustomValidity('Choose a JPG, PNG, or WebP image.');
      showUploadError(input.validationMessage);
      input.reportValidity();
      input.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      input.setCustomValidity('Choose an image smaller than 10 MB.');
      showUploadError(input.validationMessage);
      input.reportValidity();
      input.value = '';
      return;
    }
    input.setCustomValidity('');
    if (uploadError) uploadError.hidden = true;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    preview.alt = file.name;
    preview.hidden = false;
    emptyState.hidden = true;
  });

  if (!imageForm || !uploadStatus || !uploadProgress || !submitButton) return;
  imageForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;

    submitButton.disabled = true;
    if (uploadError) uploadError.hidden = true;
    uploadStatus.textContent = 'Starting secure image upload…';
    uploadStatus.hidden = false;
    uploadProgress.value = 0;
    uploadProgress.hidden = false;

    const request = new XMLHttpRequest();
    request.open(imageForm.method || 'POST', imageForm.action);
    request.setRequestHeader('Accept', 'application/json');
    request.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    request.upload.addEventListener('progress', (progressEvent) => {
      if (!progressEvent.lengthComputable) return;
      const percent = Math.round((progressEvent.loaded / progressEvent.total) * 100);
      uploadProgress.value = percent;
      uploadStatus.textContent = percent < 100
        ? `Uploading image… ${percent}%`
        : 'Image received. Saving it to your portfolio…';
    });
    request.addEventListener('load', () => {
      let response;
      try {
        response = JSON.parse(request.responseText);
      } catch {
        showUploadError('The server returned an unexpected response. Please try again.');
        return;
      }

      if (request.status >= 200 && request.status < 300 && response.redirect) {
        uploadStatus.textContent = response.message || 'Design saved. Opening your portfolio…';
        window.location.assign(response.redirect);
        return;
      }
      showUploadError(response.error || 'The image could not be uploaded. Please try again.');
    });
    request.addEventListener('error', () => {
      showUploadError('Could not reach the server. Check your connection and try again.');
    });
    request.addEventListener('abort', () => {
      showUploadError('The upload was cancelled.');
    });
    request.send(new FormData(imageForm));
  });
})();
