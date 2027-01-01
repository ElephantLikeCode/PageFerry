"""Recompute published counts and paired comparisons. Standard library only.
From the extracted data directory run python recompute.py.
The raw papers are not distributed. This verifies the tables, not the underlying PDF render.
"""
from pathlib import Path
from collections import defaultdict, Counter
import csv, hashlib, json, sys, random

ROOT = Path(__file__).resolve().parent
VERSION = '6d2b13a23ccd2fb48288f0570f23fe2ad3e9fd1e0828635f921e6b0d4aa098e7'


def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


def rows(name):
    with (ROOT / (name + '.csv')).open(encoding="utf-8-sig", newline='') as f:
        return list(csv.DictReader(f))


def pick(raw, tags):
    pool = set(tags.split())
    return [r for r in raw if r['group'] in pool]


def reference(data):
    return [r for r in data if r['kind'] in ('J', 'P')]


def identity(r):
    return r['group'], r['paper'], r.get('number', '')


def mapping(data):
    d = {identity(r): r for r in data}
    assert len(d) == len(data)
    return d


def compare(data, a, b, target='=='):
    pairs = Counter((r[a] == target, r[b] == target) for r in data)
    return [pairs[p] for p in [(True, True), (True, False), (False, True), (False, False)]]


def confidence(data, a, b, target):
    """Paired, descriptive resampling of whole papers. No assumption that cases on a page are independent."""
    by_paper = defaultdict(list)
    for r in data:
        by_paper[r['group'], r['paper']].append(int(r[b] == target) - int(r[a] == target))
    units = [(sum(v), len(v)) for v in by_paper.values()]
    rng = random.Random(20270101)
    samples = []
    for _ in range(5000):
        draws = rng.choices(units, k=len(units))
        samples.append(100 * sum(o[0] for o in draws) / sum(o[1] for o in draws))
    samples.sort()
    return dict(pairs=len(units), more=sum(n > 0 for n, _ in units),
                equal=sum(n == 0 for n, _ in units), less=sum(n < 0 for n, _ in units),
                pp=round(100 * sum(n for n, _ in units) / len(data), 3),
                resampled_pp=[round(samples[i], 3) for i in (124, 4874)])


def places(data, field):
    tally = Counter(r[field] for r in data)
    exact, blank = tally['=='], tally['..']
    dash = sum(n for k, n in tally.items() if k[0] in 'hH')
    return [len(data), exact, len(data) - exact - blank, blank, dash]


