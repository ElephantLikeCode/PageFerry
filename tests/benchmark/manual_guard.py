"""Do not open desktop error dialogs if this child crashes.
Only the lifetime of this process and children is affected.
"""
import ctypes,sys,os
if sys.platform=='win32':
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    k.SetErrorMode(k.GetErrorMode()|0x0002)
    assert k.GetErrorMode()&2
from manual_trial import main
if __name__=='__main__':main()
