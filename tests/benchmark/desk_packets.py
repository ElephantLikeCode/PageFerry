"""Reread actual Desk downloads with the original geometry and Zotero checkers."""
from plate_review import notes,actual_files,work,load,checksummed,base,pin
import re,collections,sys,gc
home=base/'desk-notes-v2'
def readback():
    plan=load(home/'plan.json');reg=checksummed(home/'plan.json')
    assert checksummed(work/'roster.json')==plan['signature']
    assert checksummed(base/'desk_packets.mjs')==plan['reader']
    entries=load(work/'roster.json')['jobs']
    records={}
    for k,lock in plan['sheets'].items():
        assert re.fullmatch('log-0[012]',k)and lock==entries[k]['inputs']
        pair=actual_files(k,entries[k])
        for size in plan['sizes']:
            for flag in plan['flags']:
                key=k+'-'+str(size)+'-'+('on'if flag else'off')
                stamp=load(home/(key+'.json'))
                assert [stamp[t]for t in ['plan','id','width','flag','state','storage','total']]==[reg,k,size,flag,False,0,96]
                doc=home/(key+'.pdf')
                assert stamp['digest']==checksummed(doc)
                result=notes(pair,entries[k],doc)
                assert 'readHash'in result,key
                print(key,[tuple(result[t]['counts'].get(b,0)for b in ['at','complete','extra','missing'])for t in ['pdf','worker']],flush=True)
                records[key]=dict(proof=stamp,reader=result)
                gc.collect()
    print('desk',pin(home/'summary.json',dict(plan=reg,sources={p:checksummed(base/p)for p in ['plate_review.py','plate_packets.py','print_score.py','zotero_io.mjs','desk_packets.py']},records=records)))
if __name__=='__main__':readback()
