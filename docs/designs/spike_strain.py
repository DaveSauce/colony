# Throwaway stage-1 personality model for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 17.
# Economy baseline (Analysis 15) + strain, Grit, Diligence, job preference, greed. Numbers are first guesses.
# Run: python3 -I docs/designs/spike_strain.py
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2
FISH,WOOD=0,1
FADE_FED=0.5; DISLIKE=1.0   # strain removed per fed day; strain added per day in a disliked job (before Diligence)
def stoch_round(x, r): return int(x) + (1 if r.random() < x-int(x) else 0)
class C:  # colonist
    def __init__(s, r, cast):
        s.grit, s.dil, s.greed = (r.random(), r.random(), r.random()) if cast=="random" else \
            ((0.9,0.9,r.random()) if cast=="tough" else (0.1,0.1,r.random()))
        s.likes = r.choice([FISH, WOOD, None])
        s.state=NORMAL; s.short=0; s.full=0; s.zero=0; s.strain=0.0; s.since_rest=0
    def surly(s): return s.strain >= 4 + 2*s.grit
    def dislikes(s, job): return s.likes is not None and s.likes != job
def run(seed, strain_on=True, by_pref=False, rest=True, cast="random", base_k=5, reserve=48,
        storm_p=0.10, storm_max=2, start=96, days=150):
    r=random.Random(seed); cs=[C(r,cast) for _ in range(N)]
    wood=0; food=start; storm=0; ev=dict(surly=0, skip=0, disobey=0)
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        resting={i for i in range(N) if rest and (i+d)%7==0}
        workers=[i for i in range(N) if i not in resting]
        k=len(workers) if food<reserve else base_k
        if by_pref:  # player puts fishing-lovers on fishing first, wood-lovers last
            workers.sort(key=lambda i: {FISH:0, None:1, WOOD:2}[cs[i].likes])
        job={i:(FISH if n<k else WOOD) for n,i in enumerate(workers)}
        f=0
        for i,j in job.items():
            c=cs[i]
            if c.state==DISABLED: continue
            if strain_on:
                if c.strain >= 6+2*c.dil and r.random()<0.3: ev['skip']+=1; continue
                if c.strain >= 8+2*c.dil and c.dislikes(j): j=c.likes; ev['disobey']+=1
            mult = 0.5 if c.state==HALF else 1.0
            if strain_on and c.surly(): mult*=0.75
            if j==FISH:
                if not stormy: f+=stoch_round(r.randint(3,7)*mult, r)
            else: wood+=stoch_round(2*mult, r)
        food+=f
        # rationing: greedy (>0.7) first, then 1 each, then top up workers-first
        got=[0]*N; greedy=[i for i in range(N) if cs[i].greed>0.7]
        for i in greedy:
            if food>=NEED: got[i]=NEED; food-=NEED
        rest_=[i for i in range(N) if i not in greedy]
        for i in rest_:
            if food>=1: got[i]=1; food-=1
        for i in sorted(rest_, key=lambda i:(i not in job, cs[i].state, i)):
            if got[i]==1 and food>=2: got[i]=NEED; food-=2
        for i,c in enumerate(cs):
            c.zero = c.zero+1 if got[i]==0 else 0
            if got[i]<NEED: c.short+=1; c.full=0
            else: c.full+=1; c.short=0
            if c.zero>=2: c.state=DISABLED
            elif c.state==NORMAL and c.short>=2: c.state=HALF
            elif c.state==HALF and c.short>=7: c.state=DISABLED
            elif c.state==DISABLED and c.full>=2: c.state=HALF; c.full=0
            elif c.state==HALF and c.full>=2: c.state=NORMAL
            c.since_rest = 0 if i in resting else c.since_rest+1
            if strain_on:
                s=c.strain
                if got[i]<NEED: s+=2*(1.5-c.grit)
                if c.since_rest>6: s+=1.5*(1.5-c.grit)
                if i in job and c.dislikes(job[i]): s+=DISLIKE*(1.5-c.dil)
                if got[i]>=NEED: s-=FADE_FED
                if i in resting: s-=2
                c.strain=min(10,max(0,s))
                if c.surly(): ev['surly']+=1
        if all(c.state==DISABLED for c in cs): return 0, ev, True
        if wood>=100:
            happy=sum(1 for c in cs if c.short==0 and c.state==NORMAL and not (strain_on and c.surly()))
            return max(0,150-2*(d+1))+5*food/(NEED*N)+10*happy, ev, False
    return 0, ev, False
def best(seeds=300, **kw):
    out=None
    for k in (4,5,6,7):
        for R in (24,48,96):
            res=[run(s,base_k=k,reserve=R,**kw) for s in range(seeds)]
            sc=st.mean(x[0] for x in res)
            if out is None or sc>out[0]:
                out=(sc,k,R,sum(x[2] for x in res)/seeds*100,
                     {e:st.mean(x[1][e] for x in res) for e in ('surly','skip','disobey')})
    return out
if __name__=="__main__":
    cases=[("A economy only (no strain), rest days", dict(strain_on=False)),
           ("A2 economy only, NO rest days", dict(strain_on=False, rest=False)),
           ("B strain, random cast, crews ignore preference", dict()),
           ("C strain, random cast, crews by preference", dict(by_pref=True)),
           ("D strain, random cast, NO rest days", dict(rest=False)),
           ("E strain, tough cast (high grit+diligence)", dict(cast="tough")),
           ("F strain, fragile cast (low grit+diligence)", dict(cast="fragile")),
           ("F2 fragile cast, crews by preference", dict(cast="fragile", by_pref=True))]
    for name,kw in cases:
        sc,k,R,died,ev=best(**kw)
        print(f"{name:50} score {sc:5.1f} ({k} fishers, reserve {R:2}) perished {died:4.1f}% | per run: surly colonist-days {ev['surly']:5.1f}, skipped shifts {ev['skip']:4.1f}, disobeyed {ev['disobey']:4.1f}")
