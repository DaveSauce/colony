# Throwaway stage-2 personality model for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 18.
# Economy baseline + stage-1 strain + stage-2 grievance and bond. Numbers are first guesses.
# Player knows a job preference only after that colonist complains (Surly in a disliked job) or disobeys.
# Run: python3 -I docs/designs/spike_grievance.py
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2; FISH,WOOD=0,1
FADE_FED=0.5; DISLIKE=1.0
G_HUNGRY=0.3; G_COVER=1.0; G_FADE=0.05; G_FORGIVE=0.15    # grievance rates
FRICTION_P=0.25; FRICTION_AMT=1.0; SURLY_ANNOY=0.3        # everyday friction between crew-mates
B_CREW=0.15; B_GOOD_CATCH=0.2; B_REST=0.3; B_FAVOUR=1.0     # bond rates
COLD, ARGUE, FIGHT = 4.0, 6.0, 8.0
SEPARATE_ON='fight'   # 'fight' = player reacts to fights in the digest; 'cold' = player also reads moods ("I can't stand Hector")
GROUP_MAX=3   # crews split into groups (boats, wood gangs) of at most this many; set 8 for whole-job crews                          # grievance breaking points before Temper and Surly
def sr(x,r): return int(x)+(1 if r.random()<x-int(x) else 0)
class C:
    def __init__(s,r,cast):
        R=r.random
        s.grit,s.dil,s.greed=R(),R(),R()
        s.temper,s.forgive,s.warmth=R(),R(),R()
        if cast=="quick_temper": s.temper,s.forgive,s.warmth=0.6+0.4*R(),0.4*R(),0.4*R()
        if cast=="gentle":  s.temper,s.forgive,s.warmth=0.4*R(),0.6+0.4*R(),0.6+0.4*R()
        s.likes=r.choice([FISH,WOOD,None]); s.known=False
        s.state=NORMAL; s.short=0; s.full=0; s.zero=0; s.strain=0.0; s.since_rest=0
    def surly(s): return s.strain>=4+2*s.grit
    def dislikes(s,j): return s.likes is not None and s.likes!=j