def summarize(full=True):
    manifest = mapping(rows('manifest'))
    assert len(manifest) == 1102
    papers = list(manifest.values())
    elife = {r['article'] for r in pick(papers, 'gw sw aw bw cw dw ew')}
    quotes = {r['article'] for r in pick(papers, 'context proof ux guard stress fragments csv')}
    assert len(elife) == 504 and len(quotes) == 398 and len(elife & quotes) == 110
    assert len({r['article'] for r in pick(papers, 'cw dw ew')} & quotes) == 68
    assert len(rows('paired')) == 18
    for t in rows('paired'):
        assert int(t['common']) == sum(int(t[k]) for k in ('both', 'first_only', 'second_only', 'neither'))
    for name in ['places-core', 'previous', 'acl', 'ek', 'attribution', 'positions-by-role',
                 'role-transfer', 'citations-main', 'citations-followup', 'citations-experimental', 'controlled']:
        group = rows(name)
        mapping(group)
        for r in group:
            k = identity(r)
            rec = manifest[k[:2] + ('',)]
            assert rec['lock'] == r['lock'] and 1 <= int(k[-1]) <= int(rec['cases'])
    base = rows('places-core')
    older = rows('previous')
    known = reference(base)
    first = [r for r in known if r['recheck'] == '0']
    fresh = pick(known, 'ew')
    assert Counter(r['kind'] for r in base) == {'P': 5109, 'J': 44, 'E': 830, 'U': 5593}
    assert len(known) == 5153 and len(first) == 5146 and len(fresh) == 1715
    assert compare(known, 'current', 'final') == [4302, 0, 31, 820]
    assert compare(known, 'gamma', 'final') == [4290, 787, 43, 33]
    assert compare(first, 'gamma', 'final') == [4289, 781, 43, 33]
    assert compare(fresh, 'current', 'final') == [1421, 0, 13, 281]
    assert compare(fresh, 'gamma', 'final') == [1417, 272, 17, 9]
    assert places(known, 'maforn') == [5153, 1893, 3023, 237, 0]
    assert places(known, 'margin') == [5153, 4537, 1, 615, 0]
    assert places(known, 'final') == [5153, 4333, 2, 818, 0]
    assert places(known, 'gamma') == [5153, 5077, 76, 0, 21]
    common = [r for r in known if r['final'] != '..']
    assert places(common, 'gamma') == [4335, 4290, 45, 0, 21]
    assert Counter(r['gamma'] for r in common if r['final'] == '==') == {
        '==': 4290, 'h!': 21, '~!': 17, '!!': 5}
    with_margin = [r for r in common if r['margin'] != '..']
    assert len(with_margin) == 4006 and all(r['margin'] == r['final'] == '==' for r in with_margin)
    plain = [r for r in known if r['gamma_flag'] == 'p']
    assert len(plain) == 4994 and places(plain, 'gamma')[1] == 4944
    assert sum(r['first'] != 'ok' for r in rows('gamma-attempts')) == 1
    misses = rows('gamma-mismatches')
    assert len(misses) == 76
    cross_page = [r for r in misses if r['ref_page'] != r['observed_page']]
    assert len(cross_page) == 15 and sum(int(r['same_text']) for r in cross_page) == 9
    acl = reference(pick(older, 'acl'))
    archived = mapping(pick(older, 'acl'))
    for r in rows('acl'):
        t = archived[identity(r)]
        assert (r['current'], r['final'], r['kind']) == (t['prior'], t['final'], t['kind'])
    assert places(acl, 'gamma') == [4141, 3836, 305, 0, 299]
    assert places(acl, 'final') == [4141, 4015, 0, 126, 0]
    assert places(reference(rows('ek')), 'final')[:2] == [238, 176]
    all_earlier = reference(pick(older, 'gw sw aw bw'))
    assert compare(all_earlier, 'prior', 'final') == [5603, 0, 37, 1002]
    core_roles = rows('positions-by-role')
    extra_roles = rows('role-transfer')
    assert compare(core_roles, 'gamma', 'assisted', 'review') == [117, 6, 36, 6]
    assert compare(extra_roles, 'gamma', 'assisted', 'review') == [140, 13, 60, 5]
    assert compare(extra_roles, 'prior', 'assisted', 'review') == [182, 0, 18, 18]
    assert sum(r['gamma'] == 'reply' and r['gamma_flag'] == 'p' for r in extra_roles) == 60
    assert sum(r['suggestions'] == 'review' for r in extra_roles) == 49
    assert Counter(r['gamma'] for r in extra_roles) == {'review': 153, 'reply': 62, 'other': 3}
    for t in (core_roles, extra_roles):
        assert set(r['assisted'] for r in t) == {'review', 'omit'}
        assert Counter(r['final'] for r in t)['review'] == 57
    matched = rows('attribution')
    assert Counter(r['final'] for r in matched) == {'==': 5384, '..': 6192}
    assert Counter(r['gamma'] for r in matched) == {'G=': 11539, '..': 37}
    assert Counter(r['maforn'] for r in matched) == {'==': 6822, '=F': 3292, '..': 1462}
    main = pick(rows('citations-main'), 'context proof ux guard')
    later = pick(rows('citations-followup'), 'stress fragments csv')
    ablation = mapping(pick(rows('citations-experimental'), 'stress fragments csv'))
    for r in later:
        other = ablation[identity(r)]
        assert r['condition'] == other['condition'] and r['result'] == other['result']
    assert Counter(r['result'] for r in main) == {'TP': 70, 'TN': 346, 'FN': 26}
    assert Counter(r['result'] for r in later) == {'TP': 50, 'TN': 247, 'FN': 12}
    prompts = main + later
    changes = [r for r in prompts if r['condition'] == 'changed']
    assert len(changes) == 158 and all(r['auto'] == '0' for r in changes)
    assert Counter(r['condition'] for r in prompts) == {'changed': 158, 'form': 124, 'equal': 469}
    assert sum(int(r['generic']) for r in changes) == 53
    assert sum(r['generic'] == '0' and r['prompted'] == '1' for r in changes) == 75
    assert Counter(r['comparison'] for r in changes) == {'direct': 113, 'adjacent': 4, 'threshold': 3, '': 38}
    for r in prompts:
        if r['result'] == 'TP':
            assert r['prompted'] == r['mupdf'] == r['pdfium'] == r['numbers'] == '1'
    exercises = rows('controlled')
    assert len(exercises) == 144
    assert all(r['gamma'] == r['margin'] == '==' and r['gamma_flag'] == 'p' for r in exercises)
    assert sum(r['condition'] == 'changed' for r in exercises) == 72
    roles = {}
    for label, test in [('exploratory', core_roles), ('transfer', extra_roles)]:
        roles[label] = {k: dict(Counter(r[k] for r in test)) for k in
                        ['gamma', 'final', 'prior', 'assisted', 'margin', 'maforn'] if k in test[0]}
    out = {
      'scores_total_exact_deviations_held_dash': {
        'primary': {k: places(known, k) for k in ['current', 'final', 'gamma', 'maforn', 'margin']},
        'fresh': {k: places(fresh, k) for k in ['current', 'final', 'gamma', 'maforn', 'margin']},
        'acl': {k: places(acl, k) for k in ['prior', 'final', 'gamma']}},
      'paired_improvement': {
        'auto_over_public': confidence(known, 'current', 'final', '=='),
        'fresh_auto_over_public': confidence(fresh, 'current', 'final', '=='),
        'transfer_panel_over_prototype': confidence(extra_roles, 'prior', 'assisted', 'review')},
      'roles': roles,
      'changes': {s: dict(Counter(r['result'] for r in group)) for s, group in [('main', main), ('followup', later)]},
    }
    if full:
        out.update(supplementary(prompts, mapping(base + older)))
        out['copies_after_review'] = reread()
    return out


