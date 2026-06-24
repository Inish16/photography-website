(function() {
  const params = new URLSearchParams(window.location.search);
  const path = params.get('p') || (window.EN_SERIES[0].slug + '/' + window.EN_SERIES[0].photos[0].slug);
  const entry = window.EN_DATA.lookup[path];
  const root = document.getElementById('print-root');
  const loader = document.getElementById('print-loader');

  function hideLoader() {
    setTimeout(() => loader.classList.add('hidden'), 250);
  }

  if (!entry) {
    root.innerHTML = '\
      <div class="print-empty">\
        <h1>Print not found</h1>\
        <p>That print may have been retired or the link is incorrect.</p>\
        <a href="index.html" class="en-action"><i class="ti ti-arrow-left"></i> Return to gallery</a>\
      </div>';
    hideLoader();
    return;
  }

  const { series, photo } = entry;
  document.title = photo.title + ' — Elara Novak';

  // Index of current photo within its series; compute prev/next photos
  const photoIdx = series.photos.findIndex(p => p.slug === photo.slug);
  const prevPhoto = series.photos[(photoIdx - 1 + series.photos.length) % series.photos.length];
  const nextPhoto = series.photos[(photoIdx + 1) % series.photos.length];

  // Availability semantics
  const availLevel = photo.edition.available === 0 ? 'sold'
    : photo.edition.available <= 3 ? 'low' : 'open';
  const availLabel = photo.edition.available === 0 ? 'Edition closed'
    : photo.edition.available <= 3 ? 'Only ' + photo.edition.available + ' remaining'
    : photo.edition.available + ' of ' + photo.edition.size + ' available';

  // Related = other photos in the same series
  const related = series.photos.filter(p => p.slug !== photo.slug);

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  root.innerHTML = '\
    <div class="print-crumbs">\
      <a href="index.html">Gallery</a>\
      <span class="crumb-sep">/</span>\
      <a href="series.html?s=' + series.slug + '">' + esc(series.name) + ' series</a>\
      <span class="crumb-sep">/</span>\
      <span class="crumb-current">' + esc(photo.title) + '</span>\
    </div>\
\
    <section class="print-hero" data-reveal>\
      <div class="print-hero-img">\
        <span class="print-frame-corner tl"></span>\
        <span class="print-frame-corner tr"></span>\
        <span class="print-frame-corner bl"></span>\
        <span class="print-frame-corner br"></span>\
        <img src="' + esc(photo.heroUrl) + '" alt="' + esc(photo.title) + '" id="hero-img">\
      </div>\
\
      <aside class="print-detail">\
        <div class="print-series-tag"><a href="series.html?s=' + series.slug + '" class="series-tag-link">' + esc(series.name) + '</a> — ' + (photoIdx + 1) + ' of ' + series.photos.length + '</div>\
        <h1 class="print-title">' + esc(photo.title) + '</h1>\
        <p class="print-byline">' + esc(photo.byline) + '</p>\
\
        <dl class="print-spec">\
          <dt>Location</dt><dd>' + esc(photo.location) + '</dd>\
          <dt>Year</dt><dd>' + photo.year + '</dd>\
          <dt>Lens</dt><dd>' + esc(photo.lens) + '</dd>\
          <dt>Dimensions</dt><dd>' + esc(photo.edition.dimensions) + '</dd>\
          <dt>Paper</dt><dd>' + esc(photo.edition.paper) + '</dd>\
        </dl>\
\
        <div class="print-edition">\
          <div class="print-edition-row">\
            <span>Edition</span><span>' + photo.edition.size + ' signed prints</span>\
          </div>\
          <div class="print-edition-row">\
            <span>Availability</span>\
            <span class="print-availability">\
              <span class="print-avail-dot ' + availLevel + '"></span>' + esc(availLabel) + '\
            </span>\
          </div>\
          <div class="print-edition-row price">\
            <span>Price (unframed)</span><span>' + esc(photo.edition.price) + '</span>\
          </div>\
        </div>\
\
        <div class="print-cta">\
          <a class="en-action primary" href="contact.html?print=' + encodeURIComponent(photo.path) + '">\
            <i class="ti ti-mail"></i> Inquire about this print\
          </a>\
          <a class="en-action" href="index.html">\
            <i class="ti ti-arrow-left"></i> Back to gallery\
          </a>\
        </div>\
\
        <p class="print-note">All prints are made personally by the artist on the listed archival paper, signed and editioned in pencil on the verso. Framing in Tasmanian oak is available on request; shipping is insured and tracked, worldwide.</p>\
      </aside>\
    </section>\
\
    <section class="print-series-block" data-reveal>\
      <div>\
        <div class="col-eyebrow">The series</div>\
        <a href="series.html?s=' + series.slug + '" class="col-name">' + esc(series.name) + '</a>\
        <div class="col-meta">' + esc(series.eyebrow) + '</div>\
      </div>\
      <div class="col-desc">' + esc(series.description) + ' <a href="series.html?s=' + series.slug + '" class="col-link">View the full series →</a></div>\
    </section>\
\
    <section data-reveal>\
      <div class="print-related-head">\
        <h2><a href="series.html?s=' + series.slug + '" class="related-head-link">More from ' + esc(series.name) + '</a></h2>\
        <div class="count">' + (related.length) + ' other prints</div>\
      </div>\
      <div class="print-related-grid">\
        ' + series.photos.map((p) => {
          const isCurrent = p.slug === photo.slug;
          return '\
          <a class="related-card" href="' + window.EN_DATA.print(p.path) + '">\
            <div class="img-wrap' + (isCurrent ? ' current' : '') + '" style="background-image:url(' + p.thumbUrl + ');"></div>\
            <div class="related-info">\
              <div class="related-title">' + esc(p.title) + '</div>\
              <div class="related-meta">' + esc(p.location) + ' · ' + esc(p.lens) + ' · ' + p.year + '</div>\
            </div>\
          </a>';
        }).join('') + '\
      </div>\
    </section>\
\
    <nav class="print-nav-bottom">\
      <a class="print-nav-arrow prev" href="' + window.EN_DATA.print(prevPhoto.path) + '">\
        <i class="ti ti-arrow-left"></i>\
        <div class="label">Previous in series<span class="name">' + esc(prevPhoto.title) + '</span></div>\
      </a>\
      <a class="print-nav-arrow next" href="' + window.EN_DATA.print(nextPhoto.path) + '">\
        <div class="label">Next in series<span class="name">' + esc(nextPhoto.title) + '</span></div>\
        <i class="ti ti-arrow-right"></i>\
      </a>\
    </nav>\
  ';

  // Hide loader after hero image actually paints
  const heroImg = document.getElementById('hero-img');
  if (heroImg.complete) {
    hideLoader();
  } else {
    heroImg.addEventListener('load', hideLoader);
    heroImg.addEventListener('error', hideLoader);
    setTimeout(hideLoader, 2200); // failsafe
  }

  // Keyboard nav
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') window.location.href = window.EN_DATA.print(nextPhoto.path);
    else if (e.key === 'ArrowLeft') window.location.href = window.EN_DATA.print(prevPhoto.path);
    else if (e.key === 'Escape') window.location.href = 'index.html';
  });
})();