def run(seed, stage2=True, policy="workers", separate=True, learn_prefs=True, cast="random",
        base_k=5, reserve=48, storm_p=0.10, storm_max=2, start=96, days=150):
    r=random.Random(seed); cs=[C(r,cast) for _ in range(N)]
    G=[[0.0]*N for _ in range(N)]; B=[[0.0]*N for _ in range(N)]; scar=[[0.0]*N for _ in range(N)]
    split=set(); benched={}   # pairs the player keeps apart; colonists skipping tomorrow after a fight
    wood=0; food=start; storm=0
    ev=dict(cold=0,argue=0,fight=0,favour=0,skip=0,disobey=0)
    for d in range(days):
        if storm==0 and r.random()<storm_p: storm=r.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        resting={i for i in range(N) if (i+d)%7==0}
        workers=[i for i in range(N) if i not in resting]
        k=len(workers) if food<reserve else base_k
        if learn_prefs:
            workers.sort(key=lambda i:{FISH:0,None:1,WOOD:2}[cs[i].likes] if cs[i].known else 1)
        job={i:(FISH if n<k else WOOD) for n,i in enumerate(workers)}
        grp={}
        for j in (FISH,WOOD):
            mem=[i for i in workers if job[i]==j]
            for n,i in enumerate(mem): grp[i]=(j, n//GROUP_MAX)
        if separate:  # player puts a fighting pair in different groups, swapping with someone of the same job if possible
            for a,b in split:
                if a in grp and b in grp and grp[a]==grp[b]:
                    other=sorted((x for x in grp if grp[x]!=grp[a] and all(frozenset((x,y)) not in split for y in grp if grp[y]==grp[a])),
                                 key=lambda x: job[x]!=job[a])
                    if other:
                        x=other[0]; grp[a],grp[x]=grp[x],grp[a]; job[a],job[x]=job[x],job[a]
        # --- work
        f=0; did={}; skipped=set()
        for i,j in job.items():
            c=cs[i]
            if c.state==DISABLED: continue
            if benched.get(i,-1)==d: skipped.add(i); continue
            if c.strain>=6+2*c.dil and r.random()<0.3: ev['skip']+=1; skipped.add(i); continue
            if c.strain>=8+2*c.dil and c.dislikes(j): j=c.likes; ev['disobey']+=1; c.known=True
            did[i]=j
        crew={FISH:[i for i in did if did[i]==FISH], WOOD:[i for i in did if did[i]==WOOD]}
        same=lambda a,b: a in did and b in did and did[a]==did[b] and grp.get(a)==grp.get(b)
        mult={}
        for i,j in did.items():
            m=0.5 if cs[i].state==HALF else 1.0
            if cs[i].surly(): m*=0.75
            if stage2:
                for o in did:
                    if o!=i and same(i,o) and (G[i][o]>=COLD-2*cs[i].temper-(1.5 if cs[i].surly() else 0)):
                        m*=0.9; ev['cold']+=1
                        if SEPARATE_ON=='cold': split.add(frozenset((i,o)))
                        break
            mult[i]=m
        catch=0
        for i,j in did.items():
            if j==FISH:
                if not stormy: catch+=sr(r.randint(3,7)*mult[i],r)
            else: wood+=sr(2*mult[i],r)
        f=catch; food+=f
        # --- rationing
        got=[0]*N; greedy=[i for i in range(N) if cs[i].greed>0.7]
        for i in greedy:
            if food>=NEED: got[i]=NEED; food-=NEED
        rest_=[i for i in range(N) if i not in greedy]
        for i in rest_:
            if food>=1: got[i]=1; food-=1
        order = sorted(rest_, key=lambda i:(i not in job, cs[i].state, i)) if policy=="workers" \
                else sorted(rest_, key=lambda i:(-cs[i].short, -cs[i].state, i))
        for i in order:
            if got[i]==1 and food>=2: got[i]=NEED; food-=2
        if stage2:  # favours: a fed colonist shares 1 food with a hungry friend
            for a in range(N):
                for b in range(N):
                    if a!=b and got[a]==NEED and got[b]<NEED and B[a][b]>=6-2*cs[a].warmth:
                        got[a]-=1; got[b]+=1; B[b][a]+=B_FAVOUR; G[b][a]=max(0,G[b][a]-1); ev['favour']+=1
        # --- grievance and bond
        if stage2:
            for a in range(N):
                for b in range(N):
                    if a==b: continue
                    gain=0.0
                    if got[a]<NEED and got[b]>=NEED: gain+=G_HUNGRY*(1+cs[b].greed)
                    if b in skipped and a in did and b in job and did.get(a)==job[b]: gain+=G_COVER
                    if same(a,b):
                        if r.random()<FRICTION_P: gain+=FRICTION_AMT
                        if cs[b].surly(): gain+=SURLY_ANNOY
                    gain*= (0.5+cs[a].temper)*(1-min(B[a][b],10)/20)
                    G[a][b]=max(scar[a][b], G[a][b]+gain-G_FADE-G_FORGIVE*cs[a].forgive)
                    if same(a,b):
                        B[a][b]+=B_CREW*(0.5+cs[a].warmth)
                        if did[a]==FISH and catch>=5*len(crew[FISH]): B[a][b]+=B_GOOD_CATCH
                    elif a in resting and b in resting: B[a][b]+=B_REST
                    else: B[a][b]=max(0,B[a][b]-0.05)
                    B[a][b]=min(10,B[a][b]); G[a][b]=min(10,G[a][b])
            for a in did:
                for b in did:
                    if a<b and same(a,b):
                        ga=G[a][b]+0; lower=2*cs[a].temper+(1.5 if cs[a].surly() else 0)
                        top=max(G[a][b]+lower, G[b][a]+2*cs[b].temper+(1.5 if cs[b].surly() else 0))  # heat: a quicker temper fights sooner (sign fixed 2026-12-08)
                        if top>=FIGHT:
                            ev['fight']+=1; benched[a]=benched[b]=d+1; split.add(frozenset((a,b)))
                            for x,y in ((a,b),(b,a)): scar[x][y]=max(scar[x][y],3); G[x][y]=max(scar[x][y],G[x][y]-3)
                            cs[a].strain=min(10,cs[a].strain+1); cs[b].strain=min(10,cs[b].strain+1)
                        elif top>=ARGUE and r.random()<0.3:
                            ev['argue']+=1; G[a][b]=max(scar[a][b],G[a][b]-1); G[b][a]=max(scar[b][a],G[b][a]-1)
                            for x in (a,b):
                                if did[x]==WOOD: wood-=1
        # --- body and strain
        for i,c in enumerate(cs):
            c.zero=c.zero+1 if got[i]==0 else 0
            if got[i]<NEED: c.short+=1; c.full=0
            else: c.full+=1; c.short=0
            if c.zero>=2: c.state=DISABLED
            elif c.state==NORMAL and c.short>=2: c.state=HALF
            elif c.state==HALF and c.short>=7: c.state=DISABLED
            elif c.state==DISABLED and c.full>=2: c.state=HALF; c.full=0
            elif c.state==HALF and c.full>=2: c.state=NORMAL
            c.since_rest=0 if i in resting else c.since_rest+1
            s=c.strain
            if got[i]<NEED: s+=2*(1.5-c.grit)
            if c.since_rest>6: s+=1.5*(1.5-c.grit)
            if i in did and c.dislikes(did[i]): s+=DISLIKE*(1.5-c.dil)
            if stage2: s+=0.1*sum(1 for o in range(N) if G[i][o]>=COLD and same(i,o))
            if got[i]>=NEED: s-=FADE_FED
            if i in resting: s-=2
            c.strain=min(10,max(0,s))
            if c.surly() and i in did and c.dislikes(did[i]): c.known=True   # "I'm sick of fishing!"
        if all(c.state==DISABLED for c in cs): return 0,ev,True
        if wood>=100:
            happy=sum(1 for c in cs if c.short==0 and c.state==NORMAL and not c.surly())
            return max(0,150-2*(d+1))+5*food/(NEED*N)+10*happy,ev,False
    return 0,ev,False
def best(seeds=200, **kw):
    out=None
    for k in (4,5,6):
        for R in (24,48,96):
            res=[run(s,base_k=k,reserve=R,**kw) for s in range(seeds)]
            sc=st.mean(x[0] for x in res)
            if out is None or sc>out[0]:
                out=(sc,sum(x[2] for x in res)/seeds*100,{e:st.mean(x[1][e] for x in res) for e in res[0][1]},
                     sum(1 for x in res if x[1]['fight']>0)/seeds*100)
    return out
if __name__=="__main__":
    cases=[("stage 1 only (prefs learned by complaints)", dict(stage2=False)),
           ("stage 2, random cast, workers-first, separate fighters", dict()),
           ("stage 2, random cast, workers-first, NO separating", dict(separate=False)),
           ("stage 2, random cast, hungriest-first", dict(policy="hungriest")),
           ("stage 2, quick-tempered cast (high temper, low forgive/warmth)", dict(cast="quick_temper")),
           ("stage 2, quick-tempered cast, NO separating", dict(cast="quick_temper",separate=False)),
           ("stage 2, gentle cast", dict(cast="gentle")),
           ("stage 2, random cast, prefs never learned", dict(learn_prefs=False))]
    for name,kw in cases:
        sc,died,ev,anyfight=best(**kw)
        print(f"{name:58} score {sc:5.1f} perished {died:4.1f}% | runs with a fight {anyfight:3.0f}% | per run: fights {ev['fight']:4.1f} arguments {ev['argue']:4.1f} cold-shoulder {ev['cold']:5.1f} favours {ev['favour']:5.1f} skips {ev['skip']:4.1f} disobeys {ev['disobey']:4.1f}")
