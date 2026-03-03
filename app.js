/* app.js — Sārathi Landing Page */

(function() {
  'use strict';

  // ============================================
  // EARLY ACCESS FORM
  // ============================================
  const earlyAccessForm = document.getElementById('early-access-form');
  if (earlyAccessForm) {
    earlyAccessForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = earlyAccessForm.querySelector('button[type="submit"]');
      const emailInput = earlyAccessForm.querySelector('.email-input');
      const messageEl = document.getElementById('cta-message');

      const email = (emailInput?.value || '').trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        if (messageEl) {
          messageEl.textContent = 'Please enter a valid email address.';
          messageEl.className = 'cta-message cta-message--error';
        }
        return;
      }

      submitBtn.disabled = true;
      if (messageEl) {
        messageEl.textContent = '';
        messageEl.className = 'cta-message';
      }

      try {
        const res = await fetch(earlyAccessForm.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });

        if (res.ok) {
          if (messageEl) {
            messageEl.textContent = "You're on the list!";
            messageEl.className = 'cta-message cta-message--success';
          }
          if (emailInput) emailInput.value = '';
        } else {
          throw new Error('Submission failed');
        }
      } catch (err) {
        if (messageEl) {
          messageEl.textContent = 'Something went wrong. Please try again.';
          messageEl.className = 'cta-message cta-message--error';
        }
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  // ============================================
  // THEME TOGGLE
  // ============================================
  const toggle = document.querySelector('[data-theme-toggle]');
  const root = document.documentElement;
  // Default to dark
  let theme = 'dark';
  root.setAttribute('data-theme', theme);

  function updateToggleIcon() {
    if (!toggle) return;
    toggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    toggle.innerHTML = theme === 'dark'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }

  if (toggle) {
    toggle.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', theme);
      updateToggleIcon();
    });
  }

  // ============================================
  // HEADER SCROLL STATE
  // ============================================
  const header = document.getElementById('header');
  let lastScroll = 0;
  
  function onScroll() {
    const scrollY = window.scrollY;
    if (scrollY > 50) {
      header.classList.add('header--scrolled');
    } else {
      header.classList.remove('header--scrolled');
    }
    lastScroll = scrollY;
  }
  
  window.addEventListener('scroll', onScroll, { passive: true });

  // ============================================
  // SMOOTH SCROLL for anchor links
  // ============================================
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const href = link.getAttribute('href');
      if (href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // ============================================
  // INTERSECTION OBSERVER FALLBACK
  // For browsers that don't support animation-timeline
  // ============================================
  if (!CSS.supports('animation-timeline', 'scroll()')) {
    const fadeEls = document.querySelectorAll('.fade-in');
    
    // Initially hide
    fadeEls.forEach(el => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -40px 0px'
    });

    fadeEls.forEach(el => observer.observe(el));
  }

  // ============================================
  // STAGGER ANIMATION for grouped items
  // ============================================
  function staggerChildren(parentSelector, childSelector) {
    const parent = document.querySelector(parentSelector);
    if (!parent) return;
    const children = parent.querySelectorAll(childSelector);
    children.forEach((child, i) => {
      child.style.transitionDelay = `${i * 60}ms`;
    });
  }

  staggerChildren('.steps-grid', '.step-card');
  staggerChildren('.bias-grid', '.bias-card');
  staggerChildren('.audience-list', '.audience-item');

})();
