// Exercise the exact text gates shipped in both offline readers. No remote URLs,
// no third-party inputs. Only the named, locally generated declarations are loaded.
import fs from 'node:fs';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import strict from 'node:assert/strict';

const folder = path.resolve(process.argv[2] || 'dist/edition');
const source = name => fs.readFileSync(path.resolve('tools/edition', name), 'utf8').trim();

function once(script, head, tail) {
  const first = script.indexOf(head);
  strict.ok(first >= 0 && first === script.lastIndexOf(head), head);
  const stop = script.indexOf(tail, first + head.length);
  strict.ok(stop > first, tail);
  return script.slice(first, stop + tail.length);
}

for (const lang of ['zh', 'en']) {
  const html = fs.readFileSync(path.join(folder, lang === 'en' ? 'en/index.html' : 'index.html'), 'utf8');
  for (const name of ['byline.js', 'contents.js', 'edge.js', 'sentence.js', 'memos.js']) {
    const code = source(name);
    strict.equal(html.split(code).length, 2, lang + ' ' + name);
  }
  const declarations = [
    once(html, 'const {quoteEnclosure,citationSlot,citationEdge}=', '\n})();'),
    once(html, 'function stableTerms(', '\n}'),
    once(html, 'function oneCitation(', '\n}'),
    source('memos.js'), source('sentence.js'),
    '({sentenceEvidence, editionMemo})'
  ].join('\n');
  const {sentenceEvidence, editionMemo} = runInNewContext(declarations, {}, {timeout: 3000});
  const name = 'Lin Chang*, Mei Chen, 许舟';
  for (const note of [
    'Who wrote this?', 'Author order?', 'The first affiliation', 'Equal contribution?',
    'Whose work?', 'Footnote symbol', '共同第一？', '署名顺序', '核对通讯地址',
    '查一下作者', '星号变了', '许舟的工作？', 'Lin Chang', '图 3 的图题', '⚠\u200b'
  ]) strict.ok(editionMemo.aboutByline(note, name), note);
  for (const note of [
    'p. 24', 'pp. 24–29', 'figure 4', 'Table IV', 'Eq. 2', 'see next page',
    'page１２', '第 二 十 四 页', '后一个章节', '圖 3', '§ 7', '参见附表（二）', '页码有变'
  ]) strict.ok(editionMemo.refersToLayout(note), note);
  for (const note of ['', 'Compare the two readings.', '这个样本怎么选的？', '重读这段。']) {
    strict.ok(!editionMemo.aboutByline(note,name),note);
    strict.ok(!editionMemo.refersToLayout(note),note);
  }
  const pre='We followed the old route along the beach before class, carefully noting the time and the tide. When the lighthouse opened, the report on ';
  const post=' listed all the dates from the harbour log, and recorded the peak traffic. The team revisited this section the next morning, after the white gulls had left.';
  const zhLeft='夜间出港前，观测员依次记录潮位、风向和能见度，记录将留作后续研究使用。观测船沿海岸线航行后，工作人员在返程时重新测量了水深，为了看清每座小岛的边界，领航员比对了不同年代的灯标，最后核实本次航行的';
  const zhRight='以及各组清晨出发的时间，并由港口值班员签字。接下来的几天，审阅者将各组的手写记录与自动设备的原始记录逐字核对，重新校正记录里难辨认的专名，并将结果附在最后一页。';
  const para=[pre,'the average waiting time',post],cn=[zhLeft,'渡轮航行距离',zhRight];
  function pack(a){
   const raw=a.join(""),offsets=[];
   let text="";
   // Reader indexing retains original offsets across the NFKC search view.
   for(let i=0;i<raw.length;i++){
     const expanded=raw[i].normalize('NFKC').toLowerCase().replace(/\s/gu,"");
     for(let j=0;j<expanded.length;j++)offsets.push(i);
     text+=expanded;
   }
   const start=offsets.indexOf(a[0].length),end=offsets.filter(i=>i<a[0].length+a[1].length).length;
   offsets.push(raw.length);
   return [{text,offsets,raw},{start,end},[a[0].slice(-156),a[1],a[2].slice(0,156)],{seen:text.replace(/[-‐\u00ad]/gu,"")}];
  }
  const errors=[],stats={accept:0,hold:0};
  function check(title,should,a,b=a,body='',duplicate=false){
   const [p,x,sa,u]=pack(a),[q,y,sb,v]=pack(b);
   const row={choices:[{context_score:100}],body};
   if(duplicate)v.seen+=v.seen;
   const r=sentenceEvidence(p,x,q,y,sa,sb,u,v,row);
   stats[should?"accept":"hold"]+=1;
   if(Boolean(r)!==should)errors.push([title,r]);
  }
  const en=v=>[pre,v,post],zh=v=>[zhLeft,v,zhRight];
  check('English',true,para);
  check('中文',true,cn);
  check('zh break',true,cn,zh('渡轮航行\n距离'));
  check('ordinary break',true,para,en('the average\nwaiting time'));
  check('ﬁ ligature',true,en('the official list'),en('the ofﬁcial list'));
  check('bound unit',true,en('a spacing of 10 µm'),en('a spacing of 10 μm'));
  check('fullwidth contrast',false,zh('每秒１８帧的画面'),zh('每秒１２帧的画面'));
  check('changed digit',false,en('a log of 18 minutes'),en('a log of 12 minutes'));
  check('case-sensitive unit',false,en('a specimen of 1 mg'),en('a specimen of 1 Mg'));
  check('decimal point',false,en('net speed 2.3 knots'),en('net speed 23 knots'));
  check('minus',false,zh('变化了−12米的高度'),zh('变化了12米的高度'));
  check('hyphen meaning',false,en('they re-signed it'),en('they resigned it'));
  check('Greek letter as text',false,en('the symbol µ'),en('the symbol μ'));
  check('identifier case',false,en('the tag ab.c'),en('the tag AB.c'));
  check('distinct words',false,en('the night silk'),en('the nights ilk'));
  check('hidden direction',false,en('the invisible\u202etitle'));
  check('duplicate',false,para,para,'',true);
  check('negation',false,para,[pre,para[1],' did not list'+post.slice(7)]);
  check('condition',false,[pre+'only ',para[1],post],para);
  check('中文否定',false,cn,[zhLeft.replace('核实','未核实'),cn[1],zhRight]);
  check('不等式方向',false,zh('潮位≥18米的站点'),zh('潮位≤18米的站点'));
  const far=Array.from({length:24},(_,i)=>'the local sailing log '+String.fromCharCode(97+i)).join(' ');
  const right=' and the furthest shore at dawn '+far;
  const left='For all the vessels '+far+' in the daily register the reported ';
  check('unclosed negation',false,['No '+left,para[1],right],['Some '+left,para[1],right]);
  check('far changed quantity',false,[left,para[1],right+' might cover 18 miles.'],[left,para[1],right+' might cover 12 miles.']);
  for(const [title,v,w,b]of [
   ['numeric substring','18','118','Keep 18'],
   ['numeric fraction','18','18.9','18'],
   ['numeric minus','18','−18','18'],
   ['numeric sign','+18','18','+18'],
   ['numeric digits before unit','18 min','118 min','18 min'],
   ['fullwidth number','１８分钟','１２分钟','１８分钟'],
   ['spelled-out unit','18 minutes','18 hours','18 min'],
   ['fraction','1/3','1/30','1/3'],
   ['case of note','North pier','South pier','north pier'],
   ['word boundary','pier','piers','pier'],
   ['汉字用语','日出','日落','日出时间'],
   ['汉字数字','18分钟','118分钟','18分钟'],
   ['new negation','known to be safe','not known to be safe','safe'],
   ['decimal ends','2.3','2.30','2.3']
  ]){
   const begin=t=>['The report for '+t+'. '+pre,para[1],post];
   check(title,false,begin(v),begin(w),b);
  }
  check('position in old file', false, para, para, 'Compare p. 17');
  check('图号', false, cn, cn, '图 2 的蓝线');
  check('signed value', false, en('temperature −80 °C'), en('temperature 80 °C'));
  check('same note, larger integer', false, zh('耗时18分钟'), zh('耗时118分钟'), '18 分钟');
  check('fullwidth marker', false, para, para, 'See Table ２');
  strict.deepEqual(errors, []);
  console.log(lang, stats, 'and 36 note checks');
}
