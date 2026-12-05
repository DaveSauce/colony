# Throwaway economy tuning on the full stage-3 model (EGM brainstorm, 2026-12-05). See concepts_brief.md, Analysis 21.
# Run: python3 -I docs/designs/spike_tune.py
import sys, os, statistics as st
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import spike_stage3 as m
def best_policy(S, player, **kw):
    out=None
    for f in (4,5,6):
        for R in (48,96):
            res=[m.run(s,player=player,fishers=f,reserve=R,**kw) for s in range(S)]
            sc=st.mean(x[0] for x in res); died=sum(x[2] for x in res)/S*100
            if out is None or sc>out[0]: out=(sc,died,f,R)
    return out
if __name__=="__main__":
    S=int(sys.argv[1]) if len(sys.argv)>1 else 150
    configs=[("now: 96 food, storms 10%/day 1-2 days", dict(start=96, storm_p=0.10)),
             ("144 food (6 days)",                      dict(start=144, storm_p=0.10)),
             ("192 food (8 days)",                      dict(start=192, storm_p=0.10)),
             ("96 food, storms 7%/day",                 dict(start=96, storm_p=0.07)),
             ("144 food, storms 7%/day",                dict(start=144, storm_p=0.07))]
    print(f"random cast, {S} seeds, best of fishers 4-6 x reserve 48/96 for each player")
    for name,kw in configs:
        d=best_policy(S,"detective",**kw); s_=best_policy(S,"static",**kw)
        print(f"  {name:40} detective: score {d[0]:5.1f} perished {d[1]:4.1f}% ({d[2]} fishers, reserve {d[3]}) | static: score {s_[0]:5.1f} perished {s_[1]:4.1f}%")
