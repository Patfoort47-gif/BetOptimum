"""Contrôle du catalogue V1. Seul le rapport textuel quitte le runner."""
import collections
import hashlib
import json
import sys
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode

from thesportsdb import CUTOUT, SEARCH, decode, download, missing, select


def evaluate(name, club, detector):
    payload = json.loads(download(SEARCH + urlencode({'p': name}), 2_000_000))
    if not payload.get('player') and 'player' in payload:
        return {'result': 'absent'}
    player = select(payload, name, club)
    if not player:
        return {'result': 'identite non confirmee'}
    out = {'provider': str(player.get('idPlayer') or ''), 'team': player.get('strTeam')}
    url = player.get('strCutout') or ''
    if not CUTOUT.fullmatch(url):
        return dict(out, result='sans detourage')
    data = download(url, 8_000_000)
    try:
        image = decode(data)
    except (ValueError, OSError):
        return dict(out, result='image rejetee')
    out.update(url=url, sha256=hashlib.sha256(data).hexdigest())
    # Contrôle indicatif, sans identification biométrique ni conservation du visage.
    import numpy as np
    from PIL import Image
    gray = Image.new('L', image.size, 100)
    gray.paste(image.convert('L'), mask=image.getchannel('A'))
    faces = detector.detectMultiScale(np.asarray(gray), scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))
    out['faces'] = len(faces)
    if len(faces) == 1:
        x, y, w, h = map(int, faces[0])
        out['box'] = [x, y, w, h]
        if abs(x + w / 2 - 256) <= 56 and 125 <= y + h / 2 <= 300 and 150 <= w <= 390:
            return dict(out, result='candidat')
    return dict(out, result='cadrage a verifier')


def run(rows, detector, file):
    results = [json.loads(line) for line in file.read_text().splitlines()] if file.exists() else []
    if [(r['espn'], r['name'], r['club']) for r in results] != rows[:len(results)]:
        sys.exit('La reprise ne correspond pas aux effectifs')
    print('Reprise', len(results), flush=True)
    last = 0
    for i, (key, name, club) in enumerate(rows[len(results):], start=len(results)):
        time.sleep(max(0, 3 - (time.monotonic() - last)))
        last = time.monotonic()
        for attempt in range(3):
            try:
                entry = evaluate(name, club, detector)
                break
            except (OSError, ValueError, TypeError, AttributeError) as error:
                code = error.code if isinstance(error, HTTPError) else None
                if code in (401, 403):
                    sys.exit(f'Accès refusé HTTP {code}, arrêt')
                if attempt == 2 or code == 404:
                    if code == 429:
                        sys.exit('Quota atteint, arrêt')
                    entry = {'result': 'erreur', 'reason': str(code or type(error).__name__)}
                    break
                pause = 5 * (attempt + 1)
                if code == 429:
                    header = error.headers.get('Retry-After', '')
                    pause = max(60 * (attempt + 1), int(header) if header.isdigit() else 0)
                time.sleep(pause)
        entry.update(espn=key, name=name, club=club)
        results.append(entry)
        with file.open('a') as report:
            report.write(json.dumps(entry, ensure_ascii=False) + '\n')
        if (i + 1) % 25 == 0:
            print(i + 1, collections.Counter(r['result'] for r in results), flush=True)
    for field in ('provider', 'sha256'):
        counts = collections.Counter(r[field] for r in results if r.get(field))
        for row in results:
            if row.get(field) and counts[row[field]] > 1:
                row['result'] = 'doublon'
    file.write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in results))
    for r in results:
        print('BILAN_JSON', json.dumps(r, ensure_ascii=True))
    print('TOTAL', len(results), collections.Counter(r['result'] for r in results))


if __name__ == '__main__':
    import cv2
    detector = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    if detector.empty():
        sys.exit('Détecteur indisponible')
    rows = list(missing())[10:]
    if len(rows) != 773 or len({r[0] for r in rows}) != 773:
        sys.exit('Effectif modifié')
    run(rows, detector, Path('audit.jsonl'))
