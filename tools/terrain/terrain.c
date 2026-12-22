// 山並みの地形（ホームの鳥瞰図）を作る。頂上の位置と高さを受け取り、尾根の起伏と、雨水が谷を削る計算をして高さの表を出す。
// 使い方は tools/terrain/build.py を参照
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
static uint32_t rs=12345; static float rnd(void){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return (rs&0xffffff)/16777216.0f;}
static float hash2(int x,int y,int s){uint32_t h=x*374761393u+y*668265263u+s*2147483647u*7u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.0f;}
static float vn(float x,float y,int s){int xi=floorf(x),yi=floorf(y);float fx=x-xi,fy=y-yi;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);
 float a=hash2(xi,yi,s),b=hash2(xi+1,yi,s),c=hash2(xi,yi+1,s),d=hash2(xi+1,yi+1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;}
static float fbm(float x,float y,int o,int s){float a=.5,r=0;for(int i=0;i<o;i++){r+=a*(vn(x,y,s+i)*2-1);x*=2.03f;y*=2.03f;a*=.5f;}return r;}
static float ridged(float x,float y,int o,int s){float a=.5,r=0,w=1;for(int i=0;i<o;i++){float n=1-fabsf(vn(x,y,s+i)*2-1);n*=n;n*=w;w=n*2.2f;if(w>1)w=1;r+=n*a;x*=2.07f;y*=2.07f;a*=.5f;}return r;}
int main(int c,char**v){int W=atoi(v[1]),H=atoi(v[2]);int drops=atoi(v[3]);int n;if(scanf("%d",&n)!=1)return 1;float*px=malloc(4*n),*py=malloc(4*n),*ph=malloc(4*n),*pr=malloc(4*n);
 for(int i=0;i<n;i++)if(scanf("%f %f %f %f",px+i,py+i,ph+i,pr+i)!=4)return 1;
 float*h=calloc(W*H,4);float asp=(float)W/H;
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float u=(float)x/W*asp,w=(float)y/H;
  float wx=u+.075f*fbm(u*3.1f,w*3.1f,4,11),wy=w+.075f*fbm(u*3.1f+9,w*3.1f+4,4,21);
  float m=0,sum=0;
  for(int i=0;i<n;i++){float dx=wx-px[i]*asp,dy=(wy-py[i])*1.15f;
    // 頂上の近くではゆがみを消して、頂上の位置を守る
    float ex=u-px[i]*asp,ey=(w-py[i])*1.15f;float near=expf(-(ex*ex+ey*ey)/.0016f);dx=dx*(1-near)+ex*near;dy=dy*(1-near)+ey*near;
    float d=sqrtf(dx*dx+dy*dy);float ang=atan2f(dy,dx);
    float spur=1+.30f*sinf(ang*3+i*1.7f)+.16f*sinf(ang*7+i*2.9f);
    float r=pr[i]*(.72f+.28f*spur);float t=d/r;float k=ph[i]*(1-near*0)*powf(fmaxf(0,1-t),1.0f+.55f*fminf(1,t*1.5f));
    if(k>m)m=k;sum+=k;}
  float base=.86f*m+.14f*fminf(sum,m*1.6f);
  float rg=ridged(u*4.2f+3,w*4.2f+7,6,40);float amp=.10f+.34f*fminf(1,base*1.5f);float pk=0;for(int i=0;i<n;i++){float ex=u-px[i]*asp,ey=w-py[i];pk=fmaxf(pk,expf(-(ex*ex+ey*ey)/.0009f));}
  float z=base+(rg-.42f)*amp*(1-pk*.85f)+.05f*fbm(u*9,w*9,4,70)*(1-pk);
  // 手前と左右の端は低く
  float edge=fminf(1,fminf((float)x/W,1-(float)x/W)*9);float fr=fminf(1,(1-w)*3.2f+.12f);z*=(.35f+.65f*edge);z*=(.45f+.55f*fr);
  h[y*W+x]=fmaxf(z,-.02f);}
 // 水による侵食（しずくを流して削る・積もらせる）
 int R=3;for(int k=0;k<drops;k++){float x=rnd()*(W-3)+1,y=rnd()*(H-3)+1,dx=0,dy=0,sp=1,wa=1,se=0;
  for(int s=0;s<64;s++){int xi=x,yi=y;float fx=x-xi,fy=y-yi;float*p=h+yi*W+xi;float a=p[0],b=p[1],cc=p[W],e=p[W+1];
   float gx=(b-a)*(1-fy)+(e-cc)*fy,gy=(cc-a)*(1-fx)+(e-b)*fx;float ho=a*(1-fx)*(1-fy)+b*fx*(1-fy)+cc*(1-fx)*fy+e*fx*fy;
   dx=dx*.08f-gx*.92f;dy=dy*.08f-gy*.92f;float l=sqrtf(dx*dx+dy*dy);if(l<1e-9)break;dx/=l;dy/=l;float nx=x+dx,ny=y+dy;if(nx<1||ny<1||nx>=W-2||ny>=H-2)break;
   int xj=nx,yj=ny;float gx2=nx-xj,gy2=ny-yj;float*q=h+yj*W+xj;float hn=q[0]*(1-gx2)*(1-gy2)+q[1]*gx2*(1-gy2)+q[W]*(1-gx2)*gy2+q[W+1]*gx2*gy2;float dh=hn-ho;
   float cap=fmaxf(-dh,.0004f)*sp*wa*5.0f;
   if(se>cap||dh>0){float dep=dh>0?fminf(dh,se):(se-cap)*.22f;se-=dep;p[0]+=dep*(1-fx)*(1-fy);p[1]+=dep*fx*(1-fy);p[W]+=dep*(1-fx)*fy;p[W+1]+=dep*fx*fy;}
   else{float er=fminf((cap-se)*.30f,-dh);float tw=0;for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){int X=xi+i,Y=yi+j;if(X<0||Y<0||X>=W||Y>=H)continue;float w=R-sqrtf(i*i+j*j);if(w>0)tw+=w;}
     for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){int X=xi+i,Y=yi+j;if(X<0||Y<0||X>=W||Y>=H)continue;float w=R-sqrtf(i*i+j*j);if(w>0)h[Y*W+X]-=er*w/tw;}se+=er;}
   sp=sqrtf(fmaxf(0,sp*sp-dh*4));wa*=.985f;x=nx;y=ny;if(wa<.02f)break;}}
 fwrite(h,4,W*H,stdout);return 0;}