def supplementary(prompts, complete):
    """Check the other endpoints without changing the main labels."""
    checked = rows('shipping-check')
    subset = rows('selected-all')
    assert len(checked) == 504 and len(subset) == 296
    mapping(subset)
    mapping(checked)
    counts = Counter(row['lock'] for row in complete.values() if row['group'] != 'acl' and row['final'] != '..')
    assert len(counts) == 504 and all(counts[r['lock']] == int(r['automatic']) for r in checked)
    assert all(complete[identity(t)]['final'] == '..' for t in subset)
    assert all(complete[identity(t)]['kind'] == t['kind'] for t in subset)
    assert all(complete[identity(t)]['lock'] == t['lock'] for t in subset)
    assert sum(int(v['automatic']) for v in checked) == 12383
    assert sum(int(v['added']) for v in checked) == 296
    assert all(v['comparison_auto'] in {'-', 'identical', 'readback'} and
               v['comparison_assisted'] in {'-', 'identical', 'readback'} for v in checked)
    destinations = {}
    roles = mapping(rows('positions-by-role') + rows('role-transfer'))
    for t in subset:
        if identity(t) in roles:
            assert t['inset'] == '1'
            assert roles[identity(t)]['assisted'] == 'review'
            assert roles[identity(t)]['final'] == 'omit'
        else:
            assert t['inset'] == '0'
    checksize = Counter(identity(t)[:2] for t in subset)
    for r in checked:
        assert int(r['added']) == checksize[identity(r)[:2]]
    for group in ['core', 'transfer']:
        block = [t for t in subset if t['subset'] == group]
        destinations[group] = {
            'all_extra': len(block), 'in_role_cohort': sum(int(r['inset']) for r in block),
            'primary_target': dict(Counter(r['assisted'] for r in block))}
    assert destinations['core']['primary_target'] == {'==': 8, '!!': 20, '++': 90}
    assert destinations['transfer']['primary_target'] == {'==': 12, '!!': 31, '++': 135}
    ui = rows('ui-citations')
    assert len(ui) == 398 and sum(int(r['linked']) for r in ui) == 120
    group = defaultdict(list)
    for r in prompts:
        group[r['lock']].append(r)
    assert set(group) == {t['lock'] for t in ui}
    for r in ui:
        g = group[r['lock']]
        assert len(g) == int(r['cases'])
        assert sum(int(x['prompted']) for x in g) == int(r['linked'])
        assert sum(int(x['auto']) for x in g) == int(r['auto'])
        assert bool(r['report_sha']) == bool(int(r['linked']))
    changed = {identity(r) for r in prompts if r['condition'] == 'changed'}
    documents = {k[:2] for k in changed}
    numeric = rows('matched-notes')
    assert len(numeric) == 345 and len(documents) == 119
    index = mapping(numeric)
    assert set(index) == {identity(r) for r in prompts if identity(r)[:2] in documents}
    assert all(index[identity(r)]['lock'] == r['lock'] for r in prompts if identity(r)[:2] in documents)
    different = [t for t in numeric if identity(t) in changed]
    assert len(different) == 158
    assert all(all(index[identity(row)][k] == v for k, v in row.items()) for row in prompts
               if identity(row)[:2] in documents)
    assert Counter(r['kind'] for r in different if r['result'] == 'FN') == {
        'percent': 8, 'measurements': 9, 'variables': 21}
    assert all(r['reader'] == '..' for r in different)
    assert all(t[m] != 'failure' for t in numeric for m in ['gamma', 'maforn', 'margin', 'reader'])
    check = [r for r in different if r['gamma'] == '==' and r['gamma_flag'] == 'p' and r['gamma_note'] == '=']
    same_edition = [t for t in numeric if identity(t) not in changed]
    note_comparison = {
        'changed_exact_plain_original_note_gamma': len(check),
        'and_warned_pf': sum(r['result'] == 'TP' for r in check),
        'changed': {m: places(different, m) for m in ('gamma', 'maforn', 'margin', 'reader')},
        'same': {m: places(same_edition, m) for m in ('gamma', 'maforn', 'margin', 'reader')},
        'ui_widths': dict(Counter(t['width'] for t in ui)),
        'downloaded': sum(bool(t['report_sha']) for t in ui)}
    nav = rows('navigation')
    reports = {}
    for engine in ['mupdf', 'pdfium']:
        reports[engine] = {}
        for tool in ['reader', 'gamma', 'maforn']:
            papers = [t for t in nav if t['common'] == '1' and t['tool'] == tool and t['engine'] == engine]
            assert len({r['lock'] for r in papers}) == len(papers)
            assert {t['lock'] for t in numeric if t['reader'] != '..'} == {t['lock'] for t in papers}
            values = {'paired': len(papers)}
            for kind in ('jump', 'uri', 'heading', 'label', 'unresolved'):
                values[kind] = [sum(int(r[kind + '_' + c]) for r in papers)
                                for c in ('input', 'output', 'same')]
            reports[engine][tool] = values
    team = rows('team')
    assert len(team) == 6 and len({t['number'] for t in team}) == 6
    assert Counter(t['original'] for t in team) == {'1': 2, '2': 2, '3': 2}
    assert all(t['reader_position'] == t['gamma_position'] == 'match' and
               t['original'] == t['reader'] and t['gamma'] == 'G' and t['gamma_text'] == 'kept' for t in team)
    assert [t['original'] for t in team if t['reader_text'] == 'edited'] == ['1']
    assert sum(t['reader_text'] == 'kept' for t in team) == 5
    for col in ('old', 'new', 'reader_pdf', 'gamma_pdf'):
        assert len({t[col] for t in team}) == 1 and len(team[0][col]) == 64
    return dict(chosen=destinations, quote_comparison=note_comparison, navigation=reports, team={
        'reader': dict(Counter(t['reader'] for t in team)), 'gamma': dict(Counter(t['gamma'] for t in team))})


