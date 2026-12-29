"""Recheck one complete production edition. Hash the frontend before
opening a file or reading any tool outcome. These are development runs.
"""
from run import *
import desk
def run_product(ver,action):
    assert ver.isdigit()and len(ver)==2 and 73<=int(ver)<=99
    data=read(desk.home/("build"+ver+".json"))
    assert re.fullmatch("[a-f0-9]{64}",data["app"])
    desk.builds[ver]=data["app"]
    desk.control(ver,action)
if __name__=="__main__":run_product(*sys.argv[1:])
