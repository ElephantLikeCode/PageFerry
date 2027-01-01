"""UI-only localization. The pinned build guarantees the literal positions.

The keys of messages.json are the original UI strings. Each value contains the
English label followed by the positions of the corresponding JS string nodes
(start and length in UTF-16 code units). Those slots were selected from the
parsed module. Do not do a global find and replace: identical words are used
by the document matcher and by some reviewer and chapter heading rules.
"""
import base64
import json
import re
from pathlib import Path

HERE=Path(__file__).resolve().parent
SAMPLES=HERE.parents[1]/"examples"
CJK=re.compile("[\u3400-\u9fff]")


def labels(html):
    table=json.loads((HERE/"labels.json").read_bytes())
    def local(match):
        key=match.group().strip()
        if not CJK.search(key):return match.group()
        if key not in table:
            raise ValueError("Missing English interface label: "+key[:64])
        return match.group().replace(key,table[key])
    text=re.sub(r'[^<>"\n]+',local,html)
    text=text.replace('<html lang="zh-CN">','<html lang="en">')
    text=text.replace('lang="en" hreflang="en" href="en/index.html">English',
                      'lang="zh-CN" hreflang="zh-CN" href="../index.html">中文')
    text=text.replace('href="proof/compare.html"','href="../proof/compare.en.html"')
    return text


def messages(script):
    table=json.loads((HERE/"messages.json").read_bytes())
    locations=[]
    for key,(value,spans) in table.items():
        escaped=json.dumps(value,ensure_ascii=False).replace("<","\\x3c") if "</script" in value.lower() else json.dumps(value,ensure_ascii=False)
        body=escaped.encode("utf-16-le")
        locations.extend((a,a+length,body) for a,length in spans)
    src=script.encode("utf-16-le")
    out=bytearray()
    last=0
    for a,b,body in sorted(locations):
        if a<last or src[a*2:b*2:2][:1] not in (b'"',b"'") or src[a*2]!=src[b*2-2]:
            raise ValueError("Invalid UI slot at "+str(a))
        out.extend(src[last*2:a*2])
        out.extend(body)
        last=b
    out.extend(src[last*2:])
    return out.decode("utf-16-le")


def examples(script):
    for name in ("harbour","reviewers"):
        for edition in ("old","new"):
            src=SAMPLES/f"{name}-{edition}.pdf"
            dst=SAMPLES/"en"/src.name
            enc=lambda f:base64.b64encode(f.read_bytes()).decode("ascii")
            if script.count(enc(src))!=1:
                raise ValueError("Unexpected sample: "+name)
            script=script.replace(enc(src),enc(dst))
    return script


