"""마왕군 · 마수 움직임 컷 찍기: python tools/dot/monsters.py [이름 …]  → tools/dot/out_monsters/tex/…"""
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import monsters_rig as G, monsters_soldiers as S, monsters_captains as K, monsters_beasts as B
ARMY={k:getattr(S,k) for k in ('s_spear','s_archer','s_shield','s_shaman') if hasattr(S,k)}
ARMY.update({k:getattr(K,k) for k in ('o_fire','o_frost','o_storm','o_shadow','o_wind') if hasattr(K,k)})
BEAST={k:getattr(B,k) for k in ('b_wolf','b_boar','b_bat','b_spider','b_golem') if hasattr(B,k)}
if __name__=='__main__':
    q=sys.argv[1:] or list(ARMY)+list(BEAST); f=os.path.join(G.OUT,'tex','beast','beast.json')
    meta=json.load(open(f,encoding='utf8')) if os.path.isfile(f) else {}
    for n in q:
        if n in ARMY: ARMY[n]()
        else: cuts,a=BEAST[n](); G.save_beast(n,cuts,a,meta)
        print(n)
    if meta: json.dump({k:meta[k] for k in sorted(meta)},open(f,'w',encoding='utf8'),ensure_ascii=False,indent=1)
