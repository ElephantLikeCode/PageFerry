"""Read-only public PDF catalogs. No metadata about local inputs is sent."""
import reading_copies as collect
from pathlib import Path
import urllib.error
here=Path(__file__).resolve().parent
base=here/'library'
collect.base=base
collect.authors=["DicardoX/Research-Space","AakashKumarNain/annotated_research_papers","ZainNasrullah/computer-vision-deep-learning-intro-papers","AashiDutt/Annotated-Research-Papers","kowshikchills/Reinforcement-Learning-Annotated-Papers-","get1024/paper-reading","RyanSaxe/AnnotatedPapers","suvadityamuk/ML-Annotated-Papers","abdullahejazjanjua/annotated-papers","sambitmukherjee/annotated-papers"]
def inventory():
    collect.inventory()
if __name__=='__main__':inventory()
