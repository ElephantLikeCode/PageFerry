"""Controlled highlights on authored, fictional revision pairs only.
Freeze before implementing value matching. The old value in a note is a
prompt to re-read, not proof the note is false. This is not a paper score.
"""
from pathlib import Path
import fitz,hashlib,re,json,sys,os,random
def save(f,obj):
 raw=(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 if not f.is_file():f.open('xb').write(raw)
 assert f.read_bytes()==raw
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def norm(s):return re.sub(r'\s+','',s)
english='valley ridge terrace inlet bridge outlet plateau stream summit entrance dam lock channel marsh lake garden canopy pier harbor courtyard north south coast bank'.split()
chinese=list('川湖河港西南北东风雨山湾田林岛沙堤岸坡堰桥溪泉谷')
# One of each construction per booklet. Risk indicators are expected
# only for a note that actually quotes an amount changed in this sentence.
positive=('simple','new-unit','before','two-figures','other-edits','range-upper','far','signed','same-number-unit','percent','inequality','spacing')
negative=('intact','next-sentence','unrelated-note','other-unit','other-number','unchanged-of-two','repeated','reflow','unrelated-page','note-substring','comma-invariant','detached')
def item(batch,kind,idx):
 zh=batch>=4
 label=chinese[idx]+'站' if zh else english[idx].title()+' station'
 quote=(label+'的校准值')if zh else 'the '+label+' estimate'
 base=batch*4+idx+10
 a=f'{base}.2';b=f'{base+3}.6'
 unit=['mm','km','cm','ms','毫米','秒'][batch]
 alt=['cm','m','mm','s','厘米','毫秒'][batch]
 old=a+' '+unit;new=b+' '+unit
 x,y=old,new
 prefix,post=('汇总后，','，随后存档。')if zh else ('After quality checks, ',' for the final report.')
 clause='记录为'if zh else ' was recorded as '
 extra='复测已完成。' if zh else ' The independent check was completed.'
 left=prefix;right=clause+'{x}'+post
 newleft,newright=left,right
 comment='复核插图，标作 {v}。' if zh else 'Use {v} in the figure caption.'
 if kind=='new-unit':new=b+' '+alt
 if kind=='same-number-unit':new=a+' '+alt
 if kind=='before':
  left=newleft='第一个读数为 {x}，这也是'if zh else 'The field log gives {x} for '
  right=newright='。' if zh else ' in the revised summary.'
 if kind in ('two-figures','unchanged-of-two'):
  left=newleft='经过 45 秒的等待后，' if zh else 'Following a 45 s pause, '
 if kind=='other-edits':
  newleft='第二轮汇总后，' if zh else 'After further checks, '
  newright=clause+'{x}'+('，并已入档。'if zh else ' for the revised report.')
 if kind=='range-upper':
  right=newright=('范围在 1.1 '+unit+' 至 {x} 之间。' if zh else ' ranged from 1.1 '+unit+' to {x} on the chart.')
 if kind=='far':
  right=newright=('按研究小组在当天记录的全部观测结果和原先选定的标准方法重新计算，结果为 {x}。' if zh else ' for readings captured by the secondary instrument during the last cycle of the winter survey was {x}.')
 if kind=='signed':old='-'+old
 if kind=='percent':old=a+'%';new=b+'%'
 if kind=='inequality':old='< '+old;new='> '+a+' '+unit
 if kind=='spacing':old=a+unit;new=b+unit
 if kind in ('intact','reflow','next-sentence','unrelated-page','detached','comma-invariant'):new=old
 memo=old
 if kind=='spacing':memo=a+' '+unit
 if kind=='unrelated-note':comment='讨论误差来源。'if zh else 'Discuss the cause of the variation.'
 if kind=='other-unit':memo=a+' '+alt
 if kind=='other-number':memo='7.14 '+unit
 if kind=='unchanged-of-two':memo='45 秒'if zh else '45 s'
 if kind=='note-substring':memo='1'+a+' '+unit
 if kind=='repeated':
  right+=('原始值为 {x}。'if zh else ' The calibration value was {x}.')
  newright=clause+'{x}'+post+('原始值为 '+old+'。'if zh else ' The calibration value was '+old+'.')
  # Use a single, compound sentence for this ambiguity control.
  right=right.replace('。原始','，原始').replace('report. The','report and the')
  newright=newright.replace('。原始','，原始').replace('report. The','report and the')
 if kind=='next-sentence':
  extra=' 仪器的量程是 38 mm。' if zh else ' Its full scale was 38 mm.'
 if kind=='unrelated-page':
  left=newleft='在第三页的结果中，' if zh else 'In the results on page three, '
  newleft='在第五页的结果中，' if zh else 'In the results on page five, '
 if kind=='comma-invariant':
  old=a+' '+unit;new=a+unit
 if kind=='detached':
  left=newleft='这一轮，' if zh else 'For this sample, '
  right=newright='已列入最终附表。' if zh else ' was added to the final appendix.'
  extra=' 下一站为 '+old+'。' if zh else ' The next station recorded '+old+'.'
 def text(newer):
  final=extra
  if newer and kind=='next-sentence':final=extra.replace('38 mm','44 mm')
  if newer and kind=='detached':final=extra.replace(old,b+' '+unit)
  return (((newleft if newer else left)+quote+(newright if newer else right)).replace('{x}',new if newer else old)+final)
 note=label+' · '+comment.format(v=memo)
 return dict(kind=kind,goal=kind in positive,source=text(False),dest=text(True),quote=quote,
             value=memo,revised=new,note=note,zh=zh)
def lines(s,zh,width):
 if zh:
  # Allow fixed wrapping, avoiding splits inside non-CJK tokens or boxed phrases.
  parts=re.findall(r'[\u3400-\u9fff]站的校准值|[<>-]? ?[0-9.]+ ?[a-zA-Z%]*|.',s)
  limit=29 if width<457 else 34
  line=''
  for t in parts:
   if len(line+t)>limit:yield line.rstrip();line=''
   line+=t
  if line:yield line.strip()
 else:
  font='tiro';size=13
  # Keep the selected noun phrase in a single line; the surrounding claim can wrap.
  parts=re.findall(r'the [A-Z][a-z]+ station estimate|[^ ]+',s)
  line=''
  for word in parts:
   test=(line+' '+word).strip()
   if fitz.get_text_length(test,fontname=font,fontsize=size)>width and line:
    yield line;line=word
   else:line=test
  if line:yield line
def build(d,batch):
 d.mkdir(exist_ok=True,parents=True)
 cases=list(positive+negative)
 random.Random(2147+batch).shuffle(cases)
 items=[item(batch,c,i)for i,c in enumerate(cases)]
 assert len({r['note']for r in items})==24
 for new,name in [(False,'old.pdf'),(True,'new.pdf')]:
  doc=fitz.open()
  pages=[items[i:i+4]for i in range(0,24,4)]
  if new and batch in (1,3,5):
   p=doc.new_page(width=595,height=842)
   p.insert_text((57,112),'Revision notes',fontname='tiro',fontsize=31)
   p.insert_text((57,148),'This working copy includes one additional cover sheet.',fontsize=12)
  for g,group in enumerate(pages):
   p=doc.new_page(width=595,height=842)
   off=0 if not new else (6 if batch%2==0 else 23)
   p.insert_text((52,45),'FIELD STUDIES     /     CALIBRATION REPORT      '+str(batch+1),fontsize=9)
   p.insert_text((442,45),('REVISION B'if new else 'REVISION A')+'     /     '+str(p.number+1),fontsize=9)
   p.draw_line((52,58),(544,58),width=.5)
   p.insert_text((52,96),'Observation records',fontname='tiro',fontsize=23)
   for n,rec in enumerate(group):
    zh=rec['zh']; top=154+n*161+off
    p.insert_text((52,top-23),f'LOG  {g*4+n+1:02d}',fontsize=9,color=(.14,.33,.38))
    sample=rec['dest'if new else'source']
    width=389 if new else 475
    for i,line in enumerate(lines(sample,zh,width)):
     assert i<6,(batch,n,line)
     p.insert_text((53+off,top+i*20),line,fontname='china-s'if zh else'tiro',fontsize=12 if zh else 13)
    targets=p.search_for(rec['quote'],quads=True)
    assert len(targets)==1,(batch,g,n,len(targets),rec['quote'],p.get_text()[-212:])
    quad=targets[0]
    assert quad.rect.x1<556
    rec['to'if new else'from']=[p.number,list(quad.rect)]
    if not new:
     mark=p.add_highlight_annot(quad)
     mark.set_info(title='Reader',content=rec['note'])
     mark.update()
    assert norm(sample)in norm(p.get_text()),(batch,n,norm(sample),norm(p.get_text())[-107:])
   assert all(x[2]<588 and x[3]<842 for x in p.get_text('words'))
  f=d/name
  buf=doc.tobytes(garbage=4,deflate=True,no_new_id=True)
  if not f.exists():f.open('xb').write(buf)
  assert f.read_bytes()==buf
  doc.close()
 save(d/'truth.json',items)
 save(d/'keys.json',[r['note']for r in items])
 hashes=[sha(d/f)for f in ('old.pdf','new.pdf')]
 lock=dict(personal=False,group='controls',n=24,input_sha256=hashes,gold=sha(d/'truth.json'),ids=sha(d/'keys.json'))
 save(d/'lock.json',lock)
 return dict(status='ok',n=24,input=hashes,truth=lock['gold'],lock=sha(d/'lock.json'))
if __name__=='__main__':
 dest=Path(sys.argv[1])
 records={}
 for b in range(6):
  key=f'fx{b+1:02d}'
  records[key]=build(dest/'pairs'/key,b)
 save(dest/'ready.json',dict(source=sha(Path(__file__)),records=records,
   method='Six fictional booklets, 12 positive / 12 controls each. Exact new location is the marked noun phrase. Positive = single explicit value or operator in the note changed in the selected sentence. Repeated amount remaining in the same sentence = ambiguous, no specific assertion. Plain omission, review, placement and note alert are separate. English and Chinese notes. No claims of real-world prevalence.'))
 print(sha(dest/'ready.json'))
