import { cutouts } from './thesportsdb-photos.js';
import { apiPhotos } from './api-player-photos.js';
import { archiveScopeHash } from '../history/archived-analysis.js';
import { capturedAtMarkup, prematchGoalDisplay } from './analysis-display.js';
import { escapeHtml as esc } from '../core/html.js';
import { decimal } from '../core/number-format.js';
import { matchInsights, recentXg } from './match-insights.js';
import { liveEntryFromPayload, loadEspnJson } from './live.js?v=bet455';
const motionBehavior = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';
// Fiches détaillées (équipe, match, direct) et section Classements, alimentées à la demande par l'API publique d'ESPN.
const cache = new Map();
function espn(path, ttl = 300000) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttl) return hit.promise;
  const entry = { at: Date.now(), promise: loadEspnJson(path) };
  cache.set(path, entry);
  entry.promise.catch(() => {
    if (cache.get(path) === entry) cache.delete(path);
  });
  return entry.promise;
}
const isDark = () => !document.documentElement.classList.contains('light');
const frDate = (date, opts = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('fr-FR', opts).format(new Date(date));
const RESULT = { W: ['V', 'won'], D: ['N', 'draw'], L: ['D', 'lost'] };
const POSITION_GROUPS = [
  ['G', 'Gardiens'],
  ['D', 'Défenseurs'],
  ['M', 'Milieux'],
  ['F', 'Attaquants']
];
const STATS = [
  ['possessionPct', 'Possession', '%'],
  ['totalShots', 'Tirs'],
  ['shotsOnTarget', 'Tirs cadrés'],
  ['wonCorners', 'Corners'],
  ['foulsCommitted', 'Fautes'],
  ['yellowCards', 'Cartons jaunes'],
  ['redCards', 'Cartons rouges'],
  ['offsides', 'Hors-jeu'],
  ['saves', 'Arrêts'],
  ['totalPasses', 'Passes'],
  ['passPct', 'Passes réussies', '%']
];
const loading = '<p class="sheet-loading"><span></span>Chargement des données…</p>';
const unavailable = (text) => `<p class="sheet-empty">${text}</p>`;
const retry = (text, target) =>
  `${unavailable(text)}<button type="button" class="button secondary" data-retry-sports="${target}">Réessayer</button>`;
let ctx,
  dialog,
  view = null,
  stack = [],
  depth = 0,
  renderToken = 0,
  standingsToken = 0,
  liveTimer = null,
  restoreCalendarPosition = null,
  standingsView = { league: null, mode: 'teams' };

export function initDetails(context) {
  ctx = context;
  dialog = document.querySelector('#detail-dialog');
  dialog.addEventListener('click', onSheetClick);
  addEventListener(
    'error',
    (event) => {
      const image = event.target;
      if (!image.matches?.('.sports-image')) return;
      const next = image.dataset.alternatePortrait || image.dataset.portraitFallback;
      if (!next) return image.remove();
      if (image.dataset.alternatePortrait) delete image.dataset.alternatePortrait;
      else delete image.dataset.portraitFallback;
      image.src = next;
    },
    true
  );
  dialog.addEventListener('keydown', (event) => {
    if (
      !event.target.matches('[data-sheet-tab]') ||
      !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
    )
      return;
    event.preventDefault();
    const tabs = [...dialog.querySelectorAll('[data-sheet-tab]')],
      i = tabs.indexOf(event.target),
      target =
        tabs[
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
        ],
      key = target.dataset.sheetTab;
    target.click();
    dialog.querySelector('[data-sheet-tab="' + key + '"]')?.focus();
  });
  dialog.addEventListener('close', () => {
    clearInterval(liveTimer);
    renderToken++;
    view = null;
    const steps = history.state?.sheet ? history.state.depth + 1 : 0;
    stack = [];
    depth = 0;
    if (steps) history.go(-steps);
    restoreCalendarPosition?.();
    restoreCalendarPosition = null;
  });
  addEventListener('popstate', () => {
    if (!dialog.open) return;
    const target = history.state?.sheet ? history.state.depth : null;
    if (target === null || !stack[target]) {
      dialog.close();
      return;
    }
    rememberScroll();
    depth = target;
    show(stack[target]);
  });
  document.querySelector('#standings').addEventListener('click', onStandingsClick);
  return { openTeam, openMatch, showStandings, refreshLive };
}

// Ouverture de la fenêtre et navigation par onglets
// Navigation dans la fenêtre : chaque fiche ouverte depuis une autre s'empile, les flèches et le bouton retour du navigateur la parcourent
const sameView = (a, b) =>
  a && b && a.type === b.type && (a.type === 'team' ? a.id === b.id : a.match.id === b.match.id);
function open(next) {
  if (dialog.open && sameView(view, next)) return;
  if (!dialog.open) {
    restoreCalendarPosition = ctx.captureCalendarPosition?.(next.match?.id ?? next.matchId);
    stack = [next];
    depth = 0;
    document.querySelector('#detail-head').innerHTML = '<h2 id="detail-title">Détail du match</h2>';
    dialog.showModal();
    history.pushState({ sheet: true, depth: 0 }, '');
  } else {
    rememberScroll();
    stack = [...stack.slice(0, depth + 1), next];
    depth = stack.length - 1;
    history.pushState({ sheet: true, depth }, '');
  }
  show(next);
  if (next.type === 'match') ctx.onAnalysisView?.();
}
const rememberScroll = () => {
  if (view) view.scroll = document.querySelector('#detail-body').scrollTop;
};
const viewLabel = (v) => (v.type === 'team' ? v.name : `${v.match.home} - ${v.match.away}`);
function sheetNav() {
  if (stack.length < 2) return '';
  const prev = stack[depth - 1],
    next = stack[depth + 1],
    arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  return `<nav class="sheet-nav" aria-label="Navigation entre les fiches"><button class="sheet-arrow" data-sheet-back ${prev ? '' : 'disabled'} aria-label="${prev ? `Revenir à ${esc(viewLabel(prev))}` : 'Pas de fiche précédente'}">${arrow('M15 6l-6 6 6 6')}</button><button class="sheet-arrow" data-sheet-forward ${next ? '' : 'disabled'} aria-label="${next ? `Aller à ${esc(viewLabel(next))}` : 'Pas de fiche suivante'}">${arrow('M9 6l6 6-6 6')}</button>${prev ? `<span class="sheet-trail">Retour : ${esc(viewLabel(prev))}</span>` : ''}<span class="sheet-step">${depth + 1} / ${stack.length}</span></nav>`;
}
function show(next) {
  clearInterval(liveTimer);
  view = next;
  const body = document.querySelector('#detail-body');
  body.innerHTML = '';
  body.scrollTop = 0;
  renderHead();
  renderTabs();
  renderBody();
  if (view.type === 'team') {
    const current = view;
    espn(
      `site/v2/sports/soccer/${slugOf(teamLeagues(view.name).find((name) => groupOf(name) === 'league')) ?? teamSlug()}/teams/${view.id}/roster`,
      1800000
    )
      .then((data) => {
        if (view === current) {
          view.info = data.team;
          renderHead();
        }
      })
      .catch(() => {});
  }
  if (view.type === 'match' && !view.match.completed)
    liveTimer = setInterval(() => {
      if (document.hidden || view.match.completed) return;
      if (Date.now() < ctx.kickoffAt(view.match) - 10 * 60e3) return;
      cache.delete(summaryPath());
      renderHead();
      renderTabs();
      if (['stats', 'feed', 'lineup', 'insights'].includes(view.tab)) renderBody();
    }, 30000);
}
function onSheetClick(event) {
  const switcher = event.target.closest('[data-lineup-side]');
  if (switcher) {
    view.lineupSide = switcher.dataset.lineupSide;
    document.querySelector('#detail-body').scrollTop = 0;
    for (const button of dialog.querySelectorAll('[data-lineup-side]'))
      button.setAttribute('aria-pressed', String(button === switcher));
    const both = view.lineupSide === 'both';
    dialog.querySelector('.match-pitch')?.classList.toggle('dual', both);
    for (const panel of dialog.querySelectorAll('[data-panel-side]'))
      panel.hidden = !both && panel.dataset.panelSide !== view.lineupSide;
    dialog
      .querySelector('.pitch-player[aria-expanded="true"]')
      ?.setAttribute('aria-expanded', 'false');
    return;
  }
  const player = event.target.closest('.pitch-player');
  const active = dialog.querySelector('.pitch-player[aria-expanded="true"]');
  active?.setAttribute('aria-expanded', 'false');
  if (player) {
    player.setAttribute('aria-expanded', String(player !== active));
    if (player !== active) player.querySelector('span')?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (event.target.closest('[data-retry-sports="sheet"]')) {
    if (view.type === 'match' && ['stats', 'lineup'].includes(view.tab))
      cache.delete(summaryPath());
    renderBody();
    return;
  }
  const close = event.target.closest('[data-sheet-close]');
  if (close) {
    dialog.close();
    return;
  }
  if (event.target.closest('[data-sheet-back]')) {
    history.back();
    return;
  }
  if (event.target.closest('[data-sheet-forward]')) {
    history.forward();
    return;
  }
  const expand = event.target.closest('[data-expand-table]');
  if (expand) {
    const card = expand.closest('.comp-card'),
      open = card.classList.toggle('expanded');
    expand.textContent = open ? 'Réduire le classement' : expand.dataset.label;
    if (!open) card.scrollIntoView({ block: 'nearest' });
    return;
  }
  const tab = event.target.closest('[data-sheet-tab]');
  if (tab) {
    view.tab = tab.dataset.sheetTab;
    renderTabs();
    renderBody();
    return;
  }
  const team = event.target.closest('[data-team-id]');
  if (team) {
    openTeam(teamFrom(team));
    return;
  }
  if (event.target === dialog) dialog.close();
}
const teamFrom = (el) => ({
  id: el.dataset.teamId,
  name: el.dataset.teamName,
  logo: el.dataset.teamLogo,
  league: el.dataset.league
});
export const teamAttrs = (id, name, logo, league) =>
  `data-team-id="${esc(id)}" data-team-name="${esc(name)}" data-team-logo="${esc(logo ?? '')}" data-league="${esc(league ?? '')}"`;
function tabsFor() {
  if (view.type === 'team')
    return [
      ['squad', 'Effectif'],
      ['games', 'Matchs']
    ];
  const m = view.match,
    base = [
      ['insights', 'Forme'],
      ['lineup', 'Compositions'],
      ['info', 'Infos']
    ],
    started = Date.now() >= ctx.kickoffAt(m);
  if (ctx.isLive(m) || (started && !m.completed))
    return [['stats', 'Statistiques'], ['feed', 'Temps forts'], ...base];
  if (m.completed) return [['stats', 'Statistiques'], ['feed', 'Temps forts'], ...base];
  return [...base, ['stats', 'Statistiques']];
}
function renderTabs() {
  document.querySelector('#detail-tabs').innerHTML = tabsFor()
    .map(
      ([key, label]) =>
        `<button role="tab" tabindex="${view.tab === key ? 0 : -1}" aria-selected="${view.tab === key}" class="${view.tab === key ? 'active' : ''}" data-sheet-tab="${key}">${label}</button>`
    )
    .join('');
}
async function renderBody() {
  const current = view,
    token = ++renderToken;
  if (!current) return;
  const body = document.querySelector('#detail-body');
  if (body.dataset.tab !== current.tab) body.scrollTop = 0;
  const initial =
    !body.innerHTML ||
    body.dataset.tab !== current.tab ||
    (body.querySelector('[data-retry-sports]') && !body.querySelector('.field-half'));
  if (initial)
    body.innerHTML =
      (current.type === 'match' && current.tab === 'insights'
        ? projectedGoals(current.match, ctx.kickoffAt(current.match))
        : '') + loading;
  body.dataset.tab = current.tab;
  if (current.type === 'match' && !current.ids) {
    const { match } = current;
    const home = teamId(match, 'home'),
      away = teamId(match, 'away');
    if (home && away) current.ids = { home, away };
    else await resolveIds(current);
    if (token !== renderToken || view !== current || !dialog.open) return;
    renderHead();
  }
  const builder = current.type === 'team' ? TEAM_TABS[current.tab] : MATCH_TABS[current.tab];
  let html;
  try {
    if (['squad', 'scorers', 'feed'].includes(current.tab)) {
      await loadPortraits();
      if (token !== renderToken || view !== current || !dialog.open) return;
    }
    html = await builder((partial) => {
      if (
        token === renderToken &&
        view === current &&
        dialog.open &&
        (initial || !['stats', 'lineup'].includes(current.tab))
      )
        body.innerHTML = partial;
    });
  } catch (error) {
    if (token !== renderToken || view !== current) return;
    console.error(error);
    html =
      current.type === 'match' && current.tab === 'insights'
        ? projectedGoals(current.match, ctx.kickoffAt(current.match)) || emptyMatchTab(true)
        : retry('Données ESPN momentanément indisponibles.', 'sheet');
  }
  if (token === renderToken && view === current && dialog.open) {
    if (current.tab === 'lineup' && !initial) {
      // Ne pas refermer les bancs à chaque actualisation des données en direct.
      const benches = [...body.querySelectorAll('.lineup-bench[open]')].map(
        (bench) => bench.closest('[data-panel-side]').dataset.panelSide
      );
      const top = body.scrollTop;
      body.innerHTML = html;
      for (const bench of body.querySelectorAll('.lineup-bench')) {
        bench.open = benches.includes(bench.closest('[data-panel-side]').dataset.panelSide);
      }
      body.scrollTop = top;
    } else body.innerHTML = html;
    if (current.scroll) {
      body.scrollTop = current.scroll;
      current.scroll = 0;
    }
  }
}
const closeButton =
  '<button class="icon-button sheet-close" data-sheet-close aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
function refreshLive() {
  if (view?.type !== 'match' || !dialog.open) return;
  view.match = ctx.allMatches().find((m) => m.id === view.match.id) ?? view.match;
  renderHead();
  renderTabs();
  if (view.match.completed) clearInterval(liveTimer);
}
function renderHead() {
  renderHeadContent();
  document.querySelector('#detail-head').insertAdjacentHTML('afterbegin', sheetNav());
}
function renderHeadContent() {
  const head = document.querySelector('#detail-head');
  head.style.removeProperty('--team');
  if (view.type === 'team') {
    const info = view.info,
      leagues = teamLeagues(view.name),
      logo = info?.logo
        ? isDark()
          ? info.logo.replace('/500/', '/500-dark/')
          : info.logo
        : view.logo,
      record = /^(\d+)-(\d+)-(\d+)$/.exec(info?.recordSummary ?? ''),
      color = /^[0-9a-f]{6}$/i.test(info?.color ?? '') ? `#${info.color}` : null;
    if (color) head.style.setProperty('--team', color);
    head.innerHTML = `<div class="sheet-team-head">${ctx.logoTag('crest big', logo, view.name)}<div class="sheet-team-id"><p class="eyebrow">FICHE ÉQUIPE</p><h2 id="detail-title">${esc(view.name)}</h2><div class="team-facts">${record ? `<span><b>${record[1]}</b> V · <b>${record[2]}</b> N · <b>${record[3]}</b> D</span>` : ''}</div><div class="sheet-leagues">${leagues.map((name) => `<span>${ctx.logoTag('league-logo small', ctx.leagueLogoUrl(name), name)}${esc(name)}</span>`).join('')}</div></div></div>${closeButton}`;
    return;
  }
  const m = view.match,
    live = ctx.isLive(m) ? ctx.state.live[m.id] : null,
    center = m.completed
      ? `<strong>${m.homeScore} : ${m.awayScore}</strong><small>Terminé</small>`
      : live
        ? `<strong>${live.home} : ${live.away}</strong><small class="live-text">En direct · ${esc(live.clock)}</small>`
        : `<strong>${esc(m.time)}</strong>`;
  const date = frDate(ctx.kickoffAt(m), { weekday: 'long', day: 'numeric', month: 'long' });
  head.innerHTML = `<div class="sheet-match-head"><p class="eyebrow">${ctx.logoTag('league-logo small', ctx.leagueLogoUrl(m.league), m.league)}${esc(m.league)}</p><div class="sheet-score"><button class="sheet-team" ${teamAttrs(sideId('home'), m.home, m.homeLogo, m.league)}>${ctx.logoTag('crest', m.homeLogo, m.home)}<span>${esc(m.home)}</span></button><div class="sheet-center" id="detail-title">${center}</div><button class="sheet-team" ${teamAttrs(sideId('away'), m.away, m.awayLogo, m.league)}>${ctx.logoTag('crest', m.awayLogo, m.away)}<span>${esc(m.away)}</span></button></div><p class="sheet-match-date">${esc(date)}</p></div>${closeButton}`;
}

// Identifiants ESPN : fournis par le pipeline, sinon lus dans l'adresse du logo
const idFromLogo = (url) =>
  /teamlogos\/soccer\/\d+(?:-dark)?\/(\d+)\.png/.exec(url ?? '')?.[1] ?? null;
const teamId = (m, side) => m[`${side}Id`] ?? idFromLogo(m[`${side}Logo`]);
const sideId = (side) => view.ids?.[side] ?? teamId(view.match, side);
async function resolveIds(current) {
  const data = await summary().catch(() => null),
    competitors = data?.header?.competitions?.[0]?.competitors ?? [];
  current.ids = Object.fromEntries(
    ['home', 'away'].map((side) => [
      side,
      teamId(current.match, side) ?? competitors.find((c) => c.homeAway === side)?.team?.id ?? null
    ])
  );
}
const slugOf = (league) => ctx.LEAGUES[league]?.[4] ?? null;
const groupOf = (league) => ctx.LEAGUES[league]?.[2] ?? 'other';
const hasTable = (league) =>
  ['league', 'europe'].includes(groupOf(league)) && !["Supercoupe d'Europe"].includes(league);
const teamLeagues = (name) =>
  [
    ...new Set(
      ctx
        .allMatches()
        .filter((m) => m.home === name || m.away === name)
        .map((m) => m.league)
    )
  ].sort((a, b) => (ctx.LEAGUES[b]?.[1] ?? 0) - (ctx.LEAGUES[a]?.[1] ?? 0));
const summaryPath = () =>
  `site/v2/sports/soccer/${slugOf(view.match.league)}/summary?event=${String(view.match.id).replace('espn-', '')}`;
const summary = () => {
  const current = view,
    path = summaryPath(),
    match = current.match,
    started = Date.now() >= ctx.kickoffAt(match) - 10 * 60e3;
  return espn(path, started && !match.completed ? 20000 : 300000).then((data) => {
    if (view === current) {
      const entry = liveEntryFromPayload(data, match.id, cache.get(path)?.at ?? Date.now());
      if (entry) ctx.onLiveEntry?.(match, entry);
    }
    return data;
  });
};
async function loadMatchInsights(data, ids, kickoff) {
  const [matchSummary, ...schedules] = await Promise.all([
    data.catch(() => null),
    ...Object.values(ids)
      .filter(Boolean)
      .map((id) =>
        espn(`site/v2/sports/soccer/all/teams/${id}/schedule`, 1800000).catch(() => null)
      )
  ]);
  return {
    ...matchInsights(matchSummary ?? {}, schedules, ids, kickoff),
    finished: matchSummary?.header?.competitions?.[0]?.status?.type?.completed === true,
    sourceUnavailable: !matchSummary || schedules.some((schedule) => !schedule)
  };
}
let xgFeedCache;
async function loadXgFeed() {
  if (xgFeedCache && Date.now() - xgFeedCache.at < 300000) return xgFeedCache.data;
  try {
    const data = await loadJson(new URL('../../data/match-xg.json', import.meta.url));
    xgFeedCache = { at: Date.now(), data };
    return data;
  } catch {
    return null;
  }
}

function goalValues(match, pair) {
  return `<dl class="info-list"><div><dt>${esc(match.home)}</dt><dd>${decimal(pair.home)}</dd></div><div><dt>${esc(match.away)}</dt><dd>${decimal(pair.away)}</dd></div></dl>`;
}

function projectedGoals(match, kickoff) {
  const values = prematchGoalDisplay(match, kickoff);
  if (!values) return '';
  return (
    '<h3>Estimations</h3><h4>Buts attendus par le modèle</h4>' +
    '<p class="analysis-kind">Estimation du modèle</p>' +
    goalValues(match, values) +
    '<p class="sheet-note">La loi de Poisson utilise ces moyennes pour estimer les scores possibles.</p>' +
    capturedAtMarkup(values.capturedAt)
  );
}

function matchGoalStats(match, feed, insights, kickoff) {
  const started = match.completed || Date.now() >= kickoff;
  if (!started) {
    const averages = recentXg(match, ctx.allMatches(), feed, Math.min(Date.now(), kickoff));
    if (!averages.home && !averages.away) return '';
    return (
      '<h4>xG récents des équipes</h4><p class="sheet-note">Les xG mesurent la qualité des occasions de but. Sources selon la rencontre : PitchAPI ou Sportmonks.</p><dl class="info-list">' +
      ['home', 'away']
        .map((side) => {
          const row = averages[side];
          if (!row) return '';
          return `<div><dt>${esc(match[side])}</dt><dd>${decimal(row.for)} créés · ${decimal(row.against)} concédés · ${row.count} match${row.count === 1 ? '' : 's'}</dd></div>`;
        })
        .join('') +
      '</dl><p class="sheet-note">Moyennes des cinq derniers matchs au maximum parmi les rencontres couvertes.</p>'
    );
  }
  const finished = match.completed || insights.finished;
  const published = finished && !match.voided ? feed?.[match.id] : null;
  const publishedValid =
    ['PitchAPI', 'Sportmonks'].includes(published?.source) &&
    ['home', 'away'].every((side) => Number.isFinite(published[side]) && published[side] >= 0);
  const xg = publishedValid ? published : match.voided ? null : insights.xg;
  const source = publishedValid ? published.source : 'ESPN';
  const label = finished ? 'xG observés en fin de match' : 'xG observés en direct';
  if (!xg) return '';
  return (
    `<h4>${label}</h4><p class="analysis-kind analysis-observed">Données fournisseur · estimation de la qualité des tirs</p>` +
    goalValues(match, xg) +
    `<p class="sheet-note">Source : ${source}.</p>`
  );
}
function faceToFace(games) {
  if (!games.length) return '';
  return `<h4>Confrontations précédentes</h4><ol class="insight-games">${games.map((g) => `<li><time>${frDate(g.date, { day: 'numeric', month: 'short', year: 'numeric' })}</time><span>${esc(g.home)} - ${esc(g.away)}</span><strong>${esc(g.score)}</strong></li>`).join('')}</ol><p class="sheet-note">Derniers résultats disponibles dans les calendriers ESPN.</p>`;
}
const teamSlug = () => slugOf(view.league) ?? slugOf(teamLeagues(view.name)[0]) ?? 'all';

// Tableaux partagés : classement, buteurs
// Résumé d'un classement pour une équipe : position, chiffres clés, extrait autour d'elle, tableau complet à déplier
function standingSummaryCard(data, id) {
  const groups = (data.children ?? [data]).filter((group) => group.standings?.entries?.length),
    group = groups.find((g) => g.standings.entries.some((e) => e.team.id === id));
  if (!group) return unavailable('Équipe absente de ce classement.');
  const entries = group.standings.entries.slice().sort((a, b) => stat(a, 'rank') - stat(b, 'rank')),
    index = entries.findIndex((e) => e.team.id === id),
    me = entries[index],
    start = Math.max(0, Math.min(index - 2, entries.length - 5)),
    rank = stat(me, 'rank');
  return `<div class="comp-summary"><div class="comp-rank"><b>${rank}</b><small>${rank === 1 ? 'er' : 'e'} sur ${entries.length}</small></div><dl class="comp-kpis"><div><dt>Points</dt><dd>${stat(me, 'points')}</dd></div><div><dt>Joués</dt><dd>${stat(me, 'gamesPlayed')}</dd></div><div><dt>Bilan</dt><dd>${stat(me, 'wins')}V ${stat(me, 'ties')}N ${stat(me, 'losses')}D</dd></div><div><dt>Diff.</dt><dd>${signed(stat(me, 'pointDifferential'))}</dd></div></dl></div>${me.note?.description ? `<p class="zone-badge" style="--zone:${zoneColor(me.note.color)}">${esc(zoneLabel(me.note.description))}</p>` : ''}${standingsTable({ children: [{ ...group, name: '' }] }, [id], false, false, [start, start + 5])}<button class="expand-table" data-expand-table data-label="Classement complet (${entries.length} équipes)">Classement complet (${entries.length} équipes)</button>`;
}
function standingsTable(data, highlight = [], onlyGroupOf = null, compact = false, excerpt = null) {
  const groups = (data.children ?? [data]).filter((group) => group.standings?.entries?.length);
  const shown = onlyGroupOf
    ? groups.filter((group) =>
        group.standings.entries.some((entry) => highlight.includes(entry.team.id))
      )
    : groups;
  if (!shown.length) return unavailable('Pas de classement publié pour cette compétition.');
  return shown
    .map((group) => {
      const notes = new Map();
      const rows = group.standings.entries
        .slice()
        .sort((a, b) => stat(a, 'rank') - stat(b, 'rank'))
        .map((entry) => {
          const note = entry.note;
          if (note?.description) notes.set(note.description, zoneColor(note.color));
          const position = group.standings.entries
              .slice()
              .sort((a, b) => stat(a, 'rank') - stat(b, 'rank'))
              .indexOf(entry),
            outside = excerpt && (position < excerpt[0] || position >= excerpt[1]);
          return `<tr class="${highlight.includes(entry.team.id) ? 'highlight' : ''}${outside ? ' outside' : ''}"><td><span class="zone" style="--zone:${note ? zoneColor(note.color) : 'transparent'}"></span>${stat(entry, 'rank')}</td><td><button class="table-team" ${teamAttrs(entry.team.id, entry.team.displayName, entry.team.logos?.[0]?.href, standingsView.league)}>${ctx.logoTag('crest mini', entry.team.logos?.[0]?.href, entry.team.displayName)}<span>${esc(entry.team.displayName)}</span></button></td><td>${stat(entry, 'gamesPlayed')}</td><td class="wide">${stat(entry, 'wins')}</td><td class="wide">${stat(entry, 'ties')}</td><td class="wide">${stat(entry, 'losses')}</td><td>${signed(stat(entry, 'pointDifferential'))}</td><td><strong>${stat(entry, 'points')}</strong></td></tr>`;
        })
        .join('');
      return `${groups.length > 1 && group.name ? `<h4 class="table-title">${esc(group.name)}</h4>` : ''}<div class="table-box" tabindex="0" role="region" aria-label="Tableau du classement"><table class="standings-table${compact ? ' compact' : ''}${excerpt ? ' windowed' : ''}"><thead><tr><th>#</th><th>Équipe</th><th>J</th><th class="wide">G</th><th class="wide">N</th><th class="wide">P</th><th>Diff</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>${notes.size && !compact ? `<div class="zones">${[...notes].map(([label, color]) => `<span><i style="--zone:${color}"></i>${zoneLabel(label)}</span>`).join('')}</div>` : ''}`;
    })
    .join('');
}
const stat = (entry, name) => entry.stats?.find((s) => s.name === name)?.value ?? 0;
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const zoneColor = (color) =>
  /^#+[0-9a-f]{6}$/i.test(color ?? '') ? `#${color.replace(/#/g, '')}` : 'var(--line-strong)';
const LEAGUE_NAMES = {
  'English Premier League': 'Premier League',
  'UEFA Champions League': 'Ligue des champions',
  'UEFA Europa League': 'Europa League',
  'UEFA Conference League': 'Conference League',
  'Spanish LALIGA': 'La Liga',
  'Spanish LaLiga': 'La Liga',
  'German Bundesliga': 'Bundesliga',
  'Italian Serie A': 'Serie A',
  'French Ligue 1': 'Ligue 1',
  'French Ligue 2': 'Ligue 2'
};
const rankText = (summary) => {
  const match = /^(\d+)(?:st|nd|rd|th) in (.+)$/.exec(summary ?? '');
  return match
    ? `${match[1]}${match[1] === '1' ? 'er' : 'e'} de ${LEAGUE_NAMES[match[2]] ?? match[2]}`
    : summary;
};
const zoneLabel = (label) =>
  ({
    'Champions League': 'Ligue des champions',
    'Europa League': 'Europa League',
    'Conference League Qualifiers': 'Qualif. Conference League',
    Relegation: 'Relégation',
    'Relegation Playoff': 'Barrage de relégation',
    Promotion: 'Montée',
    'Round of 16': 'Huitièmes de finale',
    'Knockout Round Playoffs': 'Barrages',
    Eliminated: 'Éliminé',
    'Qualifies for round of 16': 'Qualifié pour les huitièmes',
    'Knockout phase playoffs - seeded': 'Barrages, tête de série',
    'Knockout phase playoffs - unseeded': 'Barrages, non tête de série',
    'Champions League qualification': 'Qualif. Ligue des champions',
    'Europa League qualification': 'Qualif. Europa League',
    'Conference League qualification': 'Qualif. Conference League',
    'Promotion playoff': 'Barrage de montée',
    'Promotion Playoff': 'Barrage de montée'
  })[label] ??
  label
    .replace('Champions League', 'Ligue des champions')
    .replace('Relegation', 'Relégation')
    .replace('Promotion', 'Montée')
    .replace('Qualifiers', 'qualifications');
const leaderValue = (item, key) =>
  Number(new RegExp(`${key}: (\\d+)`).exec(item.displayValue ?? '')?.[1] ?? item.value ?? 0);
const matchesPlayed = (item) => /Matches: (\d+)/.exec(item.displayValue ?? '')?.[1];
// Rang dans la compétition (ex aequo compris) d'après le top 50 publié par ESPN
function rankMap(data, name, key) {
  const items = leadersOf(data ?? {}, name),
    map = new Map();
  for (const item of items) {
    const value = leaderValue(item, key),
      better = items.filter((other) => leaderValue(other, key) > value).length,
      tied = items.filter((other) => leaderValue(other, key) === value).length > 1;
    map.set(item.athlete?.id, { rank: better + 1, tied });
  }
  return map;
}
function rankNote(item, ranks, league, unit) {
  if (!ranks || !league) return '';
  const r = ranks.get(item.athlete?.id);
  return `<small class="leader-note">${r ? `${r.rank}${r.rank === 1 ? 'er' : 'e'} ${unit} de ${esc(league)}${r.tied ? ' (ex aequo)' : ''}` : `Hors top 50 de ${esc(league)}`}</small>`;
}
let catalog = {};
async function loadPortraits() {
  const data = await import('./player-catalog.js').catch(() => null);
  if (data) catalog = data.portraits;
  return catalog;
}

export function playerFace(player, portraits = catalog) {
  const words = (player.athlete?.displayName ?? '').trim().split(/\s+/);
  const initials = (words[0][0] ?? '') + (words.length > 1 ? words.at(-1)[0] : '');
  return `<span class="player-face" aria-hidden="true">${esc(initials)}${playerPortrait(player, portraits)}</span>`;
}

function leaderList(items, key, unit, ranks = null, league = null) {
  if (!items.length) return unavailable(`Aucun ${unit} pour le moment.`);
  return `<ol class="leader-list">${items.map((item, index) => `<li><span class="leader-rank" ${item.competitionRank === 1 ? 'data-first' : ''}>${item.competitionRank ?? index + 1}</span>${playerFace(item)}<span class="leader-name"><strong>${esc(item.athlete?.displayName)}</strong>${rankNote(item, ranks, league, unit)}${item.athlete?.team ? `<button class="leader-team" ${teamAttrs(item.athlete.team.id, item.athlete.team.displayName, item.athlete.team.logos?.[0]?.href, league ?? standingsView.league)}>${ctx.logoTag('crest mini', item.athlete.team.logos?.[0]?.href, item.athlete.team.displayName)}${esc(item.athlete.team.displayName)}</button>` : ''}</span><span class="leader-value"><b>${leaderValue(item, key)}</b>${matchesPlayed(item) ? `<small>${matchesPlayed(item)} matchs</small>` : ''}</span></li>`).join('')}</ol>${portraitCredits(items, catalog)}`;
}
const leagueLeaders = (league) =>
  espn(`site/v2/sports/soccer/${slugOf(league)}/statistics`, 1800000);
const leadersOf = (data, name) => data.stats?.find((s) => s.name === name)?.leaders ?? [];

// Fiche équipe
const TEAM_TABS = {
  async squad() {
    const [data, typical] = await Promise.all([
        espn(`site/v2/sports/soccer/${teamSlug()}/teams/${view.id}/roster`, 1800000),
        typicalEleven().catch(() => null)
      ]),
      athletes = data.athletes ?? [];
    const eleven = typical
      ? `<section class="typical"><div class="typical-head"><div><h3>Équipe type</h3><p class="sheet-note">Les titulaires les plus utilisés sur les ${typical.matches} derniers matchs officiels, dans le schéma le plus fréquent.</p></div><span class="formation">${esc(typical.formation)}</span></div>${pitch(typical.players, 'home')}${portraitCredits(typical.players, catalog)}</section>`
      : '';
    if (!athletes.length) return eleven + unavailable('Effectif non publié pour cette équipe.');
    return (
      eleven +
      '<h3 class="squad-title">Effectif</h3>' +
      POSITION_GROUPS.map(([code, label]) => {
        const players = athletes
          .filter((a) => a.position?.abbreviation === code)
          .sort((a, b) => Number(a.jersey ?? 99) - Number(b.jersey ?? 99));
        return players.length
          ? `<h4 class="table-title">${label} <small>${players.length}</small></h4><ul class="squad-list">${players.map((a) => `<li><span class="jersey">${esc(a.jersey ?? '')}</span>${playerFace({ athlete: a })}<strong>${esc(a.displayName)}</strong><span class="squad-meta">${a.age ? `${a.age} ans` : ''}${a.flag?.href ? `<img src="${esc(a.flag.href)}" alt="" loading="lazy">${esc(a.flag.alt ?? '')}` : ''}</span></li>`).join('')}</ul>`
          : '';
      }).join('') +
      portraitCredits(
        athletes.map((athlete) => ({ athlete })),
        catalog
      )
    );
  },
  async tables() {
    const leagues = teamLeagues(view.name);
    if (!leagues.length && view.league) leagues.push(view.league);
    const blocks = await Promise.all(
      leagues.map(async (league) => {
        const title = `<h3 class="block-title">${ctx.logoTag('league-logo small', ctx.leagueLogoUrl(league), league)}${esc(league)}</h3>`;
        if (hasTable(league)) {
          const data = await espn(`v2/sports/soccer/${slugOf(league)}/standings`, 1800000).catch(
            () => null
          );
          return `<section class="comp-card">${title}${data ? standingSummaryCard(data, view.id) : unavailable('Classement indisponible.')}</section>`;
        }
        return `<section class="comp-card">${title}${await cupRun(league)}</section>`;
      })
    );
    return blocks.join('') || unavailable('Aucune compétition suivie pour cette équipe.');
  },
  async scorers() {
    const leagues = teamLeagues(view.name).filter(hasTable);
    if (!leagues.length)
      return unavailable('Pas de statistiques de buteurs pour les compétitions de cette équipe.');
    const blocks = await Promise.all(
      leagues.map(async (league) => {
        const [own, data] = await Promise.all([
            teamCompetitionLeaders(league),
            leagueLeaders(league).catch(() => null)
          ]),
          mine = (name) =>
            (own
              ? (own.leaders?.find((l) => l.name === name)?.leaders ?? [])
              : leadersOf(data ?? {}, name).filter((item) => item.athlete?.team?.id === view.id)
            ).slice(0, 5);
        return `<h3 class="block-title">${ctx.logoTag('league-logo small', ctx.leagueLogoUrl(league), league)}${esc(league)}</h3><div class="two-cols"><div><h4 class="table-title">Buteurs</h4>${leaderList(mine('goalsLeaders'), 'Goals', 'buteur', rankMap(data, 'goalsLeaders', 'Goals'), league)}</div><div><h4 class="table-title">Passeurs</h4>${leaderList(mine('assistsLeaders'), 'Assists', 'passeur', rankMap(data, 'assistsLeaders', 'Assists'), league)}</div></div>`;
      })
    );
    return blocks.join('');
  },
  async games() {
    const [past, next] = await Promise.all([
        espn(`site/v2/sports/soccer/all/teams/${view.id}/schedule`, 600000),
        espn(`site/v2/sports/soccer/all/teams/${view.id}/schedule?fixture=true`, 600000)
      ]),
      done = (past.events ?? [])
        .filter((e) => e.competitions?.[0]?.status?.type?.state === 'post')
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 6),
      coming = (next.events ?? [])
        .filter((e) => e.competitions?.[0]?.status?.type?.state !== 'post')
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5);
    return `<h4 class="table-title">Derniers matchs</h4>${done.length ? `<ul class="game-list">${done.map(gameRow).join('')}</ul>` : unavailable('Aucun match joué cette saison.')}<h4 class="table-title">Prochains matchs</h4>${coming.length ? `<ul class="game-list">${coming.map(gameRow).join('')}</ul>` : unavailable('Aucun match programmé.')}`;
  }
};
function gameRow(event) {
  const competition = event.competitions?.[0] ?? {},
    teams = competition.competitors ?? [],
    me = teams.find((t) => t.team?.id === view.id),
    other = teams.find((t) => t !== me),
    played = competition.status?.type?.state === 'post',
    mine = Number(me?.score?.value ?? me?.score ?? 0),
    theirs = Number(other?.score?.value ?? other?.score ?? 0),
    result = !played ? null : mine > theirs ? RESULT.W : mine < theirs ? RESULT.L : RESULT.D;
  return `<li><span class="game-date">${frDate(event.date)}</span><span class="game-league">${esc(event.league?.abbreviation ?? event.league?.name ?? '')}</span><button class="game-opponent" ${teamAttrs(other?.team?.id, other?.team?.displayName, other?.team?.logos?.[0]?.href ?? other?.team?.logo, '')}>${me?.homeAway === 'away' ? '<small>à</small>' : '<small>vs</small>'}${ctx.logoTag('crest mini', other?.team?.logos?.[0]?.href ?? other?.team?.logo, other?.team?.displayName ?? '')}<span>${esc(other?.team?.displayName ?? '')}</span></button>${played ? `<span class="game-score">${mine} : ${theirs}</span><span class="result-pill ${result[1]}">${result[0]}</span>` : `<span class="game-score muted-text">${new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(event.date))}</span>`}</li>`;
}
// Buteurs d'une équipe dans une compétition : ESPN ne les donne que sur la fiche d'un match à venir de l'équipe (sur un match terminé, ce sont les meilleurs joueurs du match), et son classement général s'arrête au top 50.
async function teamCompetitionLeaders(league, id = view.id) {
  const data = await espn(
      `site/v2/sports/soccer/${slugOf(league)}/teams/${id}/schedule?fixture=true`,
      1800000
    ).catch(() => null),
    next = (data?.events ?? [])
      .filter((e) => e.competitions?.[0]?.status?.type?.state === 'pre')
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  if (!next) return null;
  const s = await espn(
      `site/v2/sports/soccer/${slugOf(league)}/summary?event=${next.id}`,
      1800000
    ).catch(() => null),
    own = s?.leaders?.find((l) => l.team?.id === String(id));
  return own?.leaders?.some((l) => l.name === 'goalsLeaders') ? own : null;
}
// Équipe type : sur les 5 derniers matchs officiels, schéma le plus fréquent et, poste par poste, le titulaire le plus souvent aligné
async function typicalEleven() {
  const data = await espn(`site/v2/sports/soccer/all/teams/${view.id}/schedule`, 1800000),
    past = (data.events ?? [])
      .filter(
        (e) =>
          e.competitions?.[0]?.status?.type?.state === 'post' && e.league?.slug !== 'club.friendly'
      )
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5),
    rosters = (
      await Promise.all(
        past.map((e) =>
          espn(`site/v2/sports/soccer/${e.league?.slug}/summary?event=${e.id}`, 1800000)
            .then((s) => s.rosters?.find((r) => r.team?.id === view.id))
            .catch(() => null)
        )
      )
    ).filter((r) => r?.roster?.some((p) => p.starter));
  if (!rosters.length) return null;
  const formations = new Map();
  for (const r of rosters) formations.set(r.formation, (formations.get(r.formation) ?? 0) + 1);
  const formation = [...formations].sort((a, b) => b[1] - a[1])[0][0],
    template = rosters.find((r) => r.formation === formation).roster.filter((p) => p.starter),
    usage = new Map();
  for (const r of rosters)
    for (const p of r.roster.filter((x) => x.starter)) {
      const key = p.athlete?.id,
        entry = usage.get(key) ?? { player: p, starts: 0, positions: new Map() };
      entry.starts++;
      const abbr = p.position?.abbreviation ?? '';
      entry.positions.set(abbr, (entry.positions.get(abbr) ?? 0) + 1);
      usage.set(key, entry);
    }
  const used = new Set(),
    pickFor = (abbr) => {
      const ranked = [...usage.values()].filter((e) => !used.has(e.player.athlete?.id)),
        exact = ranked
          .filter((e) => e.positions.has(abbr))
          .sort((a, b) => b.positions.get(abbr) - a.positions.get(abbr) || b.starts - a.starts)[0],
        similar = ranked
          .filter((e) => [...e.positions.keys()].some((k) => role(k) === role(abbr)))
          .sort((a, b) => b.starts - a.starts)[0];
      return exact ?? similar ?? null;
    };
  const players = template
    .slice()
    .sort((a, b) => role(a.position?.abbreviation) - role(b.position?.abbreviation))
    .map((slot) => {
      const abbr = slot.position?.abbreviation ?? '',
        chosen = pickFor(abbr);
      const entry = chosen ?? { player: slot, starts: usage.get(slot.athlete?.id)?.starts ?? 1 };
      used.add(entry.player.athlete?.id);
      return {
        ...entry.player,
        position: slot.position,
        formationPlace: slot.formationPlace,
        starts: entry.starts
      };
    });
  return { formation, players, matches: rosters.length };
}
async function cupRun(league) {
  const data = await espn(
      `site/v2/sports/soccer/${slugOf(league)}/teams/${view.id}/schedule`,
      1800000
    ).catch(() => null),
    events = (data?.events ?? []).sort((a, b) => new Date(a.date) - new Date(b.date));
  return events.length
    ? `<p class="sheet-note">Compétition à élimination directe : voici le parcours de l'équipe.</p><ul class="game-list">${events.map(gameRow).join('')}</ul>`
    : unavailable('Parcours indisponible pour cette compétition.');
}

