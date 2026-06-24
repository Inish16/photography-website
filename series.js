(function() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('s') || window.EN_SERIES[0].slug;
  const series = window.EN_SERIES.find(s => s.slug === slug);
  const root = document.getElementById('ser-root');
  const loader = document.getElementById('ser-loader');

  function hideLoader() { setTimeout(() => loader.classList.add('hidden'), 200); }

  if (!series) {
    root.innerHTML = '\
      <div class="ser-empty">\
        <h1>Series not found</h1>\
        <p style="color:var(--fg-muted);margin-bottom:32px;">That collection may have been renamed or the link is incorrect.</p>\
        <a href="index.html" class="en-action"><i class="ti ti-arrow-left"></i> Return to gallery</a>\
      </div>';
    hideLoader();
    return;
  }

  document.title = series.name + ' — Elara Novak';

  const leadPhoto = series.photos[0];
  const prints = series.photos;
  const otherSeries = window.EN_SERIES.filter(s => s.slug !== slug);

  // Aggregate stats
  const editionSizes = prints.map(p => p.edition.size);
  const minEd = Math.min(...editionSizes);
  const maxEd = Math.max(...editionSizes);
  const editionRange = minEd === maxEd ? minEd + ' prints' : minEd + '–' + maxEd + ' prints';

  const prices = prints.map(p => parseInt(p.edition.price.replace(/[^\d]/g, ''), 10));
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const currency = prints[0].edition.price.match(/^[^\d]+/)[0];
  const priceRange = minPrice === maxPrice
    ? prints[0].edition.price
    : currency + minPrice.toLocaleString() + '–' + currency + maxPrice.toLocaleString();

  const totalAvailable = prints.reduce((sum, p) => sum + p.edition.available, 0);
  const totalSize = prints.reduce((sum, p) => sum + p.edition.size, 0);

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function availClass(p) {
    if (p.edition.available === 0) return 'sold';
    if (p.edition.available <= 3) return 'low';
    return '';
  }
  function availLabel(p) {
    if (p.edition.available === 0) return 'Edition closed';
    if (p.edition.available <= 3) return 'Only ' + p.edition.available + ' remaining';
    return p.edition.available + ' of ' + p.edition.size + ' available';
  }

  root.innerHTML = '\
    <div class="ser-crumbs">\
      <a href="index.html">Gallery</a>\
      <span class="crumb-sep">/</span>\
      <span class="crumb-current">' + esc(series.name) + ' series</span>\
    </div>\
\
    <section class="ser-hero" data-reveal>\
      <div class="ser-hero-text">\
        <div class="ser-hero-eyebrow">' + esc(series.eyebrow) + '</div>\
        <h1 class="ser-hero-name">' + esc(series.name) + '</h1>\
        <p class="ser-hero-desc">' + esc(series.description) + '</p>\
        <div class="ser-hero-stats">\
          <div class="ser-stat">\
            <div class="ser-stat-label">Prints in series</div>\
            <div class="ser-stat-value">' + prints.length + '</div>\
          </div>\
          <div class="ser-stat">\
            <div class="ser-stat-label">Editions</div>\
            <div class="ser-stat-value">' + editionRange + '</div>\
          </div>\
          <div class="ser-stat">\
            <div class="ser-stat-label">Price range</div>\
            <div class="ser-stat-value">' + esc(priceRange) + '</div>\
          </div>\
          <div class="ser-stat">\
            <div class="ser-stat-label">Available</div>\
            <div class="ser-stat-value">' + totalAvailable + ' / ' + totalSize + '</div>\
          </div>\
        </div>\
      </div>\
      <div class="ser-hero-img" style="background-image:url(' + leadPhoto.heroUrl + ');">\
        <div class="ser-hero-tag">Lead print — ' + esc(leadPhoto.title) + '</div>\
      </div>\
    </section>\
\
    <section data-reveal>\
      <div class="ser-section-head">\
        <h2>The collection</h2>\
        <div class="count">' + prints.length + ' prints · ' + esc(series.eyebrow) + '</div>\
      </div>\
      <div class="ser-prints">\
        ' + prints.map((p, i) => '\
          <a class="ser-print" href="' + window.EN_DATA.print(p.path) + '">\
            <div class="ser-print-img" style="background-image:url(' + p.photoUrl + ');">\
              <div class="ser-print-num">' + String(i+1).padStart(2,'0') + '</div>\
              <div class="ser-print-overlay">\
                <span></span>\
                <span class="view">View print <i class="ti ti-arrow-right"></i></span>\
              </div>\
            </div>\
            <div class="ser-print-info">\
              <div class="ser-print-row">\
                <div class="ser-print-title">' + esc(p.title) + '</div>\
                <div class="ser-print-price">' + esc(p.edition.price) + '</div>\
              </div>\
              <div class="ser-print-meta">' + esc(p.location) + ' · ' + esc(p.lens) + ' · ' + p.year + '</div>\
              <div class="ser-print-avail"><span class="dot ' + availClass(p) + '"></span>' + esc(availLabel(p)) + '</div>\
            </div>\
          </a>\
        ').join('') + '\
      </div>\
    </section>\
\
    <section data-reveal>\
      <div class="ser-section-head">\
        <h2>Other series</h2>\
        <div class="count">' + otherSeries.length + ' more bodies of work</div>\
      </div>\
      <div class="ser-other-grid">\
        ' + otherSeries.map(s => '\
          <a class="ser-other" href="series.html?s=' + s.slug + '">\
            <div class="ser-other-img" style="background-image:url(' + s.photos[0].thumbUrl + ');"></div>\
            <div class="ser-other-name">' + esc(s.name) + '</div>\
            <div class="ser-other-meta">' + esc(s.eyebrow) + ' · ' + s.photos.length + ' prints</div>\
          </a>\
        ').join('') + '\
      </div>\
    </section>\
  ';

  // Load lead image, then hide loader
  const probe = new Image();
  probe.onload = hideLoader;
  probe.onerror = hideLoader;
  probe.src = leadPhoto.heroUrl;
  setTimeout(hideLoader, 2500); // failsafe

  // Keyboard nav: ← → jump between series, Esc to gallery
  const curIdx = window.EN_SERIES.findIndex(s => s.slug === slug);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      const next = window.EN_SERIES[(curIdx + 1) % window.EN_SERIES.length];
      window.location.href = 'series.html?s=' + next.slug;
    } else if (e.key === 'ArrowLeft') {
      const prev = window.EN_SERIES[(curIdx - 1 + window.EN_SERIES.length) % window.EN_SERIES.length];
      window.location.href = 'series.html?s=' + prev.slug;
    } else if (e.key === 'Escape') {
      window.location.href = 'index.html';
    }
  });
})();
