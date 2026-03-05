/**
 * ימבה מגנטים — Shared JavaScript
 * Used by all pages under /pages/
 * Handles: nav, mobile menu, scroll reveal, FAQ, sticky CTA, WhatsApp
 */

(function () {
  'use strict';

  /* ── Nav scroll ────────────────────────────────────── */
  const nav = document.getElementById('mainNav');
  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 40);
    }, { passive: true });
  }

  /* ── Mobile menu ───────────────────────────────────── */
  const burger    = document.getElementById('navBurger');
  const mobileNav = document.getElementById('navMobile');
  if (burger && mobileNav) {
    burger.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('open');
      burger.classList.toggle('open', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
    mobileNav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        burger.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* ── Scroll reveal ─────────────────────────────────── */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
  window._revealObs = revealObs;

  /* ── FAQ accordion ─────────────────────────────────── */
  document.querySelectorAll('.faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item   = btn.closest('.faq-item');
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
  });

  /* ── Smooth scroll for anchor links ────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* ── Sticky CTA bar ────────────────────────────────── */
  const stickyCta    = document.getElementById('stickyCta');
  const stickyTrigger = document.querySelector('.page-header') || document.querySelector('.hero');
  if (stickyCta && stickyTrigger) {
    let closed = false;
    const closeBtn = document.getElementById('stickyClosed');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        stickyCta.classList.remove('visible');
        closed = true;
      });
    }
    const stickyObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!closed) {
          stickyCta.classList.toggle('visible', !entry.isIntersecting);
        }
      });
    }, { threshold: 0 });
    stickyObs.observe(stickyTrigger);
  }

  /* ── Gallery image fade-in ─────────────────────────── */
  function setupGalleryImages() {
    document.querySelectorAll('.gallery-photo-img').forEach(img => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add('img-loaded');
      } else {
        img.addEventListener('load', () => img.classList.add('img-loaded'));
      }
    });
  }
  setupGalleryImages();
  window._setupGalleryImages = setupGalleryImages;

  /* ── Gallery filters ───────────────────────────────── */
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

  /* ── Contact form submit ───────────────────────────── */
  const contactForm = document.querySelector('.contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = contactForm.querySelector('.form-submit');
      if (btn) {
        btn.textContent = '✓ הפנייה נשלחה! נחזור אליכם בקרוב';
        btn.style.background = '#16a34a';
        btn.disabled = true;
      }
    });
  }

  /* ── Back to top ────────────────────────────────────── */
  const backToTop = document.getElementById('backToTop');
  if (backToTop) {
    window.addEventListener('scroll', () => {
      backToTop.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ── Counter animation ──────────────────────────────── */
  function animateCounter(el) {
    const target   = parseFloat(el.dataset.target);
    const duration = 1800;
    const start    = performance.now();
    const isFloat  = !Number.isInteger(target);
    (function step(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased    = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
      const value    = eased * target;
      el.textContent = isFloat
        ? value.toFixed(1)
        : Math.floor(value).toLocaleString('he-IL');
      if (progress < 1) requestAnimationFrame(step);
    })(start);
  }

  const counterObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('[data-counter]').forEach(el => {
    el.dataset.target = el.textContent.replace(/[^0-9.]/g, '');
    el.textContent = '0';
    counterObs.observe(el);
  });

})();

/* ── Article body injection from CMS ───────────────── */
(function () {
  var articleBody = document.querySelector('.article-body, .guide-body');
  if (!articleBody) return;
  fetch('/api/content')
    .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
    .then(function (data) {
      var posts = data.blogPosts || [];
      var path = window.location.pathname;
      var post = null;
      for (var k = 0; k < posts.length; k++) {
        if (!posts[k].url) continue;
        var slug = posts[k].url.split('/').pop();
        if (path.endsWith(slug)) { post = posts[k]; break; }
      }
      if (post && post.body && post.body.trim()) {
        articleBody.innerHTML = post.body;
      }
    })
    .catch(function () { /* silent fail — static HTML stays */ });
}());
