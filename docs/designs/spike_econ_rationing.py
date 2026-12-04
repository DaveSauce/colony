# Throwaway rationing model for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 14.
# Rules: 2 days in a row with no food disables a colonist; if all are disabled the colony perishes (score 0).
# Order each day: (1) greedy colonists take a full portion, ignoring policy; (2) everyone else gets 1 food,
# anyone who gets 0 is disabled; (3) leftovers top up to full portions in the player's policy order.
# Run: python3 -I docs/designs/spike_econ_rationing.py
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2
ZERO_DAYS_TO_DISABLE=2
DAY_COST=2; PTS_RATION_DAY=5; PTS_HAPPY=10
def feed(food, state, short, working, policy, greedy):
    got=[0]*N
    for i in sorted(greedy):                       # (1) greed ignores policy
        if food>=NEED: got[i]=NEED; food-=NEED
    rest=[i for i in range(N) if i not in greedy]
    for i in rest:                                  # (2) survival minimum
        if food>=1: got[i]=1; food-=1
    if policy=="workers":   order=sorted(rest, key=lambda i:(not working[i], state[i], i))
    else:                   order=sorted(rest, key=lambda i:(-short[i], -state[i], i))   # hungriest first
    for i in order:                                 # (3) top up by policy
        if got[i]==1 and food>=NEED-1: got[i]=NEED; food-=NEED-1
    return food, got
def step_states(got, state, short, full, zero):
    for i in range(N):
        zero[i] = zero[i]+1 if got[i]==0 else 0
        if zero[i]>=ZERO_DAYS_TO_DISABLE:                # 2 days in a row with no food disables anyone
            state[i]=DISABLED; short[i]+=1; full[i]=0; continue
        if got[i]<NEED: short[i]+=1; full[i]=0
        else: full[i]+=1; short[i]=0
        if state[i]==NORMAL and short[i]>=2: state[i]=HALF
        elif state[i]==HALF and short[i]>=7: state[i]=DISABLED
        elif state[i]==DISABLED and full[i]>=2: state[i]=HALF; full[i]=0
        elif state[i]==HALF and full[i]>=2: state[i]=NORMAL
def run(seed, policy, n_greedy, start=96, base_k=5, reserve=48, storm_p=0.1, storm_max=3, recovery_test=False, days=150):
    r=random.Random(seed)
    greedy=set(r.sample(range(N), n_greedy))
    if recovery_test: state=[HALF]*N; short=[2]*N; food=0
    else: state=[NORMAL]*N; short=[0]*N; food=start
    full=[0]*N; zero=[0]*N; wood=0; storm=0; unfed_days=0
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        workers=[i for i in range(N) if (i+d)%7!=0]
        k=len(workers) if (recovery_test or food<reserve) else base_k
        f=0
        for i in workers[:k]:
            if state[i]==DISABLED or stormy: continue
            x=r.randint(3,7); f+= x//2 if state[i]==HALF else x
        for i in workers[k:]: wood+={NORMAL:2,HALF:1,DISABLED:0}[state[i]]
        working=[i in workers for i in range(N)]
        food,got=feed(food+f, state, short, working, policy, greedy)
        unfed_days+=sum(1 for i in range(N) if got[i]<NEED and i not in greedy)
        step_states(got, state, short, full, zero)
        if all(x==DISABLED for x in state): return (None if recovery_test else 0), unfed_days, True   # colony perishes
        if recovery_test and all(s==NORMAL for s in state) and all(g>=NEED for g in got): return d+1, unfed_days, False
        if not recovery_test and wood>=100:
            happy=sum(1 for i in range(N) if short[i]==0 and state[i]==NORMAL)
            return max(0,150-DAY_COST*(d+1))+PTS_RATION_DAY*food/(NEED*N)+PTS_HAPPY*happy, unfed_days, False
    return (None if recovery_test else 0), unfed_days, False
if __name__=="__main__":
    print("RECOVERY TEST (all on half output, empty store, everyone fishes, current storms)")
    for policy in ("workers","hungriest"):
        for g in (0,1,2,3):
            res=[run(s,policy,g,recovery_test=True,days=60) for s in range(500)]
            ok=sorted(x[0] for x in res if x[0]); died=sum(1 for x in res if x[2])/5
            print(f"  policy={policy:9} greedy colonists={g}: recovered {len(ok)/5:4.0f}% | perished {died:3.0f}% | median days {st.median(ok) if ok else '-'}")
    print("\nFULL SPIKE (start 96 food, current storms, best of fishers 3-6 x reserve 0-96)")
    for policy in ("workers","hungriest"):
        for g in (0,1,2,3):
            best=None
            for k in (3,4,5,6):
                for R in (0,24,48,72,96):
                    res=[run(s,policy,g,base_k=k,reserve=R) for s in range(300)]
                    sc=st.mean(x[0] for x in res); fail=sum(1 for x in res if x[0]==0)/3; died=sum(1 for x in res if x[2])/3
                    unfed=st.mean(x[1] for x in res)
                    if best is None or sc>best[0]: best=(sc,k,R,fail,unfed,st.pstdev(x[0] for x in res),died)
            sc,k,R,fail,unfed,sd,died=best
            print(f"  policy={policy:9} greedy={g}: best score {sc:5.1f} (+/-{sd:4.1f}) with {k} fishers, reserve {R:2} | failed {fail:3.0f}% (perished {died:3.0f}%) | non-greedy colonist-days on short rations {unfed:5.1f}")
