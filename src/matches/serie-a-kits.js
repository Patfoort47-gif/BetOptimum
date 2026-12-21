// Couleurs traditionnelles par identifiant ESPN. Pictogrammes sans sponsor ni écusson.
const kits = new Map([
  // Base, contraste, motif, finition éventuelle.
  ['112', ['#84cef2', '#ffffff', 'plain', '#245584']], // Lazio
  ['110', ['#165be7', '#101523', 'stripes']], // Inter
  ['103', ['#e32139', '#171924', 'stripes']], // Milan
  ['104', ['#981b36', '#ffb333', 'plain']], // Roma
  ['2572', ['#1856bb', '#ffffff', 'plain']], // Como
  ['111', ['#ffffff', '#151722', 'stripes']], // Juventus
  ['4057', ['#ffe047', '#1756ac', 'plain']], // Frosinone
  ['107', ['#ba2032', '#162957', 'wide']], // Bologna
  ['105', ['#2575ce', '#101622', 'wide']], // Atalanta
  ['114', ['#179fe4', '#ffffff', 'plain']], // Napoli
  ['239', ['#791e34', '#ffffff', 'plain']], // Torino
  ['4007', ['#da1834', '#ffffff', 'band']], // Monza
  ['2925', ['#142953', '#dc2537', 'halves']], // Cagliari
  ['3263', ['#b41832', '#152749', 'halves', '#e9b55f']], // Genoa
  ['3997', ['#15a564', '#101d23', 'stripes']], // Sassuolo
  ['113', ['#ffda32', '#dc2438', 'stripes', '#183e84']], // Lecce
  ['109', ['#7033ab', '#ffffff', 'plain']], // Fiorentina
  ['118', ['#171c26', '#ffffff', 'wide']], // Udinese
  ['17530', ['#161e28', '#f68435', 'sash', '#17a36c']], // Venezia
  ['115', ['#ffffff', '#171c26', 'cross', '#e8b836']] // Parma
]);
const motifs = {
  plain: '',
  stripes: 'M6 4h2.4v18H6zm4.8 1h2.4v17h-2.4zm4.8-1H18v18h-2.4z',
  wide: 'M6 4h3v18H6zm6 1h3v17h-3z',
  halves: 'M12 5l4-3 4 2 3 4-2 3-3-1v12h-6z',
  band: 'M14 4h2.5v18H14z',
  cross: 'M10.5 5h3v17h-3zM6 9h12v3H6z',
  sash: 'M6 16L18 6v3L6 19z'
};
export function serieAIcon(teamId) {
  const kit = kits.get(String(teamId));
  if (!kit) return '';
  const [base, contrast, motif, trim = contrast] = kit;
  const shape = 'M8 2Q12 7 16 2l4 2 3 4-2 3-3-1v12H6V10l-3 1-2-3 3-4z';
  return `<svg class="serie-a-kit" viewBox="0 0 24 24" stroke="none" aria-hidden="true">
    <path stroke="none" d="${shape}" fill="${base}"/>
    ${motifs[motif] ? `<path stroke="none" d="${motifs[motif]}" fill="${contrast}"/>` : ''}
    ${motif === 'sash' ? '<path stroke="none" d="M6 19L18 9v3L6 22z" fill="' + trim + '"/>' : ''}
    <path d="M8 2Q12 7 16 2M2 9l3-1M19 8l3 1" stroke="${trim}" stroke-width="1.5" fill="none"/>
    <path d="${shape}" stroke="currentColor" stroke-opacity=".35" stroke-width=".8" fill="none"/>
  </svg>`;
}
