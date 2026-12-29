"""Decode the specific UNIX compress stream included in UCI Pen Digits.
Output is bounded and never executed or written to the filesystem.
"""
from pen_data import *
from collections import Counter
def unpack(blob):
    assert blob[:2]==b'\x1f\x9d'and not blob[2]&96 and 9<=blob[2]&31<=16
    stream=memoryview(blob)[3:]
    bits=blob[2]&31
    clear=blob[2]&128
    table=[bytes([i])for i in range(256)]+([b'']if clear else [])
    width=9
    previous=None
    base=0
    cursor=0
    out=bytearray()
    def align(at,w,start):
        batch=w*8
        return start+batch*((at-start+batch-1)//batch)
    while True:
        if previous and len(table)==1<<width and width<bits:
            base=cursor=align(cursor,width,base)
            width+=1
        if cursor+width>len(stream)*8:break
        byte=cursor//8
        code=(int.from_bytes(stream[byte:byte+3],'little')>>(cursor%8))&((1<<width)-1)
        cursor+=width
        if code==256 and clear:
            base=cursor=align(cursor,width,base)
            width=9
            table=table[:257]
            previous=None
            continue
        if code<len(table):seq=table[code]
        else:
            assert previous and code==len(table)
            seq=previous+previous[:1]
        out.extend(seq)
        assert len(out)<16000000
        if previous and len(table)<1<<bits:table.append(previous+seq[:1])
        previous=seq
    return bytes(out)
if __name__=='__main__':
    f=unpack(acquire())
    print('unpacked',len(f),digest(f))
    rows=f.decode('latin1').splitlines()
    print(Counter(x.split()[0]for x in rows if x.startswith('.')).most_common(26))
    index=next(i for i,x in enumerate(rows)if x.startswith('.PEN_DOWN'))
    for line in rows[max(0,index-6):index+9]:
        if re.match(r'^\.([PS]|COMMENT|HIER|VERSION)|^[\s0-9-]',line):print(line[:72])
