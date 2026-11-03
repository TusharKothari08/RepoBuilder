const path = require('path');
const express = require('express');
const pokemonRoutes = require('./src/routes/pokemon');
const helpers = require('./src/utils/format');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src', 'views'));
app.disable('x-powered-by');

// Helpers available in every template
Object.assign(app.locals, helpers);

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d' }));
app.use('/', pokemonRoutes);

// 404 for unknown routes
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page not found',
    heading: 'Page not found',
    message: 'This page does not exist. Go back to the Pokédex to keep exploring.',
  });
});

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).render('error', {
    title: status === 404 ? 'Pokémon not found' : 'Something went wrong',
    heading: status === 404 ? 'Pokémon not found' : 'Something went wrong',
    message: err.expose ? err.message : 'An unexpected error occurred. Try again in a moment.',
  });
});

app.listen(PORT, () => {
  console.log(`Pokémon Explorer running at http://localhost:${PORT}`);
});
