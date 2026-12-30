import { addQuoteMetadata } from './fixture-files.mjs';
// Conserve les modules accessibles au navigateur, y compris imports différés et service worker.
import { mkdir, copyFile, cp, rm, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { seoPages } from './seo/pages.mjs';
import { editorialHeader, link, list, renderPage, writePages } from './seo/render.mjs';
import { readForecasts } from './seo/snapshots.mjs';
import { prerenderModelOverview, prerenderSeo } from './prerender-seo.mjs';
import { renderPublicPredictionResults } from './prerender-prediction-results.mjs';
import { buildMatchPreview } from '../src/matches/match-preview.js';
import {
  eligibleForPublication,
  readPredictionJournal,
  verifyPublishedPick
} from './prediction-audit.mjs';
import { validateFixtureIndex } from './fixture-files.mjs';
import { prematchProjection } from '../src/matches/match-insights.js';
const root = new URL('../', import.meta.url);
// Les lignes continuées peuvent contenir une chaîne dont les espaces sont significatifs.
export function compactStyles(css) {
  return /\\[\r\n]/.test(css) ? css : css.replace(/^[ \t]+/gm, '');
}
export async function preparePages(out = new URL('../_site/', import.meta.url)) {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const pending = [
      new URL('app.js', root),
      new URL('notification-sw.js', root),
      new URL('src/matches/serie-a-kits.js', root),
      new URL('src/core/editorial-theme.js', root),
      new URL('src/core/editorial-ads.js', root),
      new URL('src/core/audience-measurement.js', root)
    ],
    seen = new Set();
  while (pending.length) {
    const file = pending.pop();
    file.search = '';
    if (seen.has(file.href)) continue;
    if (!file.href.startsWith(root.href)) throw new Error('Module hors du site');
    seen.add(file.href);
    const source = await readFile(file, 'utf8'),
      relative = file.pathname.slice(root.pathname.length);
    await mkdir(new URL('./', new URL(relative, out)), { recursive: true });
    await copyFile(file, new URL(relative, out));
    for (const [, ref] of source.matchAll(/['"]((?:\.\.?\/)[^'"\s]+\.js(?:\?[^'"\s]*)?)['"]/g))
      pending.push(new URL(ref, file));
  }
  const modulePaths = JSON.parse(await readFile(new URL('config/module-paths.json', root), 'utf8'));
  const aliases = [];
  for (const [legacy, target] of Object.entries(modulePaths)) {
    if (!seen.has(new URL(target, root).href)) continue;
    await writeFile(new URL(legacy, out), `export * from './${target}';\n`);
    aliases.push(legacy);
  }
  for (const name of [
    'index.html',
    'theme-bootstrap.js',
    'styles.css',
    'style.css',
    '.nojekyll',
    'manifest.webmanifest',
    'robots.txt',
    'ads.txt',
    'google9d3b820d95b3f0f8.html'
  ])
    await copyFile(new URL(name, root), new URL(name, out));
  await copyFile(new URL('src/core/horizontal-ad.js', root), new URL('horizontal-ad.js', out));
  for (const name of [
    'data',
    'styles',
    'stadiums',
    'portraits',
    'icons',
    'fonts',
    'bilan-des-pronostics',
    'lexique-des-paris'
  ])
    await cp(new URL(name, root), new URL(name, out), { recursive: true });
  for (const name of [
    'styles.css',
    'style.css',
    'styles/components.css',
    'styles/design-system.css'
  ]) {
    const file = new URL(name, out);
    await writeFile(file, compactStyles(await readFile(file, 'utf8')));
  }
  for (const name of ['bilan-des-pronostics', 'lexique-des-paris']) {
    const file = new URL(name + '/index.html', out);
    const template = await readFile(file, 'utf8');
    await writeFile(file, template.replace('<!-- editorial-header -->', editorialHeader));
  }
  const publicBilan = new URL('bilan-des-pronostics/index.html', out);
  const predictionHistory = JSON.parse(
    await readFile(new URL('data/predictions-history.json', out), 'utf8')
  );
  const bilanTemplate = await readFile(publicBilan, 'utf8');
  await writeFile(
    publicBilan,
    bilanTemplate.replace(/<!-- prediction-results -->[\s\S]*?<!-- \/prediction-results -->/, () =>
      renderPublicPredictionResults(predictionHistory)
    )
  );
  await mkdir(new URL('vendor/', out), { recursive: true });
  for (const name of ['LICENSES.json', 'SHA256.json'])
    await copyFile(new URL('vendor/' + name, root), new URL('vendor/' + name, out));
  const fixtureSource = await readFile(new URL('data/fixtures.json', root), 'utf8'),
    fixtures = JSON.parse(fixtureSource);
  validateFixtureIndex(fixtures);
  const archive = JSON.parse(
    await readFile(new URL('data/predictions-history.json', root), 'utf8')
  );
  if (!Array.isArray(archive)) throw new Error('Archive des pronostics invalide');
  const auditDir = fileURLToPath(new URL('prediction-audit/', root));
  for (const match of fixtures.matches) {
    const journal = await readPredictionJournal(match.id, auditDir);
    verifyPublishedPick(match, journal);
    if (journal && !eligibleForPublication(journal, Date.now())) {
      delete match.predictionHash;
      match.suggestedPick = null;
      match.preview = buildMatchPreview(match);
    }
  }
  // Les fichiers journaliers restent disponibles pour les anciens clients.
  const offersDir = new URL('data/match-offers/v1/', out);
  await mkdir(offersDir, { recursive: true });
  const matchesById = new Map(fixtures.matches.map((match) => [match.id, match]));
  const offerFiles = await readdir(new URL('data/offers/', root));
  for (const file of offerFiles) {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file))
      throw new Error(`Fichier d’offres inattendu : ${file}`);
    const daily = JSON.parse(await readFile(new URL(`data/offers/${file}`, root), 'utf8'));
    if (
      daily.generatedAt !== fixtures.generatedAt ||
      !daily.matches ||
      typeof daily.matches !== 'object' ||
      Array.isArray(daily.matches)
    )
      throw new Error(`Version ou structure des offres incohérente : ${file}`);
    for (const [id, offers] of Object.entries(daily.matches)) {
      const match = matchesById.get(id);
      if (!match || `${match.date}.json` !== file || !Array.isArray(offers) || !offers.length)
        throw new Error(`Offres incohérentes : ${file} / ${id}`);
      addQuoteMetadata(match, offers);
      const payload = JSON.stringify(offers);
      match.offerVersion = createHash('sha256').update(payload).digest('hex');
      await writeFile(new URL(`${id}-${match.offerVersion}.json`, offersDir), payload);
    }
  }
  for (const match of fixtures.matches) {
    if (match.bookmakerCount > 0 && !match.offerVersion && !match.bookmakerOffers?.length)
      throw new Error(`Offres manquantes : ${match.id}`);
  }
  for (const match of fixtures.matches) {
    if (match.prematchGoals) continue;
    const saved = prematchProjection(match, null, null, fixtures.generatedAt);
    if (saved) match.prematchGoals = saved;
  }
  const fixtureVersion = createHash('sha256').update(JSON.stringify(fixtures)).digest('hex');
  await writeFile(
    new URL('data/fixtures.json', out),
    JSON.stringify({
      ...fixtures,
      matchOffersSchema: 1,
      fixtureVersion
    })
  );
  const preview = fixtures.matches.map(
    ({ id, date, kickoff, time, league, home, away, completed, voided, homeScore, awayScore }) => ({
      id,
      date,
      kickoff,
      time,
      league,
      home,
      away,
      completed,
      voided,
      homeScore,
      awayScore
    })
  );
  const indexSource = await readFile(new URL('index.html', root), 'utf8');
  // Réutilise le texte de la fenêtre Confidentialité pour l’URL demandée par AdSense.
  const privacyDialog = indexSource.match(
    /<dialog id="privacy-dialog"[^>]*>([\s\S]*?)<\/dialog>/
  )?.[1];
  const privacyContent = privacyDialog?.match(
    /<div class="page-content">([\s\S]*)<\/div>\s*$/
  )?.[1];
  // La page autonome commence directement sous son h1.
  const privacySections = privacyContent
    ?.replace(
      /<div id="ad-choice">.*?<\/div>/,
      '<a href="../">Gérer mes choix sur l’accueil, rubrique Cookies et stockage</a>'
    )
    .replace(/<(\/?)h3\b/g, '<$1h2');
  if (!privacySections) throw new Error('Texte de la politique de confidentialité introuvable');
  const privacyDirectory = new URL('confidentialite/', out);
  await mkdir(privacyDirectory, { recursive: true });
  await writeFile(
    new URL('index.html', privacyDirectory),
    renderPage({
      path: '/confidentialite/',
      title: 'Politique de confidentialité',
      description:
        'Découvrez quelles données PronoSafe utilise, comment elles sont conservées et comment exercer vos droits.',
      body: privacySections,
      index: false
    })
  );
  const pages = seoPages(fixtures, await readForecasts(), predictionHistory);
  // Les fenêtres de l’application et les pages publiques partagent les mêmes textes.
  for (const [id, path, title, description] of [
    [
      'about',
      'a-propos',
      'À propos de PronoSafe',
      'Découvrez le projet, les données sportives utilisées et les limites de la simulation.'
    ],
    [
      'contact',
      'contact',
      'Assistance et corrections',
      'Comment documenter une erreur de score ou de calcul et gérer les informations de son compte.'
    ],
    [
      'legal',
      'mentions-legales',
      'Mentions légales',
      'Édition, hébergement, financement publicitaire et droits sur les contenus de PronoSafe.'
    ],
    [
      'responsible',
      'prevention',
      'Prévenir les risques liés aux paris',
      'Repérez les signes de perte de contrôle et trouvez les services d’aide accessibles en France.'
    ]
  ]) {
    const body = indexSource
      .split('<dialog id="' + id + '-dialog"')[1]
      ?.split('</dialog>')[0]
      .split('<div class="page-content">')[1]
      ?.replace(/<\/div>\s*$/, '')
      .replace(/<(\/?)h3\b/g, '<$1h2');
    if (!body) throw new Error('Fenêtre absente ' + id);
    pages.push({ path: '/' + path + '/', title, description, body });
  }
  pages.push({
    path: '/politique-editoriale/',
    title: 'Politique éditoriale de PronoSafe',
    description:
      'Comment lire, vérifier et signaler les analyses statistiques publiées sur PronoSafe.',
    body: `
    <section><h2>Qui produit les chiffres ?</h2><p>L’éditeur de PronoSafe définit les règles du modèle. Les fiches de match et les études sont générées automatiquement à partir des données disponibles. Les scores proviennent du suivi sportif et les probabilités sont des estimations calculées par PronoSafe. Les études peuvent inclure plusieurs versions du modèle.</p><p><a href="/a-propos/">Sources par type de donnée</a> · <a href="/methodologie/">Méthode de calcul</a></p></section>
    <section><h2>Avant et après le match</h2><p>Une prévision datée permet de retrouver ce que le modèle estimait avant le coup d’envoi. Quand un score est corrigé, le bilan peut changer. Pour vérifier un cas, comparez la date de capture, le marché, le score et le statut dans le <a href="/data/predictions-history.json">registre public</a>. Les <a href="/etudes/">études</a> incluent les échecs et précisent les exclusions.</p><p><a href="/contact/">Documenter une erreur</a></p></section>
    <section><h2>Publicité et indépendance</h2><p>Les annonces éventuelles ne participent ni au calcul des probabilités ni au choix des sélections. Une cote réelle sert de référence pour une simulation fictive. PronoSafe ne prend aucune mise et ne verse aucun gain.</p><p><a href="/confidentialite/#stockage">Cookies et stockage</a> · <a href="/prevention/">Prévention des risques</a></p></section>`
  });
  await writePages(out, pages);
  const analyses = pages
    .filter((page) => page.index && page.parent?.[0] === '/analyses/')
    .sort((a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt))
    .slice(0, 4)
    .map((page) => link(page.path, page.title));
  const index = prerenderSeo(indexSource, fixtures)
    .replace('<!-- home-analysis-links -->', () =>
      analyses.length
        ? `<nav aria-label="Analyses publiées">${list(analyses)}${link('/analyses/', 'Toutes les analyses')}</nav>`
        : ''
    )
    .replace('<!-- home-history-preview -->', prerenderModelOverview(predictionHistory));
  await writeFile(
    new URL('index.html', out),
    index.replace(
      '</body>',
      () =>
        `<script type="application/json" data-generated="${new Date(fixtures.generatedAt).toISOString()}" data-version="${fixtureVersion}" id="calendar-preview">${JSON.stringify(preview).replaceAll('<', '\\u003c')}</script>\n</body>`
    )
  );
  await (
    await import('node:fs/promises')
  ).writeFile(
    new URL('offline-assets.json', out),
    JSON.stringify([
      'index.html',
      'theme-bootstrap.js',
      'styles.css',
      'style.css',
      'styles/components.css',
      'styles/audience-consent.css',
      'styles/design-system.css',
      'manifest.webmanifest?v=blue477',
      'icons/favicon.svg?v=blue477',
      'icons/icon-192x192.png?v=blue477',
      'icons/icon-512x512.png?v=blue477',
      'icons/icon-maskable.png?v=blue477',
      'icons/apple-touch-icon.png?v=blue477',
      'icons/app-192.png',
      'icons/app-512.png',
      'fonts/plus-jakarta-sans-latin-wght-normal.woff2',
      'fonts/inter-latin-wght-normal.woff2',
      ...[...seen]
        .map((url) => new URL(url).pathname.slice(root.pathname.length))
        .filter((name) => name !== 'vendor/supabase-js-2.81.1.js'),
      ...aliases
    ])
  );
  return [...seen].map((url) => new URL(url).pathname.slice(root.pathname.length));
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const files = await preparePages();
  console.log(`Site public préparé : ${files.length} modules dans _site/`);
}
