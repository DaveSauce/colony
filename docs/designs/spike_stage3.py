# Throwaway stage-3 model for the colony spike (EGM brainstorm, 2026-12-04). See concepts_brief.md, Analysis 20.
# Adds attraction types, couples, flirting, harassment, affairs, jealousy, and the Sally/Hector/Rachel triangle.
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
FLIRT_BOND=4.0; COUPLE_BOND=6.0; FLIRT_P=0.2; APART_STRAIN=0.3; JEALOUS_RATE=0.4
SALLY,HECTOR,RACHEL=0,1,2
def sr(x,r): return int(x)+(1 if r.random()<x-int(x) else 0)
class C:
    def __init__(s,r,cast):
        R=r.random
        s.grit,s.dil,s.greed,s.temper,s.forgive,s.warmth=R(),R(),R(),R(),R(),R()
        if cast=="quick_temper": s.temper,s.forgive,s.warmth=0.6+0.4*R(),0.4*R(),0.4*R()
        if cast=="gentle":  s.temper,s.forgive,s.warmth=0.4*R(),0.6+0.4*R(),0.6+0.4*R()
        s.likes=r.choice([FISH,WOOD,None]); s.known=False
        s.type,s.pref=r.randint(1,4),r.randint(1,4); s.infid,s.moral,s.jealous=R(),R(),R()
        s.state=NORMAL; s.short=0; s.full=0; s.zero=0; s.strain=0.0; s.since_rest=0
    def surly(s): return s.strain>=4+2*s.grit
    def dislikes(s,j): return s.likes is not None and s.likes!=j
