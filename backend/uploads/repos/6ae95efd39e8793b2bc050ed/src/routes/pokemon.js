const express = require('express');
const { getPokemonList, getPokemonDetails } = require('../services/pokeapi');

const router = express.Router();
const PAGE_SIZE = 24;

function matchesQuery(pokemon, query) {
  const number = query.replace(/^#/, '').replace(/^0+(?=\d)/, '');
  if (/^\d+$/.test(number)) return String(pokemon.id).startsWith(number);
  return pokemon.name.includes(query.replace(/\s+/g, '-'));
}

// Homepage: list + search (server-side rendered, paginated)
router.get('/', async (req, res, next) => {
  try {
    const rawQuery = String(req.query.q || '').trim().slice(0, 50);
    const query = rawQuery.toLowerCase();
    const all = await getPokemonList();
    const results = query ? all.filter((p) => matchesQuery(p, query)) : all;

    const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
    const page = Math.min(Math.max(1, parseInt(req.query.page, 10) || 1), totalPages);
    const start = (page - 1) * PAGE_SIZE;

    const pageUrl = (n) => {
      const params = new URLSearchParams();
      if (rawQuery) params.set('q', rawQuery);
      if (n > 1) params.set('page', n);
      const qs = params.toString();
      return qs ? `/?${qs}` : '/';
    };

    const view = {
      title: rawQuery ? `Search: ${rawQuery} | Pokémon Explorer` : 'Pokémon Explorer',
      pokemon: results.slice(start, start + PAGE_SIZE),
      query: rawQuery,
      page,
      totalPages,
      total: results.length,
      totalAll: all.length,
      rangeStart: results.length ? start + 1 : 0,
      rangeEnd: Math.min(start + PAGE_SIZE, results.length),
      pageUrl,
    };

    res.set('Vary', 'X-Requested-With');
    // Live-search requests only need the results grid, not the whole page.
    if (req.get('X-Requested-With') === 'fetch') {
      return res.render('partials/results', view);
    }
    return res.render('index', view);
  } catch (err) {
    return next(err);
  }
});

// Detail page: /pokemon/25 or /pokemon/pikachu
router.get('/pokemon/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!/^[a-z0-9-]+$/i.test(id)) {
      const err = new Error('That is not a valid Pokémon name or number.');
      err.status = 404;
      err.expose = true;
      throw err;
    }

    const [pokemon, all] = await Promise.all([getPokemonDetails(id), getPokemonList()]);

    // One canonical URL per Pokémon: /pokemon/pikachu -> /pokemon/25
    if (id !== String(pokemon.id)) {
      return res.redirect(301, `/pokemon/${pokemon.id}`);
    }

    const index = all.findIndex((p) => p.id === pokemon.id);
    const prev = index > 0 ? all[index - 1] : null;
    const next = index !== -1 && index < all.length - 1 ? all[index + 1] : null;

    res.set('Cache-Control', 'public, max-age=300');
    return res.render('pokemon', {
      title: `${pokemon.displayName} | Pokémon Explorer`,
      pokemon,
      prev,
      next,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
