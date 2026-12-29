"""Resume the last-batch coordinate control without trying to repeat align.
The existing page_box run uses run.py (no 'mode' field in run.json).
Only call the registered exact alternative from cloner_modes.py.
"""
from final50_gate import DATA,launch,indexed,read
import cloner_modes as c
assert c.modes==dict(align='page_box',exactmap='exact')
for d,files,sigs in indexed('hold'):
    rec=read(DATA/'outputs/align'/d.name/'run.json')
    assert rec['input_sha256']==sigs
assert c.available is indexed
c.modes={'exactmap':c.modes['exactmap']}
launch('exactmap')