def run(seed, player="detective", cast="random", scenario=None, rachel_mutual=0.5, move_rachel_on=None, fishers=5, reserve=48, storm_p=0.10, storm_max=2, start=96, days=150, emergency_mode="job", stage=3):
    # stage switches (2026-12-08): 0 = economy only, 1 = + strain, 2 = + grievance/bond/clashes/favours, 3 = + romance
    # separate random streams so the same seed gives the same cast, weather and catches whatever the player does
    rc,rw,rf,rs,rp=(random.Random(f'{seed}-{x}') for x in ('cast','weather','fish','social','player'))
    cs=[C(rc,cast) for _ in range(N)]
    G=[[0.0]*N for _ in range(N)]; B=[[0.0]*N for _ in range(N)]; scar=[[0.0]*N for _ in range(N)]
    order=list(range(N)); rc.shuffle(order)
    fish=order[:fishers]; wood_=order[fishers:]
    crews=[fish[0::2], fish[1::2], wood_[0::2], wood_[1::2]]
    ptr=[0]*4; last_swap=[-9]*4; benched={}; known_pairs=set()
    partner=[None]*N; affairs=set(); rejected={}; pe=set()   # pe: (kind, a, b) incidents involving pairs
    att=lambda a,b: cs[b].type==cs[a].pref
    if scenario=="triangle":
        cs[SALLY].type=cs[RACHEL].type=2; cs[HECTOR].type=3
        cs[HECTOR].pref=2; cs[SALLY].pref=3
        cs[RACHEL].pref=3 if rc.random()<rachel_mutual else 1
        partner[SALLY],partner[HECTOR]=HECTOR,SALLY; B[SALLY][HECTOR]=B[HECTOR][SALLY]=7.0
        others=[i for i in range(N) if i>2]; rc.shuffle(others)
        crews=[[SALLY,HECTOR,RACHEL],[others[0],others[1]],others[2:4],others[4:]]
    wood=0; food=start; storm=0
    ev=dict(surly_days=0,cold=0,fight=0,argue=0,favour=0,skip=0,disobey=0,swaps=0,debuff_site_days=0,flirt_ok=0,rejected=0,harass=0,couple=0,affair=0,discovered=0,breakup=0)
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
        if player=="rush":   # one fisher: the lowest-ID colonist not resting today, re-picked daily
            f=min(i for i in range(N) if i not in resting); rest_w=[i for i in range(N) if i!=f]
            crews=[[f],[],rest_w[0::2],rest_w[1::2]]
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
                if stage>=2 and o!=i and same(i,o) and heat(i,o)>=COLD:
                    m*=0.9; ev['cold']+=1; debuff[at[i]]=True; known_pairs.add(frozenset((i,o))); pe.add(('cold',i,o)); break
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
        for a in (range(N) if stage>=2 else ()):
            for b in range(N):
                if a!=b and got[a]==NEED and got[b]<NEED and B[a][b]>=6-2*cs[a].warmth:
                    got[a]-=1; got[b]+=1; B[b][a]+=B_FAVOUR; G[b][a]=max(0,G[b][a]-1); ev['favour']+=1
        # --- grievance and bond
        for a in (range(N) if stage>=2 else ()):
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
        for a in (did if stage>=2 else ()):
            for b in did:
                if a<b and same(a,b):
                    top=max(heat(a,b), heat(b,a))
                    if top>=FIGHT:
                        ev['fight']+=1; benched[a]=benched[b]=d+1; known_pairs.add(frozenset((a,b))); pe.add(('fight',a,b)); pe.add(('fight',b,a))
                        for x,y in ((a,b),(b,a)): scar[x][y]=max(scar[x][y],3); G[x][y]=max(scar[x][y],G[x][y]-3)
                        cs[a].strain=min(10,cs[a].strain+1); cs[b].strain=min(10,cs[b].strain+1)
                    elif top>=ARGUE and rs.random()<0.3:
                        ev['argue']+=1; pe.add(('argue',a,b)); pe.add(('argue',b,a))
                        for x,y in ((a,b),(b,a)): G[x][y]=max(scar[x][y],G[x][y]-1)
                        for x in (a,b):
                            if did[x]==WOOD: wood-=1
        # --- stage 3: flirting, couples, affairs, harassment, jealousy
        near=lambda a,b: same(a,b) or (a in resting and b in resting)
        for a in (range(N) if stage>=3 else ()):
            for b in range(N):
                if a==b or not near(a,b) or not att(a,b) or B[a][b]<FLIRT_BOND or partner[a]==b: continue
                p=FLIRT_P
                if partner[a] is not None: p*=cs[a].infid
                if partner[b] is not None: p*=(1-cs[a].moral)
                if rs.random()>=p: continue
                if att(b,a):
                    ev['flirt_ok']+=1; pe.add(('flirt_ok',a,b)); B[a][b]+=1; B[b][a]+=1
                    if min(B[a][b],B[b][a])>=COUPLE_BOND and frozenset((a,b)) not in affairs:
                        if partner[a] is None and partner[b] is None:
                            partner[a],partner[b]=b,a; ev['couple']+=1; pe.add(('couple',a,b))
                        elif rs.random()<max(cs[x].infid for x in (a,b) if partner[x] is not None) and \
                             rs.random()>min(cs[x].moral for x in (a,b) if partner[x] is None or True):
                            affairs.add(frozenset((a,b))); ev['affair']+=1; pe.add(('affair',a,b))
                else:
                    rejected[(a,b)]=rejected.get((a,b),0)+1; pe.add(('rejected',a,b)); ev['rejected']+=1
                    G[b][a]=min(10,G[b][a]+1.0); G[a][b]=min(10,G[a][b]+0.5)
                    if rejected[(a,b)]>=2 and cs[a].moral<0.3:
                        ev['harass']+=1; pe.add(('harass',a,b)); G[b][a]=min(10,G[b][a]+2.0)
                        if partner[b] is not None: G[partner[b]][a]=min(10,G[partner[b]][a]+1.0)
        for pair in list(affairs):
            a,b=tuple(pair)
            for x,y in ((a,b),(b,a)):
                p_=partner[x]
                if p_ is None or p_==y: continue
                chance=0.05+(0.15 if (same(p_,x) or same(p_,y)) else 0)
                if rs.random()<chance:
                    ev['discovered']+=1; pe.add(('discovered',p_,x)); pe.add(('discovered',p_,y))
                    for z in (x,y):
                        G[p_][z]=min(10,G[p_][z]+5); scar[p_][z]=max(scar[p_][z],3)
                    if rs.random()>cs[p_].forgive:
                        partner[p_]=partner[x]=None; ev['breakup']+=1; pe.add(('breakup',p_,x))
                    affairs.discard(pair); break
        for p_ in (range(N) if stage>=3 else ()):
            q=partner[p_]
            if q is None: continue
            if not same(p_,q) and p_ in did and q in did: cs[p_].strain=min(10,cs[p_].strain+APART_STRAIN)
            for x in range(N):
                # jealousy needs something to see: the partner is close to x (strong bond) or has flirted with x
                seen=B[q][x]>=FLIRT_BOND or ('flirt_ok',q,x) in pe or ('flirt_ok',x,q) in pe or ('rejected',q,x) in pe
                if x not in (p_,q) and same(q,x) and att(q,x) and seen and (same(p_,q) or same(p_,x)):
                    G[p_][x]=min(10,G[p_][x]+JEALOUS_RATE*cs[p_].jealous*(0.5+cs[p_].temper))
                    pe.add(('jealous',p_,x))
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
            if stage<1: continue
            s=c.strain
            if got[i]<NEED: s+=2*(1.5-c.grit)
            if c.since_rest>6: s+=1.5*(1.5-c.grit)
            if i in did and c.dislikes(did[i]): s+=DISLIKE*(1.5-c.dil)
            s+=0.1*sum(1 for o in range(N) if G[i][o]>=COLD and same(i,o))
            if got[i]>=NEED: s-=FADE_FED
            if i in resting: s-=2
            c.strain=min(10,max(0,s))
            if c.surly() and i in did and c.dislikes(did[i]): c.known=True
        ev['surly_days']+=sum(1 for c in cs if c.surly())
        if all(c.state==DISABLED for c in cs): return 0,ev,True,pe
        if wood>=100:
            happy=sum(1 for c in cs if c.short==0 and c.state==NORMAL and not c.surly())
            return max(0,150-2*(d+1))+5*food/(NEED*N)+10*happy,ev,False,pe
        # --- player reorganizes for tomorrow
        if move_rachel_on is not None and d+1==move_rachel_on and RACHEL in crews[0]:
            swap(RACHEL, crews[1][0])
        if emergency_mode=="move" and player!="rush":   # all players: wood crews join the fishing crews below the reserve, and return once food is back at it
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
        if player in ("static","rush"): continue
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
    return 0,ev,False,pe
