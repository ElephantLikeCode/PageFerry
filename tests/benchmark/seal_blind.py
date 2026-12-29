"""Seal in-house classifications before reading row-level tool outputs.
Run from the proceedings workspace after inspecting the redacted images.
"""
import sys
from collections import Counter
from acl_fetch import base, read, pin, sha
p=base/'blind'
def seal(groups):
    labels={'y':'same','?':'inconclusive','c':'surface','l':'lexical','h':'hyphen'}
    ledger=read(p/'index.json')
    items=ledger['records']
    order=read(p/'order.json')
    assert len(items)==304 and set(order)=={k for k,v in items.items() if 'target'in v and not v.get('unseen')}
    assert all(len(v)==9 for v in groups[:-1])
    assert len(order)==sum(map(len,groups))
    choices={}
    for k,v in zip(order,''.join(groups)):
        allowed={'candidate':'y?','editorial':'cl?','joined':'h?'}[items[k]['result']]
        assert v in allowed,(k,v,allowed)
        choices[k]=labels[v]
    proof=dict(protocol=sha(p/'protocol.json'),index=sha(p/'index.json'),order=sha(p/'order.json'),
        mechanism='in-house image review before position join',classes=choices)
    print(pin(p/'decisions.json',proof))
    print(Counter((r['kind'],r['result']) for r in items.values()))
    print(Counter(choices.values()))
if __name__=='__main__':seal(sys.argv[1:])
