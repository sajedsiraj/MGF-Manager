#!/usr/bin/env python3
"""Adds a day's numbers to the app. Only the data inside index.html changes; the app itself is left alone.

  python3 tools/update.py status          what is in, what is still missing, recent costs
  python3 tools/update.py add facts.json  check the figures, then write them (nothing is written if a check fails)
  python3 tools/update.py add facts.json --dry
  python3 tools/update.py file data.json  fill the gaps from the Abacus and Next Order export Sajed pushes (also takes --dry)

Delivery figures from that export go in straight away and are listed under "early". The figures Uber Eats, DoorDash and
Next Order email later replace them without "replace": true.

facts.json (every part is optional):
{
 "abacus":   {"2026-12-26": {"s": 536.9, "n": 489.26, "t": 18, "d": 0, "h": [24 hourly figures] or [], "pay": {"Cash": 72.8, "Credit Card": 464.1}}},
             s sales inc GST after discounts, n without GST, t orders, d discounts. A day the shop was shut: {"closed": true}
 "doordash": {"2026-12-24": [319.65, 8]},                 sales, orders
 "web":      {"2026-12-24": {"Pickup": [66.87, 1]}, "2026-12-25": {}},   {} means the email came and had no orders
 "uber":     [{"store": "Uber Eats", "week": "2026-12-14", "days": {"2026-12-14": [446.53, 9]},
               "gross": 2241.17, "marketing": -229.51, "fees": -721, "amend": 0, "payout": 1290.66}],
 "payouts":  {"2026-12-14": 444.22},                      DoorDash weekly payout, by its Monday
 "bills":    [{"ref": "supplier and invoice number", "total": 24.94,
               "rows": [{"date": "2026-12-21", "item": "Chocolate Topping", "qty": "1 x 3lt (Edlyn)", "category": "Pantry & Dry Goods", "amount": 11.31}]}]
}
To correct a figure that is already in, add "replace": true at the top level.
A row that really is a second purchase with the same date and amount needs "again": true.
"""
import datetime as dt, hashlib, json, os, re, sys

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html')
BLOB = re.compile(r'(<script type="application/json" id="sales-data">)(.*?)(</script>)', re.S)
FIRST = '2026-12-14'                      # days before this came from the Abacus and Next Order dashboards
SRC = ['Dine in', 'Uber Eats', 'DoorDash', 'Website orders']
WEB = ('Pickup', 'Delivery', 'Dine-in')
day = dt.date.fromisoformat
plus = lambda d, n: (day(d) + dt.timedelta(n)).isoformat()
perth = lambda: (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=8)).date().isoformat()
near = lambda a, b, by=.06: abs(a - b) <= by
r2 = lambda v: (lambda x: int(x) if x == int(x) else x)(round(float(v), 2))
bad = []


def need(ok, msg):
    if not ok: bad.append(msg)
    return ok


def load():
    page = open(PAGE, encoding='utf-8', newline='').read()
    found = BLOB.findall(page)
    if len(found) != 1: sys.exit('The data block was not found once in index.html. Nothing changed.')
    return page, json.loads(found[0][1])


def okday(d, what):
    try: day(d)
    except ValueError: return need(False, f'{what}: {d} is not a date')
    return need(FIRST <= d <= perth(), f'{what}: {d} is before {FIRST} or in the future')


def pair(v, what):
    return need(isinstance(v, list) and len(v) == 2 and v[0] >= 0 and v[1] >= 0 and int(v[1]) == v[1] and (v[0] > 0) == (v[1] > 0), f'{what}: expected [sales, orders], got {v}')


