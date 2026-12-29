from bind40_make import step
def add(s,code):
    code,runs=code.split('// FROZEN RUNS\n')
    s=step(s,'// CFF 1.0 sections 4–16 (Adobe TN 5176). Only the name-keyed structure\n// with one private dictionary is admitted.', '// Adobe TN 5176. One name-keyed or restricted single-FD CID-keyed face.\n// Require complete, supported sections.')
    s=step(s,'if(priv)need((op>=6', 'if(priv===true)need((op>=6')
    s=step(s,'else need(op<=5||(op>=13&&op<=18)||(op>=1200&&op<=1208));',
      '''else need(op<=5||(op>=13&&op<=18)||(op>=1200&&op<=1208)||
          (priv==="face"?op===1238:op>=1230&&op<=1237));''')
    first='  if(root.has(15)){'
    s=step(s,first,code+'\n'+first)
    s=step(s,'      const da=noteTextProgram(raw,{},true).bytes;', '''      // Some exports double the leading delimiter of a Base 14 font
      // name. Repair only this isolated token in a complete, known DA.
      const repair=/^\\/\\/Helvetica [1-9]\\d?(?:\\.\\d{1,4})? Tf 0 g$/.test(String.fromCharCode(...raw));
      const da=noteTextProgram(repair?raw.slice(1):raw,{},true).bytes;''')
    needle='  async function recoverTypewriter(bytes,fonts,hint,resources){'
    s=step(s,needle,runs+'\n'+needle)
    s=step(s,'    if(restore)return recoverTypewriter(bytes,fonts,restore,resources);',
        '''    if(restore?.local)return localTypewriter(bytes,fonts,restore,resources);
    if(restore)return recoverTypewriter(bytes,fonts,restore,resources);''')
    s=step(s,'''    if(note&&hint)inkRequire(!group&&!matrix&&closeShape(bbox,hint.rect)&&
      r.keys().length===1&&r.has(lib.PDFName.of("Font")));''',
      '''    if(note&&hint){
      inkRequire(!group&&r.keys().length===1&&r.has(lib.PDFName.of("Font")));
      if(matrix&&identicalArray(matrix,[1,0,0,1,0,0])&&get(hint.d,"RC")){
        inkRequire(bbox[0]===0&&bbox[1]===0&&[0,1].every(i=>Math.abs(bbox[i+2]-hint.rect[i+2]+hint.rect[i])<.004));
        hint.local=true;
      }else inkRequire(!matrix&&closeShape(bbox,hint.rect));
    }''')
    s=step(s,'        row.penPictures=pens.filter','        row.rebuiltText=pens.filter(p=>p.rebuilt).length;\n        row.penPictures=pens.filter')
    s=step(s,'+(row.penPictures?', '''+(row.rebuiltText?
    " 原文本框缺少默认字样，已按原版文字和排版还原。修改文字前请核对字体。":"")+(row.penPictures?''')
    slot='    const parts=t.replace(/<<|>>|'
    s=step(s,slot,r'''    // A subset of readers omits the slash on this one literal name.
    // Regenerate the exact Identity-H preamble only. Do not add a new
    // executable name to the accepted CMap instructions.
    t=t.replace(/\/CMapName\s+\/Adobe-Identity-H\s+def\s+CMapType\s+2\s+def\s+1\s+begincodespacerange\b/u,
      "/CMapName /Adobe-Identity-H def /CMapType 2 def\n1 begincodespacerange");
'''+slot)
    s=step(s,'            if(row.type!=="FreeText"&&(row.type!=="Ink"||mount||scan||',
       '''            // A separate, clipped pen picture is left behind explicitly.
            // Require a static, unchanged sheet and isolated drawings.
            const clipped=error?.croppedPaper&&row.type==="Drawing"&&!mount&&!scan&&j>=0&&
              !a.pages[i].dynamic&&!b.pages[j].dynamic&&!b.outputUnavailable&&
              row.strokes.every(t=>t.type==="Square"&&!t.replyTo&&!t.replies?.length);
            if(!clipped&&row.type!=="FreeText"&&(row.type!=="Ink"||mount||scan||''')
    s=step(s,'          blocked(leftBehind,row.type==="Ink"?"ink_unsupported":"text_box_complex");',
      '          blocked(leftBehind,row.type==="FreeText"?"text_box_complex":row.type==="Drawing"?"paper_clipped":"ink_unsupported");')
    s=step(s,'  ink_unsupported:', '  paper_clipped:"这张手绘图有笔迹超出显示区域，已留在原稿。",\n  ink_unsupported:')
    return s
