# 商品画像の「引き出し線」（丸い点から外へ伸びる線）を見つけて tools/cutout/lines.json に書く。run.py が使う
import cv2,numpy as np,os,sys,json
def body(al):
    H,W=al.shape
    op=cv2.morphologyEx((al>128).astype(np.uint8),cv2.MORPH_OPEN,np.ones((25,25),np.uint8)); nl,lb,st,ce=cv2.connectedComponentsWithStats(op)
    b=max(range(1,nl),key=lambda i:st[i,4]*(1-.55*abs(ce[i][0]/W-.5)*2)); return (lb==b).astype(np.uint8)
def detect(A, C, n):
    im=cv2.imread(f'{A}/{n}.png'); al=cv2.imread(f'{C}/{n}.png',-1)[:,:,3]; H,W=al.shape
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32); bl=cv2.GaussianBlur(lab,(0,0),.9)
    B=body(al); G=(al>128).astype(np.uint8); near=cv2.dilate(cv2.morphologyEx(G,cv2.MORPH_OPEN,np.ones((9,9),np.uint8)),np.ones((13,13),np.uint8)); 
    L=bl[:,:,0]; ch=np.hypot(bl[:,:,1]-128,bl[:,:,2]-128)
    T=np.deg2rad(np.arange(0,360,15)); ct,sn=np.cos(T),np.sin(T)
    samp=lambda x,y,r:bl[np.clip(np.round(y+sn*r).astype(int),0,H-1),np.clip(np.round(x+ct*r).astype(int),0,W-1)]
    # 種類ごとの候補の地図
    maps={'w':((L>222)&(ch<22)),'c':((ch>50)&(L>125)),'d':((L<125))}
    cand=[]
    for kind,m in maps.items():
        m=(m&(near>0)).astype(np.uint8)
        # 細い線を落として丸い点だけ残す
        o=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7) if kind=='d' else (9,9)))
        nl,lb,st,ce=cv2.connectedComponentsWithStats(o)
        for i in range(1,nl):
            x0,y0,w,h,a=st[i]
            if not(6<=w<=25 and 6<=h<=25 and .6<w/h<1.65 and a>.6*w*h): continue
            x,y=ce[i]; r=(w+h)/4
            if not(20<x<W-21 and 20<y<H-21): continue
            core=np.median(samp(x,y,1.5),0); out=np.max([np.abs(samp(x,y,r+q)-core).sum(1) for q in (3,4.5,6)],0)
            if (out>32).mean()<.8: continue
            if kind=='d':
                ring=np.max([samp(x,y,r+q)[:,0] for q in (1,2,3,4)],0)
                if (ring>185).mean()<.7: continue
            cand.append((x,y,r,kind,core))
    def ray(x,y,start,cols,skip=None):
        ang=np.deg2rad(np.arange(0,360,.75)); ds=np.arange(start,420,1.5); X=(x+np.cos(ang)[:,None]*ds).astype(np.float32); Y=(y+np.sin(ang)[:,None]*ds).astype(np.float32)
        ok=(X>3)&(X<W-4)&(Y>3)&(Y<H-4); nx,ny=-np.sin(ang)[:,None],np.cos(ang)[:,None]
        S=lambda o:cv2.remap(bl,np.clip(X+nx*o,0,W-1).astype(np.float32),np.clip(Y+ny*o,0,H-1).astype(np.float32),cv2.INTER_LINEAR)
        c=S(0); d=np.min([np.abs(c-q).sum(2) for q in cols],0); a,b=S(7),S(-7); con=np.minimum(np.abs(c-a).sum(2),np.abs(c-b).sum(2))
        on=ok&(d<60)&(con>24); best=(0,0)
        for i in range(len(ang)):
            if skip is not None and np.cos(ang[i]-skip)<-.85: continue
            bad=0;last=0;good=0
            for k in range(on.shape[1]):
                if on[i,k]: last=k;good+=1;bad=0
                else:
                    bad+=1
                    if bad>5: break
            ln=ds[last] if good else 0
            if good<.72*(last+1): ln=0
            if ln>best[0]: best=(ln,ang[i])
        return best
    res=[]
    for x,y,r,kind,core in cand:
        ringc=np.median(samp(x,y,r+2),0); cols=[core] if kind!='d' else [core,np.array([245,128,128],np.float32)]
        ln,an=ray(x,y,r+4,cols)
        if ln<r+16: continue
        pts=[(x,y),(x+np.cos(an)*ln,y+np.sin(an)*ln)]
        inm=lambda p:B[int(np.clip(p[1],0,H-1)),int(np.clip(p[0],0,W-1))]
        for _ in range(2):
            if not inm(pts[-1]): break
            l2,a2=ray(*pts[-1],6,cols,an)
            if l2<18: break
            pts.append((pts[-1][0]+np.cos(a2)*l2,pts[-1][1]+np.sin(a2)*l2)); an=a2
        tot=sum(np.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]) for i in range(len(pts)-1))
        if inm(pts[-1]): continue
        res.append(dict(r=round(float(r),1),k=kind,p=[[round(float(a)),round(float(b))] for a,b in pts]))
    # 重なりをまとめる
    out=[]
    for q in sorted(res,key=lambda q:-len(q['p'])):
        if all(np.hypot(q['p'][0][0]-o['p'][0][0],q['p'][0][1]-o['p'][0][1])>12 for o in out): out.append(q)
    return out
if __name__ == '__main__':
    A, C = sys.argv[1:3]; F = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lines.json'); R = json.load(open(F, encoding='utf-8'))
    for f in sorted(x for x in os.listdir(C) if x.endswith('.png')):
        n = f[:-4]
        if n not in R: R[n] = [q['p'] for q in detect(A, C, n)]; print('引き出し線', n, len(R[n]), '本')
    json.dump(R, open(F, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