TRI={SALLY,HECTOR,RACHEL}
def label(pe):
    has=lambda kind,a=None,b=None: any(k==kind and (a is None or x==a) and (b is None or y==b) for k,x,y in pe)
    hr=lambda kind: has(kind,HECTOR,RACHEL) or has(kind,RACHEL,HECTOR)
    s_r=has('jealous',SALLY,RACHEL) and any(k in ('cold','argue','fight') and {x,y}=={SALLY,RACHEL} for k,x,y in pe)
    if hr('affair'): return "affair"
    if hr('harass'): return "harassment"
    if hr('rejected') and (any(k=='fight' and x in TRI and y in TRI for k,x,y in pe) or has('breakup')): return "rejected flirt, then fight/breakup"
    if s_r: return "jealousy, acting out"
    tri=[k for k,x,y in pe if x in TRI and y in TRI and k!='couple']
    if not tri: return "content"
    if all(k in ('cold','argue','fight') for k in tri): return "everyday friction"
    return "other"
BUCKETS=["content","everyday friction","jealousy, acting out","affair","harassment","rejected flirt, then fight/breakup","other"]
def histogram(S=400, **kw):
    res=[run(s,scenario="triangle",**kw) for s in range(S)]
    h={b:0 for b in BUCKETS}
    for x in res: h[label(x[3])]+=1
    return {b:100*h[b]/S for b in BUCKETS}, st.mean(x[0] for x in res), sum(x[2] for x in res)/S*100
if __name__=="__main__":
    print("TRIANGLE: Sally+Hector a couple on fishing site 1, Rachel joins; Hector attracted to both. 400 seeds; % of runs per story")
    print(f"{'setup':52}"+"".join(f"{b[:14]:>16}" for b in BUCKETS)+"   score  perished")
    rows=[("static player, Rachel 50% into Hector",dict(player="static")),
          ("static, Rachel always into Hector",dict(player="static",rachel_mutual=1.0)),
          ("static, Rachel never into Hector",dict(player="static",rachel_mutual=0.0)),
          ("static, quick-tempered cast",dict(player="static",cast="quick_temper")),
          ("static, gentle cast",dict(player="static",cast="gentle")),
          ("static, player moves Rachel away on day 5",dict(player="static",move_rachel_on=5)),
          ("detective player",dict(player="detective"))]
    for name,kw in rows:
        h,sc,died=histogram(**kw)
        print(f"{name:52}"+"".join(f"{h[b]:15.0f}%" for b in BUCKETS)+f"   {sc:5.1f}  {died:4.1f}%")
