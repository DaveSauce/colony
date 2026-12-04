# Throwaway economy model for the colony spike, with the run score (EGM brainstorm, 2026-12-04).
# Not the real TypeScript core. See concepts_brief.md, Analysis 12.
# Run: python3 -I docs/designs/spike_econ_score.py [even|priority] [harsh|mild]
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2
# Score weights (guesses, tune freely)
DAY_COST=2; POINTS_PER_RATION_DAY=5; POINTS_PER_HAPPY_FED=10
def run(seed, start, base_k, reserve, storm_p=0.1, lo=3, hi=7, barn=100, days=150, storm_max=3, storm_mult=0.0, feeding="even"):
    r=random.Random(seed)
    state=[NORMAL]*N; short=[0]*N; full=[0]*N
    wood=0; food=start; storm=0
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        workers=[i for i in range(N) if (i+d)%7!=0]       # player schedules 1 rest day/week each
        k=len(workers) if food<reserve else base_k
        f=0
        for i in workers[:k]:
            if state[i]==DISABLED: continue
            x=r.randint(lo,hi)
            if stormy: x=int(x*storm_mult)        # storm_mult 0.0 = no fishing at all
            f+= x//2 if state[i]==HALF else x
        for i in workers[k:]: wood+={NORMAL:2,HALF:1,DISABLED:0}[state[i]]
        food+=f
        if feeding=="even":
            share=min(NEED,food/N); food-=share*N; fed=[share>=NEED]*N
        else:  # "priority": whole rations to as many as possible, healthiest first
            fed=[False]*N
            for i in sorted(range(N), key=lambda i:(state[i],i)):
                if food>=NEED: food-=NEED; fed[i]=True
        for i in range(N):
            if not fed[i]: short[i]+=1; full[i]=0
            else: full[i]+=1; short[i]=0
            if state[i]==NORMAL and short[i]>=2: state[i]=HALF
            elif state[i]==HALF and short[i]>=7: state[i]=DISABLED
            elif state[i]==DISABLED and full[i]>=2: state[i]=HALF; full[i]=0
            elif state[i]==HALF and full[i]>=2: state[i]=NORMAL
        if wood>=barn:
            happy_fed=sum(1 for i in range(N) if short[i]==0 and state[i]==NORMAL)  # fed today, not Surly, full output
            score=max(0, 150 - DAY_COST*(d+1)) + POINTS_PER_RATION_DAY*food/(NEED*N) + POINTS_PER_HAPPY_FED*happy_fed
            return score, d+1, food, happy_fed
    return 0, None, food, 0
import sys
FEED=sys.argv[1] if len(sys.argv)>1 else "even"
STORM=dict(storm_p=0.1,storm_max=3,storm_mult=0.0) if (len(sys.argv)<3 or sys.argv[2]=="harsh") else dict(storm_p=0.05,storm_max=2,storm_mult=0.5)
if __name__=="__main__":
    print(f"feeding={FEED} storms={STORM}")
    for start in (0,48,72,96,120):
        rows=[]
        for k in range(1,7):
            for R in (0,24,48,72,96):
                res=[run(s,start,k,R,feeding=FEED,**STORM) for s in range(400)]
                built=[x for x in res if x[1]]
                rows.append(dict(k=k,R=R,score=st.mean(x[0] for x in res),built=len(built)/4,
                    day=st.median(x[1] for x in built) if built else None,
                    food=st.mean(x[2] for x in built) if built else 0,
                    happy=st.mean(x[3] for x in built) if built else 0,
                    sd=st.pstdev(x[0] for x in res)))
        rows.sort(key=lambda x:-x['score'])
        b=rows[0]; fixed=max((x for x in rows if x['R']==0), key=lambda x:x['score'])
        rush=[x for x in rows if x['k']==1 and x['R']==0][0]
        print(f"\nstarting food {start} ({start/24:.0f} days of rations)")
        for label,x in (("best",b),("2nd",rows[1]),("3rd",rows[2]),("best fixed split",fixed),("rush: 1 fisher",rush)):
            print(f"  {label:17} {x['k']} fishers, reserve {x['R']:3}: score {x['score']:5.1f} (+/-{x['sd']:4.1f}) | barn {x['built']:3.0f}% | median day {x['day']} | food left {x['food']:5.1f} | happy+fed {x['happy']:.1f}/8")
