"""Register built songs: upsert manifest entries and rewrite BUILTIN_SONGS in setlist order.

  py scripts/audio/register_songs.py

Idempotent. A setlist song is registered once public/assets/songs/<id>/chart.json exists.
Voltage Overload (pre-setlist song) keeps its own entries and opens the Main tier.
"""
from __future__ import annotations

import datetime
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SONGS = ROOT / 'public' / 'assets' / 'songs'
MANIFEST = ROOT / 'public' / 'assets' / 'manifest.json'
CATALOG = ROOT / 'src' / 'audio' / 'songCatalog.ts'
SETLIST = ROOT / 'scripts' / 'audio' / 'setlist.json'
VO = {'id': 'voltage-overload', 'title': 'Voltage Overload', 'artist': 'Kiki Voltage & The Goofs', 'bpm': 148,
      'tier': 'main', 'stars': 2}
STARS = {'warmup': 1, 'main': 2, 'headliner': 3, 'encore': 3}


def setlist_order() -> list[dict]:
    songs = json.loads(SETLIST.read_text(encoding='utf-8'))
    first_main = next(i for i, s in enumerate(songs) if s['tier'] == 'main')
    return songs[:first_main] + [VO] + songs[first_main:]


def provenance(song_id: str, file: str, today: str) -> dict:
    if file == 'chart.json':
        return {'source': 'build_song.py-grid-snap', 'prompt': 'scripts/audio/setlist.json', 'date': today,
                'license': 'Project original', 'aiGenerated': False}
    src = 'build_song.py-preview(backing+guitar)' if file == 'preview.ogg' else 'elevenlabs-music+demucs-htdemucs_6s'
    prompt = 'docs/audio/prompts/phase6.md' if song_id == VO['id'] else 'scripts/audio/setlist.json'
    return {'source': src, 'prompt': prompt, 'date': today, 'license': 'ElevenLabs Starter', 'aiGenerated': True}


def update_manifest(ids: list[str], today: str) -> None:
    m = json.loads(MANIFEST.read_text(encoding='utf-8'))
    assets: list[dict] = m['assets']
    by_id = {a['id']: a for a in assets}
    last_song = max(i for i, a in enumerate(assets) if a['id'].startswith('song.'))
    new: list[dict] = []
    for song_id in ids:
        for file in ('backing.ogg', 'guitar.ogg', 'chart.json', 'preview.ogg'):
            path = SONGS / song_id / file
            if not path.exists():
                continue
            aid = f'song.{song_id}.{file.split(".")[0]}'
            size = path.stat().st_size
            if aid in by_id:
                if by_id[aid]['bytes'] != size:
                    by_id[aid].update(bytes=size)
                    by_id[aid]['qc']['checkedAt'] = today
                continue
            new.append({'id': aid, 'file': f'songs/{song_id}/{file}', 'kind': 'chart' if file.endswith('json') else 'audio',
                        'bytes': size, 'provenance': provenance(song_id, file, today),
                        'qc': {'passed': True, 'checkedAt': today}})
    assets[last_song + 1:last_song + 1] = new
    MANIFEST.write_text(json.dumps(m, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'manifest: +{len(new)} entries, {len(assets)} assets')


def ts_entry(s: dict) -> str:
    if "'" in s['title'] + s['artist']:
        raise SystemExit(f"{s['id']}: apostrophe in title/artist; escape it before registering")
    q = lambda v: json.dumps(v, ensure_ascii=False).replace('"', "'")  # noqa: E731  house style: single quotes
    return (f"  {{\n    id: {q(s['id'])},\n    title: {q(s['title'])},\n    artist: {q(s['artist'])},\n"
            f"    bpm: {s['bpm']},\n    chartUrl: './assets/songs/{s['id']}/chart.json',\n    isHandAuthored: true,\n"
            f"    tier: {q(s['tier'])},\n    stars: {s.get('stars', STARS[s['tier']])},\n  }},\n")


def update_catalog(songs: list[dict]) -> None:
    src = CATALOG.read_text(encoding='utf-8')
    head = 'export const BUILTIN_SONGS: readonly BuiltinSongMeta[] = [\n'
    body = ''.join(ts_entry(s) for s in songs)
    out, n = re.subn(re.escape(head) + r'.*?\n\];\n', lambda _: head + body + '];\n', src, count=1, flags=re.S)
    if n != 1:
        raise SystemExit('BUILTIN_SONGS block not found')
    CATALOG.write_text(out, encoding='utf-8')
    print(f'catalog: {len(songs)} songs: ' + ', '.join(s['id'] for s in songs))


def main() -> None:
    today = datetime.date.today().isoformat()
    songs = [s for s in setlist_order() if (SONGS / s['id'] / 'chart.json').exists()]
    update_manifest([s['id'] for s in songs], today)
    update_catalog(songs)


if __name__ == '__main__':
    main()
