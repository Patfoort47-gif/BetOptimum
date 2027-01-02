import { safeLogo, logoMarkup } from '../core/logos.js';
const nationalLeagues = new Set([
  'Ligue des nations',
  'Qualifications Coupe du monde',
  'Coupe du monde',
  'Euro',
  'Copa América',
  'CAN',
  'Matchs amicaux internationaux'
]);
export function teamLogoSources(match, side) {
  const supplied = safeLogo(match[side + 'Logo']);
  const isFlag = supplied?.includes('/teamlogos/countries/');
  const flag = safeLogo(match[side + 'Flag']) ?? (isFlag ? supplied : null);
  const national = Boolean(flag) || nationalLeagues.has(match.league);
  const logo = (isFlag ? null : supplied) ?? (national ? null : clubLogoUrl(match[side + 'Id']));
  return { logo, flag };
}
export function teamLogoMarkup(match, side, eager = false) {
  const { logo, flag } = teamLogoSources(match, side);
  return logoMarkup('crest', logo ?? flag, match[side], logo ? flag : null, eager);
}

function clubLogoUrl(id) {
  return /^\d+$/.test(String(id ?? ''))
    ? `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png?h=96&w=96`
    : null;
}

export function standingsLogoSources(team) {
  const supplied =
    team.logos?.map((item) => safeLogo(item?.href)).find(Boolean) ??
    safeLogo(team.logo?.href ?? team.logo);
  const backup = clubLogoUrl(team.id);
  return { logo: supplied ?? backup, fallback: supplied ? backup : null };
}
