# Throwaway site model for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 19.
# Economy baseline + strain + grievance/bond, with 4 work sites (2 fishing, 2 wood) and persistent crews.
# The player sees a productivity debuff per site, not who causes it. Numbers are first guesses.
# Run: python3 -I docs/designs/spike_sites.py
import random, statistics as st
N=8; NEED=3; NORMAL,HALF,DISABLED=0,1,2; FISH,WOOD=0,1
SITE_JOB=[FISH,FISH,WOOD,WOOD]
FADE_FED=0.5; DISLIKE=1.0
G_HUNGRY=0.3; G_COVER=1.0; G_FADE=0.05; G_FORGIVE=0.15
FRICTION_P=0.25; FRICTION_AMT=1.0; SURLY_ANNOY=0.3
B_CREW=0.15; B_GOOD_CATCH=0.2; B_REST=0.3; B_FAVOUR=1.0
COLD, ARGUE, FIGHT = 4.0, 6.0, 8.0
def sr(x,r): return int(x)+(1 if r.random()<x-int(x) else 0)
class C:
    def __init__(s,r,cast):
        R=r.random
        s.grit,s.dil,s.greed,s.temper,s.forgive,s.warmth=R(),R(),R(),R(),R(),R()
        if cast=="quick_temper": s.temper,s.forgive,s.warmth=0.6+0.4*R(),0.4*R(),0.4*R()
        if cast=="gentle":  s.temper,s.forgive,s.warmth=0.4*R(),0.6+0.4*R(),0.6+0.4*R()
        s.likes=r.choice([FISH,WOOD,None]); s.known=False
        s.state=NORMAL; s.short=0; s.full=0; s.zero=0; s.strain=0.0; s.since_rest=0
    def surly(s): return s.strain>=4+2*s.grit
    def dislikes(s,j): return s.likes is not None and s.likes!=j