def wording(page):
    """Disambiguate shared counters and label fragments before bundling."""
    parts=(
        ("\"  Original \"+(r.from.page+1)",
         "\"  Original p. \"+(r.from.page+1)"),
        ("\"Revision \"+(h.page+1)",
         "\"Revision p. \"+(h.page+1)"),
        ("\"Quoted in response \"+(g.page+1)",
         "\"Response p. \"+(g.page+1)"),
        ("\"proofSource\",\"Original \"+(r.page+1)",
         "\"proofSource\",\"Original p. \"+(r.page+1)"),
        ("\"Original review · Revision \"+(ref.h.page+1)",
         "\"Original review · Revision p. \"+(ref.h.page+1)"),
        ("\"Quoted by author · Revision \"+(ref.g.page+1)",
         "\"Quoted by author · Revision p. \"+(ref.g.page+1)"),
        ("\"Revision \"+(f.span.page+1)",
         "\"Revision p. \"+(f.span.page+1)"),
        ("\"Keep item \"+(y.page+1)",
         "\"Keep on p. \"+(y.page+1)"),
        ("\"Keep item \"+(chosen(r).page+1)",
         "\"Keep on p. \"+(chosen(r).page+1)"),
        ("\"p. \"+(r.index+1)+\" annotations lack a valid destination.\"",
         "\"Annotation \"+(r.index+1)+\" lacks a valid destination.\""),
        ("\"p. \"+(r.index+1)+\" annotations extend past the page.\"",
         "\"Annotation \"+(r.index+1)+\" extends past the page.\""),
        ("\"p. \"+(r.index+1)+\" items  \"",
         "\"Annotation \"+(r.index+1)+\"  \""),
        ("\"p. \"+(r.index+1)+\" items · \"+(moved?\"Previous match \":\"Revision \")",
         "\"Annotation \"+(r.index+1)+\" · \"+(moved?\"Previous match, p. \":\"Revision p. \")"),
        ("\"p. \"+(row.index+1)+\" notes\"",
         "\"Annotation \"+(row.index+1)"),
        ("\"p. \"+num+\" notes\"+kindTitle(r)+\" destination\"",
         "\"Choose a location for annotation \"+num+\" (\"+kindTitle(r)+\")\""),
        ("\"p. \"+item.no+\" notes\"",
         "\"Annotation \"+item.no"),
        ("\"  Original \"+item.old+\"\"",
         "\"  Original p. \"+item.old"),
        ("item.target?\" → Revision \"+item.target",
         "item.target?\" → Revision p. \"+item.target"),
        ("\"Review item \"+(r.index+1)+\" notes\"",
         "\"Review annotation \"+(r.index+1)"),
        ("\"Edited: \"+source.failed",
         "\"\"+source.failed"),
        ("\"Edited: \"+(source.empty-source.failed)",
         "\"\"+(source.empty-source.failed)"),
        ("\"Edited: \"+same.length",
         "\"\"+same.length"),
        ("\"Edited notes \"+edited+\" notes\"",
         "\"Edited \"+edited"),
        ("source.page_count+\"</p>\"",
         "source.page_count+(source.page_count===1?\" page\":\" pages\")+\"</p>\""),
        ("\" annotations</b> on \"+info.annotated_pages+\" pages, plus \"+info.replies+\" replies.</div>\"",
         "(info.total===1?\" annotation\":\" annotations\")+\"</b> · Pages with notes: \"+info.annotated_pages+\" · Replies: \"+info.replies+\"</div>\""),
        ("\"This group\"+proofKinds[items[0].delta]+\"。\"",
         "\"This group · \"+proofKinds[items[0].delta]+\". \""),
        ("(g?\"This group\":\"\")+handoverFacts",
         "(g?\"This group · \":\"\")+handoverFacts"),
        ("\"Keep page\"+sheetLabel(row)",
         "\"Keep \"+sheetLabel(row).toLowerCase()"),
        ("\"Original\"+sheetLabel(row)",
         "\"Original \"+sheetLabel(row).toLowerCase()"),
        ("\"Revision before transfer\"+sheetLabel(row)",
         "\"Revision before transfer\""),
        ("\"Review\"+sheetLabel(r)+\"Page\"",
         "\"Review destination\""),
        ("r.strokes.length+\" items\"+sheetLabel(r)+\"mark\"",
         "sheetLabel(r)+\" · Marks: \"+r.strokes.length"),
        ("r.strokes.length+\" items\"+sheetLabel(r)+\"Marks stay in place.",
         "sheetLabel(r)+\" · Marks: \"+r.strokes.length+\". Marks stay in place."),
        ("\"The change is relative to the highlight, \"+where+\".\"+(unit?\"The revised unit \":\"The new value \")+\"is outside the highlight.\"+advice",
         "(unit?\"The unit\":\"The value\")+\" changed \"+where+\" the highlight. \"+advice"),
        ("\"The change is relative to the highlight, \"+y.side+\" and is outside the highlight.\"",
         "\"The value changed \"+y.side+\" the highlight. \""),
        ("startsWith(\"The change is relative to the highlight, \")",
         "startsWith(\"The value changed \")"),
        ("\"The change is relative to the highlight, \"+(where===\"after\"?\"after\":\"before\")+\" and is outside the highlight.\"",
         "\"The value changed \"+(where===\"after\"?\"after\":\"before\")+\" the highlight.\""),
        ("label+(pair?\"\":label===\"Revision\"?\"Candidate\":\"Annotations\")",
         "label+(pair?\"\":label===\"Revision\"?\" candidate\":\" annotations\")"),
        ("+q.after+\"」。\"",
         "+q.after+\"”.\""),
        ("+\"。\"+tail",
         "+\". \"+tail"),
        ("esc(tag)+\"。\"",
         "esc(tag)+\".\""),
        (">Check\"+esc(cues.join",
         ">Check \"+esc(cues.join"),
        ("word(full?pair.prefix:pair.short),\"。\"",
         "word(full?pair.prefix:pair.short),\".\""),
    )
    for source,dest in parts:
        if page.count(source)!=1:
            raise ValueError("Check English label "+source[:78])
        page=page.replace(source,dest)
    # Only UI separators. Do not change punctuation in document parsing.
    for source,dest in (
        ('"proofSource","Revision "+rangePages(span)','"proofSource","Revision p. "+rangePages(span)'),
        ('.join("，")','.join(", ")'),('.join("、")','.join(", ")'),
        ('totals)+"。"','totals)+"."'),('+"。"+ranges.join("。")','+". "+ranges.join(". ")'),
        ('。</p>', '.</p>'), ('。Links between', '. Links between'), ('。Open this file', '. Open this file'),
    ):
        page=page.replace(source,dest)
    return page
