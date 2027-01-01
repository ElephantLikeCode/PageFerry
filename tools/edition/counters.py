"""English UI counters and labels, applied only to audited JS expressions.

The inputs are the interface strings produced by english.py. Do not run a
plural correction over rendered DOM text or over an annotation's contents.
"""


def counts(page):
    def change(before, after, times=1):
        nonlocal page
        if page.count(before) != times:
            raise ValueError(f"English count ({page.count(before)} != {times}): {before}")
        page = page.replace(before, after)

    # Short commands, file names and the review strip.
    change('book.count+"</h3><p style=', 'enCount(book.count,"page")+"</h3><p style=')
    change('page+" · p. "+(r.index+1)+" notes"', 'page+" · Annotation "+(r.index+1)')
    change('const unit=rows.some(r=>r.strokes)?" items":" notes";\n    decisionCount',
           'const unit=rows.some(r=>r.strokes)?"item":"note";\n    decisionCount')
    change('auto+unit+". Spot-check', 'enCount(auto,unit)+". Spot-check')
    change('"Spot-check "+auto+unit', '"Spot-check "+enCount(auto,unit)')
    change('" Including "+carried+" notes with different values."',
           '" · Values to check: "+carried')
    change('"Compare marks"+count+" pending"', '"Compare marks, "+count+" pending"')
    change('"Review record · "+unusual.length+" notes"', '"Review record · "+unusual.length')
    change('"+batch.length+(batch.some(r=>r.strokes)?" items":" notes")',
           '"+enCount(batch.length,batch.some(r=>r.strokes)?"item":"note")')
    change('r.pens.length+" marks"', 'enCount(r.pens.length,"mark")')
    change('r.replies.length+" replies. Open Compare to read them."',
           'enCount(r.replies.length,"reply","replies")+". Open Compare to read the thread."')
    change('Skip "+also.length+" similar items', 'Skip "+enCount(also.length,"similar item")+"')
    change('row.pens?"Choose the new page for this group of "+sheetLabel(row)+" marks":"This group"+sheetLabel(row)+"Leave in original"',
           'row.pens?sheetLabel(row)+" · Choose a page in the revision":sheetLabel(row)+" · Leave in original"')
    change('reason+"（"+label+", item "+(c.to.page+1)', 'reason+" ("+label+", p. "+(c.to.page+1)')
    change('s?rangePages(s):"？"', 's?rangePages(s):"?"')
    change('unit=rows.some(r=>r.strokes)||auto!==objects?" items":" notes"',
           'unit=rows.some(r=>r.strokes)||auto!==objects?"item":"note"')
    change('auto+unit+(auto!==objects?"（"+objects+" marks)":"")',
           'enCount(auto,unit)+(auto!==objects?" ("+enCount(objects,"mark")+")":"")')
    change('(rows.length-done)+unit:project.b.signed', '(rows.length-done):project.b.signed')
    for name, value in (('rows.length','annotation'),('picked','note'),('(n-done)','note')):
        change(name+'+(rows.some(r=>r.strokes)?" items":" '+value+'s")',
               'enCount('+name+',rows.some(r=>r.strokes)?"item":"'+value+'")')
    change('kept+(grouped?" items":" notes")','enCount(kept,grouped?"item":"note")')
    change('amount+" marks"', 'enCount(amount,"mark")', 3)
    change('k+" annotations"', 'enCount(k,"annotation")')
    change('k+" notes"', 'enCount(k,"note")')
    change('+n+" notes"', '+enCount(n,"note")', 6)
    change('"Check by name · "+groups.length+" groups"', '"Check by name · "+enCount(groups.length,"group")')
    change('sheet.groups.length+" groups"', 'enCount(sheet.groups.length,"group")')
    change('n+" marks still match, but the name changed"', '"Matching marks with a name change: "+n')
    change('g.matches.length+" notes</small>', 'enCount(g.matches.length,"note")+"</small>')
    change('(anchor?"Keep consecutive pages":"Keep in this order")+(n>1?" "+n+"":"This page")',
           'n===1?"Keep this page":(anchor?"Keep consecutive pages":"Keep in this order")+" · "+n')
    change('"<p>These "+n+" pages contain "+marks+" marks. Only the pages listed will be affected.',
           '"<p>"+enCount(marks,"mark")+" on "+enCount(n,"page")+". Only the pages listed will be affected.')
    change('tags+" tagged notes"', 'enCount(tags,"tagged note")')
    change('skipped+" notes will omit these fields"', 'enCount(skipped,"note")+" will omit these fields"')
    change('(kept+edited)+" notes"', 'enCount(kept+edited,"note")')
    change('open+" notes"', 'enCount(open,"note")')
    change('skipped+" notes"', 'enCount(skipped,"note")')
    change('edited+" notes. Original bylines retained."', 'enCount(edited,"note")+". Original bylines retained."')
    change('count+"  marks. Open the matching revision', 'enCount(count,"mark")+". Open the matching revision')
    change('"The revision has no text layer."+pending.length+" marks have no verified position and will be excluded."',
           '"The revision has no text layer. Excluded marks without a verified position: "+pending.length+"."')
    for ref in ('b.failed.length','project.a.failed.length'):
        change(ref+'+" pages without extractable text."', 'enCount('+ref+',"page")+" without extractable text."')

    # Repeated quotations, page groups, the reading list and saved progress.
    for ref in ('items.length','tally','count','entries.length','all.length','selectedIds.size',
                'list.length','(rows.length-n-pending)','pending','size'):
        change('+'+ref+'+" notes"', '+enCount('+ref+',"note")')
    change('matches.length+" notes"', 'enCount(matches.length,"note")')
    change('rows.length+" notes"', 'enCount(rows.length,"note")', 2)
    change('items.length+" items →"', 'enCount(items.length,"item")+" →"', 2)
    change('count+"  items awaiting confirmation.', 'enCount(count,"item")+" awaiting confirmation.')
    change('list.length+" matches. Choose one to preview."', 'enCount(list.length,"match","matches")+". Choose one to preview."')
    change('"+recheck+" annotations need a new location check and are pending again.',
           'Annotations returned to pending for another location check: "+recheck+".')
    change('recheck+" annotations."', 'enCount(recheck,"annotation")+"."')
    change('changes.filter(x=>x.action==="keep").length+" confirmed marks will replace',
           'enCount(changes.filter(x=>x.action==="keep").length,"confirmed mark")+" will replace')
    change('same.length+" matches with this number"', 'enCount(same.length,"match","matches")+" with this number"')
    change('"Another "+(pending-list.length)+" items remain pending."', '" Still pending: "+(pending-list.length)+"."')
    change('r.strokes.length+" marks will follow', 'enCount(r.strokes.length,"mark")+" will follow')
    change('r.strokes.length+" ink marks retain original coordinates."',
           '"Ink marks at their original coordinates: "+r.strokes.length+"."')
    change('"+source.failed+" pages had extraction problems.', '"+enCount(source.failed,"page")+" had extraction problems.')
    change('"+(source.empty-source.failed)+" pages without readable text. They may be images or blank."',
           '"+enCount(source.empty-source.failed,"page")+" without readable text. Check for scans or blank pages."')
    change('i+" / "+n+(which==="match"||which==="geometry"?" notes":"")',
           'i+" / "+n+(which==="match"||which==="geometry"?(n===1?" note":" notes"):"")')

    # Never put a count-dependent noun into a shared, precomputed suffix.
    change('n+(pens.length?" items":" annotations")', 'enCount(n,pens.length?"item":"annotation")')
    change('+notes+" replies"', '+enCount(notes,"reply","replies")')
    change('new Set(pens.map(r=>r.page)).size+" pages with "+penCount+" ink marks, drawings or text boxes.',
           'enCount(new Set(pens.map(r=>r.page)).size,"page")+". Ink marks, drawings and text boxes: "+penCount+".')
    change('edits.length+" insertion marks "', 'enCount(edits.length,"insertion mark")+" "')
    change('children+" linked strikeouts"', 'enCount(children,"linked strikeout")')
    change('"+recordOnly+" items are record-only and excluded from automatic selection.',
           'Record-only items excluded from automatic selection: "+recordOnly+".')
    change('auto+(pens.length?" items":" notes")', 'enCount(auto,pens.length?"item":"note")')
    change('(n-auto)+(pens.length?" items":" notes")', 'enCount(n-auto,pens.length?"item":"note")')
    change('skipped+unit+" skipped, "+open+unit+" pending.', 'skipped+" skipped, "+open+" pending.')
    change('order.length+" changed pages"', 'enCount(order.length,"changed page")')
    change('objects===count?" annotations":" marks ("+count+" items)"',
           'objects===count?(count===1?" annotation":" annotations"):" marks ("+enCount(count,"item")+")"')
    change('unsettled+" items excluded.', 'enCount(unsettled,"item")+" excluded.')
    change('Math.floor(i)+" / "+n+" items"', 'Math.floor(i)+" / "+enCount(n,"item")')
    change('picked.size+" pages. The copy', 'enCount(picked.size,"page")+". The copy')
    change('"Download requested for the full revision."+selected.length+" pages have removable stamps. Open and check them."',
           '"Download requested. Pages with removable stamps: "+selected.length+". Check the complete revision."')
    change('job.a.count+" pages. Found "', 'enCount(job.a.count,"page")+". Found "')
    change('names+" bylines"', 'enCount(names,"byline")')
    change('label+"，"+(marked?', 'label+", "+(marked?')
    change('z[0]+"，"+where', 'z[0]+", "+where')
    change('t.count+" candidates."+places', 't.count+" candidates. "+places')
    change('row.choices.length+" locations"', 'enCount(row.choices.length,"location")',2)
    change('row.choices.length+" places"', 'enCount(row.choices.length,"location")')
    change('boxes.length+" areas."+(head?', 'enCount(boxes.length,"area")+". "+(head?')
    change('counts[2*i-1]+" characters"', 'enCount(counts[2*i-1],"character")')
    change('r.strokes.length+" drawings will have', 'enCount(r.strokes.length,"drawing")+" will have')
    change('coordinates."+r.ranges.length+" parts', 'coordinates. "+r.ranges.length+" parts')
    return page + '\nfunction enCount(n,one,many=one+"s"){return n+" "+(n===1?one:many)}\n'
