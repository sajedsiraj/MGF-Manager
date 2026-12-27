#!/usr/bin/env python3
"""The app's private store on Cloudflare (sales, costs, till, planning).

  python3 tools/private.py copy     bring the public files' numbers and lists into the private store. Safe to run again:
                                    only what changed in the public files since last time is brought in.
  python3 tools/private.py status   what the private store holds
"""
import json, os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); API = 'https://api.cloudflare.com/client/v4'
LISTS = ['till-data.json', 'expenses-live.json', 'events-live.json', 'menu-todo.json', 'shopping-list.json', 'video-ideas.json']
DB = re.search(r'"database_id": "([^"]+)"', open(os.path.join(ROOT, 'staff-app', 'wrangler.jsonc')).read()).group(1)
_acct = None


def api(path, body=None):
    cmd = ['curl', '-s', '-m', '60', '-H', 'Authorization: Bearer placeholder', '-H', 'Content-Type: application/json', API + path] + (['--data-binary', '@-'] if body else [])
    d = json.loads(subprocess.run(cmd, input=json.dumps(body) if body else None, capture_output=True, text=True).stdout)
    if not d['success']: raise SystemExit('Cloudflare said no: ' + str(d['errors']))
    return d['result']


def sql(q, *params):
    global _acct
    _acct = _acct or api('/accounts')[0]['id']
    return api(f'/accounts/{_acct}/d1/database/{DB}/query', {'sql': q, 'params': [str(p) for p in params]})[0]


def get(path):
    r = sql('SELECT data, ver FROM files WHERE path = ?', path)['results']
    return (json.loads(r[0]['data']), r[0]['ver']) if r else (None, 0)


def put(path, data, ver):
    """Saves unless someone else saved first. Returns whether it worked."""
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')); now = int(time.time() * 1000)
    if not ver: return sql('INSERT OR IGNORE INTO files (path, data, ver, at) VALUES (?, ?, 1, CAST(? AS INTEGER))', path, text, now)['meta']['changes'] > 0
    if path in LISTS: sql('INSERT INTO files_old (path, data, ver, at) SELECT path, data, ver, CAST(? AS INTEGER) FROM files WHERE path = ? AND ver = CAST(? AS INTEGER)', now, path, ver)
    return sql('UPDATE files SET data = ?, ver = ver + 1, at = CAST(? AS INTEGER) WHERE path = ? AND ver = CAST(? AS INTEGER)', text, now, path, ver)['meta']['changes'] > 0


def merge(mine, base, theirs):
    """Applies what changed between base and theirs to mine, entry by entry."""
    out = dict(mine)
    for k in set(base) | set(theirs):
        b, t = base.get(k), theirs.get(k)
        if not isinstance(t, list) or not all(isinstance(x, dict) and 'id' in x for x in t):
            if t != b and k in theirs: out[k] = t
            continue
        B, T = {x['id']: x for x in b or []}, {x['id']: x for x in t}; now = list(out.get(k) or []); have = {x['id'] for x in now}
        now = [T[x['id']] if x['id'] in T and x['id'] in B and T[x['id']] != B[x['id']] else x for x in now if not (x['id'] in B and x['id'] not in T)]
        out[k] = now + [x for x in t if x['id'] not in have and x['id'] not in B]
    return out


def copy():
    page = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read(); m = re.search(r'id="sales-data">(.*?)</script>', page, re.S)
    if m:
        new = json.loads(m.group(1)); old, ver = get('sales')
        if new != old: print('sales', 'saved' if put('sales', new, ver) else 'NOT SAVED, run again', new['through'])
        else: print('sales already the same')
    base, bver = get('_copied'); base = base or {}
    for f in LISTS:
        theirs = json.load(open(os.path.join(ROOT, f), encoding='utf-8')); mine, ver = get(f); out = merge(mine or {}, base.get(f, {}), theirs)
        if out == mine: print(f, 'already the same'); base[f] = theirs; continue
        if put(f, out, ver): base[f] = theirs; print(f, 'saved', {k: len(v) for k, v in out.items() if isinstance(v, list)})
        else: print(f, 'NOT SAVED, run again')
    put('_copied', base, bver)


if __name__ == '__main__':
    if sys.argv[1:] == ['copy']: copy()
    elif sys.argv[1:] == ['status']:
        for r in sql('SELECT path, ver, LENGTH(data) size, at FROM files ORDER BY path')['results']: print(r)
    else: raise SystemExit(__doc__)
