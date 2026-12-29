"""Build optional experiments without changing the released app.
Run from the project root after building 0.9.9 and its QA variant.
All inputs and outputs are SHA-256 checked. No source PDFs are used.
"""
from pathlib import Path
import hashlib,sys
ROOT=Path(__file__).resolve().parents[1]
CODE=ROOT/'tests/benchmark'
sys.path.insert(0,str(CODE))
import pen_build,bind40_make,form_E,compound_make
def hash_bytes(b):
    return hashlib.sha256(b).hexdigest()
def source(x):
    return (CODE/x).read_text('utf8')
def put(path,value,expected):
    if hash_bytes(value)!=expected:
        raise ValueError('Wrong experimental build for '+path.name)
    if not path.resolve().is_relative_to(ROOT)or path.is_symlink():
        raise ValueError('Invalid output')
    path.parent.mkdir(exist_ok=True,parents=True)
    if path.exists()and path.read_bytes()!=value:
        raise ValueError('Refusing to overwrite a different build')
    if not path.exists():
        with path.open('xb')as f:f.write(value)
    print(path.relative_to(ROOT),hash_bytes(path.read_bytes()))
paper={"original":"b7b698c22c2f4b66794d87d328b78427e81af1dc87e17f0b4686334d776f1fcc","qa":"8131232cc3ff50e71c99bdf416eb2bedad5ecd2105cc22790afa95daf252a737"}
paragraph={"original":"7757a64e8be7f06ccc43f0f4072883f53c4cd833266f323d9e80b56b55bf4630","qa":"2bd82959b5ef900095334f82ac180a9d8a9fcc494819c96d263b690bf0376046"}
forms={"original":"7f2c619b1c5aacb133a474962960207f2e63c69f3cae98e252a3166b700c523c","qa":"75be9182e97f32cacc52537fbce39ac2c28bbc1d2cd27f1c7eed5d4cd68466c5"}
spelling={"original":"5493068c10192035834f026925a3b4c09e4aeea85b964ea97a7fb509737cde1c","qa":"e60dcafa5cece9a19de7023450624f6166e14efeb02f36fda3b807d66b31d46c"}
if __name__=='__main__':
    for key,p in [('original','dist/PageFerry.html'),('qa','qa/test.html')]:
        x=(ROOT/p).read_bytes()
        if hash_bytes(x)!=pen_build.pins[key]or hash_bytes(x)!=bind40_make.pins[key]:
            raise ValueError('Requires the exact 0.9.9 release, see docs/review05.zh.md')
        if key=='original'and b'window.testing'in x:
            raise ValueError('Do not publish QA entry points')
        mounted=pen_build.create(x,source('pen_image.js'),source('pen_letters.js'),key=='original')
        js,w,l=compound_make.resources()
        for name,goal,result in [
            ('Paper',paper,mounted),
            ('Form',forms,form_E.variant(mounted,source('form_E.js'),key=='original')),
            ('Word',spelling,compound_make.insert(x,js)),
            ('Paragraph',paragraph,bind40_make.create(x,source('bind40_bridge.js')))
        ]:
            path=ROOT/('dist'if key=='original'else'qa')/('PageFerry-'+name+'.html')
            put(path,result,goal[key])
