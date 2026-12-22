import { financialTone, kpiCard, vizBar, vizBarGradient, vizCurve } from '../core/design-viz.js';
import { emptyState } from '../core/empty-state.js';
import { sparkline } from '../core/sparkline.js';
import { mountBankrollExport } from './bankroll-export.js';
import { UI_COPY } from '../core/ui-copy.js';
import { historyCard } from './bet-history.js?v=tickets1';
const money = (n) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n));
const number = (n) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(Number(n));
const date = (s) => new Date(`${s}T12:00:00Z`).toLocaleDateString('fr-FR');
export const dashboardBet = (b) => ({
  id: b.id,
  date: b.placed_at,
  items: b.selections,
  stake: Number(b.stake),
  odds: Number(b.odds),
  status: b.status,
  betType: b.bet_type,
  systemFormula: b.system_formula,
  systemLines: b.system_lines ?? undefined,
  returnAmount: b.status === 'pending' ? undefined : Number(b.payout),
  settledAt: b.settled_at,
  certified: true
});
export function dashboardFigures(s) {
  const decided = Number(s.decided);
  return [
    ['Bankroll disponible', money(s.bankroll)],
    ['Mises prises sur la période', money(s.staked)],
    ['Retours réglés · mise incluse', money(s.returned)],
    ['Résultat net réglé', money(s.net)],
    ['Paris réglés', number(s.settled)],
    [
      'Réussite · hors remboursements',
      decided ? `${number((Number(s.wins) / decided) * 100)} %` : 'Pas encore de résultat'
    ],
    ['Mises en attente · période', money(s.engaged)],
    ['Retour potentiel · non acquis', s.potential == null ? 'Indisponible' : money(s.potential)]
  ];
}
export function dashboardEssentialFigures(s) {
  return dashboardFigures(s).filter(([label]) =>
    [
      'Bankroll disponible',
      'Résultat net réglé',
      'Mises en attente · période',
      'Réussite · hors remboursements'
    ].includes(label)
  );
}
export function dashboardKpis(summary) {
  const valid = (v) => v !== null && v !== undefined && Number.isFinite(Number(v)),
    moneyValue = (v) => (valid(v) ? `${Number(v) > 0 ? '+' : ''}${money(v)}` : 'Indisponible'),
    net = summary.net,
    denominator = summary.decided_staked,
    roi =
      valid(net) && valid(denominator) && Number(denominator) > 0
        ? (Number(net) / Number(denominator)) * 100
        : null;
  return [
    ['Capital actuel', valid(summary.bankroll) ? money(summary.bankroll) : 'Indisponible'],
    ['ROI', roi == null ? '-' : `${roi > 0 ? '+' : ''}${number(roi)} %`],
    ['Bénéfice net', moneyValue(net)]
  ];
}
export function dashboardCharts(data) {
  const curve = data.curve ?? [],
    bars = data.bars ?? [],
    s = data.summary,
    points = [{ day: data.openingDate?.slice(0, 10), balance: 0, delta: 0 }, ...curve],
    values = points.map((p) => Number(p.balance)),
    min = Math.min(0, ...values),
    max = Math.max(0, ...values),
    range = max - min || 1,
    x = (i) => 20 + (i / Math.max(1, points.length - 1)) * 600,
    y = (v) => 180 - ((v - min) / range) * 160,
    line = vizCurve(
      points.map((p, i) => [x(i), y(Number(p.balance))]),
      {
        baseline: 180,
        id: 'personal-net-fill',
        color: values.at(-1) < 0 ? 'var(--danger)' : 'var(--accent)'
      }
    ),
    limit = Math.max(1, ...bars.map((b) => Math.abs(Number(b.net))));
  const dates = (first, last) =>
    `<div class="chart-labels"><span>${date(first)}</span><span>${date(last)}</span></div>`;
  return `<section class="dashboard-charts" aria-label="Performance certifiée filtrée"><article class="card"><h3>Résultat net cumulé</h3><p>Tickets correspondant aux filtres, cumulés par date de règlement. Apports et paris en attente exclus.</p>${curve.length ? `<div class="chart-labels"><span>Maximum : ${money(max)}</span><span>Minimum : ${money(min)}</span></div><svg class="viz-plot" viewBox="0 0 640 200" preserveAspectRatio="none" role="img" aria-label="Résultat net cumulé : ${money(points.at(-1).balance)}"><title>Résultat net cumulé</title>${[20, 100, 180].map((y) => `<line x1="20" x2="620" y1="${y}" y2="${y}" class="viz-grid"/>`).join('')}<line x1="20" y1="${y(0)}" x2="620" y2="${y(0)}" class="viz-zero"/>${line}${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(Number(p.balance))}" r="10" class="viz-hit" data-viz-value="${date(p.day)} : ${money(p.balance)} · variation ${money(p.delta)}"/>`).join('')}</svg>${dates(points[0].day, points.at(-1).day)}<p class="chart-total">Résultat net : <strong>${money(points.at(-1).balance)}</strong></p><details><summary>Valeurs exactes par jour</summary><ul>${curve.map((p) => `<li>${date(p.day)} : ${money(p.balance)} · variation ${money(p.delta)}</li>`).join('')}</ul></details>` : '<p>Aucun résultat réglé pour ces filtres. La courbe apparaîtra après votre premier résultat certifié correspondant aux filtres.</p>'}</article><article class="card"><h3>Résultats de mes paris</h3><p>Résultat net par ${[7, 30].includes(data.days) ? 'semaine' : 'mois'} de règlement, pour les tickets filtrés. Les paris en attente sont exclus.</p>${
    bars.length
      ? `<div class="chart-labels"><span>Échelle : ± ${money(limit)}</span><span>Ligne centrale : 0 €</span></div><svg class="viz-plot" viewBox="0 0 640 200" preserveAspectRatio="none" role="img" aria-label="Résultats nets par période">${vizBarGradient('personal-bars')}<line x1="20" y1="100" x2="620" y2="100" class="viz-zero"/>${bars
          .map((b, i) => {
            const w = 600 / bars.length,
              h = (Math.abs(Number(b.net)) / limit) * 80;
            return vizBar({
              x: 20 + w * (i + 0.5),
              y: Number(b.net) >= 0 ? 100 - h : 100,
              width: Math.max(1, w - 4),
              height: h || 1,
              tone: Number(b.net) >= 0 ? 'gain' : 'loss',
              prefix: 'personal-bars',
              attrs: `data-viz-value="${date(b.period)} · mises ${money(b.staked)} · retours ${money(b.returned)} · net ${money(b.net)}"`
            });
          })
          .join(
            ''
          )}</svg>${dates(bars[0].period, bars.at(-1).period)}<details><summary>Montants exacts par période</summary><ul>${bars.map((b) => `<li>${date(b.period)} : mises ${money(b.staked)}, retours ${money(b.returned)}, net ${money(b.net)}</li>`).join('')}</ul></details>`
      : '<p>Aucun résultat réglé ne correspond à ces filtres.</p>'
  }</article><details class="card dashboard-distribution"><summary>Répartition des tickets filtrés</summary><ul class="status-distribution">${[
    ['won', 'Gagnés'],
    ['lost', 'Perdus'],
    ['pending', 'En attente'],
    ['void', 'Remboursés']
  ]
    .map(
      ([key, label]) =>
        `<li><span>${label} : <b>${s[key]}</b></span><meter min="0" max="${Math.max(1, Number(s.total))}" value="${s[key]}" aria-label="${label}">${s[key]}</meter></li>`
    )
    .join('')}</ul></details></section>`;
}
export function initPersonalDashboard({ api, root, getContext = () => ({}) }) {
  const $ = (s) => root.querySelector(s),
    filters = () => ({
      days: $('#history-period').value === 'all' ? null : Number($('#history-period').value),
      status: $('#history-status').value,
      search: $('#history-search').value.trim().slice(0, 100)
    }),
    cursorKey = (c) => (c ? [c.snapshot_at, c.placed_at, c.id].join('|') : 'first');
  let serial = 0,
    timer,
    active = null,
    busy = false,
    nextCursor = null,
    rows = new Map(),
    lastFilters = '';
  function figures(data) {
    const kpis = dashboardKpis(data.summary);
    $('#bankroll-stat').textContent = kpis[0][1];
    $('#personal-kpis').innerHTML = kpis
      .map(([label, value], index) =>
        kpiCard(label, value, {
          tone: index ? financialTone(value) : '',
          caption: index === 0 ? 'Solde disponible' : value === '-' ? '' : 'Période sélectionnée',
          help:
            label === 'ROI'
              ? '<button type="button" class="metric-help" data-metric-help="roi" aria-label="Comprendre ROI">?</button>'
              : '',
          detail:
            label === 'Bénéfice net'
              ? sparkline((data.curve ?? []).map((point) => point.balance))
              : ''
        })
      )
      .join('');
    const scope = $('#history-period').selectedOptions?.[0]?.textContent ?? 'Période sélectionnée';
    $('#personal-kpi-period').textContent =
      `ROI et bénéfice net : ${scope.toLowerCase()}, selon les filtres. Capital : solde disponible global actuel.`;
    const markup = (figures) => figures.map(([label, value]) => kpiCard(label, value)).join('');
    $('#personal-summary').innerHTML = markup(dashboardEssentialFigures(data.summary));
    $('#personal-secondary').innerHTML = markup(
      dashboardFigures(data.summary).filter(
        ([label]) =>
          !dashboardEssentialFigures(data.summary).some(([essential]) => essential === label)
      )
    );
    $('#personal-charts').innerHTML = dashboardCharts({ ...data, days: filters().days });
  }
  function pager(hasMore) {
    const box = $('#history-pagination'),
      previous = box.querySelector('[data-history-more]'),
      focused = previous === document.activeElement;
    if (hasMore) {
      if (!previous)
        box.innerHTML = `<button type="button" class="button secondary" data-history-more>${UI_COPY.more}</button>`;
      const button = box.querySelector('[data-history-more]');
      button.disabled = false;
      button.textContent = UI_COPY.more;
    } else {
      box.innerHTML = rows.size
        ? `<p tabindex="-1" data-history-end>${UI_COPY.historyEnd}</p>`
        : '';
      if (focused) box.querySelector('[data-history-end]')?.focus({ preventScroll: true });
    }
  }
  function load(options = {}) {
    const more = options.more === true,
      f = filters(),
      filterKey = JSON.stringify(f);
    if (more && (!nextCursor || busy)) return active?.promise ?? Promise.resolve();
    if (!more && !options.refresh && rows.size > 5 && lastFilters === filterKey)
      return Promise.resolve();
    const cursor = more ? nextCursor : null,
      key = filterKey + '|' + cursorKey(cursor);
    if (active?.key === key) return active.promise;
    const filterLabel = $('#ticket-filter-label');
    if (filterLabel) {
      const count = Number(f.days !== null) + Number(Boolean(f.search));
      filterLabel.textContent = count ? 'Filtres (' + count + ')' : 'Filtres';
    }
    const request = ++serial;
    busy = true;
    root.setAttribute('aria-busy', 'true');
    const button = $('#history-pagination').querySelector('[data-history-more]');
    if (button) {
      button.disabled = true;
      button.textContent = UI_COPY.loading;
    }
    if (!more) {
      $('#personal-kpis').innerHTML =
        '<div class="kpi-loading"><dt role="status">Chargement des indicateurs…</dt><dd aria-hidden="true"><span></span></dd></div>';
      $('#history-count').textContent = 'Chargement des tickets…';
    }
    const promise = Promise.resolve().then(async () => {
      try {
        if (request !== serial) return;
        const data = await api.personalHistory({ ...f, cursor });
        if (request !== serial) return;
        if (
          !Array.isArray(data.rows) ||
          data.rows.length > 5 ||
          !data.summary ||
          data.rows.some((row) => !row.id) ||
          (data.has_more &&
            (!data.next_cursor || cursorKey(data.next_cursor) === cursorKey(cursor)))
        )
          throw new Error('Réponse d’historique invalide. Réessayez le chargement.');
        const opened = more
            ? null
            : new Set(
                [...root.querySelectorAll('details[open][data-bet-detail]')].map(
                  (x) => x.dataset.betDetail
                )
              ),
          readingY = typeof window !== 'undefined' ? window.scrollY : 0;
        if (!more) {
          rows = new Map();
          $('#history-body').innerHTML = '';
        }
        const added = data.rows.filter((row) => !rows.has(row.id));
        for (const row of added) rows.set(row.id, row);
        $('#history-body').insertAdjacentHTML(
          'beforeend',
          added.map((row) => historyCard(dashboardBet(row), getContext())).join('')
        );
        if (opened) {
          root.querySelectorAll('[data-bet-detail]').forEach((el) => {
            if (opened.has(el.dataset.betDetail)) el.open = true;
          });
          figures(data);
        }
        nextCursor = data.has_more ? data.next_cursor : null;
        lastFilters = filterKey;
        pager(Boolean(nextCursor));
        $('#history-count').textContent =
          `${more ? `${added.length} pari${added.length > 1 ? 's' : ''} ajouté${added.length > 1 ? 's' : ''} · ` : ''}${rows.size} sur ${data.total} ${data.total === 1 ? 'ticket' : 'tickets'}`;
        $('#empty-history').hidden = rows.size > 0;
        $('#empty-history').innerHTML = emptyState(
          'history',
          Boolean(f.search || f.status !== 'all' || f.days !== null)
        );
        if (more && typeof window !== 'undefined')
          window.scrollTo({ top: readingY, behavior: 'instant' });
      } catch (error) {
        if (request !== serial) return;
        if (!more) {
          $('#personal-kpis').innerHTML =
            `<div class="kpi-message"><dt role="status">Indicateurs indisponibles.</dt><dd><button type="button" class="button secondary" data-history-retry>${UI_COPY.retry}</button></dd></div>`;
          $('#personal-summary').innerHTML = '';
          $('#personal-secondary').innerHTML = '';
          $('#personal-charts').innerHTML = '';
        }
        $('#history-count').textContent =
          `${error.message || 'Chargement impossible'}. ${more ? 'Les paris affichés sont conservés. Réessayez le même lot.' : 'Réessayez le chargement.'}`;
        if (more && button) {
          button.disabled = false;
          button.textContent = UI_COPY.retry;
        } else
          $('#history-pagination').innerHTML =
            `<button type="button" class="button secondary" data-history-retry>${UI_COPY.retry}</button>`;
      } finally {
        if (request === serial) {
          busy = false;
          active = null;
          root.setAttribute('aria-busy', 'false');
        }
      }
    });
    active = { key, promise };
    return promise;
  }
  mountBankrollExport(root.querySelector('#bankroll-export'), { api });
  $('#personal-filters').addEventListener('input', () => {
    serial++;
    active = null;
    nextCursor = null;
    clearTimeout(timer);
    timer = setTimeout(() => load({ refresh: true }), 250);
  });
  $('#personal-filters').addEventListener('change', (event) => {
    if (event.target.tagName !== 'SELECT') return;
    serial++;
    active = null;
    nextCursor = null;
    clearTimeout(timer);
    load({ refresh: true });
  });
  $('#refresh-history')?.addEventListener('click', () => load({ refresh: true }));
  $('#reset-history').addEventListener('click', () => {
    clearTimeout(timer);
    $('#history-period').value = 'all';
    $('#history-status').value = 'all';
    $('#history-search').value = '';
    load({ refresh: true });
  });
  root.addEventListener('click', (event) => {
    const share = event.target.closest('[data-share-ticket]');
    if (share) {
      const row = rows.get(share.dataset.shareTicket);
      if (row)
        import('../ticket/ticket-share.js?v=bet409')
          .then(({ openTicketShare }) => openTicketShare(dashboardBet(row)))
          .catch(() => {
            $('#history-count').textContent = 'Impossible de préparer le partage. Réessayez.';
          });
      return;
    }
    const button = event.target.closest('[data-history-more],[data-history-retry]');
    if (!button || busy) return;
    load(button.hasAttribute('data-history-more') ? { more: true } : { refresh: true });
  });
  return {
    load,
    clear() {
      serial++;
      clearTimeout(timer);
      active = null;
      busy = false;
      nextCursor = null;
      rows = new Map();
      lastFilters = '';
      $('#personal-kpis').innerHTML =
        '<div class="kpi-message"><dt>Capital et performance</dt><dd>Connectez-vous pour consulter votre capital et vos résultats.</dd></div>';
      $('#personal-kpi-period').textContent = '';
      for (const id of [
        '#personal-summary',
        '#personal-secondary',
        '#personal-charts',
        '#history-body',
        '#history-pagination'
      ])
        $(id).innerHTML = '';
      $('#history-count').textContent = 'Connectez-vous pour consulter vos paris certifiés.';
      root.setAttribute('aria-busy', 'false');
    }
  };
}
