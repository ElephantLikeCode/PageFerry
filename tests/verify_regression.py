import json,os,sys,pathlib
root=pathlib.Path(os.environ["PF_AUDIT"])
sys.path.insert(0,str(root/"audit"))
from score import observe,centers,classify,fitz
fixture=json.loads((root/"fixtures/unseen.json").read_text(encoding="utf8"))
goal={r['uid']:r for r in fixture['rows'] if r['group']=='fresh-rewrite'}
observed=observe('qa/only-twelve.pdf')
orig=observe(root/fixture['old'])
doc=fitz.open(root/fixture['new'])
assert set(goal)==set(observed) and len(goal)==12
report=[]
for k in goal:
    row=goal[k]
    result=observed[k]
    grade=classify(row,result,lambda p:centers(doc[p-1]))
    assert grade[0]=='exact',(k,grade)
    assert result['content']==orig[k]['content']
    assert result['title']==orig[k]['title']
    report.append(dict(id=k,old=row["old"],new=row["page"],expected_chars=grade[1],missing=grade[2],extra=grade[3]))
pathlib.Path('qa/twelve-check.json').write_text(json.dumps(report,indent=2))
print('Confirmed',len(report),'of 12; exact page, complete glyph coverage, no extra glyphs. Comments and authors preserved.')