def add(D, F):
    log, miss, early, no, ab, rep = [], D.setdefault('missing', {}), D.setdefault('early', {}), D['nextorder']['days'], D['abacus']['days'], F.get('replace') is True
    unknown = set(F) - {'abacus', 'doordash', 'web', 'uber', 'payouts', 'bills', 'replace', 'export'}
    need(not unknown, f'Unknown parts: {sorted(unknown)}')
    came = {}                             # date -> {source: channel values}
    for d, x in F.get('abacus', {}).items():
        if not okday(d, 'Abacus'): continue
        if x.get('closed'): x = {'s': 0, 'n': 0, 't': 0, 'd': 0, 'h': [], 'pay': {}}
        s, h, pay = x['s'], x.get('h') or [], {k: r2(v) for k, v in (x.get('pay') or {}).items() if v}
        need(s >= 0 and 0 <= x['n'] <= s + .01, f'Abacus {d}: sales without GST ({x["n"]}) should be under sales ({s})')
        need(s == 0 or 1 / 1.12 <= x['n'] / s, f'Abacus {d}: more than 10% GST between {s} and {x["n"]}')
        need((s > 0) == (x['t'] > 0) and int(x['t']) == x['t'], f'Abacus {d}: {x["t"]} orders for {s}')
        need(len(h) in (0, 24), f'Abacus {d}: hours need 24 figures')
        whole = all(q == int(q) for q in h)      # the export rounds each hour to a dollar
        need(not any(h) or near(sum(h), s, max(1, .5 * sum(q > 0 for q in h)) if whole else 1), f'Abacus {d}: hours come to {sum(h):.2f}, sales are {s}')
        need(not pay or near(sum(pay.values()), s, 1), f'Abacus {d}: payments come to {sum(pay.values()):.2f}, sales are {s}')
        v = {'s': r2(s), 'n': r2(x['n']), 't': int(x['t']), 'd': r2(abs(x.get('d') or 0)), 'h': [r2(q) for q in h], 'pay': pay}
        came.setdefault(d, {})['Dine in'] = v
    for d, v in F.get('doordash', {}).items():
        if okday(d, 'DoorDash') and pair(v, f'DoorDash {d}'): came.setdefault(d, {})['DoorDash'] = {'DoorDash': [r2(v[0]), int(v[1])]}
    for d, x in F.get('web', {}).items():
        if not okday(d, 'Website'): continue
        need(set(x) <= set(WEB), f'Website {d}: order types must be {WEB}, got {list(x)}')
        if all(pair(v, f'Website {d}') for v in x.values()): came.setdefault(d, {})['Website orders'] = {k: [r2(v[0]), int(v[1])] for k, v in x.items()}
    for d, x in F.get('export', {}).items():
        if okday(d, 'Export') and all(pair(v, f'{k} {d}') for w in x.values() for k, v in w.items()): came.setdefault(d, {}).update(x)
    weeks = D['payouts']['weeks']
    for u in F.get('uber', []):
        m, store = u['week'], u.get('store', 'Uber Eats')
        if not okday(m, 'Uber Eats') or not need(day(m).weekday() == 0, f'Uber Eats: {m} is not a Monday'): continue
        need(store in ('Uber Eats', 'Uber Eats (Dessert Island)'), f'Unknown Uber store {store}')
        need(plus(m, 6) < perth(), f'Uber Eats week {m} has not finished')
        need(all(u[k] <= 0 for k in ('marketing', 'fees')), f'Uber Eats {m}: marketing and fees should be negative')
        net = u['gross'] + u['marketing'] + u['fees'] + u['amend']
        need(near(net, u['payout']), f'Uber Eats {m}: the parts come to {net:.2f}, the payout is {u["payout"]}')
        w = {'from': m, 'to': plus(m, 6), **{k: r2(u[k]) for k in ('gross', 'marketing', 'fees', 'amend', 'payout')}}
        old = weeks.setdefault(m, {}).get(store)
        if old and old != w and not rep: bad.append(f'{store} week {m} is already in with other figures: {old}')
        elif old != w: weeks[m][store] = w; log.append(f'{store} payout, week of {m}: {w["payout"]}')
        if store != 'Uber Eats': continue
        need(set(u['days']) <= {plus(m, i) for i in range(7)}, f'Uber Eats {m}: a day is outside the week')
        tot = sum(v[0] for v in u['days'].values())
        need(near(tot, u['gross']), f'Uber Eats {m}: days come to {tot:.2f}, the week is {u["gross"]}')
        for i in range(7):
            d = plus(m, i); v = u['days'].get(d, [0, 0])
            if pair(v, f'Uber Eats {d}'): came.setdefault(d, {})['Uber Eats'] = {'Uber Eats': [r2(v[0]), int(v[1])]}
    for m, v in F.get('payouts', {}).items():
        if not okday(m, 'DoorDash payout') or not need(day(m).weekday() == 0, f'DoorDash payout: {m} is not a Monday'): continue
        w = {'from': m, 'to': plus(m, 6), 'payout': r2(v)}; old = weeks.setdefault(m, {}).get('DoorDash')
        if old and old != w and not rep: bad.append(f'DoorDash payout {m} is already in as {old["payout"]}, not {v}')
        elif old != w: weeks[m]['DoorDash'] = w; log.append(f'DoorDash payout, week of {m}: {w["payout"]}')

    # Every day up to the newest one is either in or listed as missing.
    top = max([D['through'], *came])
    d = plus(D['through'], 1)
    while d <= top: miss[d] = SRC[:]; d = plus(d, 1)
    D['through'] = top
    for d in sorted(came):
        for k, v in came[d].items():
            waiting = k in miss.get(d, []) or k in early.get(d, [])
            guess = k in F.get('export', {}).get(d, {})
            if k == 'Dine in':
                old = ab.get(d)
                if not waiting and old == v: continue
                if not waiting and not rep: bad.append(f'Abacus {d} is already in with {old and old["s"]}, not {v["s"]}'); continue
                ab[d] = v; log.append(f'Dine in {d}: {v["s"]} from {v["t"]} orders')
            else:
                n = no.setdefault(d, {'s': 0, 'o': 0, 'd': 0, 'ch': {}, 'pay': {}, 'cat': []})
                mine = WEB if k == 'Website orders' else (k,)
                new = {a: b for a, b in v.items() if b[1]}; old = {a: b for a, b in n['ch'].items() if a in mine}
                if not waiting and old == new: continue
                if not waiting and not rep: bad.append(f'{k} {d} is already in as {old}, not {new}'); continue
                n['ch'] = {**{a: b for a, b in n['ch'].items() if a not in mine}, **new}
                n['s'] = r2(sum(b[0] for b in n['ch'].values())); n['o'] = sum(b[1] for b in n['ch'].values())
                web = r2(sum(n['ch'][a][0] for a in WEB if a in n['ch']))
                n['pay'] = {a: b for a, b in {'Uber Eats': n['ch'].get('Uber Eats', [0])[0], 'DoorDash': n['ch'].get('DoorDash', [0])[0], 'Online card': web}.items() if b}
                log.append(f'{k} {d}: ' + (', '.join(f'{b[0]} from {b[1]}' for b in new.values()) or 'no orders'))
            for m in (miss, early):
                if k in m.get(d, []): m[d].remove(k)
                if d in m and not m[d]: del m[d]
            if guess: early.setdefault(d, []).append(k)
    for k in ('abacus', 'nextorder'): D[k]['days'] = dict(sorted(D[k]['days'].items()))
    D['missing'] = dict(sorted(miss.items())); D['early'] = dict(sorted(early.items())); D['payouts']['weeks'] = {k: v for k, v in sorted(weeks.items()) if v}

    E = D['expenses']; seen = E.setdefault('bills', [])
    for b in F.get('bills', []):
        ref, rows = b['ref'], b['rows']; tag = hashlib.sha1(ref.lower().replace(' ', '').encode()).hexdigest()[:12]
        if tag in seen: log.append(f'Bill {ref} was already in, skipped'); continue
        tot = sum(x['amount'] for x in rows)
        need(rows and near(tot, b['total']), f'Bill {ref}: rows come to {tot:.2f}, the bill is {b["total"]}')
        for x in rows:
            need(set(x) <= {'date', 'item', 'qty', 'category', 'amount', 'again'} and {'date', 'item', 'category', 'amount'} <= set(x), f'Bill {ref}: wrong fields in {x}')
            need(x['category'] in E['categories'], f'Bill {ref}: no category called {x["category"]}')
            need(x['amount'] > 0 and '2026-11-01' <= x['date'] <= plus(perth(), 7), f'Bill {ref}: check date and amount in {x}')
            twin = [e for e in E['entries'] if e['date'] == x['date'] and near(e['amount'], x['amount'], .004)]
            need(not twin or x.get('again'), f'Bill {ref}: {x["item"]} {x["amount"]} on {x["date"]} looks like {twin and twin[0]["item"]}, already in')
        E['entries'] += [{k: (r2(v) if k == 'amount' else v) for k, v in x.items() if k != 'again'} for x in rows]
        seen.append(tag); log.append(f'Bill {ref}: {len(rows)} items, {tot:.2f}')
    return log


