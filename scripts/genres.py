"""Optional offline catalog refresh. Pass a FronkonGames games.csv snapshot.
https://huggingface.co/datasets/FronkonGames/steam-games-dataset
"""
import csv
import gzip
import json
import re
import sys
from pathlib import Path
from urllib.request import urlopen

ASSETS = Path(__file__).resolve().parents[1] / 'docs' / 'assets'
TAGS = {560542:'Incremental', 615955:'Idler', 723991:'Bullet Heaven'}
GROUPS = {
    'Racing': ['Racing', 'Automobile Sim'],
    'Idle & incremental': ['Idler','Incremental','Clicker'],
    'Roguelike': ['Bullet Heaven','Rogue-lite','Roguelike','Action Roguelike','Roguelite'],
    'Puzzle': ['Puzzle','Puzzle Platformer','Hidden Object'],
    'Platformer': ['Platformer','2D Platformer','3D Platformer'],
    'Shooter': ['FPS','Third-Person Shooter','Shoot \'Em Up','Shooter'],
    'RPG': ['RPG','JRPG','Action RPG','CRPG'],
    'Strategy': ['Strategy','RTS','Turn-Based Strategy','Tower Defense'],
    'Adventure': ['Adventure','Visual Novel'],
    'Simulation': ['Simulation','Management','City Builder','Farming Sim'],
    'Sports': ['Sports'],
    'Action': ['Action','Fighting'],
    'Casual': ['Casual'],
    'MMO': ['Massively Multiplayer','MMORPG'],
}

def classify(genres, tags):
    # Use specific tags before the broader store categories.
    for candidates in [tags[:6],genres]:
        for group, options in GROUPS.items():
            if any(t in candidates for t in options):
                return group

def index(rows, tags):
    games, by_name = {}, {}
    for appid, name, genres, labels in rows:
        hints = [tag for tag,ids in tags.items() if appid in ids]
        group = classify(genres.split(','),hints+labels.split(','))
        if not group:
            continue
        games[appid] = group
        by_name.setdefault(name.strip().casefold(),set()).add(group)
    titles = json.loads(gzip.decompress((ASSETS/'titles.json.gz').read_bytes()))
    for appid, name in titles.items():
        if appid in games:
            continue
        base=re.sub(r'\s+(?:[-–—:]\s*)?(?:demo|playtest)$','',name.strip().casefold())
        matches=by_name.get(base,set())
        if base!=name.strip().casefold() and len(matches)==1:
            games[appid]=next(iter(matches))
    return games

def save(games):
    raw=json.dumps(games,sort_keys=True,separators=(',',':')).encode()
    (ASSETS/'genres.json.gz').write_bytes(gzip.compress(raw,mtime=0))
    print(len(games),'categorized apps')

def save_headers(rows):
    # Keep only the paths of versioned covers. The host stays fixed in the app.
    paths={}
    for appid, url in rows:
        path=url.split('?',1)[0].partition('/apps/'+appid+'/')[2]
        if re.fullmatch(r'[a-f0-9]{40}/header(?:_alt_assets_\d+)?\.jpg',path):
            paths[appid]=path
    data=json.dumps(paths,sort_keys=True,separators=(',',':')).encode()
    (ASSETS/'headers.json.gz').write_bytes(gzip.compress(data,mtime=0))

if __name__=='__main__':
    tags={}
    for tag,label in TAGS.items():
        url=f'https://store.steampowered.com/search/results/?tags={tag}&count=100&json=1&cc=US&l=english&filter=topsellers'
        with urlopen(url,timeout=15) as response:
            items=json.load(response)['items']
            tags[label]={m[1] for item in items if (m:=re.search(r'/apps/(\d+)/',item.get('logo','')))}
    csv.field_size_limit(5000000)
    with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
        save(index(((r['AppID'],r['Name'],r['Genres'],r['Tags']) for r in csv.DictReader(f)),tags))
        f.seek(0)
        save_headers((r['AppID'],r['Header image']) for r in csv.DictReader(f))
