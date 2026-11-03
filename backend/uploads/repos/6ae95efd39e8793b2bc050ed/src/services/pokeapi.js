const { titleCase, statLabel } = require('../utils/format');

const BASE_URL = 'https://pokeapi.co/api/v2';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const REQUEST_TIMEOUT_MS = 10000;

const artworkUrl = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

// In-memory cache of promises: identical concurrent requests share one fetch.
const cache = new Map();

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

async function request(url) {
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw httpError(503, 'Could not reach PokeAPI. Check your connection and try again.');
  }
  if (res.status === 404) {
    throw httpError(404, 'No Pokémon matches that name or number. Check the spelling or browse the full list.');
  }
  if (!res.ok) {
    throw httpError(502, `PokeAPI responded with status ${res.status}. Try again in a moment.`);
  }
  return res.json();
}

function fetchJson(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.time < CACHE_TTL_MS) return hit.promise;

  const promise = request(url);
  cache.set(url, { promise, time: Date.now() });
  promise.catch(() => cache.delete(url)); // never cache failures
  return promise;
}

function idFromUrl(url) {
  return Number(url.split('/').filter(Boolean).pop());
}

/** Every Pokémon (name, id, artwork). Alternate forms (id >= 10000) are excluded. */
async function getPokemonList() {
  const data = await fetchJson(`${BASE_URL}/pokemon?limit=100000`);
  return data.results
    .map(({ name, url }) => {
      const id = idFromUrl(url);
      return { id, name, displayName: titleCase(name), image: artworkUrl(id) };
    })
    .filter((p) => p.id < 10000)
    .sort((a, b) => a.id - b.id);
}

const METHOD_ORDER = ['level-up', 'machine', 'egg', 'tutor'];
const METHOD_LABELS = {
  'level-up': 'Learned by level up',
  machine: 'Learned from TMs',
  egg: 'Egg moves',
  tutor: 'Taught by move tutors',
};

function groupMoves(moves) {
  const groups = new Map();

  for (const { move, version_group_details: details } of moves) {
    const latest = details[details.length - 1];
    const method = latest ? latest.move_learn_method.name : 'other';
    if (!groups.has(method)) groups.set(method, []);
    groups.get(method).push({
      name: titleCase(move.name),
      level: latest ? latest.level_learned_at : 0,
    });
  }

  const rank = (m) => (METHOD_ORDER.includes(m) ? METHOD_ORDER.indexOf(m) : 99);

  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([method, list]) => ({
      method,
      label: METHOD_LABELS[method] || `Learned by ${titleCase(method).toLowerCase()}`,
      moves: list.sort((a, b) =>
        method === 'level-up'
          ? a.level - b.level || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name)
      ),
    }));
}

/** Full details for one Pokémon by id or name. */
async function getPokemonDetails(idOrName) {
  const pokemon = await fetchJson(
    `${BASE_URL}/pokemon/${encodeURIComponent(String(idOrName).toLowerCase())}`
  );

  // Species data (description, category) is nice to have, not required.
  let species = null;
  try {
    species = await fetchJson(pokemon.species.url);
  } catch {
    species = null;
  }

  const flavor = species?.flavor_text_entries.find((e) => e.language.name === 'en');
  const genus = species?.genera.find((g) => g.language.name === 'en');
  const stats = pokemon.stats.map((s) => ({
    key: s.stat.name,
    label: statLabel(s.stat.name),
    value: s.base_stat,
  }));

  return {
    id: pokemon.id,
    name: pokemon.name,
    displayName: titleCase(pokemon.name),
    image:
      pokemon.sprites.other?.['official-artwork']?.front_default ||
      pokemon.sprites.front_default ||
      '/img/placeholder.svg',
    types: pokemon.types.map((t) => t.type.name),
    abilities: pokemon.abilities.map((a) => ({ name: titleCase(a.ability.name), hidden: a.is_hidden })),
    stats,
    statTotal: stats.reduce((sum, s) => sum + s.value, 0),
    moveGroups: groupMoves(pokemon.moves),
    moveCount: pokemon.moves.length,
    height: pokemon.height / 10, // decimetres -> metres
    weight: pokemon.weight / 10, // hectograms -> kilograms
    baseExperience: pokemon.base_experience,
    genus: genus ? genus.genus : null,
    description: flavor ? flavor.flavor_text.replace(/[\f\n\r]+/g, ' ') : null,
  };
}

module.exports = { getPokemonList, getPokemonDetails };