// Détail du match
function emptyMatchTab(retryable) {
  return `<p class="sheet-note">Données indisponibles pour le moment. ${retryable ? '<button type="button" data-retry-sports="sheet">Réessayer</button>' : ''}</p>`;
}
function sportsUrl(photo) {
  const url = photo?.href ?? photo;
  return typeof url === 'string' && /^https:\/\/(?:a[12]?|secure)\.espncdn\.com\//i.test(url)
    ? url
    : '';
}
function sportsImage(photo, fallback = '', alternate = '') {
  const url = sportsUrl(photo) || alternate || fallback;
  if (!url) return '';
  const retry = fallback && fallback !== url ? ` data-portrait-fallback="${esc(fallback)}"` : '';
  return `<img class="sports-image" loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer"${retry}${alternate && alternate !== url ? ` data-alternate-portrait="${esc(alternate)}"` : ''} src="${esc(url)}">`;
}

export function playerPortrait(player, portraits = {}) {
  const athlete = player.athlete ?? {};
  const explicit = [athlete.headshot, athlete.photo, player.photo].map(sportsUrl).find(Boolean);
  // L’identifiant de la ligne de composition peut différer de celui du joueur.
  const id = String(athlete.id ?? player.athleteId ?? '');
  const byId = /^[1-9]\d{0,14}$/.test(id)
    ? `https://a.espncdn.com/i/headshots/soccer/players/full/${id}.png`
    : '';
  const local = byId && Object.hasOwn(portraits, id) ? `./portraits/${id}.webp` : '';
  const remote = byId && apiPhotos[id];
  const apiPhoto =
    Number.isSafeInteger(remote) && remote > 0
      ? `https://media.api-sports.io/football/players/${remote}.png`
      : '';
  const file = byId && cutouts[id];
  const cutout = /^[a-zA-Z0-9_-]+\.(png|webp)$/.test(file || '')
    ? `https://r2.thesportsdb.com/images/media/player/cutout/${file}`
    : '';
  return sportsImage(explicit, byId, local || apiPhoto || cutout);
}
const MATCH_TABS = {
  async lineup(showPartial) {
    const current = view,
      m = current.match,
      ids = { home: sideId('home'), away: sideId('away') },
      [data, { portraits }] = await Promise.all([
        summary(),
        import('./player-catalog.js').catch(() => ({ portraits: {} }))
      ]),
      sides = ['home', 'away'].map((side) => ({
        side,
        id:
          ids[side] ??
          data.header?.competitions?.[0]?.competitors?.find((c) => c.homeAway === side)?.team?.id,
        name: m[side],
        logo: m[`${side}Logo`]
      }));
    const upcoming = Date.now() < ctx.kickoffAt(m);
    const available = sides.map((team) => {
      const roster = data.rosters?.find(
        (r) => r.team?.id === String(team.id) || r.homeAway === team.side
      );
      return roster?.roster?.some((p) => p.starter)
        ? { ...team, roster, label: 'Compo officielle', official: true }
        : team;
    });
    if (available.some((team) => team.official) && available.some((team) => !team.official))
      showPartial(
        lineupView(
          available.filter((team) => team.official),
          portraits
        ) + loading
      );
    const lineups = await Promise.all(
      available.map(async (team) => {
        if (team.official) return team;
        const last = team.id
          ? await lastLineup(team.id, slugOf(m.league), String(m.id).replace('espn-', ''))
          : null;
        if (!last)
          return {
            ...team,
            roster: null,
            label: upcoming ? 'Composition officielle non publiée' : 'Composition indisponible'
          };
        const opponent =
          last.event.competitions?.[0]?.competitors?.find((c) => c.team?.id !== String(team.id))
            ?.team?.displayName ?? '';
        return {
          ...team,
          roster: last.roster,
          label: `Compo probable · dernier onze aligné contre ${opponent} le ${frDate(last.event.date)}${last.sameCompetition ? '' : ` (${last.event.league?.name ?? 'autre compétition'})`}`,
          official: false
        };
      })
    );
    return lineupView(lineups, portraits, current.lineupSide);
  },
  async table() {
    const m = view.match;
    if (!hasTable(m.league))
      return unavailable('Pas de classement : compétition à élimination directe.');
    const data = await espn(`v2/sports/soccer/${slugOf(m.league)}/standings`, 1800000);
    standingsView.league = m.league;
    return standingsTable(data, [sideId('home'), sideId('away')].filter(Boolean).map(String));
  },
  async scorers() {
    const [data, stats] = await Promise.all([
        summary(),
        leagueLeaders(view.match.league).catch(() => null)
      ]),
      m = view.match,
      goals = rankMap(stats, 'goalsLeaders', 'Goals'),
      assists = rankMap(stats, 'assistsLeaders', 'Assists');
    const block = (side, teamLeaders) => {
      const get = (name) =>
        teamLeaders?.leaders?.find((l) => l.name === name)?.leaders?.slice(0, 3) ?? [];
      return `<div><h3 class="block-title">${ctx.logoTag('crest mini', m[`${side}Logo`], m[side])}${esc(m[side])}</h3><h4 class="table-title">Buteurs dans la compétition</h4>${leaderList(get('goalsLeaders'), 'Goals', 'buteur', goals, m.league)}<h4 class="table-title">Passeurs dans la compétition</h4>${leaderList(get('assistsLeaders'), 'Assists', 'passeur', assists, m.league)}</div>`;
    };
    const fromSummary = (side) => {
        const own = data.leaders?.find((l) => l.team?.id === String(sideId(side)));
        return own?.leaders?.some((l) => l.name === 'goalsLeaders') ? own : null;
      },
      byTeam = async (side) =>
        fromSummary(side) ?? (await teamCompetitionLeaders(m.league, sideId(side))),
      [home, away] = await Promise.all([byTeam('home'), byTeam('away')]);
    return `<div class="two-cols">${block('home', home)}${block('away', away)}</div>`;
  },
  async insights() {
    const m = view.match,
      ids = { home: sideId('home'), away: sideId('away') },
      kickoff = ctx.kickoffAt(m),
      [insights, xgFeed] = await Promise.all([
        loadMatchInsights(summary(), ids, kickoff),
        loadXgFeed()
      ]),
      form = (side) => {
        const games = insights.form[side];
        if (!games.length) return '';
        return `<section><h4>Forme de ${esc(m[side])}</h4><ol class="insight-games">${games.map((g) => `<li><time>${frDate(g.date)}</time><span class="result-pill ${RESULT[g.result]?.[1] ?? 'draw'}">${RESULT[g.result]?.[0] ?? '?'}</span><span class="opponent">${sportsImage(g.logo)}${esc(g.opponent)}</span><small>${{ home: 'Dom', away: 'Ext', vs: 'Dom', '@': 'Ext' }[g.homeAway] ?? ''}</small><strong>${esc(g.score)}</strong></li>`).join('')}</ol></section>`;
      };
    const forms = form('home') + form('away');
    const recent = forms
      ? `<div class="two-cols">${forms}</div><p class="sheet-note">Du plus récent au plus ancien avant le coup d’envoi · ESPN. V signifie victoire, N nul et D défaite.</p>`
      : '';
    const observations =
      recent + faceToFace(insights.h2h) + matchGoalStats(m, xgFeed, insights, kickoff);
    const estimates = projectedGoals(m, kickoff);
    if (!observations && !estimates) return emptyMatchTab(insights.sourceUnavailable);
    return (
      (observations ? '<h3>Observations</h3>' + observations : '') +
      estimates +
      '<h3>Limites</h3><p class="sheet-note">La couverture varie selon les équipes et les compétitions.</p>'
    );
  },
  async info() {
    const m = view.match,
      data = await summary().catch(() => ({})),
      venue = data.gameInfo?.venue,
      form = (side) => {
        const games =
          data.lastFiveGames?.find((g) => g.team?.id === String(sideId(side)))?.events ??
          data.lastFiveGames?.[side === 'home' ? 0 : 1]?.events ??
          [];
        return games.length
          ? `<div class="form-row">${games
              .map((g) => {
                const r = RESULT[g.gameResult] ?? ['-', 'draw'];
                return `<span class="result-pill ${r[1]}" title="${esc(`${g.score ?? ''} · ${g.competitionName ?? ''}`)}">${r[0]}</span>`;
              })
              .join('')}</div>`
          : '';
      };
    const row = (label, value, path) =>
      value
        ? `<div><dt><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}</dt><dd>${esc(value)}</dd></div>`
        : '';
    const forms = ['home', 'away']
      .map((side) => {
        const badges = form(side);
        return badges
          ? `<div><h4 class="table-title">Forme de ${esc(m[side])}</h4>${badges}</div>`
          : '';
      })
      .join('');
    const stadium = [
      venue?.fullName || m.venue?.name,
      venue?.address?.city,
      venue?.address?.country
    ]
      .filter(Boolean)
      .join(', ');
    return `<dl class="match-info">
    ${row("Coup d'envoi", frDate(ctx.kickoffAt(m), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), 'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2')}
    ${row('Stade', stadium, 'M3 5h18v14H3zM12 5v14M12 9a3 3 0 1 0 .01 0')}
    ${row('Compétition', m.league, 'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3q0 6 5 6M17 5h4q0 6-5 6M12 15v6M7 21h10')}
    </dl>${forms ? `<div class="two-cols">${forms}</div><p class="sheet-note">Du plus ancien au plus récent, toutes compétitions confondues.</p>` : ''}`;
  },
  async stats(publish) {
    const m = view.match,
      ids = { home: sideId('home'), away: sideId('away') },
      kickoff = ctx.kickoffAt(m),
      dataRequest = summary().catch(() => null),
      extras = Promise.all([loadMatchInsights(dataRequest, ids, kickoff), loadXgFeed()]),
      data = await dataRequest,
      teams = Object.values(ids).map((id) =>
        data?.boxscore?.teams?.find((team) => String(team.team?.id) === String(id))
      ),
      get = (team, name) => team?.statistics?.find((stat) => stat.name === name),
      value = (stat) => {
        const raw = stat?.value ?? stat?.displayValue;
        return raw == null || raw === '' ? NaN : Number(String(raw).replace(/%$/, ''));
      };
    const rows = STATS.flatMap(([name, label, unit]) => {
      const a = get(teams[0], name),
        b = get(teams[1], name),
        va = value(a),
        vb = value(b);
      if (!Number.isFinite(va) || !Number.isFinite(vb)) return [];
      const total = va + vb,
        share = total ? (100 * va) / total : 0,
        show = (stat, number) =>
          unit === '%'
            ? `${Math.round(number <= 1 && name === 'passPct' ? number * 100 : number)} %`
            : esc(stat.displayValue ?? number);
      return [
        `<div class="live-stat"><div class="live-stat-values"><strong>${show(a, va)}</strong><span>${label}</span><strong>${show(b, vb)}</strong></div><div class="live-stat-bar" aria-hidden="true"><i style="width:${share}%"></i><i style="width:${total ? 100 - share : 0}%"></i></div></div>`
      ];
    });
    const live = ctx.isLive(m);
    const started = m.completed || live || Date.now() >= kickoff;
    const caption = m.completed
      ? 'Statistiques finales'
      : live
        ? 'Statistiques en direct'
        : 'Statistiques du match';
    const main = rows.length
      ? `<section class="live-stats"><h3>${caption}</h3>
      <div class="stat-legend"><strong>${esc(m.home)}</strong><strong>${esc(m.away)}</strong></div>
      ${rows.join('')}
      <p class="sheet-note">Source ESPN${live ? ' · Actualisation toutes les 30 secondes' : ''}. Seules les données disponibles pour les deux équipes sont affichées.</p></section>`
      : started
        ? retry(
            m.completed
              ? 'Les statistiques de ce match ne sont pas disponibles.'
              : 'Les statistiques du match ne sont pas encore disponibles.',
            'sheet'
          )
        : '';
    // La comparaison ne dépend ni des calendriers des équipes ni des xG.
    if (rows.length) publish(main);
    const [insights, xgFeed] = await extras;
    const observed = matchGoalStats(m, xgFeed, insights, kickoff);
    const context = faceToFace(insights.h2h);
    const estimates = projectedGoals(m, kickoff);
    if (!main && !observed && !context && !estimates)
      return emptyMatchTab(insights.sourceUnavailable);
    return main + observed + estimates + context;
  },
  async feed() {
    const data = await summary(),
      m = view.match,
      events = (data.keyEvents ?? []).map(feedItem).filter(Boolean).reverse(),
      comments = (data.commentary ?? []).slice().reverse();
    if (!events.length) return unavailable("Le fil du match commencera au coup d'envoi.");
    return `<ol class="match-feed">${events.join('')}</ol>${portraitCredits(
      (data.keyEvents ?? []).flatMap((e) => e.participants ?? []),
      catalog
    )}${comments.length ? `<details class="commentary"><summary>Commentaire complet (en anglais)</summary><ol>${comments.map((c) => `<li><b>${esc(c.time?.displayValue ?? '')}</b>${esc(c.text)}</li>`).join('')}</ol></details>` : ''}`;
  }
};
function feedItem(event) {
  const type = event.type?.type ?? '',
    names = (event.participants ?? [])
      .filter((p) => p.athlete?.displayName)
      .map((p) => playerFace(p) + ' ' + esc(p.athlete.displayName)),
    clock = esc(event.clock?.displayValue ?? ''),
    side =
      event.team?.id && String(event.team.id) === String(sideId('away'))
        ? 'away'
        : event.team?.id
          ? 'home'
          : '',
    crest = side ? ctx.logoTag('crest mini', view.match[`${side}Logo`], view.match[side]) : '';
  let icon = '',
    text = '';
  if (type.includes('goal') || type.includes('penalty---scored')) {
    icon = 'goal';
    text = type.includes('own')
      ? `But contre son camp de ${names[0]}`
      : `But de ${names[0] ?? '?'}${type.includes('penalty') ? ' (penalty)' : ''}${names[1] && !type.includes('penalty') ? `, servi par ${names[1]}` : ''}`;
  } else if (type === 'yellow-card') {
    icon = 'yellow';
    text = `Carton jaune pour ${names[0] ?? '?'}`;
  } else if (type === 'red-card' || type === 'yellow-red-card') {
    icon = 'red';
    text = `Carton rouge pour ${names[0] ?? '?'}`;
  } else if (type === 'substitution') {
    const injury = /injur/i.test(event.text ?? '');
    icon = injury ? 'injury' : 'sub';
    text = `Changement : ${names[0] ?? '?'} remplace ${names[1] ?? '?'}${injury ? ' (blessure)' : ''}`;
  } else if (type === 'kickoff') {
    icon = 'whistle';
    text = "Coup d'envoi";
  } else if (type === 'halftime') {
    icon = 'whistle';
    text = 'Mi-temps';
  } else if (type === 'start-2nd-half') {
    icon = 'whistle';
    text = 'Reprise';
  } else if (type === 'end-regular-time') {
    icon = 'whistle';
    text = 'Fin du temps réglementaire';
  } else if (/^(full-time|end-of-game|end)$/.test(type)) {
    icon = 'whistle';
    text = 'Fin du match';
  } else if (type.includes('penalty') && type.includes('missed')) {
    icon = 'miss';
    text = `Penalty manqué par ${names[0] ?? '?'}`;
  } else return null;
  return `<li class="feed-item ${side}"><span class="feed-clock">${clock}</span><span class="feed-icon ${icon}" aria-hidden="true"></span><span class="feed-text">${text}</span>${crest}</li>`;
}
export function lineupHeading(team, logoTag = ctx.logoTag) {
  return `<div class="lineup-head">${logoTag('crest mini', team.logo, team.name)}<strong>${esc(team.name)}</strong>${team.roster?.formation ? `<span class="formation">${esc(team.roster.formation)}</span>` : ''}</div><p class="lineup-label ${team.official ? 'official' : ''}">${esc(team.label)}</p>`;
}
function lineupView(lineups, portraits, requested) {
  const full = lineups.length === 2 && lineups.every((team) => team.roster);
  const selected =
    requested && (requested !== 'both' || full) && lineups.length === 2
      ? requested
      : full
        ? 'both'
        : (lineups.find((team) => team.roster)?.side ?? 'home');
  const option = (side, label) =>
    `<button type="button" data-lineup-side="${side}" aria-pressed="${side === selected}">${esc(label)}</button>`;
  const choices =
    lineups.length === 1
      ? ''
      : `<div class="lineup-switch" role="group" aria-label="Équipes affichées">${full ? option('both', 'Les deux') : ''}${lineups.map((team) => option(team.side, team.name)).join('')}</div>`;
  const panels = lineups
    .map((team) => {
      const visible = lineups.length === 1 || selected === 'both' || selected === team.side;
      const attr = `class="lineup-panel ${team.side}" aria-label="${esc(team.name)}" data-panel-side="${team.side}" ${visible ? '' : 'hidden'}`;
      if (!team.roster)
        return `<section ${attr}>${lineupHeading(team)}<button type="button" class="button secondary" data-retry-sports="sheet">Actualiser la composition</button></section>`;
      const starters = team.roster.roster.filter((p) => p.starter);
      const subs = team.roster.roster.filter((p) => !p.starter);
      const bench =
        team.official && subs.length
          ? `<details class="subs lineup-bench"><summary>Remplaçants (${subs.length})<span class="bench-team"> · ${esc(team.name)}</span></summary>
        <ul>${subs.map((p) => `<li><span class="jersey">${esc(p.jersey ?? '')}</span>${playerFace(p, portraits)}<strong>${esc(p.athlete?.displayName || p.athlete?.shortName || 'Joueur')}</strong>${p.subbedIn === true ? '<small>Entré en jeu</small>' : ''}</li>`).join('')}</ul></details>`
          : '';
      const formation = team.roster.formation;
      return `<section ${attr}>
      <div class="lineup-caption"><strong>${esc(team.name)}</strong>${formation ? `<span>${esc(formation)}</span>` : ''}</div>
      <p class="lineup-origin">${team.official ? 'Composition officielle' : esc(team.label)}</p>
      <div class="pitch field-half">${pitchLines}${matchPitch(starters, team, portraits)}</div>
      ${bench}</section>`;
    })
    .join('');
  const credited = lineups.flatMap(
    (team) => team.roster?.roster.filter((p) => p.starter || team.official) ?? []
  );
  return (
    choices +
    `<div class="lineup-board"><div class="match-pitch ${selected === 'both' ? 'dual' : ''}">${panels}</div>${portraitCredits(credited, portraits)}</div>`
  );
}
// Placement sur le terrain : une ligne par rôle (gardien en bas, attaque en haut), de gauche à droite selon le poste.
function role(abbr = '') {
  if (abbr === 'G' || abbr === 'GK') return 0;
  if (/^(CD|CB|LB|RB|LWB|RWB|SW)(-|$)/.test(abbr) || abbr === 'D') return 1;
  if (/^DM(-|$)/.test(abbr)) return 2;
  if (/^(CM|LM|RM)(-|$)/.test(abbr) || abbr === 'M') return 3;
  if (/^(AM|LW|RW)(-|$)/.test(abbr)) return 4;
  return 5;
}
const lateral = (abbr) =>
  /^L/.test(abbr) ? -2 : /^R/.test(abbr) ? 2 : /-L$/.test(abbr) ? -1 : /-R$/.test(abbr) ? 1 : 0;