def from_file(D, N):
    """Fills only what is missing. Today is left out because it isn't finished."""
    A, O, gaps, F = N['abacus']['days'], N['nextorder']['days'], dict(D['missing']), {'abacus': {}, 'export': {}}
    d = plus(D['through'], 1)
    while d < perth(): gaps[d] = SRC; d = plus(d, 1)
    for d, want in gaps.items():
        if d >= perth(): continue
        if 'Dine in' in want and A.get(d, {}).get('s'): F['abacus'][d] = A[d]
        ch = O.get(d, {}).get('ch')
        if not ch: continue
        need(set(ch) <= {'Uber Eats', 'DoorDash', *WEB}, f'Export {d}: unknown channel in {list(ch)}')
        x = {k: ({a: v for a, v in ch.items() if a in WEB} if k == 'Website orders' else {k: ch.get(k, [0, 0])}) for k in want if k != 'Dine in'}
        if x: F['export'][d] = x
    log = add(D, F)
    for d, v in O.items():
        n = D['nextorder']['days'].get(d)
        if n and d < perth() and v['cat'] and not n['cat']: n['cat'] = v['cat']; log.append(f'Menu categories {d}')
    for w, v in N['abacus']['weeks'].items():                 # best sellers, once the week is over
        if w not in D['abacus']['weeks'] and plus(w, 6) < min(perth(), plus(N['through'], 1)): D['abacus']['weeks'][w] = v; log.append(f'Best sellers, week of {w}')
    return log


