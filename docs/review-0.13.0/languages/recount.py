"""Check the public language tables. Standard library only. No network."""
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
if not __debug__:
    raise SystemExit("Please enable assertions.")


def read(name, digest):
    file = HERE / name
    assert hashlib.sha256(file.read_bytes()).hexdigest() == digest, name
    with file.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


textbook = read("textbook.csv", "2e54fa69456b627ba13498ad616515a8ff93342731d0ba9bc22d283c818ac934")
notes = read("units.csv", "1ccf006da81176e0ba9e652f03983cb6a7ba563809df2c4b586ad6311679d90f")
digests = read("textbook-digests.csv", "995805f4d93cd8ea417670fd9d577ae3e8793402430a15982830603c4f588728")
assert len(digests)==5 and len({d["input_lock"] for d in digests})==5
assert len({(x["pair"], x["id"]) for x in textbook})==len(textbook)==1343
assert all(r["measured"]==r["zh"]==r["en"] for r in textbook)
assert all(r["plain"]==(r["gamma"] if r["flag"]=="p" else "held") for r in textbook)
assert all(r["known"] in ("0","1") for r in textbook)
known=[r for r in textbook if r["known"]=="1"]
unknown=[r for r in textbook if r["known"]=="0"]
assert len(known)==1121 and len(unknown)==222
def score(rows,column):
    return sum(r[column]=="exact" for r in rows)
per_pair=[]
for n in range(1,6):
    rows=[r for r in known if r["pair"]==str(n)]
    per_pair.append((len(rows),score(rows,"zh"),score(rows,"gamma"),score(rows,"first")))
print("Known, PageFerry, Gamma, Gamma with suggestions:", per_pair)
assert per_pair==[(155,129,98,98),(261,249,223,223),(238,224,174,174),(203,177,146,146),(264,256,260,259)]
for col,expected in (("zh",(1035,86,13)),("gamma",(901,0,222)),("plain",(765,353,56)),("first",(900,0,222))):
    marked=Counter(r[col] for r in known)
    assert set(marked)<={"exact","off","near","held"}
    other=Counter(r[col] for r in unknown)
    assert set(other)<={"unknown","held"}
    assert (marked["exact"],marked["held"],other["unknown"])==expected
    print(col,dict(marked),"unscored",dict(other))
overlap=Counter((r["zh"]=="exact",r["gamma"]=="exact")for r in known)
assert overlap=={(True,True):854,(True,False):181,(False,True):47,(False,False):39}
assert len({(r["set"],r["id"])for r in notes})==len(notes)==96
assert all(r["expected"] in ("0","1") for r in notes)
assert all(r["expected"]==r["zh"]==r["en"]==r["edited_zh"]==r["edited_en"] for r in notes)
for col,valid in (("measured",24),("zh",48),("en",48)):
    grid=Counter((r["expected"],r[col])for r in notes)
    assert grid==Counter({("0","0"):48,("1","1"):valid,("1","0"):48-valid})
    print(col,"units",dict(grid))
