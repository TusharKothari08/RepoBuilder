const TYPE_COLORS = {
  normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C',
  grass: '#7AC74C', ice: '#96D9D6', fighting: '#C22E28', poison: '#A33EA1',
  ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
  rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC', dark: '#705746',
  steel: '#B7B7CE', fairy: '#D685AD',
};

const STAT_LABELS = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  'special-attack': 'Sp. Atk',
  'special-defense': 'Sp. Def',
  speed: 'Speed',
};

/** "mr-mime" -> "Mr Mime" */
function titleCase(value = '') {
  return value
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** 25 -> "#0025" */
function dexNumber(id) {
  return `#${String(id).padStart(4, '0')}`;
}

/** Background + readable text colour for a type chip */
function typeColor(type) {
  const bg = TYPE_COLORS[type] || '#8A97A3';
  const r = parseInt(bg.slice(1, 3), 16);
  const g = parseInt(bg.slice(3, 5), 16);
  const b = parseInt(bg.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return { bg, fg: luminance > 0.6 ? '#1B2A35' : '#FFFFFF' };
}

function statLabel(key) {
  return STAT_LABELS[key] || titleCase(key);
}

module.exports = { titleCase, dexNumber, typeColor, statLabel };