def status(D):
    print('In up to', D['through'], '| today in Perth', perth())
    print('Still missing:'); [print(' ', d, ', '.join(v)) for d, v in D.get('missing', {}).items()]
    print('In from the Next Order export, to be replaced when the emails come:'); [print(' ', d, ', '.join(v)) for d, v in D.get('early', {}).items()]
    print('Payout weeks:'); [print(' ', m, {k: v['payout'] for k, v in w.items()}) for m, w in list(D['payouts']['weeks'].items())[-4:]]
    print('Costs from the last five weeks:')
    for e in sorted(D['expenses']['entries'], key=lambda e: e['date']):
        if e['date'] >= plus(perth(), -35): print(' ', e['date'], '|', e['item'], '|', e.get('qty', ''), '|', e['category'], '|', e['amount'])


if __name__ == '__main__':
    page, D = load()
    if sys.argv[1:2] == ['status']: status(D); sys.exit()
    if sys.argv[1:2] not in (['add'], ['file']) or len(sys.argv) < 3: sys.exit(__doc__)
    log = (add if sys.argv[1] == 'add' else from_file)(D, json.load(open(sys.argv[2])))
    if bad: print('Nothing was written. Fix these first:'); [print(' -', b) for b in bad]; sys.exit(1)
    text = json.dumps(D, separators=(',', ':'))
    assert '</' not in text
    a, b = BLOB.search(page).span(2); out = page[:a] + text + page[b:]
    assert json.loads(BLOB.search(out).group(2)) == D and BLOB.sub('', out) == BLOB.sub('', page)
    print('\n'.join(log) or 'Nothing new.'); print('In up to', D['through'])
    if '--dry' not in sys.argv and out != page: open(PAGE, 'w', encoding='utf-8', newline='').write(out); print('Written.')
