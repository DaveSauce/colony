# Throwaway economy model for the colony spike (Python, not the real TypeScript core).
# Used during the EGM brainstorm on 2026-12-04 to sanity-check numbers. See concepts_brief.md, Analysis 10.
# Run: python3 -I docs/designs/spike_econ_sketch.py
import random, statistics as st
N=8; NORMAL,HALF,DISABLED=0,1,2
def run(seed, cfg, base_k, reserve, days=150):
    lo,hi,need,woodper,barn,storm_p,start = cfg
    r=random.Random(seed)
    state=[NORMAL]*N; short=[0]*N; full=[0]*N
    wood=0; food=start; storm=0; hungry=0
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,3)
        stormy=storm>0
        if stormy: storm-=1
        workers=[i for i in range(N) if (i+d)%7!=0]
        k=len(workers) if food<reserve else base_k
        f=0
        for i in workers[:k]:
            if stormy or state[i]==DISABLED: continue
            x=r.randint(lo,hi); f+= x//2 if state[i]==HALF else x
        for i in workers[k:]: wood+={NORMAL:woodper,HALF:woodper//2,DISABLED:0}[state[i]]
        food+=f; share=min(need,food/N); food-=share*N
        if share<need: hungry+=1
        for i in range(N):
            if share<need: short[i]+=1; full[i]=0
            else: full[i]+=1; short[i]=0
            if state[i]==NORMAL and short[i]>=2: state[i]=HALF
            elif state[i]==HALF and short[i]>=7: state[i]=DISABLED
            elif state[i]==DISABLED and full[i]>=2: state[i]=HALF; full[i]=0
            elif state[i]==HALF and full[i]>=2: state[i]=NORMAL
        if wood>=barn: return d+1, hungry
    return None, hungry
cfgs={
 "A your rules (3-7 fish, need 3, 2 wood, barn 100, storms 10%, no stock)":(3,7,3,2,100,0.1,0),
 "B + starting stock 120 food (ship supplies)":(3,7,3,2,100,0.1,120),
 "C + stock 120, catch 4-8":(4,8,3,2,100,0.1,120),
 "D + stock 120, catch 4-8, barn 80 wood":(4,8,3,2,80,0.1,120),
 "E stock 120, catch 3-7, need 2/day":(3,7,2,2,100,0.1,120),
}
for name,cfg in cfgs.items():
    rows=[]
    for k in range(1,7):
        for R in (0,24,48,72,96):
            res=[run(s,cfg,k,R) for s in range(400)]
            ok=sorted(x[0] for x in res if x[0])
            rows.append((len(ok)/4, st.median(ok) if ok else 999, k,R, st.mean(x[1] for x in res)))
    rows.sort(key=lambda x:(-x[0],x[1]))
    best=rows[0]; naive=[x for x in rows if x[3]==0]; naive.sort(key=lambda x:(-x[0],x[1]))
    good=[x for x in rows if x[0]>=best[0]-5]
    print(f"\n{name}")
    print(f"  best policy: {best[2]} fishers, keep {best[3]} food in reserve -> barn built {best[0]:.0f}%, median day {best[1]}, avg hungry days {best[4]:.1f}")
    print(f"  best fixed split (no reserve rule): {naive[0][2]} fishers -> {naive[0][0]:.0f}%, median day {naive[0][1]}")
    print(f"  policies within 5 points of best: {len(good)} of {len(rows)}")
