// Live search + pagination without full page reloads.
// The page works without JavaScript too: the form and links fall back to normal navigation.
(function () {
  const form = document.querySelector('[data-search-form]');
  const input = document.querySelector('[data-search-input]');
  const results = document.querySelector('[data-results]');
  if (!form || !input || !results) return;

  let debounceTimer;
  let controller;

  async function load(url, { push = false, scroll = false } = {}) {
    if (controller) controller.abort();
    controller = new AbortController();
    results.setAttribute('aria-busy', 'true');

    try {
      const res = await fetch(url, {
        headers: { 'X-Requested-With': 'fetch' },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      results.innerHTML = await res.text();

      if (push) history.pushState(null, '', url);
      else history.replaceState(null, '', url);

      if (scroll) results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      if (err.name !== 'AbortError') window.location.href = url; // fall back to a normal page load
    } finally {
      results.removeAttribute('aria-busy');
    }
  }

  function searchUrl() {
    const q = input.value.trim();
    return q ? `/?q=${encodeURIComponent(q)}` : '/';
  }

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => load(searchUrl()), 250);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(debounceTimer);
    load(searchUrl());
  });

  // Pagination and "show all" links inside the results
  results.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-page-link]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const url = new URL(link.href);
    input.value = url.searchParams.get('q') || '';
    load(url.pathname + url.search, { push: true, scroll: true });
  });

  // Back / forward buttons
  window.addEventListener('popstate', () => {
    input.value = new URLSearchParams(location.search).get('q') || '';
    load(location.pathname + location.search);
  });
})();
