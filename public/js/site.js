(() => {
  const cards = Array.from(document.querySelectorAll('[data-lightbox-item]'));
  const lightbox = document.getElementById('lightbox');
  if (!cards.length || !lightbox) return;

  const image = lightbox.querySelector('img');
  const title = lightbox.querySelector('.lightbox-title');
  const description = lightbox.querySelector('.lightbox-description');
  const closeButton = lightbox.querySelector('.lightbox-close');
  let activeIndex = 0;
  let previousFocus = null;

  function show(index) {
    activeIndex = (index + cards.length) % cards.length;
    const card = cards[activeIndex];
    image.src = card.dataset.image;
    image.alt = card.dataset.title || 'Portfolio design preview';
    title.textContent = card.dataset.title || '';
    description.textContent = card.dataset.description || '';
  }

  function open(index) {
    previousFocus = document.activeElement;
    show(index);
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    closeButton.focus();
  }

  function close() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    image.removeAttribute('src');
    if (previousFocus) previousFocus.focus();
  }

  cards.forEach((card, index) => card.addEventListener('click', () => open(index)));
  closeButton.addEventListener('click', close);
  lightbox.querySelector('.lightbox-prev').addEventListener('click', () => show(activeIndex - 1));
  lightbox.querySelector('.lightbox-next').addEventListener('click', () => show(activeIndex + 1));
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });
  document.addEventListener('keydown', (event) => {
    if (!lightbox.classList.contains('is-open')) return;
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowLeft') show(activeIndex - 1);
    if (event.key === 'ArrowRight') show(activeIndex + 1);
  });
})();
