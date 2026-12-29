from hard_key import *
def span_desc(book,x,prefix,each=84):
    l,t,r=view(book,x,each);print(prefix,x['page']+1,x['l'],x['r'],' :: ',l+'['+t+']'+r)
def main():
    m=read(out/'picks.json')
    tbl=qa.chosen()
    for key in ['H01','H03','H04','H05','H18','H20','H22','H23','H24','H28','H32','H38','H33']:
        r=m[key];k=list(tbl)[int(r['pair'][2:])]
        with fitz.open(qa.file(k,'v1'))as a,fitz.open(qa.file(k,''))as b:
            A=Book(a);B=Book(b)
            print('***',key)
            span_desc(A,r['x'],'OLD',92)
            if r['target_n']:
                for n,y in enumerate(r['options']):
                    print('new',n,hint(B,y,25))
            else:
                y=r['options'][0]
                span_desc(B,y,'NEW',180)
                if key in ('H04','H18','H28')and y['page']+1<len(b):
                    print('next page',at(B.text[y['page']+1],B.sheets[y['page']+1][1][:550]))
if __name__=='__main__':main()
