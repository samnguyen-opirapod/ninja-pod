
  /* Image Cache for faster modal loading */
  const imageCache = new Map();

  function preloadImage(src) {
    if (!src || imageCache.has(src)) return;
    const img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }

  document.querySelectorAll('.ninja-media-expand, .ninja-section__image').forEach(function(el) {
    el.addEventListener('mouseenter', function() {
      let imgEl = this;
      if (this.classList.contains('ninja-media-expand')) imgEl = this.previousElementSibling;
      if (imgEl && imgEl.tagName === 'IMG') {
        const fullSrc = imgEl.getAttribute('data-full-src') || imgEl.src;
        preloadImage(fullSrc);
      }
    });
  });

  /* --------------------------------------------------------- */
  /* FIX: Desktop TOC expand/collapse (and safe re-bind support) */
  /* --------------------------------------------------------- */
  function cssEscapeId(id) {
    // Minimal fallback if CSS.escape is unavailable
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(id);
    return (id || '').replace(/([ #;?%&,.+*~\':"!^$[\]()=>|\/@])/g, '\\$1');
  }

  function initTocToggles(root) {
    const scope = root || document;

    scope.querySelectorAll('.ninja-toc__toggle').forEach(function(btn) {
      if (btn.dataset.tocBound === 'true') return; // prevent duplicates
      btn.dataset.tocBound = 'true';

      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();

        const parentLi = btn.closest('li');
        const targetId = btn.getAttribute('data-toggle-target');

        let nestedList = null;

        if (targetId) {
          nestedList = document.getElementById(targetId);
          if (!nestedList && parentLi) {
            nestedList = parentLi.querySelector('#' + cssEscapeId(targetId));
          }
        }

        if (!nestedList && parentLi) {
          nestedList = parentLi.querySelector('.ninja-toc__list--nested');
        }

        if (!nestedList) return;

        nestedList.classList.toggle('is-expanded');
        btn.classList.toggle('is-expanded');
      });
    });
  }

  /* Mobile TOC Panel Toggle */
  function toggleMobileTocPanel() {
    const overlay = document.getElementById('ninja-toc-overlay');
    const panel = document.getElementById('ninja-toc-panel');
    const panelContent = document.getElementById('ninja-toc-panel-content');
    const desktopTocList = document.getElementById('ninja-toc-list');

    if (!overlay || !panel) return;

    const isOpening = !panel.classList.contains('is-visible');

    if (isOpening && panelContent && desktopTocList) {
      if (!panelContent.querySelector('.ninja-toc__list')) {
        const clonedList = desktopTocList.cloneNode(true);
        clonedList.id = 'ninja-toc-list-mobile';
        panelContent.appendChild(clonedList);

        // Ensure toggles work in cloned menu too
        initTocToggles(clonedList);
      }
    }

    overlay.classList.toggle('is-visible');
    panel.classList.toggle('is-visible');
    document.body.style.overflow = panel.classList.contains('is-visible') ? 'hidden' : '';
  }

  function closeMobileTocPanel() {
    const overlay = document.getElementById('ninja-toc-overlay');
    const panel = document.getElementById('ninja-toc-panel');
    if (!overlay || !panel) return;
    overlay.classList.remove('is-visible');
    panel.classList.remove('is-visible');
    document.body.style.overflow = '';
  }

  /* Smooth scroll that waits for expand animation to finish (prevents cut-off) */
  function calculateStickyHeadersHeight() {
    const container = document.querySelector('.getting-started-section');
    let totalHeight = 0;

    const allElements = document.querySelectorAll(
      'header, nav, [class*="header"], [class*="announcement"], [class*="sticky"], [id*="header"], [id*="shopify-section-header"], [id*="shopify-section-mobile"], [id*="shopify-section-announcement"]'
    );

    allElements.forEach(function(el) {
      const style = window.getComputedStyle(el);
      const position = style.position;
      const top = style.top;
      const display = style.display;

      if ((position === 'sticky' || position === 'fixed') &&
          display !== 'none' &&
          el.offsetHeight > 0 &&
          (top === '0px' || top === '-0.5px' || top === 'auto' || parseFloat(top) <= 10)) {

        let isNested = false;
        allElements.forEach(function(otherEl) {
          if (otherEl !== el && otherEl.contains(el)) isNested = true;
        });

        if (!isNested) totalHeight += el.offsetHeight;
      }
    });

    const fallbackOffset = parseInt(container?.getAttribute('data-header-offset')) || 100;
    return totalHeight > 20 ? totalHeight + 20 : fallbackOffset;
  }

  function setExpandedHeight(sectionElement) {
    const body = sectionElement.querySelector('.ninja-section__body');
    if (!body) return;

    if (sectionElement.classList.contains('is-expanded')) {
      // force reflow, then set explicit height
      body.style.maxHeight = '0px';
      body.offsetHeight; // reflow
      
      // FIX: Added + 120 to account for the top/bottom padding (32px + 32px) plus a safe buffer
      body.style.maxHeight = (body.scrollHeight + 120) + 'px';
    } else {
      body.style.maxHeight = '0px';
    }
  }

  function expandSection(sectionElement) {
    if (!sectionElement) return;
    sectionElement.classList.add('is-expanded');
    setExpandedHeight(sectionElement);
  }

  function toggleSection(sectionElement) {
    if (!sectionElement) return;
    sectionElement.classList.toggle('is-expanded');
    setExpandedHeight(sectionElement);
  }

  function waitForExpandTransition(sectionElement) {
    return new Promise(resolve => {
      const body = sectionElement.querySelector('.ninja-section__body');
      if (!body) return resolve();

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        body.removeEventListener('transitionend', onEnd);
        resolve();
      };

      const onEnd = (e) => {
        if (e.propertyName === 'max-height' || e.propertyName === 'padding') finish();
      };

      body.addEventListener('transitionend', onEnd);
      // safety: resolve even if transitionend doesn’t fire
      setTimeout(finish, 450);
    });
  }

  async function scrollToSectionAfterExpand(target) {
    if (!target) return;

    expandSection(target);
    await waitForExpandTransition(target);

    const headerHeight = calculateStickyHeadersHeight();
    const targetTop = target.getBoundingClientRect().top + window.pageYOffset - headerHeight;

    window.scrollTo({ top: targetTop, behavior: 'smooth' });

    // keep the body height correct after images load
    setTimeout(() => setExpandedHeight(target), 250);
    setTimeout(() => setExpandedHeight(target), 800);
  }

  function copyLinkFromMenu(button) {
    const anchorId = button.getAttribute('data-anchor-id');
    let urlToCopy = window.location.origin + window.location.pathname + '#' + anchorId;

    const tocLinks = document.querySelectorAll('.ninja-toc__link');
    tocLinks.forEach(function(link) {
      const href = link.getAttribute('href');
      if (href && href.includes('#' + anchorId)) {
        urlToCopy = href.startsWith('http') ? href : window.location.origin + href;
      }
    });

    navigator.clipboard.writeText(urlToCopy).then(function() {
      const copyIcon = button.querySelector('.copy-icon');
      const checkIcon = button.querySelector('.check-icon');
      const textSpan = button.querySelector('.ninja-section__copy-text');

      copyIcon.style.display = 'none';
      checkIcon.style.display = 'block';
      if (textSpan) textSpan.textContent = 'Copied!';
      button.classList.add('is-copied');

      setTimeout(function() {
        copyIcon.style.display = 'block';
        checkIcon.style.display = 'none';
        if (textSpan) textSpan.textContent = 'Copy link';
        button.classList.remove('is-copied');
      }, 2000);
    });
  }

  function openMediaModal(element, type) {
    const modal = document.getElementById('ninja-media-modal');
    const modalVideo = document.getElementById('ninja-modal-video');
    const modalImage = document.getElementById('ninja-modal-image');
    const modalLoader = document.getElementById('ninja-media-modal-loader');

    modalVideo.classList.add('is-hidden');
    modalImage.classList.add('is-hidden');
    if (modalLoader) modalLoader.classList.remove('is-loading');
    modalVideo.pause();

    if (type === 'video') {
      const videoEl = element.tagName === 'VIDEO' ? element : element.previousElementSibling;
      const sourcesData = videoEl.getAttribute('data-video-sources');
      modalVideo.innerHTML = '';

      if (sourcesData) {
        const sources = JSON.parse(sourcesData);
        sources.forEach(function(source) {
          const sourceEl = document.createElement('source');
          sourceEl.src = source.url;
          sourceEl.type = source.type;
          modalVideo.appendChild(sourceEl);
        });
      }

      modalVideo.load();
      modalVideo.classList.remove('is-hidden');
      modal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      modalVideo.play().catch(function() {});
    } else {
      const fullSrc = element.getAttribute('data-full-src') || element.src;
      modal.classList.add('is-open');
      document.body.style.overflow = 'hidden';

      if (imageCache.has(fullSrc) && imageCache.get(fullSrc).complete) {
        modalImage.src = fullSrc;
        modalImage.alt = element.alt || 'Enlarged Media';
        modalImage.classList.remove('is-hidden');
      } else {
        if (modalLoader) modalLoader.classList.add('is-loading');

        const tempImg = new Image();
        tempImg.onload = function() {
          if (modalLoader) modalLoader.classList.remove('is-loading');
          modalImage.src = fullSrc;
          modalImage.alt = element.alt || 'Enlarged Media';
          modalImage.classList.remove('is-hidden');
          imageCache.set(fullSrc, tempImg);
        };
        tempImg.onerror = function() {
          if (modalLoader) modalLoader.classList.remove('is-loading');
          modalImage.src = element.src;
          modalImage.alt = element.alt || 'Enlarged Media';
          modalImage.classList.remove('is-hidden');
        };
        tempImg.src = fullSrc;
      }
    }
  }

  function closeMediaModal() {
    const modal = document.getElementById('ninja-media-modal');
    const modalVideo = document.getElementById('ninja-modal-video');
    const modalLoader = document.getElementById('ninja-media-modal-loader');

    modalVideo.pause();
    if (modalLoader) modalLoader.classList.remove('is-loading');
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  document.getElementById('ninja-media-modal').addEventListener('click', function(e) {
    if (e.target === this) closeMediaModal();
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeMobileTocPanel();
      closeMediaModal();
    }
  });

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', function() {
    // FIX: Bind TOC toggles for desktop immediately
    initTocToggles(document);

    // Handle initial hash load (expand then scroll)
    if (window.location.hash) {
      const id = window.location.hash.substring(1);
      const target = document.getElementById(id);
      if (target) setTimeout(() => scrollToSectionAfterExpand(target), 0);
    }

    window.addEventListener('hashchange', function () {
      const id = window.location.hash.substring(1);
      const target = document.getElementById(id);
      if (target) scrollToSectionAfterExpand(target);
    });

    // TOC click -> expand then scroll (prevents cut-off)
    document.querySelectorAll('.ninja-toc__link').forEach(function(link) {
      link.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (!href || !href.includes('#')) return;

        const targetId = href.substring(href.indexOf('#') + 1);
        const target = document.getElementById(targetId);
        if (!target) return;

        e.preventDefault();
        closeMobileTocPanel();
        history.pushState(null, '', '#' + targetId);
        scrollToSectionAfterExpand(target);
      });
    });

    // Keep expanded section heights correct as images load
    document.querySelectorAll('.ninja-section img').forEach(img => {
      img.addEventListener('load', () => {
        const section = img.closest('.ninja-section');
        if (section && section.classList.contains('is-expanded')) setExpandedHeight(section);
      });
    });

    // Back to top visibility
    const backToTopButton = document.getElementById('ninja-back-to-top');
    function toggleBackToTopButton() {
      if (!backToTopButton) return;
      if (window.scrollY > 300) backToTopButton.classList.add('is-visible');
      else backToTopButton.classList.remove('is-visible');
    }
    window.addEventListener('scroll', toggleBackToTopButton, { passive: true });
    toggleBackToTopButton();

    /* Search (unchanged logic, just kept) */
    const heroSearchInput = document.getElementById('ninja-hero-search');
    const heroSearchResults = document.getElementById('ninja-hero-search-results');

    if (heroSearchInput && heroSearchResults) {
      let searchIndex = [];
      let currentResults = [];
      let selectedIndex = -1;

      function buildSearchIndex() {
        searchIndex = [];
        document.querySelectorAll('.ninja-section').forEach(section => {
          const id = section.id;
          const titleEl = section.querySelector('.ninja-section__title');
          const title = titleEl ? titleEl.textContent.trim() : '';
          const contentSnippet = section.getAttribute('data-search-content') || '';
          if (id && title) {
            searchIndex.push({ id, title, content: contentSnippet.toLowerCase(), href: '#' + id });
          }
        });
      }

      function highlightMatch(text, query) {
        const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
        let out = text;
        terms.forEach(term => {
          const regex = new RegExp(`(${term})`, 'gi');
          out = out.replace(regex, '<mark>$1</mark>');
        });
        return out;
      }

      function renderSearchResults(results) {
        currentResults = results;
        if (results.length === 0) {
          heroSearchResults.innerHTML = '<div class="ninja-hero__search-no-results">No matching sections found</div>';
          heroSearchResults.classList.add('is-visible');
          selectedIndex = -1;
          return;
        }

        heroSearchResults.innerHTML = results.map((item, index) => `
          <a href="${item.href}" class="ninja-hero__search-result" data-index="${index}">
            <span class="ninja-hero__search-result-icon"></span>
            <div class="ninja-hero__search-result-content">
              <span class="ninja-hero__search-result-text">${highlightMatch(item.title, heroSearchInput.value.trim())}</span>
              ${item.snippetText ? `<span class="ninja-hero__search-result-snippet">${item.snippetText}</span>` : ''}
            </div>
          </a>
        `).join('');

        heroSearchResults.classList.add('is-visible');
        selectedIndex = -1;
      }

      function performSearch(query) {
        if (!query || query.length < 2) {
          heroSearchResults.innerHTML = '';
          heroSearchResults.classList.remove('is-visible');
          return;
        }

        const searchTerms = query.toLowerCase().split(/\s+/);
        const results = searchIndex.map(item => {
          let score = 0;
          let snippetText = '';

          searchTerms.forEach(term => {
            const titleLower = item.title.toLowerCase();
            if (titleLower.includes(term)) {
              score += 10;
              if (titleLower.startsWith(term)) score += 5;
            }

            if (item.content.includes(term)) {
              score += 3;
              const idx = item.content.indexOf(term);
              const start = Math.max(0, idx - 30);
              const end = Math.min(item.content.length, idx + term.length + 30);
              snippetText = '...' + item.content.substring(start, end) + '...';
              snippetText = snippetText.replace(new RegExp(`(${term})`, 'gi'), '<mark>$1</mark>');
            }
          });

          return { ...item, score, snippetText };
        }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);

        renderSearchResults(results);
      }

      function updateSelection() {
        heroSearchResults.querySelectorAll('.ninja-hero__search-result').forEach((result, index) => {
          result.classList.toggle('is-selected', index === selectedIndex);
        });
      }

      buildSearchIndex();

      heroSearchInput.addEventListener('input', (e) => performSearch(e.target.value.trim()));

      heroSearchInput.addEventListener('keydown', (e) => {
        if (!currentResults.length) return;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          selectedIndex = Math.min(selectedIndex + 1, currentResults.length - 1);
          updateSelection();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          selectedIndex = Math.max(selectedIndex - 1, 0);
          updateSelection();
        } else if (e.key === 'Enter' && selectedIndex >= 0) {
          e.preventDefault();
          const selectedResult = heroSearchResults.querySelector(`.ninja-hero__search-result[data-index="${selectedIndex}"]`);
          if (selectedResult) selectedResult.click();
        } else if (e.key === 'Escape') {
          heroSearchInput.value = '';
          heroSearchResults.innerHTML = '';
          heroSearchResults.classList.remove('is-visible');
          heroSearchInput.blur();
          selectedIndex = -1;
        }
      });

      heroSearchResults.addEventListener('click', (e) => {
        const a = e.target.closest('a.ninja-hero__search-result');
        if (!a) return;
        e.preventDefault();
        const hash = a.getAttribute('href');
        const target = document.querySelector(hash);
        if (target) {
          history.pushState(null, '', hash);
          scrollToSectionAfterExpand(target);
          heroSearchResults.innerHTML = '';
          heroSearchResults.classList.remove('is-visible');
        }
      });

      document.addEventListener('click', (e) => {
        if (!e.target.closest('.ninja-hero__search')) {
          heroSearchResults.innerHTML = '';
          heroSearchResults.classList.remove('is-visible');
          selectedIndex = -1;
        }
      });
    }
  });
