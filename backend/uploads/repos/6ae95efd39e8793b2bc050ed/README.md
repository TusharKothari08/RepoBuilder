# Pokémon Explorer

A responsive Pokémon Explorer built with **Node.js + Express**, server-rendered with **EJS** and styled with **Tailwind CSS**. Data comes from [PokeAPI](https://pokeapi.co).

This is the take-home assignment implemented in Node.js instead of Next.js. Every requirement maps across:

| Assignment requirement | How it is done here |
| --- | --- |
| Homepage listing all Pokémon | `GET /` renders every Pokémon (paginated, 24 per page) |
| Search bar to filter by name | Search by name or Pokédex number; filters live as you type, and also works with JavaScript off |
| Detail page with image, abilities, type, stats, moves | `GET /pokemon/:id`, plus height, weight, category and description |
| Dynamic routes (`pages/pokemon/[id].tsx`) | Express route parameter `/pokemon/:id` (accepts a number or a name) |
| SSR / SSG for performance | Every page is rendered on the server; PokeAPI responses are cached in memory for 1 hour |
| Tailwind / Chakra for styling | Tailwind CSS with a small custom stylesheet |

## Requirements

- Node.js **18 or newer** (uses the built-in `fetch`)
- npm

## Run locally

```bash
git clone https://github.com/TusharKothari08/Pokemon-explorer
cd pokemon-explorer
npm install
npm start
```

Open http://localhost:3000.

For development with auto-restart on file changes:

```bash
npm run dev
```

To use a different port: `PORT=4000 npm start` (macOS/Linux) or `set PORT=4000 && npm start` (Windows cmd).

## Project structure

```
pokemon-explorer/
├── server.js                  # Express app setup, error handling
├── src/
│   ├── routes/pokemon.js      # Homepage (list + search) and detail routes
│   ├── services/pokeapi.js    # PokeAPI client, caching, data shaping
│   ├── utils/format.js        # Name formatting, type colours, stat labels
│   └── views/                 # EJS templates
│       ├── index.ejs          # Homepage
│       ├── pokemon.ejs        # Detail page
│       ├── error.ejs          # 404 / error page
│       └── partials/          # head, footer, card, results grid
└── public/
    ├── css/styles.css
    ├── js/search.js           # Live search and pagination (progressive enhancement)
    └── img/
```

## Routes

| Route | Description |
| --- | --- |
| `GET /` | All Pokémon, page 1 |
| `GET /?q=char&page=2` | Search results, paginated |
| `GET /pokemon/25` | Detail page for Pikachu |
| `GET /pokemon/pikachu` | Redirects (301) to `/pokemon/25` |

## How it works

- **Server-side rendering.** Express fetches data from PokeAPI and renders full HTML with EJS, so pages arrive ready to read, like Next.js SSR.
- **Caching.** API responses are cached in memory for an hour. Concurrent requests for the same URL share a single fetch, and failed requests are never cached.
- **Search.** The full name list (one PokeAPI request) is filtered on the server. As you type, `search.js` requests only the results grid (`X-Requested-With: fetch`) and swaps it in, updating the URL so results are shareable and the back button works.
- **Errors.** Unknown Pokémon, invalid URLs and PokeAPI outages each show a clear message with a way back.
- **Accessibility.** Semantic landmarks, a skip link, visible keyboard focus, `aria-live` search results and reduced-motion support.

## Notes

- Tailwind is loaded from its CDN to keep setup to `npm install`. For production, compile Tailwind with its CLI instead.
- Alternate forms (PokeAPI ids 10000+) are left out of the list so the Pokédex stays in national order.
