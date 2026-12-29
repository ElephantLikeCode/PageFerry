"""Run a third-party selector offline without a web annotation account.
Only public source files from the pinned commit. Not part of PageFerry.
"""
from pathlib import Path
import os,sys,hashlib,json,urllib.request
folder=Path(os.environ.get('PF_HYPOTHESIS','local/round05/hypothesis-baseline')).resolve()
folder.mkdir(parents=True,exist_ok=True)
commit='1c9d82c8beed244d42cb2f685ae17fdf4824ad70'
files={"src/annotator/anchoring/pdf.ts":"3e8d83bb848ec6d8ace7f38328ce05b173786db9","src/annotator/anchoring/match-quote.ts":"f990a15b847f740b12dfbc2bda29139f0a435788","src/annotator/util/normalize.ts":"7feab63f9c24501a45e9a3cdaa7b59da5ca98eee","src/annotator/anchoring/types.ts":"5c8750fc2ab86f3714e269466bc41c220f97fb1e"}
def digest_hash(z):return hashlib.sha256(z).hexdigest()
def load():
    result={}
    for key,expected in files.items():
        name=key.split('/')[-1]
        file=folder/('local-'+name)
        if not file.exists():
            if '--fetch'not in sys.argv:raise FileNotFoundError(name)
            url='https://raw.githubusercontent.com/hypothesis/client/'+commit+'/'+key
            with urllib.request.urlopen(url,timeout=60)as stream:body=stream.read()
            assert hashlib.sha1(('blob '+str(len(body))+'\0').encode()+body).hexdigest()==expected
            file.write_bytes(body)
        text=file.read_text(encoding='utf8')
        for value in (text,text+'\n',text.rstrip('\n')):
            body=value.encode()
            if hashlib.sha1(('blob '+str(len(body))+'\0').encode()+body).hexdigest()==expected:break
        else:raise ValueError('unexpected Git blob '+name)
        result[name]=value
    return result

def prepare():
    texts=load()
    source=texts['pdf.ts']
    assert 'const contextLen = 32;'in texts['types.ts']
    def part(a,b):
        i=source.index(a)
        return source[i:source.index(b,i)].rstrip().rsplit('\n}',1)[0]+'\n}\n'
    # No overlay or application shell. Use the actual quote and position
    # matchers. Preserve fallback order, page caches and offset translation.
    # Stop at the boundary where offsets would become a browser selection.
    plug="""import {matchQuote} from './match-quote.ts';
import {translateOffsets} from './normalize.ts';
let PDFViewerApplication;
function anchorByPosition(index,start,end){return Promise.resolve({index,start,end})}
"""
    plug+=part('const pageTextCache =','function getNodeTextLayer')
    plug+=part('function getPDFViewer()', 'function getTextLayerFromPoint(')
    plug+=part('function getPageTextContent(', 'function isSpace(')
    plug+=part('function isSpace(','const isNotSpace')+'const isNotSpace = (char: string) => !isSpace(char);\n'
    plug+=part('function stripSpaces(','export async function anchor(')
    plug+="""
export function init(pages){
 pageTextCache.clear();quotePositionCache.clear();
 PDFViewerApplication={pdfViewer:{pagesCount:pages.length,getPageView(i){
  return {pdfPage:{async getTextContent(){return {items:[{str:pages[i]}]}}}};
 }}};
}
export const choose=anchorRange;
"""
    meta={'commit':commit,'inputs':files,'output':{}}
    for n,t in [('core.ts',plug),('match-quote.ts',texts['match-quote.ts']),('normalize.ts',texts['normalize.ts'])]:
        f=folder/n
        f.write_bytes(t.encode())
        meta['output'][n]=digest_hash(f.read_bytes())
    npm=json.loads((folder/'node_modules/approx-string-match/package.json').read_bytes())
    assert npm['version']=='2.0.0'
    meta['approx']=npm['version']
    meta['lock']=digest_hash((folder/'package-lock.json').read_bytes())
    (folder/'verified.json').write_bytes(json.dumps(meta,sort_keys=True).encode())
    print('prepared',commit,npm['version'])
if __name__=='__main__':prepare()
