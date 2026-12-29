"""Import the missing PyMuPDF alias without changing the pinned study, order or inputs."""
import guide_sight as v
from acl_blind import fitz
v.fitz=fitz
if __name__=='__main__':
    cfg=v.study()
    assert cfg[0]=='e88243f5abc77b52300ad2ab209648e40e3f3c33f2f95634bc4a3306428412b6'
    print('set',cfg[0],len(cfg[1]),len(cfg[2]),flush=True)
    if v.sys.argv[1]=='stage':
        v.gather(*cfg)
        v.render(*cfg)
    elif v.sys.argv[1]=='judge':v.judge(cfg,''.join(v.sys.argv[2:]))
    else:raise ValueError('stage or judge')
