# Throwaway recovery test for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 13.
# Start: all 8 colonists on half output, empty store. Everyone not resting fishes. Can the colony recover?
# Run: python3 -I docs/designs/spike_econ_recovery.py
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2
def run(seed, feeding, storm_p, storm_max, storm_mult, half_round_up=False, days=60):
    r=random.Random(seed)
    state=[HALF]*N; short=[2]*N; full=[0]*N; food=0; storm=0
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        workers=[i for i in range(N) if (i+d)%7!=0]
        f=0
        for i in workers:
            if state[i]==DISABLED: continue
            x=r.randint(3,7)
            if stormy: x=int(x*storm_mult)
            if state[i]==HALF: x=(x+1)//2 if half_round_up else x//2
            f+=x
        food+=f
        fed=[False]*N
        if feeding=="even":
            share=min(NEED,food/N); food-=share*N
            fed=[share>=NEED]*N
        else:  # "priority": player feeds whole rations to as many as possible, healthiest first
            order=sorted(range(N), key=lambda i:(state[i],i))
            for i in order:
                if food>=NEED: food-=NEED; fed[i]=True
            # leftover crumbs stay in the store
        for i in range(N):
            if not fed[i]: short[i]+=1; full[i]=0
            else: full[i]+=1; short[i]=0
            if state[i]==NORMAL and short[i]>=2: state[i]=HALF
            elif state[i]==HALF and short[i]>=7: state[i]=DISABLED
            elif state[i]==DISABLED and full[i]>=2: state[i]=HALF; full[i]=0
            elif state[i]==HALF and full[i]>=2: state[i]=NORMAL
        if all(s==NORMAL for s in state) and all(fed): return d+1
    return None
cases=[
 ("even split, storms as now (10%/day, 1-3 days, no fishing)", "even",0.10,3,0.0,False),
 ("even split, no storms at all",                             "even",0.0,3,0.0,False),
 ("even split, half output rounds up",                         "even",0.0,3,0.0,True),
 ("priority feeding, storms as now",                           "priority",0.10,3,0.0,False),
 ("priority feeding, milder storms (5%/day, 1-2 days, half catch)","priority",0.05,2,0.5,False),
 ("even split, milder storms",                                 "even",0.05,2,0.5,False),
]
for name,*a in cases:
    res=[run(s,*a) for s in range(500)]
    ok=sorted(x for x in res if x)
    print(f"{name:62} recovered {len(ok)/5:5.0f}% | median days {st.median(ok) if ok else '-'}")
