"""Summarise GPO typography and XML positions. No matcher or reference export."""
from pathlib import Path
from collections import defaultdict,Counter
from xml.etree import ElementTree as ET
import os,sys,fitz,re,json
from unicodedata import normalize
root=Path(__file__).resolve().parent/'volumes'
def num(s):
 return int(s)if s and re.fullmatch(r'\d{1,4}',s)else 0
def text(node):
 return ' '.join(''.join(node.itertext()).split())
def pdfmap(pdf):
 m=defaultdict(list)
 for pg in pdf:
    ls=[x.strip()for x in pg.get_text().splitlines()[:3]]
    for t in ls[:1]:
        v=num(t)
        if v:m[v].append(pg.number)
    pg=None
 use={k:t[0]for k,t in sorted(m.items()) if len(t)==1}
 return use
def xmlmap(file):
 page=0;sec=None;paras=[];heads=defaultdict(list)
 xml=ET.fromstring(file.read_bytes())
 pages={}
 for node in xml.iter():
    if node.tag=='PRTPAGE':page=num(node.get('P'))
    if node.tag=='P':pages[node]=page
 for sec in xml.iter('SECTION'):
    name=''.join(sec.findtext('SECTNO','').split())
    if not name:continue
    name=name.replace('§','')
    heads[name].append(sec.findtext('SUBJECT',''))
    for n,p in enumerate(sec.findall('P')):
        ts=text(p)
        if ts:paras.append((name,pages[p],ts))
 return heads,paras
def collect(file):
 h,p=xmlmap(file)
 counts=Counter(q for _,q,_ in p)
 print(file.stem,'xml',len(h),len(p),min(counts),max(counts),counts[0], 'dup',sum(1 for v in h.values()if len(v)>1),'first',p[0][0:2],flush=True)
 with fitz.open(file.with_suffix('.pdf'))as d:
    m=pdfmap(d);print('map',len(m),len(d),'ordinal',Counter(v-k for k,v in m.items()).most_common(4),'no label',sum(1 for s,p,t in p if p not in m),flush=True)
 return h,p
if __name__=='__main__':
 for v in ('36-vol1','14-vol2','37-vol1','49-vol1'):
    a,b=[root/f'CFR-{year}-title{v}.xml' for year in (2024,2025)]
    if a.is_file()and b.is_file():
       h,l=collect(a);k,r=collect(b)
       old=set((s,t)for s,p,t in l);new=set((s,t)for s,p,t in r)
       print(v,'common',len(old&new),'old_only',len(old-new),'gone',len([s for s,p,t in l if s not in k]),'new_only',len(new-old),flush=True)
       print('tag overlap',len(set(h)&set(k)), 'twin',sum(n>1 for n in Counter(t for s,p,t in l if len(t)>70).values()),flush=True)
