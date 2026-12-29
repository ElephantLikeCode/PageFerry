"""Independent decoding and geometry check, blind to all algorithms.
Do not modify any reference or outcome. Short numbers and repeated references
are explicitly separated from the rest. Code stores counts and booleans only."""
from pathlib import Path
import sys,gc,collections,os,json,re,math,fitz,unicodedata,hashlib
import pypdfium2 as alt
import acl_fetch
from acl_fetch import sha,read,pin,here
base=acl_fetch.base=here/'annual'
from gold import lines,boxes,at,compact,rects,points_in
assert base==Path(os.environ['PF_LAB']).resolve()
assert sha(base/'registration.json')=='22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814'
try:altVersion=str(alt.PYPDFIUM_INFO)
except:altVersion='unknown'
def probe(d,file,items,side):
    # Independent renderer copies no pages into the record.
    result={};used=collections.defaultdict(dict);settings=side=='old'
    for i,v in items.items():
        if not settings and v['page']is None:continue
        k=v['source'] if settings else v['page']
        used[k][i]=v
    pdf=alt.PdfDocument(file)
    with fitz.open(file)as under:
        assert len(under)==len(pdf)==48
        for page,group in sorted(used.items()):
            doc=under[page];view=pdf[page];reader=view.get_textpage()
            w=view.get_width();h=view.get_height()
            assert abs(doc.rect.height-h)<.05 and abs(doc.rect.width-w)<.05 and doc.rotation==0
            a=lines(doc)
            # Unicode from PDFium is indexed by PDF character position,
            # including ligature expansions and inserted spaces.
            text=[];pos=[]
            for t in range(reader.count_chars()):
                code=alt.raw.FPDFText_GetUnicode(reader.raw,t)
                if not code or code>0x10ffff:continue
                c=chr(code)
                if not compact(c):continue
                l,b,r,y=reader.get_charbox(t)
                assert all(math.isfinite(v)for v in (l,b,r,y))
                text.append(c);pos.append(((l+r)*.5,h-(b+y)*.5))
            reader.close();view.close()
            notes={a.info['content']:rects(a)for a in doc.annots()}if settings else{}
            for i,mark in group.items():
                pts=mark['before']if settings else mark['after']
                boxes0=notes[i]if settings else boxes(a,pts)
                assert boxes0 and points_in(a,boxes0)==pts
                words=compact(at(a,pts))
                assert words
                spans=[tuple(q)for q in boxes0]
                chosen=[t for t,(x,y)in enumerate(pos)if any(l<=x<r and top<=y<bot for l,top,r,bot in spans)]
                derived=compact(''.join(text[j]for j in chosen))
                # A secondary diagnostic only. Some line-end hyphens are meaningful.
                exact=derived==words
                cached=compact(''.join(text))
                result[i]=dict(match=exact,ignoreHyphen=derived.replace('-','')==words.replace('-',''),delta=len(derived)-len(words),
                  present=words in cached,ambiguous=cached.count(words)>1,n=len(words))
            del a,doc,notes
    pdf.close()
    return result
def check():
    ref=read(base/'registration.json')
    audit=dict(script=sha(Path(__file__)),study=sha(base/'registration.json'),decoder=altVersion,mupdf=fitz.VersionBind)
    root=base/'decoder'
    key=pin(root/'before.json',audit)
    final={};totals=collections.Counter()
    for name,sig in ref['books'].items():
        d=base/'pairs'/name
        f=root/(name+'.json')
        lock=read(d/'lock.json');q=read(d/'truth.json')
        assert sha(d/'lock.json')==sig and sha(d/'truth.json')==lock['gold']
        assert [sha(d/(tag+'.pdf'))for tag in ['old','new']]==lock['input_sha256']
        if not f.exists():
            raw={s:probe(d,d/(s+'.pdf'),q,s)for s in ['old','new']}
            pin(f,dict(key=key,lock=sig,rows=raw))
        result=read(f);assert result['key']==key and result['lock']==sig
        final[name]=result['rows'];values=collections.Counter()
        for side in ['old','new']:
            assert set(final[name][side])=={k for k,v in q.items()if side=='old'or v['page']is not None}
            for i,v in final[name][side].items():
                values[side]+=1
                for field in ['match','ignoreHyphen','ambiguous','present']:values[side+'_'+field]+=int(v[field])
        totals.update(values)
        print(name,values['old_match'],values['old'],values['new_match'],values['new'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('decoder',pin(root/'all.json',dict(plan=audit,key=key,rows=final,counts=dict(totals))),dict(totals))
if __name__=='__main__':check()
