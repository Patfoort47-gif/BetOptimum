"""Diagnostic V1 gratuite. Aucune publication, aucune clé privée."""
import hashlib
import io
import json
import re
import sys
import time
import unicodedata
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPRedirectHandler, Request

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SEARCH = 'https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?'
CUTOUT = re.compile(r'https://(?:www|r2)\.thesportsdb\.com/images/media/player/cutout/[a-zA-Z0-9_-]+\.(?:png|webp)')
LEAGUES = ('fra.1', 'eng.1', 'esp.1', 'ita.1', 'ger.1')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download(url, limit):
    req = Request(url, headers={'User-Agent': 'PronoSafe/1.0 (https://pronosafe.fr)'})
    with build_opener(NoRedirect).open(req, timeout=15) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('réponse trop volumineuse')
    return data


def normalize(name):
    value = unicodedata.normalize('NFKD', name or '').casefold()
    return ''.join(c for c in value if c.isalnum())


# Alias de clubs explicites, sans rapprochement approximatif entre noms de joueurs.
ALIASES = {
    'brightonhovealbion': {'brighton', 'brightonandhovealbion'},
    'ajauxerre': {'auxerre'},
    'deportivo': {'deportivolacoruna', 'deportivodelacoruna'},
    'athleticclub': {'athleticbilbao'},
    'lehavreac': {'lehavre'},
    'parissaintgermain': {'psg'},
    'internazionale': {'intermilan'},
}


def select(payload, name, club):
    if not isinstance(payload, dict) or 'player' not in payload:
        raise ValueError('format de réponse inattendu')
    matches = [p for p in payload['player'] or []
               if p.get('strSport') in ('Soccer', 'Football')
               and normalize(p.get('strPlayer')) == normalize(name)
               and normalize(p.get('strTeam')) in {normalize(club), *ALIASES.get(normalize(club), ())}]
    if len(matches) != 1:
        return None
    return matches[0]


def decode(data):
    with Image.open(io.BytesIO(data), formats=['PNG', 'WEBP']) as source:
        if source.is_animated or source.width * source.height > 12000000:
            raise ValueError('format incompatible')
        image = source.convert('RGBA')
    alpha = image.getchannel('A')
    box = alpha.point(lambda a: 255 if a > 32 else 0).getbbox()
    if not box or sum(alpha.histogram()[:16]) < image.width * image.height * .08:
        raise ValueError('transparence insuffisante ou image vide')
    subject = image.crop(box)
    if min(subject.size) < 120:
        raise ValueError('sujet trop petit')
    scale = min(492 / subject.height, 512 / subject.width)
    size = tuple(round(v * scale) for v in subject.size)
    output = Image.new('RGBA', (512, 512))
    output.paste(subject.resize(size, Image.Resampling.LANCZOS), ((512 - size[0]) // 2, 512 - size[1]))
    return output


def missing():
    def catalog(filename):
        text = (ROOT / 'src/matches' / filename).read_text()
        return json.loads(text.split(' = ', 1)[1].rstrip(';\n'))
    known = set(catalog('player-catalog.js')) | set(catalog('api-player-photos.js'))
    known.update(catalog('thesportsdb-photos.js'))
    clubs = json.loads((ROOT / 'config/portrait-roster.json').read_text())
    groups = {league: [] for league in LEAGUES}
    for team in clubs.values():
        for key, name in team['players'].items():
            if key not in known and team['league'] in groups:
                groups[team['league']].append((key, name, team['club']))
    for group in groups.values():
        group.sort(key=lambda row: hashlib.sha256(row[0].encode()).digest())
    for i in range(max(map(len, groups.values()))):
        for group in groups.values():
            if i < len(group):
                yield group[i]


def check(name, club):
    payload = json.loads(download(SEARCH + urlencode({'p': name}), 2_000_000))
    player = select(payload, name, club)
    if not player:
        rows = payload['player'] or []
        if not rows:
            return 'aucune fiche', None
        same = [p for p in rows if normalize(p.get('strPlayer')) == normalize(name)]
        return (f'{len(rows)} fiches, {len(same)} noms exacts, '
                f'{sum(bool(p.get("strCutout")) for p in same)} détourages, '
                'sport ou club non confirmé ou homonyme'), None
    url = player.get('strCutout') or ''
    if not CUTOUT.fullmatch(url):
        return 'joueur trouvé sans détourage admissible', None
    return 'portrait transparent', decode(download(url, 8_000_000))


def main():
    rows = list(missing())
    offset = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    if not 0 <= offset < len(rows):
        sys.exit('Début du lot invalide')
    batch = rows[offset:offset + 10]
    hits = errors = 0
    for i, (key, name, club) in enumerate(batch):
        if i:
            time.sleep(3)
        try:
            status, image = check(name, club)
            hits += int(image is not None)
        except HTTPError as exc:
            if exc.code in (401, 403, 429):
                sys.exit(f'Accès ou quota HTTP {exc.code}, arrêt du lot')
            status = f'HTTP {exc.code}'
            errors += 1
        except (URLError, OSError, ValueError) as exc:
            status = f'contrôle impossible ({type(exc).__name__})'
            errors += 1
        print(f'{key} · {name} ({club}) · {status}', flush=True)
    print(f'{len(batch)} recherches, {hits} portraits transparents, {errors} erreurs')
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