def run(seed, player="detective", cast="random", fishers=5, reserve=48, storm_p=0.10, storm_max=2, start=96, days=150, emergency_mode="job"):
    # separate random streams so the same seed gives the same cast, weather and catches whatever the player does
    rc,rw,rf,rs,rp=(random.Random(f'{seed}-{x}') for x in ('cast','weather','fish','social','player'))
    cs=[C(rc,cast) for _ in range(N)]
    G=[[0.0]*N for _ in range(N)]; B=[[0.0]*N for _ in range(N)]; scar=[[0.0]*N for _ in range(N)]
    order=list(range(N)); rc.shuffle(order)
    fish=order[:fishers]; wood_=order[fishers:]
    crews=[fish[0::2], fish[1::2], wood_[0::2], wood_[1::2]]
    ptr=[0]*4; last_swap=[-9]*4; benched={}; known_pairs=set()
    wood=0; food=start; storm=0
    ev=dict(cold=0,fight=0,argue=0,favour=0,skip=0,disobey=0,swaps=0,debuff_site_days=0)
    moved_home={}
    def swap(a,b):
        ca=next(k for k in range(4) if a in crews[k]); cb=next(k for k in range(4) if b in crews[k])
        crews[ca][crews[ca].index(a)]=b; crews[cb][crews[cb].index(b)]=a; ev['swaps']+=1
        return ca,cb
    for d in range(days):
        if storm==0 and rw.random()<storm_p: storm=rw.randint(1,storm_max)
        stormy=storm>0
        if stormy: storm-=1
        resting={i for i in range(N) if (i+d)%7==0}
        emergency = food<reserve and emergency_mode=="job"   # "move": the player moves wood crews onto the fishing sites instead
        site_job=[FISH if (emergency or SITE_JOB[k]==FISH) else WOOD for k in range(4)]
        crew_of={i:k for k in range(4) for i in crews[k]}
        # --- work
        did={}; at={}; skipped=set()
        for i in range(N):
            if i in resting: continue
            c=cs[i]; k=crew_of[i]; j=site_job[k]
            if c.state==DISABLED: continue
            if benched.get(i,-1)==d: skipped.add(i); continue
            if c.strain>=6+2*c.dil and rs.random()<0.3: ev['skip']+=1; skipped.add(i); continue
            if c.strain>=8+2*c.dil and c.dislikes(j): j=c.likes; ev['disobey']+=1; c.known=True; k=None
            did[i]=j; at[i]=k
        same=lambda a,b: a in at and b in at and at[a] is not None and at[a]==at[b]
        # Heat: grievance plus quick temper plus Surly. Higher heat means a cold shoulder, argument or fight comes sooner.
        heat=lambda a,b: G[a][b]+2*cs[a].temper+(1.5 if cs[a].surly() else 0)
        mult={}; debuff=[False]*4
        for i,j in did.items():
            m=0.5 if cs[i].state==HALF else 1.0
            if cs[i].surly(): m*=0.75
            for o in did:
                if o!=i and same(i,o) and heat(i,o)>=COLD:
                    m*=0.9; ev['cold']+=1; debuff[at[i]]=True; known_pairs.add(frozenset((i,o))); break
            mult[i]=m
        ev['debuff_site_days']+=sum(debuff)
        catch=0
        for i,j in did.items():
            if j==FISH:
                if not stormy: catch+=sr(rf.randint(3,7)*mult[i],rf)
            else: wood+=sr(2*mult[i],rf)
        food+=catch
        # --- rationing (greedy first, 1 each, workers first)
        got=[0]*N; greedy=[i for i in range(N) if cs[i].greed>0.7]
        for i in greedy:
            if food>=NEED: got[i]=NEED; food-=NEED
        rest_=[i for i in range(N) if i not in greedy]
        for i in rest_:
            if food>=1: got[i]=1; food-=1
        for i in sorted(rest_, key=lambda i:(i not in did, cs[i].state, i)):
            if got[i]==1 and food>=2: got[i]=NEED; food-=2
        for a in range(N):
            for b in range(N):
                if a!=b and got[a]==NEED and got[b]<NEED and B[a][b]>=6-2*cs[a].warmth:
                    got[a]-=1; got[b]+=1; B[b][a]+=B_FAVOUR; G[b][a]=max(0,G[b][a]-1); ev['favour']+=1
        # --- grievance and bond
        for a in range(N):
            for b in range(N):
                if a==b: continue
                gain=0.0
                if got[a]<NEED and got[b]>=NEED: gain+=G_HUNGRY*(1+cs[b].greed)
                if b in skipped and a in at and crew_of.get(b)==at[a]: gain+=G_COVER
                if same(a,b):
                    if rs.random()<FRICTION_P: gain+=FRICTION_AMT
                    if cs[b].surly(): gain+=SURLY_ANNOY
                gain*=(0.5+cs[a].temper)*(1-min(B[a][b],10)/20)
                G[a][b]=min(10,max(scar[a][b], G[a][b]+gain-G_FADE-G_FORGIVE*cs[a].forgive))
                if same(a,b):
                    B[a][b]+=B_CREW*(0.5+cs[a].warmth)
                    if did[a]==FISH and catch>=5*sum(1 for x in did if did[x]==FISH): B[a][b]+=B_GOOD_CATCH
                elif a in resting and b in resting: B[a][b]+=B_REST
                else: B[a][b]=max(0,B[a][b]-0.05)
                B[a][b]=min(10,B[a][b])
        for a in did:
            for b in did:
                if a<b and same(a,b):
                    top=max(heat(a,b), heat(b,a))
                    if top>=FIGHT:
                        ev['fight']+=1; benched[a]=benched[b]=d+1; known_pairs.add(frozenset((a,b)))
                        for x,y in ((a,b),(b,a)): scar[x][y]=max(scar[x][y],3); G[x][y]=max(scar[x][y],G[x][y]-3)
                        cs[a].strain=min(10,cs[a].strain+1); cs[b].strain=min(10,cs[b].strain+1)
                    elif top>=ARGUE and rs.random()<0.3:
                        ev['argue']+=1
                        for x,y in ((a,b),(b,a)): G[x][y]=max(scar[x][y],G[x][y]-1)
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
            s+=0.1*sum(1 for o in range(N) if G[i][o]>=COLD and same(i,o))
            if got[i]>=NEED: s-=FADE_FED
            if i in resting: s-=2
            c.strain=min(10,max(0,s))
            if c.surly() and i in did and c.dislikes(did[i]): c.known=True
        if all(c.state==DISABLED for c in cs): return 0,ev,True
        if wood>=100:
            happy=sum(1 for c in cs if c.short==0 and c.state==NORMAL and not c.surly())
            return max(0,150-2*(d+1))+5*food/(NEED*N)+10*happy,ev,False
        # --- player reorganizes for tomorrow
        if emergency_mode=="move":   # all players: wood crews join the fishing crews below the reserve, and return once food is back at it
            if food<reserve and not moved_home:
                for k,fk in ((2,0),(3,1)):
                    for i in crews[k]: moved_home[i]=k
                    crews[fk]+=crews[k]; crews[k]=[]
            elif food>=reserve and moved_home:
                for i,k in moved_home.items():
                    fk=next((kk for kk in (0,1) if i in crews[kk]),None)
                    if fk is not None: crews[fk].remove(i); crews[k].append(i)
                moved_home.clear()
            crew_of={i:k for k in range(4) for i in crews[k]}
        if player=="static": continue
        # (a) move one colonist with a revealed preference to a site of the job they like
        for i in range(N):
            k=crew_of[i]
            if cs[i].known and cs[i].dislikes(SITE_JOB[k]):
                targets=[x for x in range(N) if SITE_JOB[crew_of[x]]==cs[i].likes and not (cs[x].known and cs[x].dislikes(SITE_JOB[k]))]
                if targets: swap(i, min(targets, key=lambda x:(cs[x].known, x))); break
        crew_of={i:k for k in range(4) for i in crews[k]}
        if player=="omniscient":   # knows which pairs hold grudges; splits them
            for k in range(4):
                for a in crews[k]:
                    for b in crews[k]:
                        if a<b and max(G[a][b],G[b][a])>=COLD-1:
                            others=[x for x in range(N) if crew_of[x]!=k and SITE_JOB[crew_of[x]]==SITE_JOB[k]
                                    and all(max(G[x][y],G[y][x])<COLD-1 for y in crews[k] if y!=b)]
                            if others: swap(b, others[0]); crew_of={i:kk for kk in range(4) for i in crews[kk]}
        elif player in ("detective","detective+moods"):
            for k in range(4):
                if not debuff[k] or d-last_swap[k]<2 or len(crews[k])<2: continue
                pool=crews[k]
                if player=="detective+moods":   # mood lines name the person: move one of a known grudge pair
                    named=[b for a in pool for b in pool if a!=b and frozenset((a,b)) in known_pairs]
                    if named: pool=named
                m=pool[ptr[k]%len(pool)]; ptr[k]+=1
                partners=[k2 for k2 in range(4) if k2!=k and SITE_JOB[k2]==SITE_JOB[k]]
                if crews[partners[0]]:
                    ca,cb=swap(m, rp.choice(crews[partners[0]])); last_swap[ca]=last_swap[cb]=d
                crew_of={i:kk for kk in range(4) for i in crews[kk]}
    return 0,ev,False
if __name__=="__main__":
    print("4 sites (2 fishing, 2 wood), persistent crews; 5 fishers, reserve 48; 200 seeds")
    for cast in ("gentle","random","quick_temper"):
        for p in ("static","detective","detective+moods","omniscient"):
            res=[run(s,player=p,cast=cast) for s in range(200)]
            ev={e:st.mean(x[1][e] for x in res) for e in res[0][1]}
            print(f"  {cast:8} {p:16} score {st.mean(x[0] for x in res):5.1f} perished {sum(x[2] for x in res)/2:4.1f}% | debuffed site-days {ev['debuff_site_days']:5.1f} fights {ev['fight']:4.1f} swaps {ev['swaps']:5.1f} disobeys {ev['disobey']:4.1f}")
