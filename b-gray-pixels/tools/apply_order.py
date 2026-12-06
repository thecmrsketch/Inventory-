#!/usr/bin/env python3
"""Apply an order copied from the /arrange page.

Usage:
    python3 apply_order.py SITE_DIR < pasted.txt
    python3 apply_order.py SITE_DIR pasted.txt

Reads the "ARRANGE ORDER" text, checks every id against SITE_DIR/arrange-data.json,
and writes SITE_DIR/content/order.json (other sections already in that file are kept).
Then rebuild the site so the pages pick up the new order.
"""
import json, os, re, sys

def parse(text):
    sections, cur = {}, None
    for line in text.splitlines():
        line = line.strip()
        m = re.match(r'^\[([A-Za-z0-9_-]+)\]', line)
        if m:
            cur = m.group(1); sections[cur] = []; continue
        m = re.match(r'^\d+[.)]\s+(\S+)', line)
        if m and cur:
            sections[cur].append(m.group(1))
    return sections

def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    site = sys.argv[1]
    text = open(sys.argv[2]).read() if len(sys.argv) > 2 else sys.stdin.read()
    got = parse(text)
    if not got:
        sys.exit('No sections found. Paste the whole text from the arrange page, starting with "ARRANGE ORDER".')
    data = json.load(open(os.path.join(site, 'arrange-data.json')))
    known = {s['id']: [x['id'] for x in s['items']] for s in data['sections']}
    path = os.path.join(site, 'content', 'order.json')
    order = json.load(open(path)) if os.path.exists(path) else {}
    for sec, ids in got.items():
        if sec not in known:
            print(f'skip [{sec}]: not a section on this site'); continue
        unknown = [i for i in ids if i not in known[sec]]
        dupes = len(ids) - len(set(ids))
        if unknown:
            print(f'[{sec}] ignoring {len(unknown)} unknown id(s): {", ".join(unknown[:5])}')
        if dupes:
            print(f'[{sec}] ignoring {dupes} duplicate(s)')
        clean = list(dict.fromkeys(i for i in ids if i in known[sec]))
        missing = [i for i in known[sec] if i not in clean]
        if missing:
            print(f'[{sec}] {len(missing)} photo(s) not in the pasted list stay at the end')
        order[sec] = clean + missing
        print(f'[{sec}] {len(order[sec])} photos, first: {", ".join(order[sec][:3])}')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(order, open(path, 'w'), indent=1)
    print('wrote', path)

if __name__ == '__main__':
    main()
