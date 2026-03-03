/**
 * cms.js — ימבה מגנטים CMS content loader
 * Fetches content.json and updates the DOM.
 * Graceful degradation: if fetch fails, hardcoded HTML remains unchanged.
 */

(function () {
  'use strict';

  function getPath(obj, path) {
    return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : null), obj);
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── Render helpers ─────────────────────────── */

  function renderPricing(tiers) {
    return tiers.map((t, i) => {
      const delay = ['reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3'][i] || '';
      const featuredClass = t.featured ? ' featured' : '';
      const badge = t.featured && t.badge ? `<div class="pricing-badge">${esc(t.badge)}</div>` : '';
      const features = t.features.map(f => `<li>${esc(f)}</li>`).join('');
      const muted = t.mutedFeatures.map(f => `<li class="muted">${esc(f)}</li>`).join('');
      const priceFormatted = Number(t.price).toLocaleString('he-IL');
      return `
    <div class="pricing-card${featuredClass} reveal ${delay}" data-pricing-index="${i}">
      ${badge}
      <div class="pricing-tier">${esc(t.tier)}</div>
      <div class="pricing-name">${esc(t.name)}</div>
      <div class="pricing-price">
        <span class="pricing-amount">${esc(priceFormatted)}</span>
        <span class="pricing-currency">₪</span>
      </div>
      <div class="pricing-note">כולל מע"מ · <strong>${esc(t.perMagnet)} ₪ למגנט</strong></div>
      <div class="pricing-divider"></div>
      <ul class="pricing-features">
        ${features}
        ${muted}
      </ul>
      <a href="#contact" class="pricing-cta">הזמינו עכשיו</a>
      <div class="pricing-guarantee">
        <span>🔒 תשלום מאובטח</span>
        <span>✓ ביטול חינם</span>
        <span>⭐ שביעות רצון מובטחת</span>
      </div>
    </div>`;
    }).join('');
  }

  function renderTestimonials(testimonials) {
    const delays = ['reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3'];
    return testimonials.map((t, i) => `
    <div class="testimonial-card reveal ${delays[i % 3]}">
      <span class="testimonial-type-badge">${esc(t.type)}</span>
      <div class="testimonial-stars">
        <span>★</span><span>★</span><span>★</span><span>★</span><span>★</span>
      </div>
      <p class="testimonial-quote">"${esc(t.quote)}"</p>
      <div class="testimonial-author">
        <div class="testimonial-avatar testimonial-initial" style="background:${esc(t.avatarGradient)};">${esc(t.initial)}</div>
        <div>
          <div class="testimonial-name">${esc(t.author)}</div>
          <div class="testimonial-event">${esc(t.event)}</div>
        </div>
      </div>
    </div>`).join('');
  }

  function renderFAQ(faq) {
    return faq.map(item => `
      <div class="faq-item">
        <button class="faq-question">
          <span class="faq-question-text">${esc(item.question)}</span>
          <span class="faq-icon"></span>
        </button>
        <div class="faq-answer">${esc(item.answer)}</div>
      </div>`).join('');
  }

  function renderGallery(items) {
    const delays = ['reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3'];
    return items.map((item, i) => {
      const imgSrc = item.imageUrl || `https://picsum.photos/seed/yamba-${i + 1}/800/600`;
      return `
    <div class="gallery-item reveal ${delays[i % 3]}" data-category="${esc(item.category)}">
      <div class="gallery-photo-wrap">
        <img class="gallery-photo-img" src="${esc(imgSrc)}" alt="${esc(item.names)}" loading="lazy">
        <div class="gallery-photo-overlay">
          <div class="gallery-photo-info">
            <span class="gallery-photo-names">${esc(item.names)}</span>
            <span class="gallery-photo-date">${esc(item.date)}</span>
          </div>
        </div>
        <span class="gallery-tag">${esc(item.tag)}</span>
      </div>
    </div>`;
    }).join('');
  }

  function renderTrustBadges(badges) {
    return (badges || []).map(b => `<span class="hero-trust-badge">${esc(b)}</span>`).join('');
  }

  function renderBlogPosts(posts) {
    return (posts || []).map(p => {
      const dateLine = '📅 ' + esc(p.date) + ' · ⏱ ' + esc(String(p.readTime)) + ' דקות קריאה'
        + (p.extra ? ' · ' + esc(p.extra) : '');
      return `
    <div class="content-hub-card" data-type="${esc(p.type)}">
      <div class="card-icon">${p.icon}</div>
      <span class="card-type">${esc(p.typeLabel)}</span>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <a href="${esc(p.url)}" class="card-cta">${esc(p.ctaText)}</a>
      <div class="card-date">${dateLine}</div>
    </div>`;
    }).join('');
  }

  function renderStats(stats) {
    const delays = ['', 'reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3'];
    return stats.map((s, i) => {
      let numberHtml;
      if (s.type === 'counter') {
        numberHtml = `<span class="count" data-target="${s.target}">0</span><span>${esc(s.suffix)}</span>`;
      } else {
        numberHtml = `${esc(s.value)}<span>${esc(s.suffix)}</span>`;
      }
      return `
    <div class="stat-item reveal ${delays[i]}">
      <div class="stat-number">${numberHtml}</div>
      <div class="stat-label">${esc(s.label)}</div>
    </div>`;
    }).join('');
  }

  /* ── Simple key/value fields ────────────────── */
  function applySimpleFields(data) {
    document.querySelectorAll('[data-cms-key]').forEach(el => {
      const val = getPath(data, el.dataset.cmsKey);
      if (val !== null) el.textContent = val;
    });

    // Update href attributes for phone/email/whatsapp
    document.querySelectorAll('[data-cms-href]').forEach(el => {
      const key = el.dataset.cmsHref;
      if (key === 'phone') {
        el.href = 'tel:+972' + data.business.phone.replace(/\D/g, '').replace(/^0/, '');
      } else if (key === 'email') {
        el.href = 'mailto:' + data.business.email;
      } else if (key === 'whatsapp') {
        const msg = encodeURIComponent('שלום, אשמח לשמוע פרטים על צילום מגנטים לאירוע שלי');
        el.href = `https://wa.me/${data.business.whatsapp}?text=${msg}`;
      }
    });
  }

  /* ── Array sections ─────────────────────────── */
  function applySections(data) {
    const sections = {
      'pricing':      () => renderPricing(data.pricing.tiers),
      'testimonials': () => renderTestimonials(data.testimonials),
      'faq':          () => renderFAQ(data.faq),
      'gallery':      () => renderGallery(data.gallery),
      'stats':        () => renderStats(data.stats),
      'trustBadges':  () => renderTrustBadges(data.hero.trustBadges),
      'blogPosts':    () => renderBlogPosts(data.blogPosts)
    };

    document.querySelectorAll('[data-cms-section]').forEach(el => {
      const key = el.dataset.cmsSection;
      if (sections[key]) {
        el.innerHTML = sections[key]();
      }
    });

    // Update blog filter button counts if blog grid is on this page
    if (data.blogPosts && document.querySelector('[data-cms-section="blogPosts"]')) {
      const total    = data.blogPosts.length;
      const guides   = data.blogPosts.filter(p => p.type === 'guide').length;
      const articles = data.blogPosts.filter(p => p.type === 'article').length;
      const btnAll     = document.querySelector('.blog-filter-btn[data-filter="all"]');
      const btnGuide   = document.querySelector('.blog-filter-btn[data-filter="guide"]');
      const btnArticle = document.querySelector('.blog-filter-btn[data-filter="article"]');
      if (btnAll)     btnAll.textContent     = 'הכל (' + total + ')';
      if (btnGuide)   btnGuide.textContent   = '📖 מדריכים (' + guides + ')';
      if (btnArticle) btnArticle.textContent = '📄 מאמרים (' + articles + ')';
    }
  }

  /* ── Re-attach JS behaviours after re-render ── */
  function reattachBehaviours() {
    // FAQ accordion
    document.querySelectorAll('.faq-question').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        const isOpen = item.classList.contains('open');
        document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
        if (!isOpen) item.classList.add('open');
      });
    });

    // Gallery image fade-in after CMS re-render
    if (window._setupGalleryImages) window._setupGalleryImages();

    // Gallery filters
    document.querySelectorAll('.gallery-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.gallery-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.dataset.filter;
        document.querySelectorAll('.gallery-item').forEach(item => {
          item.classList.toggle('hidden', filter !== 'all' && item.dataset.category !== filter);
        });
      });
    });

    // Scroll reveal for newly injected elements
    if (window._revealObs) {
      document.querySelectorAll('.reveal:not(.visible)').forEach(el => window._revealObs.observe(el));
    }

    // Counter animation for newly injected stats
    document.querySelectorAll('.count').forEach(el => {
      if (el.dataset.animated) return;
      el.dataset.animated = '1';
      const target = parseInt(el.dataset.target);
      if (!target) return;
      const duration = 1800;
      const start = performance.now();
      const update = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.floor(eased * target).toLocaleString('he-IL');
        if (progress < 1) requestAnimationFrame(update);
      };
      requestAnimationFrame(update);
    });

    // Update guest estimator pricing cards reference
    if (typeof updatePricingSuggestion === 'function') {
      const input = document.getElementById('guestCount');
      if (input && input.value) updatePricingSuggestion(input.value);
    }
  }

  /* ── Bootstrap ──────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    fetch('/api/content')
      .then(r => r.ok ? r.json() : Promise.reject('not found'))
      .then(data => {
        applySimpleFields(data);
        applySections(data);
        reattachBehaviours();
      })
      .catch(() => {
        // Graceful degradation: hardcoded HTML stays intact
      });
  });
})();
