"""다 본 그림을 게임으로 옮긴다: python tools/dot/merge.py out_homes out_works ... (game/tex를 덮고, 묶음 표는 열쇠끼리 합친다)"""
import sys,os,json,shutil
sys.stdout.reconfigure(encoding='utf8')
H=os.path.dirname(os.path.abspath(__file__)); G=os.path.join(H,'..','..','game')
for o in sys.argv[1:]:
    root=os.path.join(H,o); n=0
    for d,_,fs in os.walk(os.path.join(root,'tex')):
        for f in fs:
            s=os.path.join(d,f); t=os.path.join(G,os.path.relpath(s,root)); os.makedirs(os.path.dirname(t),exist_ok=True)
            if f.endswith('.json') and os.path.isfile(t):
                m=json.load(open(t,encoding='utf8')); m.update(json.load(open(s,encoding='utf8'))); json.dump(m,open(t,'w',encoding='utf8'),ensure_ascii=False,indent=1)
            elif f.endswith(('.png','.json')): shutil.copyfile(s,t); n+=1
    print(o,n)
