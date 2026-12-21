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
  ['115', ['#ffffff', '#171c26', 'cross', '#e8b836']], // Parma
  // Bundesliga
  ['132', ['#e22238', '#ffffff', 'plain']], // Bayern Munich
  ['137', ['#109452', '#ffffff', 'plain']], // Werder Bremen
  ['11420', ['#ffffff', '#e22238', 'shoulders']], // RB Leipzig
  ['124', ['#ffda24', '#151922', 'shoulders']], // Borussia Dortmund
  ['131', ['#e22238', '#151922', 'sleeves']], // Bayer Leverkusen
  ['125', ['#151922', '#e22238', 'stripes']], // Eintracht Frankfurt
  ['3841', ['#ffffff', '#e22238', 'band', '#109452']], // FC Augsburg
  ['3307', ['#1252c8', '#151922', 'hoops']], // SC Paderborn 07
  ['2950', ['#e22238', '#ffffff', 'shoulders']], // Mainz
  ['122', ['#ffffff', '#e22238', 'plain']], // FC Cologne
  ['10388', ['#ffffff', '#151922', 'plain']], // SV Elversberg
  ['127', ['#ffffff', '#1252c8', 'shoulders', '#e22238']], // Hamburg SV
  ['126', ['#e22238', '#151922', 'stripes']], // SC Freiburg
  ['134', ['#ffffff', '#e22238', 'chest']], // VfB Stuttgart
  ['598', ['#e22238', '#ffffff', 'sleeves']], // 1. FC Union Berlin
  ['7911', ['#1252c8', '#ffffff', 'plain']], // TSG Hoffenheim
  ['133', ['#1252c8', '#ffffff', 'shoulders']], // Schalke 04
  ['268', ['#ffffff', '#151922', 'band', '#109452']], // Borussia Mönchengladbach
  // Premier League
  ['382', ['#82c9f0', '#ffffff', 'plain']], // Manchester City
  ['306', ['#ff761e', '#151922', 'stripes']], // Hull City
  ['364', ['#e22238', '#ffffff', 'plain']], // Liverpool
  ['367', ['#ffffff', '#122554', 'plain']], // Tottenham Hotspur
  ['337', ['#e22238', '#ffffff', 'stripes', '#151922']], // Brentford
  ['361', ['#151922', '#ffffff', 'stripes']], // Newcastle United
  ['349', ['#e22238', '#151922', 'wide']], // AFC Bournemouth
  ['388', ['#82c9f0', '#ffffff', 'sash']], // Coventry City
  ['357', ['#ffffff', '#ffda24', 'plain', '#1252c8']], // Leeds United
  ['370', ['#ffffff', '#151922', 'shoulders', '#e22238']], // Fulham
  ['359', ['#e22238', '#ffffff', 'sleeves']], // Arsenal
  ['360', ['#e22238', '#151922', 'shoulders', '#ffffff']], // Manchester United
  ['331', ['#1252c8', '#ffffff', 'stripes']], // Brighton & Hove Albion
  ['373', ['#1252c8', '#ffffff', 'sleeves']], // Ipswich Town
  ['393', ['#e22238', '#ffffff', 'shoulders']], // Nottingham Forest
  ['368', ['#1252c8', '#ffffff', 'plain']], // Everton
  ['366', ['#e22238', '#ffffff', 'wide']], // Sunderland
  ['384', ['#1252c8', '#e22238', 'wide']], // Crystal Palace
  ['363', ['#1252c8', '#ffffff', 'plain', '#ffda24']], // Chelsea
  ['362', ['#7d2040', '#82c9f0', 'sleeves']], // Aston Villa
  // La Liga
  ['83', ['#1252c8', '#9a1846', 'stripes', '#ffda24']], // Barcelona
  ['89', ['#ffffff', '#1252c8', 'stripes']], // Real Sociedad
  ['243', ['#ffffff', '#e22238', 'plain']], // Sevilla
  ['87', ['#109452', '#ffffff', 'shoulders']], // Racing Santander
  ['94', ['#ffffff', '#151922', 'plain', '#ff761e']], // Valencia
  ['88', ['#1252c8', '#ffffff', 'wide']], // Espanyol
  ['97', ['#e22238', '#122554', 'plain']], // Osasuna
  ['102', ['#ffda24', '#1252c8', 'plain']], // Villarreal
  ['85', ['#82c9f0', '#ffffff', 'plain', '#e22238']], // Celta Vigo
  ['1068', ['#e22238', '#ffffff', 'stripes', '#1252c8']], // Atlético Madrid
  ['90', ['#1252c8', '#ffffff', 'stripes']], // Deportivo
  ['86', ['#ffffff', '#e5af37', 'plain']], // Real Madrid
  ['101', ['#ffffff', '#e22238', 'slash']], // Rayo Vallecano
  ['99', ['#82c9f0', '#ffffff', 'stripes']], // Málaga
  ['96', ['#ffffff', '#1252c8', 'wide']], // Alavés
  ['3751', ['#ffffff', '#109452', 'chest']], // Elche
  ['2922', ['#1252c8', '#e22238', 'plain']], // Getafe
  ['1538', ['#122554', '#9a1846', 'stripes']], // Levante
  ['93', ['#e22238', '#ffffff', 'wide', '#151922']], // Athletic Club
  ['244', ['#109452', '#ffffff', 'stripes']], // Real Betis
  // France
  ['2502', ['#151922', '#e22238', 'stripes']], // Nice
  ['179', ['#6528a7', '#ffffff', 'plain']], // Toulouse
  ['7730', ['#e22238', '#ffffff', 'plain']], // Nimes
  ['21306', ['#ffffff', '#e22238', 'stripes']], // AS Cannes
  ['3243', ['#e22238', '#ffffff', 'sleeves']], // Stade de Reims
  ['9009', ['#e22238', '#ffffff', 'shoulders']], // Rouen
  ['7733', ['#82c9f0', '#ffffff', 'hoops']], // Bayonne
  ['7868', ['#151922', '#ffffff', 'wide']], // Angers
  ['3171', ['#e22238', '#1252c8', 'halves']], // Clermont Foot
  ['11884', ['#109452', '#ffffff', 'plain']], // Red Star FC 93
  ['134120', ['#1252c8', '#ffffff', 'plain']], // Oberlauterbach
  ['180', ['#1252c8', '#ffffff', 'shoulders']], // Strasbourg
  ['134148', ['#151922', '#ffffff', 'stripes']], // Stade Bordelais
  ['273', ['#ff761e', '#151922', 'plain']], // Lorient
  ['10675', ['#1252c8', '#ffffff', 'band']], // Versailles 78
  ['165', ['#ffda24', '#109452', 'plain']], // Nantes
  ['14439', ['#1252c8', '#ffffff', 'stripes']], // Pontarlier
  ['178', ['#109452', '#ffffff', 'plain', '#ffffff']], // Saint-Étienne
  ['134087', ['#109452', '#ffda24', 'plain']], // Saint-Pierre Milizac
  ['160', ['#122554', '#e22238', 'centre', '#ffffff']], // Paris Saint-Germain
  ['134085', ['#e22238', '#1252c8', 'plain']], // Les Ulis
  ['10689', ['#e22238', '#ffffff', 'plain']], // St-Ouen L'Aumone
  ['21303', ['#1252c8', '#ffffff', 'plain']], // ES Thaon
  ['7721', ['#ffda24', '#e22238', 'plain']], // US Quevilly
  ['11880', ['#1252c8', '#151922', 'stripes']], // FC Chambly
  ['9010', ['#ffda24', '#1252c8', 'plain']], // Epinal
  ['19388', ['#1252c8', '#ffffff', 'sleeves']], // FC Limonest
  ['18066', ['#e22238', '#ffffff', 'plain']], // Annecy
  ['274', ['#122554', '#ff761e', 'plain']], // Montpellier
  ['21769', ['#109452', '#ffffff', 'plain']], // La Tamponnaise
  ['19386', ['#1252c8', '#ffffff', 'plain']], // Saint-Pryvé Saint Hilaire
  ['17483', ['#ffda24', '#e22238', 'shoulders']], // Orléans
  ['7729', ['#151922', '#ffffff', 'plain']], // Chateaubriant
  ['6997', ['#e22238', '#ffffff', 'plain']], // Brest
  ['21772', ['#1252c8', '#ffda24', 'plain']], // Lannion
  ['2697', ['#e22238', '#ffda24', 'wide']], // Le Mans
  ['22139', ['#82c9f0', '#ffffff', 'hoops']], // Racing Club de France
  ['3236', ['#122554', '#82c9f0', 'halves']], // Le Havre AC
  ['134089', ['#e22238', '#ffda24', 'plain']], // St Paul en Jarez
  ['170', ['#1252c8', '#ffffff', 'plain']], // Troyes
  ['134092', ['#ffda24', '#1252c8', 'plain']], // Union Cosnoise
  ['172', ['#ffffff', '#1252c8', 'shoulders']], // AJ Auxerre
  ['134106', ['#1252c8', '#ffda24', 'plain']], // Castanet
  ['176', ['#ffffff', '#82c9f0', 'shoulders']], // Marseille
  ['17623', ['#e22238', '#151922', 'stripes']], // US Marseille Endoume
  ['11895', ['#1252c8', '#ffffff', 'plain']], // Bourg-Peronnas
  ['167', ['#ffffff', '#1252c8', 'band', '#e22238']], // Lyon
  ['3267', ['#ffffff', '#e22238', 'band']], // AS Nancy Lorraine
  ['6851', ['#122554', '#ffffff', 'plain']], // Paris FC
  ['272', ['#ffda24', '#1252c8', 'shoulders']], // Sochaux
  ['12957', ['#1252c8', '#e22238', 'plain']], // Sablé FC
  ['169', ['#e22238', '#151922', 'sleeves']], // Stade Rennais
  ['6732', ['#e22238', '#ffffff', 'chest']], // Valenciennes
  ['166', ['#e22238', '#122554', 'chevron']], // Lille
  ['16925', ['#1252c8', '#e22238', 'plain']], // Bressuire
  ['17621', ['#ffda24', '#109452', 'stripes']], // Anglet Genets
  ['18400', ['#e22238', '#151922', 'plain']], // FC Fleury 91
  ['7718', ['#1252c8', '#ffffff', 'plain']], // Concarneau
  ['134101', ['#ffda24', '#e22238', 'plain']], // Pays de Saint-Omer
  ['18064', ['#e22238', '#1252c8', 'plain']], // Racing Besancon
  ['134135', ['#1252c8', '#ffffff', 'plain']], // Riviera
  ['174', ['#ffffff', '#e22238', 'slashFill']], // AS Monaco
  ['175', ['#ffda24', '#e22238', 'stripes']], // Lens
  ['134129', ['#1252c8', '#ffffff', 'plain']], // Reipertswiller
  // Ligue 2
  ['7732', ['#1252c8', '#ffffff', 'stripes']], // Dunkerque
  ['177', ['#7d2040', '#ffffff', 'plain']], // Metz
  ['3170', ['#e22238', '#ffffff', 'plain']], // Dijon FCO
  ['10678', ['#ffda24', '#1252c8', 'plain']], // Pau
  ['7869', ['#e22238', '#151922', 'wide']], // Boulogne
  ['171', ['#e22238', '#151922', 'plain']], // Guingamp
  ['7719', ['#ffda24', '#e22238', 'stripes']], // Rodez Aveyron
  ['3266', ['#ff761e', '#151922', 'plain']], // Stade Laval
  ['6994', ['#1252c8', '#ffffff', 'hoops']], // Grenoble
  // Europe
  ['2250', ['#109452', '#ffffff', 'hoops']], // Sporting CP
  ['432', ['#e22238', '#ff761e', 'halves', '#ff761e']], // Galatasaray
  ['437', ['#1252c8', '#ffffff', 'stripes']], // FC Porto
  ['570', ['#1252c8', '#151922', 'stripes']], // Club Brugge
  ['436', ['#ffda24', '#122554', 'stripes']], // Fenerbahce
  ['493', ['#ff761e', '#151922', 'wide']], // Shakhtar Donetsk
  ['4411', ['#ffffff', '#151922', 'stripes']], // LASK Linz
  ['510', ['#122554', '#ffffff', 'plain']], // Viking FK
  ['2980', ['#ffda24', '#151922', 'plain']], // Bodo/Glimt
  ['148', ['#e22238', '#ffffff', 'stripes']], // PSV Eindhoven
  ['494', ['#ffffff', '#e22238', 'halves']], // Slavia Prague
  ['887', ['#ffda24', '#151922', 'stripes']], // AEK Athens
  ['142', ['#e22238', '#ffffff', 'halves', '#151922']], // Feyenoord Rotterdam
  ['21922', ['#1252c8', '#ffffff', 'plain']], // Sabah FK
  ['521', ['#82c9f0', '#ffffff', 'plain']], // Slovan Bratislava
  ['1929', ['#e22238', '#ffffff', 'sleeves']], // Benfica
  ['622', ['#109452', '#ffffff', 'stripes']], // Ferencvaros
  ['147', ['#e22238', '#109452', 'chest', '#151922']], // NEC Nijmegen
  ['5807', ['#ffda24', '#1252c8', 'plain']], // Union St.-Gilloise
  ['140', ['#e22238', '#ffffff', 'shoulders']], // AZ Alkmaar
  ['435', ['#e22238', '#ffffff', 'stripes']], // Olympiacos
  ['1895', ['#ffffff', '#151922', 'stripes', '#e22238']], // Besiktas
  ['2790', ['#ffffff', '#e22238', 'sleeves']], // RB Salzburg
  ['441', ['#6528a7', '#ffffff', 'plain']], // Anderlecht
  ['11706', ['#e22238', '#1252c8', 'stripes']], // Viktoria Plzen
  ['256', ['#109452', '#ffffff', 'hoops']], // Celtic
  ['490', ['#1252c8', '#ffffff', 'plain']], // Levski Sofia
  ['597', ['#1252c8', '#ffffff', 'plain']], // Dinamo Zagreb
  ['21615', ['#1252c8', '#e22238', 'wide']], // Torreense
  ['3362', ['#ffda24', '#1252c8', 'plain']], // NK Celje
  ['617', ['#109452', '#ffffff', 'plain']], // Omonia Nicosia
  ['1010', ['#ffffff', '#151922', 'wide']], // OFI Crete
  ['11505', ['#ffda24', '#e22238', 'hoops']], // Jagiellonia Bialystok
  ['2990', ['#1252c8', '#ffffff', 'sleeves']], // Lech Poznan
  ['433', ['#7d2040', '#ffffff', 'plain']], // Sparta Prague
  ['3746', ['#151922', '#ffffff', 'stripes']], // SK Sturm Graz
  ['987', ['#ffda24', '#151922', 'plain']], // Lillestrom
  ['13083', ['#e22238', '#ffffff', 'stripes']], // Hapoel Be'er
  ['20024', ['#ffffff', '#1252c8', 'plain']] // Ararat-Armenia
]);
const motifs = {
  plain: '',
  sleeves: 'M8 2L4 4 1 8 3 11 6 10zM16 2l4 2 3 4-2 3-3-1z',
  shoulders: 'M8 2L4 4 1 8l1 1 3-3 4-2zM16 2l4 2 3 4-1 1-3-3-4-2z',
  hoops: 'M6 6h12v3H6zm0 6h12v3H6zm0 6h12v3H6z',
  chest: 'M6 9h12v4H6z',
  centre: 'M10 5h4v17h-4z',
  slash: 'M6 16L18 5v4L6 20z',
  slashFill: 'M6 16L18 5v17H6z',
  chevron: 'M6 7l6 4 6-4v3l-6 4-6-4z',
  stripes: 'M6 4h2.4v18H6zm4.8 1h2.4v17h-2.4zm4.8-1H18v18h-2.4z',
  wide: 'M6 4h3v18H6zm6 1h3v17h-3z',
  halves: 'M12 5l4-3 4 2 3 4-2 3-3-1v12h-6z',
  band: 'M14 4h2.5v18H14z',
  cross: 'M10.5 5h3v17h-3zM6 9h12v3H6z',
  sash: 'M6 16L18 6v3L6 19z'
};
export function teamKitIcon(teamId) {
  const kit = kits.get(String(teamId));
  // Un nouveau club garde un repère neutre quel que soit le lieu du match.
  const neutral = ['#75849b', '#f2f5fa', 'plain'];
  const [base, contrast, motif, trim = contrast] = kit ?? neutral;
  const shape = 'M8 2Q12 7 16 2l4 2 3 4-2 3-3-1v12H6V10l-3 1-2-3 3-4z';
  return `<svg class="team-kit${kit ? '' : ' neutral'}" viewBox="0 0 24 24" stroke="none" aria-hidden="true">
    <path stroke="none" d="${shape}" fill="${base}"/>
    ${motifs[motif] ? `<path stroke="none" d="${motifs[motif]}" fill="${contrast}"/>` : ''}
    ${motif === 'sash' ? '<path stroke="none" d="M6 19L18 9v3L6 22z" fill="' + trim + '"/>' : ''}
    <path d="M8 2Q12 7 16 2M2 9l3-1M19 8l3 1" stroke="${trim}" stroke-width="1.5" fill="none"/>
    <path d="${shape}" stroke="currentColor" stroke-opacity=".35" stroke-width=".8" fill="none"/>
  </svg>`;
}
