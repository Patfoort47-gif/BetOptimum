import { mkdir, writeFile } from 'node:fs/promises';
import { escapeHtml as e } from '../../src/core/html.js';

export const origin = 'https://pronosafe.fr';
const notFoundPath = '/404.html';
const socialImage = origin + '/icons/pronosafe-social.png';
const socialImageAlt = 'Tableau de bord PronoSafe : analyses football et paris virtuels';
export const link = (path, label) => `<a href="${e(path)}">${e(label)}</a>`;
export const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
export const section = (title, body) => `<section><h2>${e(title)}</h2>${body}</section>`;
export const paragraph = (value) => `<p>${e(value)}</p>`;
export const table = (headers, rows, label) =>
  `<div class="seo-table" role="region" aria-label="${e(label)}" tabindex="0"><table><thead><tr>${headers.map((value) => `<th scope="col">${e(value)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((value, i) => (i ? `<td>${value}</td>` : `<th scope="row">${value}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;

const schema = (values) =>
  `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    ...values
  }).replaceAll('<', '\\u003c')}</script>`;

export const editorialHeader = `<header class="seo-bar">
<a href="/"><img src="/icons/favicon.svg?v=blue477" width="32" height="32" alt="">PronoSafe</a>
<fieldset aria-label="Apparence"><label><input type="radio" name="theme" value="light" data-theme-choice>Clair</label><label><input type="radio" name="theme" value="dark" data-theme-choice>Sombre</label></fieldset>
</header>`;

export function renderPage({
  path,
  title,
  heading = title,
  description,
  body,
  parent,
  index = true,
  data,
  measurementPage
}) {
  const fullTitle = e(`${title} | PronoSafe`),
    desc = e(description),
    canonical = e(origin + path);
  const isNotFound = path === notFoundPath;
  const trail = [['/', 'Accueil'], ...(parent ? [parent] : []), [path, title]];
  const viewEvent =
    measurementPage ??
    (data?.['@type'] === 'SportsTeam'
      ? 'view_team'
      : parent?.[0] === '/competitions/'
        ? 'view_competition'
        : '');
  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([href, name], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: origin + href
    }))
  };
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090D16">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' https://www.googletagmanager.com; style-src 'self'; font-src 'self'; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com; img-src 'self' https://*.google-analytics.com https://*.analytics.google.com; base-uri 'none'; form-action 'none'">
<title>${fullTitle}</title>
<meta name="description" content="${desc}">
${isNotFound ? '' : `<link rel="canonical" href="${canonical}">`}
${index ? '' : path === '/confidentialite/' ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="noindex,follow">'}
<meta property="og:type" content="${data?.['@type'] === 'Article' ? 'article' : 'website'}">
<meta property="og:site_name" content="PronoSafe">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${desc}">
${isNotFound ? '' : `<meta property="og:url" content="${canonical}">`}
<meta property="og:image" content="${socialImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${socialImageAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${fullTitle}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${socialImage}">
<meta name="twitter:image:alt" content="${socialImageAlt}">
<link rel="icon" type="image/svg+xml" href="/icons/favicon.svg?v=blue477">
<script src="/theme-bootstrap.js"></script>
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/styles/seo.css">
<link rel="stylesheet" href="/styles/audience-consent.css">
${isNotFound ? '' : schema(breadcrumbs)}
${data ? schema(data) : ''}
</head>
<body>
<a class="skip-link" href="#contenu">Aller au contenu</a>
${editorialHeader}
<main id="contenu" tabindex="-1" class="seo-page"${viewEvent ? ` data-measurement-page="${viewEvent}"` : ''}>
<nav aria-label="Fil d’Ariane">${trail
    .slice(0, -1)
    .map(([href, name]) => link(href, name))
    .join(' · ')}</nav>
<article class="card seo-content">
<h1>${e(heading)}</h1>
<p>${desc}</p>
${body}
</article>
<nav class="seo-return" aria-label="Retour à l’application"><a href="/">Calendrier des matchs</a><a href="/#classements">Classements</a><a href="/#bilan-pronos">Résultats du modèle</a></nav>
<footer>
<nav aria-label="Explorer PronoSafe">${[
    ['/pronostics-foot/', 'Pronostics'],
    ['/analyses/', 'Analyses'],
    ['/competitions/', 'Compétitions'],
    ['/equipes/', 'Équipes'],
    ['/conseils/', 'Conseils'],
    ['/performances/', 'Performances'],
    ['/methodologie/', 'Méthodologie'],
    ['/bilan-des-pronostics/', 'Bilan du modèle'],
    ['/lexique-des-paris/', 'Lexique'],
    ['/faq/', 'FAQ']
  ]
    .filter(([href]) => href !== path)
    .map(([href, label]) => link(href, label))
    .join('')}</nav>
<nav aria-label="Informations et prévention">${[
    ['/etudes/', 'Études'],
    ['/politique-editoriale/', 'Politique éditoriale'],
    ['/a-propos/', 'Sources'],
    ['/contact/', 'Assistance'],
    ['/mentions-legales/', 'Mentions légales'],
    ['/prevention/', 'Prévention']
  ]
    .filter(([href]) => href !== path)
    .map(([href, title]) => link(href, title))
    .join('')}</nav>
<p>Paris virtuels · 18+ · Aucune garantie de gain. ${link('/confidentialite/', 'Confidentialité')}</p>
<button type="button" class="button secondary" data-audience-preferences hidden>Préférences de mesure d’audience</button>
</footer>
</main>
<script type="module" src="/src/core/editorial-theme.js"></script>
<script type="module" src="/src/core/audience-measurement.js"></script>
</body>
</html>`;
}

export async function writePages(out, pages) {
  for (const page of pages) {
    const file = new URL(
      page.path === notFoundPath ? '404.html' : page.path.slice(1) + 'index.html',
      out
    );
    await mkdir(new URL('./', file), { recursive: true });
    await writeFile(file, renderPage(page));
  }
  const paths = [
    '/',
    '/bilan-des-pronostics/',
    '/lexique-des-paris/',
    ...pages.filter((page) => page.index !== false).map((page) => page.path)
  ];
  await writeFile(
    new URL('sitemap.xml', out),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      paths.map((path) => `  <url><loc>${e(origin + path)}</loc></url>`).join('\n') +
      '\n</urlset>\n'
  );
}