def reread():
    items = {k: v for k,v in mapping(rows("matched-notes")).items() if v['condition'] == 'changed'}
    proof = mapping(rows('reopened'))
    assert set(proof) == set(items) and len(proof) == 158
    by_source = defaultdict(list)
    groups = Counter()
    by_type = defaultdict(Counter)
    for k, r in proof.items():
        base = items[k]
        assert all(r[n] == base[n] for n in ('kind', 'comparison', 'lock', 'result'))
        assert int(r['choices']) > 0
        decision = r['outcome']
        checks = [r[f] for f in ('glyphs_both', 'byline', 'other_text')]
        if base['result'] == 'TP':
            assert decision in ('saved', 'manual')
            assert len(r['receipt']) == 64 and r['width'] in ('390','1280')
            if decision == 'saved':
                assert base['comparison'] == 'direct' and r['choices'] == '1'
                assert len(r['pdf']) == 64 and checks == ['1'] * 3
            else:
                assert not r['pdf'] and checks == [''] * 3
            by_source[r['lock']].append(r)
        else:
            assert not any([r['receipt'], r['width'], r['pdf']] + checks)
            assert base['result'] == 'FN' and decision == 'miss'
            assert r['observation'] in ('unselected','window','unresolved')
        groups[decision] += 1
        by_type[r['kind']][decision] += 1
    assert len(by_source) == 97 and groups['saved'] + groups['manual'] == 120 and groups['miss'] == 38
    receipts = set()
    copies = set()
    screens = Counter()
    for group in by_source.values():
        assert len({r['receipt'] for r in group}) == 1
        assert len({r['width'] for r in group}) == 1
        digests = {r['pdf'] for r in group if r['pdf']}
        assert len(digests) <= 1
        copies.update(digests)
        receipts.add(group[0]['receipt'])
        screens[group[0]['width']] += 1
    assert len(receipts) == 97
    observed = Counter(r['observation'] for r in proof.values() if r['outcome'] == 'miss')
    assert observed == {'window': 9, 'unselected': 2, 'unresolved': 27}
    multi = sum(r['comparison']=='direct' and int(r['choices'])>1 for r in proof.values())
    assert multi == 26
    withheld = sum(r['outcome']=='manual' and r['comparison']=='direct' and int(r['choices'])==1 for r in proof.values())
    assert multi + withheld + 7 == groups['manual']
    roles = [r for r in rows('positions-by-role') if r['gamma'] == r['margin'] == 'reply']
    assert len(roles) == 19 and all(r['gamma_flag'] == 'p' and r['final'] == 'omit' for r in roles)
    assert Counter(r['assisted'] for r in roles) == {'review': 16, 'omit': 3}
    a = rows('places-core')
    alone = [r for r in a if r['final']=='..' and r['margin']!='..']
    subset = reference(alone)
    assert len(alone)==1558 and len(subset)==532 and sum(t['margin']=='==' for t in subset)==531
    assert len(pick(subset,'ew'))==185 and all(t['margin']=='==' for t in pick(subset,'ew'))
    assert sum(t['final']=='==' and t['margin']=='..' for t in a)==327
    return {'counts':dict(groups),'by_type':{k:dict(v) for k,v in by_type.items()},'screens':dict(screens),
            'multiple_targets':multi,'other_manual':withheld,'no_alert':dict(observed),
            'exported_documents':len(copies),'checked_documents':len(by_source)}

if __name__ == '__main__':
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    records = json.loads((ROOT / 'checksums.json').read_bytes())
    for name, fingerprint in records.items():
        assert Path(name).name == name and sha(ROOT / name) == fingerprint, name
    result = summarize()
    print(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True))
    assert result == json.loads((ROOT / 'summary.json').read_bytes())
    if len(sys.argv) == 2:
        assert sha(Path(sys.argv[1])) == VERSION
    print("Verified all paired tables and recomputed counts.")
