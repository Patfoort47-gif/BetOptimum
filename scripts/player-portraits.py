"""Recherche hors site et import manuel des portraits vérifiés."""
import datetime
import html
import json
import os
from urllib.error import HTTPError
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / 'src/matches/player-catalog.js'
HEADER = '// prettier-ignore\nexport const portraits = '
catalog = json.loads(CATALOG.read_text().removeprefix(HEADER).rstrip(';\n')) if CATALOG.exists() else {}


def request(url):
    time.sleep(1)
    req = Request(url, headers={'User-Agent': 'PronoSafe/1.0 (https://pronosafe.fr)'})
    with urlopen(req, timeout=25) as response:
        return response.read(8_000_000)


def candidate(player, info):
    def field(key):
        value = info['extmetadata'].get(key, {}).get('value', '')
        return ' '.join(html.unescape(re.sub('<[^>]+>', '', value)).split())

    return dict(id=player['id'], name=player['displayName'],
                source=info['descriptionurl'].split('?')[0], artist=field('Artist'),
                license=field('LicenseShortName'), licenseUrl=field('LicenseUrl'),
                thumb=info['thumburl'].split('?')[0].replace('https://thumb.wikimedia.org/',
                                                            'https://upload.wikimedia.org/'))


def notice(message):
    if os.getenv('GITHUB_ACTIONS'):
        print(f'::notice::{message}')
    else:
        print(message)


def fetch_json(url):
    for attempt in range(3):
        try:
            return json.loads(request(url))
        except HTTPError as error:
            notice(f'{urlsplit(url).hostname} HTTP {error.code}')
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
            time.sleep(max(5, min(90, int(error.headers.get('Retry-After', '15')))))
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(5)


def search(team, league):
    url = f'https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/teams/{team}/roster'
    # Même client HTTP que le reste des collectes ESPN du dépôt.
    try:
        if os.getenv('GITHUB_ACTIONS'):
            code = '''const res = await fetch(process.argv[1], {signal: AbortSignal.timeout(20000)});
if (!res.ok) throw Error(String(res.status));
console.log(JSON.stringify(await res.json()));'''
            roster = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code, url]))
        else:
            roster = fetch_json(url)
        if not roster.get('athletes'):
            raise ValueError('Effectif vide')
    except (ValueError, OSError, subprocess.CalledProcessError):
        notice('Effectif ESPN indisponible, reprise des identifiants déjà rencontrés')
        saved = json.loads((ROOT / 'config/portrait-roster.json').read_text())
        remaining = [dict(id=k, displayName=v) for k, v in saved.items() if k not in catalog]
        start = (datetime.date.today().toordinal() * 20) % max(1, len(remaining))
        roster = {'athletes': (remaining[start:] + remaining[:start])[:20]}
    pending = []
    failures = 0
    results = []
    for player in roster['athletes'][:45]:
        if player['id'] in catalog:
            continue
        name = player['displayName']
        query = f'"{name}"' + (' football' if ' ' not in name else '')
        params = dict(action='query', format='json', generator='search',
                      gsrsearch=query + ' filetype:bitmap', gsrnamespace=6, gsrlimit=5,
                      prop='imageinfo', iiprop='url|extmetadata|size', iiurlwidth=250,
                      iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|ImageDescription')
        try:
            if failures >= 3:
                raise RuntimeError('pause')
            data = fetch_json('https://commons.wikimedia.org/w/api.php?' + urlencode(params))
            if 'error' in data:
                notice('Wikimedia ' + data['error'].get('code', 'error'))
                raise RuntimeError('API')
            failures = 0
        except (OSError, ValueError, RuntimeError):
            failures += 1
            pending.append(dict(id=player['id'], name=name,
                                search='https://commons.wikimedia.org/wiki/Special:MediaSearch?' +
                                urlencode(dict(type='image', search=query))))
            continue
        for page in data.get('query', {}).get('pages', {}).values():
            for info in page.get('imageinfo', []):
                if 'thumburl' in info:
                    results.append(candidate(player, info))
    notice(f'{league} / {team} : {len(results)} photos candidates, {len(pending)} recherches à reprendre')
    if pending:
        Path('pending.json').write_text(json.dumps(pending, ensure_ascii=False, indent=2))
    Path('candidates.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))


def publish(record, raw):
    record = record.copy()
    key = record.pop('id')
    record.pop('thumb')
    x, y, side = record.pop('crop')
    if not re.fullmatch('[1-9][0-9]{0,14}', key) or not record['artist']:
        raise ValueError(key)
    if not record['source'].startswith('https://commons.wikimedia.org/wiki/File:'):
        raise ValueError(record['source'])
    if record['license'] != 'Public domain':
        if not re.fullmatch(r'CC0|CC BY(-SA)? [1-4]\.0( br)?|CC BY(-SA)? 2\.5', record['license']):
            raise ValueError(record['license'])
        if urlsplit(record['licenseUrl']).hostname != 'creativecommons.org':
            raise ValueError(record['licenseUrl'])
        record['licenseUrl'] = record['licenseUrl'].replace('http://', 'https://')
    else:
        record['licenseUrl'] = ''
    if not all(type(v) is int and 0 <= v <= 2000 for v in (x, y, side)) or side < 45:
        raise ValueError(key)
    fmt = 'jpeg' if raw.startswith(b'\xff\xd8') else 'png'
    photo = subprocess.run(['convert', fmt + ':-', '-crop', f'{side}x{side}+{x}+{y}',
                            '+repage', '-resize', '96x96', '-strip', '-quality', '87', 'webp:-'],
                           input=raw, stdout=subprocess.PIPE, check=True).stdout
    (ROOT / 'portraits' / (key + '.webp')).write_bytes(photo)
    catalog[key] = record
    CATALOG.write_text(HEADER + json.dumps(catalog, ensure_ascii=False, sort_keys=True, indent=2) + ';\n')


if __name__ == '__main__':
    if sys.argv[1] == 'import':
        for row in json.loads(Path(sys.argv[2]).read_text()):
            if not row['thumb'].startswith('https://upload.wikimedia.org/wikipedia/commons/'):
                raise ValueError(row['thumb'])
            publish(row, request(row['thumb']))
    elif sys.argv[1] == 'search':
        search(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == 'rotate':
        standings = json.loads((ROOT / 'data/fixtures.json').read_text())['standings']
        leagues = {'Ligue 1': 'fra.1', 'Premier League': 'eng.1', 'La Liga': 'esp.1',
                   'Serie A': 'ita.1', 'Bundesliga': 'ger.1', 'Ligue 2': 'fra.2'}
        teams = [(row['id'], slug) for league, slug in leagues.items()
                 for group in standings.get(league, {}).get('groups', []) for row in group['rows']]
        search(*sorted(set(teams))[datetime.date.today().toordinal() % len(set(teams))])
