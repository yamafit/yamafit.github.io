import cv2, numpy as np, os
D='/home/claude/redesign/img/top/'; os.makedirs(D,exist_ok=True)
for n in ('day','dusk'):
    p=f'/home/claude/scratch/v2/pano/{n}.png'
    if not os.path.exists(p): continue
    a=cv2.imread(p); x=np.arange(256)/255
    c=np.clip((x-.05)/.90,0,1); c=c+.10*np.sin((c-.5)*np.pi*2)*-0.5*-1*(.6)  # ゆるいS字
    c=np.clip(c,0,1); lut=(c*255).astype(np.uint8); a=cv2.LUT(a,lut)
    h=cv2.cvtColor(a,cv2.COLOR_BGR2HSV); h[:,:,1]=cv2.LUT(h[:,:,1],np.clip(np.arange(256)*(1.22 if n=='day' else 1.3),0,255).astype(np.uint8)); a=cv2.cvtColor(h,cv2.COLOR_HSV2BGR)
    a=a[60:,:]  # 上の空は少し切る
    b=cv2.GaussianBlur(a,(0,0),1.1); a=cv2.addWeighted(a,1.35,b,-.35,0)
    for w,s in ((2560,''),(1500,'-s')):
        r=cv2.resize(a,(w,round(a.shape[0]*w/a.shape[1])),interpolation=cv2.INTER_AREA); cv2.imwrite(D+n+s+'.webp',r,[cv2.IMWRITE_WEBP_QUALITY,90 if w>2000 else 88]); print(n+s,r.shape,os.path.getsize(D+n+s+'.webp')//1024,'KB')
