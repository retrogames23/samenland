"""Estimates how strongly the edges of a building picture converge: slope of the left/right line families at the bottom and at the top.
Parallel projection keeps the slope constant (d = 0); d >= 0.15 is clearly visible. An estimate from line segments: unreliable for pictures
with few straight edges (fountains, quarry, harbour, mills). Usage: python3 scripts/grafik/fluchtung.py src/assets/sprites/cohesive/*.webp"""
import sys,os,cv2,numpy as np
def measure(f,steep=.95):
    """((slope bottom, slope top, support) of the left edges, the same of the right edges); nan where not measurable."""
    im=cv2.imread(f,cv2.IMREAD_UNCHANGED); a=im[...,3]; bg=np.full(im.shape[:2]+(3,),110,np.uint8); m=(a>128)[...,None]
    g=cv2.cvtColor(np.where(m,im[...,:3],bg).astype(np.uint8),cv2.COLOR_BGR2GRAY)
    L=cv2.createLineSegmentDetector().detect(g)[0]
    if L is None: return None
    L=L.reshape(-1,4); dx=L[:,2]-L[:,0]; dy=L[:,3]-L[:,1]; ln=np.hypot(dx,dy); H,W=g.shape
    k=(ln>22)&(np.abs(dx)>4); L,dx,dy,ln=L[k],dx[k],dy[k],ln[k]; s=dy/dx; y=(L[:,1]+L[:,3])/2/W
    res=[]
    for sign in(1,-1):
        q=(s*sign>.0)&(s*sign<steep); 
        S,Y,w=s[q]*sign,y[q],ln[q]
        if len(S)<8 or np.ptp(Y)<.2: res.append((np.nan,np.nan,0)); continue
        # RANSAC slope = a+b*y
        rng=np.random.default_rng(1); best=(0,None)
        for _ in range(400):
            i,j=rng.choice(len(S),2,replace=False)
            if abs(Y[i]-Y[j])<.12: continue
            b=(S[i]-S[j])/(Y[i]-Y[j]); c=S[i]-b*Y[i]
            if abs(b)>1.2: continue
            z=np.abs(S-c-b*Y)<.045; sc=w[z].sum()
            if sc>best[0]: best=(sc,z)
        z=best[1]
        if z is None or z.sum()<4: res.append((np.nan,np.nan,0)); continue
        p=np.polyfit(Y[z],S[z],1,w=w[z]); lo,hi=np.percentile(Y[z],[5,95])
        res.append((np.polyval(p,hi),np.polyval(p,lo),best[0]/w.sum()))
    return res
def conv(r): return r[0]-r[1]
if __name__=="__main__":
    out=[]
    for f in sorted(sys.argv[1:]):
        r=measure(f)
        if r: out.append((os.path.basename(f)[:-5],r))
    rows=[]
    for n,(p,q) in out: rows.append((np.nanmax([abs(conv(p)),abs(conv(q))]) if not(np.isnan(p[0]) and np.isnan(q[0])) else 0,n,p,q))
    rows.sort(reverse=True)
    print('name  | linke Grundflucht unten->oben (Stuetze) | rechte unten->oben | max Differenz')
    for d,n,p,q in rows: print('%-22s L %.2f->%.2f (%.0f%%)  R %.2f->%.2f (%.0f%%)  d=%.2f'%(n,p[0],p[1],p[2]*100,q[0],q[1],q[2]*100,d))
    d=np.array([r[0] for r in rows]); print('n',len(d),'median',np.median(d),'>0.15:',(d>.15).sum(),'>0.25:',(d>.25).sum())
