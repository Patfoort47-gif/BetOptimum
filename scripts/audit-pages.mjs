import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const host = 'https://pronosafe.fr';
const text = (s) =>
  s
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const attr = (s, k) => s?.match(new RegExp('\\s' + k + '="([^"]*)"', 'i'))?.[1] || '';
export function audit(root) {
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const errors = [],
    links = new Map(),
    pages = [],
    seen = new Map(),
    similar = [],
    grams = [];
  const sitemap = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  if (!read('robots.txt').includes('Sitemap: ' + host + '/sitemap.xml')) errors.push('robots');
  for (const file of readdirSync(root, { recursive: true }).sort()) {
    if (!file.endsWith('.html') || /^google\w+\.html$/.test(file)) continue;
    const path = '/' + file.replace(/index\.html$/, ''),
      html = read(file),
      url = host + path;
    const tags = [...html.matchAll(/<(?:meta|link)\s[^>]+>/gi)].map((m) => m[0]);
    const meta = (k) =>
      attr(
        tags.find((t) => attr(t, 'name') === k || attr(t, 'property') === k),
        'content'
      );
    const canonical = attr(
      tags.find((t) => attr(t, 'rel') === 'canonical'),
      'href'
    );
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1],
      desc = meta('description'),
      h = [...html.matchAll(/<h([1-6])\b[^>]*>(.*?)<\/h\1>/gs)];
    const heads = h.filter((m) => m[1] === '1'),
      noindex = meta('robots').includes('noindex');
    const check = (v, k) => {
      if (!v) errors.push([path, k]);
    };
    check(heads.length === 1, 'h1');
    check(!h.some((m, i) => +m[1] > 1 + Number(h[i - 1]?.[1] || 0)), 'hiérarchie');
    check(noindex ? !sitemap.includes(url) : sitemap.includes(url), 'sitemap');
    if (path != '/404.html') {
      check(canonical === url, 'canonical');
      check(meta('og:url') === url, 'og:url');
    }
    for (const k of ['og:title', 'og:description', 'og:image', 'og:type']) check(meta(k), k);
    const schema = [];
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const data = JSON.parse(m[1]);
        check(data['@context'] && (data['@type'] || data['@graph']), 'schema');
        schema.push(data['@type'] || 'graph');
      } catch {
        check(false, 'JSON-LD');
      }
    }
    const body = text(html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1] || html);
    for (const [k, v] of Object.entries({
      title,
      desc,
      body: createHash('sha256').update(body).digest('hex')
    })) {
      check(v, k);
      check(!seen.has(k + v), 'doublon ' + k + ' ' + (seen.get(k + v) || ''));
      seen.set(k + v, path);
    }
    const words = body.toLowerCase().split(' '),
      g = new Set(words.slice(4).map((_, i) => words.slice(i, i + 5).join(' ')));
    for (const [other, b] of grams) {
      if (Math.min(g.size, b.size) < 0.8 * Math.max(g.size, b.size)) continue;
      let common = 0;
      for (const key of g) if (b.has(key)) common++;
      const score = common / (g.size + b.size - common);
      if (score >= 0.8) similar.push([other, path, score]);
    }
    grams.push([path, g]);
    const out = new Set();
    for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
      const u = new URL(href, url);
      if (u.origin !== host) continue;
      if (u.pathname.endsWith('/') || u.pathname.endsWith('.html')) out.add(u.pathname);
      else check(existsSync(join(root, u.pathname)), href);
    }
    links.set(path, out);
    pages.push({
      path,
      title,
      desc,
      h1: text(heads[0]?.[2] || ''),
      h2: h.filter((m) => m[1] === '2').length,
      h3: h.filter((m) => m[1] === '3').length,
      canonical,
      noindex,
      schema,
      words: words.length,
      out: out.size
    });
  }
  const reachable = new Set(['/']);
  for (const path of reachable) for (const dest of links.get(path) || []) reachable.add(dest);
  for (const [path, out] of links)
    for (const dest of out) if (!links.has(dest)) errors.push([path, dest]);
  for (const page of pages)
    page.incoming = [...links].filter(([p, set]) => p !== page.path && set.has(page.path)).length;
  for (const loc of sitemap) if (!links.has(loc.slice(host.length))) errors.push(['sitemap', loc]);
  return {
    errors,
    similar,
    unreachable: pages.filter((p) => !reachable.has(p.path)).map((p) => p.path),
    pages
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(audit(process.argv[2] || '_site'), null, 2));