function playerRows(players) {
  const rows = new Map();
  for (const p of players) {
    const r = role(p.position?.abbreviation);
    if (!rows.has(r)) rows.set(r, []);
    rows.get(r).push(p);
  }
  const ordered = [...rows.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, list]) =>
      list.sort(
        (a, b) =>
          lateral(a.position?.abbreviation ?? '') - lateral(b.position?.abbreviation ?? '') ||
          (a.formationPlace ?? 0) - (b.formationPlace ?? 0)
      )
    );
  return ordered;
}
const pitchLines = `<svg class="pitch-lines" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true"><rect x="8" y="8" width="284" height="384" rx="4"/><path d="M8 200H292"/><circle cx="150" cy="200" r="38"/><path d="M80 392V330H220V392M115 392V365H185V392M80 8V70H220V8M115 8V35H185V8"/></svg>`;
function portraitCredits(players, portraits) {
  const seen = new Set();
  const links = players
    .map((p) => {
      const id = p.athlete?.id ?? p.athleteId;
      if (!Object.hasOwn(portraits, id) || seen.has(String(id))) return '';
      seen.add(String(id));
      const { name, source, artist, license, licenseUrl } = portraits[id];
      const link = (url, text) =>
        `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
      return `<p>${link(source, name)} · ${esc(artist)} · ${licenseUrl ? link(licenseUrl, license) : esc(license)}</p>`;
    })
    .join('');
  return links
    ? `<details class="subs portrait-credits"><summary>Crédits photos</summary>Portraits recadrés depuis Wikimedia Commons, sous les licences indiquées.${links}</details>`
    : '';
}
export function formationRows(players, formation) {
  const ordered = playerRows(players);
  const sizes = [
    1,
    ...String(formation ?? '')
      .split('-')
      .map(Number)
  ];
  if (
    sizes.some((n) => !Number.isInteger(n) || n < 1 || n > 5) ||
    sizes.reduce((sum, n) => sum + n, 0) !== players.length ||
    role(ordered[0]?.[0]?.position?.abbreviation) !== 0
  )
    return ordered;
  // Les pistons jouent devant les trois centraux dans un 3-5-2.
  const rank = ({ position }) =>
    /^(LWB|RWB)$/.test(position?.abbreviation) ? 1.5 : role(position?.abbreviation);
  const pool = ordered.flat().sort((a, b) => rank(a) - rank(b));
  return sizes.map((size) =>
    pool
      .splice(0, size)
      .sort(
        (a, b) => lateral(a.position?.abbreviation ?? '') - lateral(b.position?.abbreviation ?? '')
      )
  );
}

function positionLabel(position) {
  const code = position?.abbreviation;
  if (!code || !/^(G|GK|D|CD|CB|LB|RB|LWB|RWB|SW|DM|M|CM|LM|RM|AM|LW|RW|F|CF|ST)(-|$)/.test(code))
    return position?.displayName || position?.name || code;
  return ['Gardien', 'Défenseur', 'Milieu défensif', 'Milieu', 'Milieu offensif', 'Attaquant'][
    role(code)
  ];
}
function matchPitch(players, team, portraits) {
  const rows = formationRows(players, team.roster.formation);
  const renderPlayer = (p) => {
    const a = p.athlete ?? {},
      name = a.displayName || a.fullName || a.shortName || 'Joueur';
    const last =
      a.lastName ||
      (a.shortName || name.trim().split(/\s+/).at(-1)).replace(/^(?:\S\.\s*)+/u, '') ||
      name;

    const photo = playerPortrait(p, portraits);
    const number = p.jersey ?? a.jersey;
    const stat = (key) =>
      team.official && Number(p.stats?.find?.((s) => s.name === key)?.value) > 0;
    const events = [
      stat('totalGoals') && ['goal', 'But', '⚽'],
      stat('yellowCards') && ['yellow', 'Carton jaune', ''],
      stat('redCards') && ['red', 'Carton rouge', ''],
      team.official && p.subbedOut === true && ['sub', 'Remplacé', '⇄']
    ].filter(Boolean);
    const badges = events.length
      ? `<i aria-hidden="true">${events.map(([kind, , icon]) => `<u class="${kind}">${icon}</u>`).join('')}</i>`
      : '';
    const info = [
      name,
      number && 'N° ' + number,
      positionLabel(p.position),
      ...events.map(([, label]) => label)
    ]
      .filter(Boolean)
      .join(' · ');
    return `<button type="button" class="pitch-player${last.length >= 9 ? ' long-name' : ''}" aria-expanded="false" aria-label="${esc(info)}"><b>${photo}<em>${esc(number ?? name.slice(0, 1))}</em>${badges}</b><small>${esc(last)}</small><span>${esc(info)}</span></button>`;
  };
  return rows
    .map(
      (list) =>
        `<div class="pitch-row${list.length >= 4 ? ' dense' : ''}">${list.map(renderPlayer).join('')}</div>`
    )
    .join('');
}
function pitch(players, side) {
  const ordered = playerRows(players);
  const count = ordered.length;
  return `<div class="pitch ${side}">${pitchLines}${ordered
    .map((list, row) => {
      const y = count > 1 ? 90 - row * (80 / (count - 1)) : 50;
      return list
        .map(
          (p, i) =>
            `<span class="player" style="left:${((i + 1) / (list.length + 1)) * 100}%;top:${y}%"><b>${esc(p.jersey ?? '')}${playerPortrait(p, catalog)}${p.starts ? `<em title="${p.starts} titularisation${p.starts > 1 ? 's' : ''}">${p.starts}</em>` : ''}</b><small>${p.jersey ? esc(p.jersey) + ' ' : ''}${esc(p.athlete?.shortName ?? p.athlete?.displayName ?? '')}</small></span>`
        )
        .join('');
    })
    .join('')}</div>`;
}
// Compo probable : dernier onze aligné dans la même compétition, sinon dans n'importe quelle compétition (hors amicaux)
async function lastLineup(id, slug, eventId) {
  const pick = async (path, sameCompetition) => {
    const data = await espn(path, 1800000);
    const past = (data.events ?? [])
      .filter(
        (e) =>
          e.competitions?.[0]?.status?.type?.state === 'post' &&
          e.id !== eventId &&
          e.league?.slug !== 'club.friendly'
      )
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    for (const event of past.slice(0, 3)) {
      const s = await espn(
          `site/v2/sports/soccer/${event.league?.slug ?? slug}/summary?event=${event.id}`,
          1800000
        ).catch(() => null),
        roster = s?.rosters?.find((r) => r.team?.id === String(id));
      if (roster?.roster?.some((p) => p.starter)) return { roster, event, sameCompetition };
    }
    return null;
  };
  return (
    (slug
      ? await pick(`site/v2/sports/soccer/${slug}/teams/${id}/schedule`, true).catch(() => null)
      : null) ??
    (await pick(`site/v2/sports/soccer/all/teams/${id}/schedule`, false).catch(() => null))
  );
}

export async function openTeam(team) {
  let id = team?.id;
  if (!id && team?.matchId) {
    const m = ctx.allMatches().find((x) => x.id === team.matchId),
      slug = slugOf(m?.league);
    if (slug && String(m.id).startsWith('espn-')) {
      const data = await espn(
        `site/v2/sports/soccer/${slug}/summary?event=${String(m.id).replace('espn-', '')}`
      ).catch(() => null);
      id = data?.header?.competitions?.[0]?.competitors?.find(
        (c) => c.team?.displayName === team.name
      )?.team?.id;
    }
  }
  if (!id) {
    ctx.toast('Fiche indisponible pour cette équipe');
    return;
  }
  open({
    type: 'team',
    matchId: team.matchId,
    id: String(id),
    name: team.name,
    logo: team.logo,
    league: team.league || null,
    tab: 'squad'
  });
}
export function openMatch(match, tab) {
  if (!String(match?.id).startsWith('espn-') || !slugOf(match.league)) {
    ctx.toast('Détails indisponibles pour ce match');
    return;
  }
  open({
    type: 'match',
    match,
    tab:
      tab ??
      (match.completed || ctx.isLive(match) || Date.now() >= ctx.kickoffAt(match)
        ? 'stats'
        : 'insights')
  });
  ctx.onMatchOpened?.();
}

// Section Classements
export function rankedLeaders(data, mode) {
  const goals = mode === 'scorers';
  const key = goals ? 'Goals' : 'Assists';
  const items = leadersOf(data, goals ? 'goalsLeaders' : 'assistsLeaders')
    .filter((item) => item.athlete?.displayName && leaderValue(item, key) > 0)
    .sort((a, b) => leaderValue(b, key) - leaderValue(a, key));
  let rank = 0;
  return items.map((item, index) => {
    if (!index || leaderValue(item, key) !== leaderValue(items[index - 1], key)) rank = index + 1;
    return { ...item, competitionRank: rank };
  });
}

function leagueLeaderboard(data, mode, league) {
  const items = rankedLeaders(data, mode);
  const goals = mode === 'scorers';
  const label = goals ? 'Buteurs' : 'Passeurs';
  if (!items.length)
    return unavailable(`Aucune statistique disponible pour ce classement en ${esc(league)}.`);
  const season = data.season?.displayName?.match(/^\d{4}(?:-\d{2,4})?/)?.[0];
  return `<div class="leaders-heading"><h3>${label} · ${esc(league)}${season ? ' · ' + season.replace('-', '/') : ''}</h3><strong>${goals ? 'Buts' : 'Passes décisives'}</strong></div>
  ${leaderList(items, goals ? 'Goals' : 'Assists', goals ? 'buteur' : 'passeur', null, league)}
  <p class="sheet-note">ESPN publie jusqu’à 50 joueurs par classement. Les ex æquo partagent le même rang.</p>`;
}

const tableLeagues = () =>
  Object.keys(ctx.LEAGUES)
    .filter(hasTable)
    .sort((a, b) => {
      const count = (name) =>
        ctx.allMatches().filter((m) => m.league === name && !m.completed).length;
      return (count(b) > 0) - (count(a) > 0) || ctx.LEAGUES[b][1] - ctx.LEAGUES[a][1];
    });
export async function showStandings() {
  const leagues = tableLeagues();
  standingsView.league ??= leagues[0];
  const picker = document.querySelector('#standings-leagues');
  if (!picker.children.length)
    picker.innerHTML = leagues
      .map(
        (name) =>
          `<button class="filter ${standingsView.league === name ? 'active' : ''}" data-standings-league="${esc(name)}">${ctx.logoTag('league-logo', ctx.leagueLogoUrl(name), name)}${esc(name)}</button>`
      )
      .join('');
  picker.querySelectorAll('[data-standings-league]').forEach((button) => {
    const active = button.dataset.standingsLeague === standingsView.league;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const archive = document.querySelector('#standings-analysis');
  if (archive && standingsView.league) {
    archive.innerHTML = `<a href="${esc(archiveScopeHash('competition', standingsView.league))}">Analyses archivées · ${esc(standingsView.league)}</a>`;
  }
  ctx.updateScrollers?.();
  document
    .querySelectorAll('[data-standings-mode]')
    .forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.standingsMode === standingsView.mode)
      )
    );
  const body = document.querySelector('#standings-body'),
    token = ++standingsToken;
  body.innerHTML = loading;
  let html;
  try {
    const slug = slugOf(standingsView.league);
    const path =
      standingsView.mode === 'teams'
        ? `v2/sports/soccer/${slug}/standings`
        : `site/v2/sports/soccer/${slug}/statistics`;
    if (standingsView.mode === 'teams') html = standingsTable(await espn(path, 1800000));
    else {
      const { league, mode } = standingsView;
      const [data] = await Promise.all([leagueLeaders(league), loadPortraits()]);
      html = leagueLeaderboard(data, mode, league);
    }
    const at = cache.get(path)?.at;
    if (at)
      html =
        `<p class="analysis-note">ESPN consulté le ${new Date(at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })} (Paris). Le classement peut différer des derniers scores.</p>` +
        html;
  } catch (error) {
    console.error(error);
    html = retry('Classement ESPN momentanément indisponible.', 'standings');
  }
  if (token === standingsToken) body.innerHTML = html;
}
function onStandingsClick(event) {
  if (event.target.closest('[data-retry-sports="standings"]')) {
    showStandings();
    return;
  }
  const league = event.target.closest('[data-standings-league]');
  if (league) {
    standingsView.league = league.dataset.standingsLeague;
    showStandings();
    return;
  }
  const mode = event.target.closest('[data-standings-mode]');
  if (mode) {
    standingsView.mode = mode.dataset.standingsMode;
    showStandings();
    return;
  }
  const team = event.target.closest('[data-team-id]');
  if (team) openTeam({ ...teamFrom(team), league: standingsView.league });
}
