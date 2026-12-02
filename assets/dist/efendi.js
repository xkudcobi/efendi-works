(() => {
  const hero = document.querySelector('.js-home-header');
  const slides = [...(hero?.querySelectorAll('.js-home-header-bg') ?? [])];
  if (slides.length > 1) {
    const navigation = document.querySelector('.fa-onav');
    const isBlue = slide => slide.classList.contains('fa-hhm__bg--klein');
    const layer = slide => Number(slide.style.zIndex) || 0;
    const styleChanges = { attributes: true, attributeFilter: ['style'] };
    let current = slides[0];
    let previous = current;
    let regions;

    // Match the foreground transition to the rising edge of the active background.
    const wipe = new MutationObserver(() => {
      const front = slides.reduce((top, slide) => layer(slide) > layer(top) ? slide : top);
      if (front !== current) {
        previous = current;
        current = front;
      }
      const fromBlue = isBlue(previous);
      const toBlue = isBlue(current);
      if (fromBlue === toBlue) return;

      // The opening animation restores these elements before the first color wipe.
      regions ??= [
        ...hero.querySelectorAll('.efendi-hero-title-line, .fa-hhm__swap-mask, .fa-hhm__scroll'),
        ...(navigation ? [navigation] : []),
      ];

      const { top: edge, height } = current.getBoundingClientRect();
      const settled = height >= current.offsetHeight - 0.5;
      const covered = regions.map(region => {
        const bounds = region.getBoundingClientRect();
        return settled || edge <= bounds.top + bounds.height / 2;
      });
      regions.forEach((region, index) => {
        region.classList.toggle('efendi-light-ink', covered[index] ? toBlue : fromBlue);
      });
    });
    slides.forEach(slide => wipe.observe(slide, styleChanges));

    if (navigation) {
      const syncNavigation = () => navigation.classList.toggle(
        'efendi-hero-in-view', Boolean(document.body.style.backgroundColor),
      );
      const { top, bottom } = hero.getBoundingClientRect();
      navigation.classList.toggle('efendi-hero-in-view', top < window.innerHeight && bottom > 0);
      new MutationObserver(syncNavigation).observe(document.body, styleChanges);
    }
  }

  const nativeFetch = window.fetch.bind(window);
  const draftRoot = '/wp-json/fine-acts/v1/';
  const workArchive = document.querySelector('.js-work-archive-cards');
  const journalArchive = document.querySelector('.js-journal-archive-cards');
  const archive = workArchive || journalArchive;
  const records = [...(archive?.children || [])];
  const prefix = workArchive ? 'fa-wam' : 'fa-jam';
  const draftOrigin = window.location.protocol === 'file:' ? 'https://efendi.invalid' : window.location.origin;

  const selected = (params, key, singular = key) => (
    (params.get(key) || params.get(singular) || '').split(',').filter(Boolean)
  );

  function results(params) {
    const categories = selected(params, 'categories', 'category');
    const topics = selected(params, 'topics', 'topic');
    const years = selected(params, 'years', 'year');
    const cards = records.filter(({ dataset }) => (
      (!categories.length || categories.includes(dataset.category)) &&
      (!topics.length || topics.some((topic) => (dataset.topics || '').split(' ').includes(topic))) &&
      (!years.length || years.includes(dataset.year))
    ));
    if (params.get('sort') === 'oldest') cards.reverse();

    return cards.map((card) => card.outerHTML).join('') ||
      '<p class="' + prefix + '__no-results">Bu filtrelerle eşleşen içerik yok.</p>';
  }

  // The template expects an archive endpoint. The draft filters its existing local cards.
  if (archive) {
    const endpoint = workArchive ? 'work-cards' : 'journal-cards';
    window.fetch = (input, options) => {
      const url = new URL(input instanceof Request ? input.url : input, window.location.href);
      if (url.origin !== draftOrigin || url.pathname !== draftRoot + endpoint) {
        return nativeFetch(input, options);
      }

      return Promise.resolve(new Response(JSON.stringify({
        cards_html: results(url.searchParams),
        pagination_html: '',
        max_pages: 1,
      }), { headers: { 'Content-Type': 'application/json' } }));
    };

    const params = new URLSearchParams(window.location.search);
    let hasFilter = false;
    const taxonomyKeys = [['category', 'categories'], ['topic', 'topics'], ['year', 'years']];
    for (const [tax, plural] of taxonomyKeys) {
      const slugs = selected(params, plural, tax);
      let count = 0;
      for (const filter of document.querySelectorAll('button[data-taxonomy="' + tax + '"]')) {
        if (!slugs.includes(filter.dataset.slug)) continue;
        filter.classList.add('is-active');
        filter.setAttribute('aria-pressed', 'true');
        count++;
      }
      if (count) {
        hasFilter = true;
        const counter = document.querySelector('[class$="filter-count"][data-taxonomy="' + tax + '"]');
        if (counter) counter.textContent = count;
      }
    }

    if (hasFilter) archive.innerHTML = results(params);
  }

  function showCopyFallback(form, summary) {
    let field = form.querySelector('.efendi-copy-field');
    if (!field) {
      field = document.createElement('textarea');
      field.className = 'efendi-copy-field';
      field.setAttribute('aria-label', 'Kopyalanabilir proje özeti');
      field.readOnly = true;
      field.rows = 7;
      form.append(field);
    }
    field.value = summary;
    field.focus();
    field.select();
  }

  const projectForm = document.querySelector('[data-project-form]');
  projectForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = new FormData(projectForm);
    const status = projectForm.querySelector('[role="status"]');
    const name = [fields.get('your-name'), fields.get('your-last-name')].join(' ').trim();
    const summary = [
      'Efendi Works — Proje özeti',
      'Ad soyad: ' + name,
      'E-posta: ' + fields.get('your-email'),
      'İşletme: ' + (fields.get('your-portfolio').trim() || 'Belirtilmedi'),
      '',
      fields.get('your-message').trim(),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      status.textContent = 'Proje özeti panoya kopyalandı.';
    } catch {
      showCopyFallback(projectForm, summary);
      status.textContent = 'Seçili proje özetini kopyalayabilirsin.';
    }
  });
})();
