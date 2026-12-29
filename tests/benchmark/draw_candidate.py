"""A thin command-line entry point for a candidate locked after the controls.
Supply the missing standard-library name to the historical registration.
The signed drawing_run.py file must not be changed.
"""
import sys,re
import drawing_run
if __name__=='__main__':
    drawing_run.re=re
    tag,phase=sys.argv[1:]
    assert re.fullmatch(r'pf09[2-9]',tag) and phase in ('all','design')
    drawing_run.run(tag,phase)
