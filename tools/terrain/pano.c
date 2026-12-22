// ホームの背景（雲海と雪の山並み）を描く。地形→水の侵食→光を1本ずつ追って色を決める。
// 使い方は tools/terrain/README.md
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#define N 2048
static float *H,*C; static uint32_t rs=88172645;
static float rnd(void){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return (rs&0xffffff)/16777216.0f;}
static inline float hs(int x,int y,int s){uint32_t h=x*374761393u+y*668265263u+s*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.0f;}
static inline float vn(float x,float y,int s){int xi=(int)floorf(x),yi=(int)floorf(y);float fx=x-xi,fy=y-yi;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);float a=hs(xi,yi,s),b=hs(xi+1,yi,s),c=hs(xi,yi+1,s),d=hs(xi+1,yi+1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;}
static float fbm(float x,float y,int o,int s){float a=.5f,r=0;for(int i=0;i<o;i++){r+=a*(vn(x,y,s+i)*2-1);float t=x*1.6f-y*1.2f;y=x*1.2f+y*1.6f;x=t;a*=.5f;}return r;}
static float ridged(float x,float y,int o,int s){float a=.5f,r=0,w=1;for(int i=0;i<o;i++){float n=1-fabsf(vn(x,y,s+i)*2-1);n*=n;n*=w;w=n*2.f;if(w>1)w=1;r+=n*a;float t=x*1.62f-y*1.24f;y=x*1.24f+y*1.62f;x=t;a*=.5f;}return r;}
static inline float sm(float a,float b,float x){x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
// 世界：1マス=14m、x は左右、z は奥。高さはm
#define CELL 14.0f
static inline float bil(const float*A,float x,float z){float u=x/CELL+N/2,v=z/CELL;if(u<0)u=0;if(v<0)v=0;if(u>N-2)u=N-2;if(v>N-2)v=N-2;int i=u,j=v;u-=i;v-=j;const float*p=A+j*N+i;return (p[0]*(1-u)+p[1]*u)*(1-v)+(p[N]*(1-u)+p[N+1]*u)*v;}
static void terrain(int drops){
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i-N/2)*CELL/1000,z=j*CELL/1000; // km
  float wx=x+.9f*fbm(x*.28f,z*.28f,4,11),wz=z+.9f*fbm(x*.28f+9,z*.28f+4,4,21);
  float r=ridged(wx*.17f+3.1f,wz*.21f+1.7f,8,40);           // 大きな尾根
  float big=.5f+.5f*fbm(wx*.09f+2,wz*.12f+5,3,60)*1.6f;
  float band=sm(5.5f,11.f,z)*(1-.55f*sm(17,27,z)); float near=.42f*sm(0,3,z)*(1-sm(5,8,z));
  float h=(band*1.0f+near*.55f)*(.30f+1.05f*r*(.55f+.75f*big));
  h+= .02f*fbm(x*2.1f,z*2.1f,5,90);
  H[j*N+i]=h*3400;}
 int R=3;const float K=1.f/3400;for(int k=0;k<N*N;k++)H[k]*=K;
 for(int k=0;k<drops;k++){float x=rnd()*(N-8)+4,y=rnd()*(N-8)+4,dx=0,dy=0,sp=1,wa=1,se=0;
  for(int s=0;s<80;s++){int xi=x,yi=y;float fx=x-xi,fy=y-yi;float*p=H+yi*N+xi;float a=p[0],b=p[1],c=p[N],e=p[N+1];
   float gx=(b-a)*(1-fy)+(e-c)*fy,gy=(c-a)*(1-fx)+(e-b)*fx,ho=a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+e*fx*fy;
   dx=dx*.06f-gx*.94f;dy=dy*.06f-gy*.94f;float l=sqrtf(dx*dx+dy*dy);if(l<1e-9)break;dx/=l;dy/=l;float nx=x+dx,ny=y+dy;if(nx<4||ny<4||nx>=N-5||ny>=N-5)break;
   int xj=nx,yj=ny;float gx2=nx-xj,gy2=ny-yj;float*q=H+yj*N+xj;float hn=q[0]*(1-gx2)*(1-gy2)+q[1]*gx2*(1-gy2)+q[N]*(1-gx2)*gy2+q[N+1]*gx2*gy2,dh=hn-ho;
   float cap=fmaxf(-dh,.00025f)*sp*wa*6.0f;
   if(se>cap||dh>0){float dep=dh>0?fminf(dh,se):(se-cap)*.25f;se-=dep;p[0]+=dep*(1-fx)*(1-fy);p[1]+=dep*fx*(1-fy);p[N]+=dep*(1-fx)*fy;p[N+1]+=dep*fx*fy;}
   else{float er=fminf((cap-se)*.32f,-dh),tw=0;static float W[7][7];static int init=0;if(!init){for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){float w=R-sqrtf(i*i+j*j);W[j+R][i+R]=w>0?w:0;}init=1;}
     for(int j=0;j<7;j++)for(int i=0;i<7;i++)tw+=W[j][i];for(int j=0;j<7;j++)for(int i=0;i<7;i++)H[(yi+j-R)*N+xi+i-R]-=er*W[j][i]/tw;se+=er;}
   sp=sqrtf(fmaxf(0,sp*sp-dh*4));wa*=.985f;x=nx;y=ny;if(wa<.02f)break;}}
 for(int k=0;k<N*N;k++)H[k]*=3400;
 for(int it=0;it<40;it++){float lim=CELL*(it<20?1.9f:1.55f);for(int j=1;j<N-1;j++)for(int i=1;i<N-1;i++){float*p=H+j*N+i;int off[4]={1,-1,N,-N};for(int q=0;q<4;q++){float d=*p-p[off[q]];if(d>lim){float m=(d-lim)*.25f;*p-=m;p[off[q]]+=m;}}}}}
typedef struct{float x,y,z;}V; static inline V mk(float a,float b,float c){V v={a,b,c};return v;}
static inline V add(V a,V b){return mk(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V mul(V a,float s){return mk(a.x*s,a.y*s,a.z*s);} static inline V mm(V a,V b){return mk(a.x*b.x,a.y*b.y,a.z*b.z);} static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V nrm(V a){return mul(a,1/sqrtf(dot(a,a)));} static inline V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
int main(int ac,char**av){int W=atoi(av[1]),HH=atoi(av[2]),AA=atoi(av[3]);int mode=atoi(av[4]);float az0=atof(av[5]),az1=atof(av[6]),el0=atof(av[7]),el1=atof(av[8]);float eye=atof(av[9]),deck=atof(av[10]);const char*cache=av[11];int part=atoi(av[12]),parts=atoi(av[13]);
 H=malloc(4*N*N);C=malloc(4*N*N);FILE*f=fopen(cache,"rb");if(f){if(!fread(H,4,N*N,f))return 1;fclose(f);}else{terrain(1600000);f=fopen(cache,"wb");fwrite(H,4,N*N,f);fclose(f);}
 // 雲海の上面
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i-N/2)*CELL/1000,z=j*CELL/1000;float w=.5f*fbm(x*.5f,z*.5f,3,300);C[j*N+i]=deck+260*fbm(x*.42f+w,z*.6f+w,4,310)+230*fabsf(fbm(x*1.1f+w,z*1.5f,6,330))+60*fbm(x*3.2f,z*4.0f,5,350);}
 V sun,sunc,amb,top,hor,fog,rockA=mk(.115f,.125f,.155f),rockB=mk(.24f,.235f,.25f),snow=mk(.93f,.95f,1.0f);
 if(mode==0){sun=nrm(mk(-.78f,.50f,-.30f));sunc=mk(1.72f,1.60f,1.42f);amb=mk(.20f,.34f,.60f);top=mk(.075f,.27f,.66f);hor=mk(.60f,.80f,.97f);fog=mk(.50f,.70f,.94f);}
 else{sun=nrm(mk(-.86f,.24f,-.20f));sunc=mk(1.95f,1.02f,.62f);amb=mk(.26f,.28f,.52f);top=mk(.17f,.24f,.55f);hor=mk(.98f,.70f,.60f);fog=mk(.74f,.58f,.72f);}
 int y0=HH*part/parts,y1=HH*(part+1)/parts;unsigned char*o=malloc(W*(y1-y0)*3);
 for(int y=y0;y<y1;y++)for(int x=0;x<W;x++){V acc=mk(0,0,0);
  for(int s=0;s<AA*AA;s++){float jx=(s%AA+.5f)/AA,jy=(s/AA+.5f)/AA;float a=(az0+(az1-az0)*((x+jx)/W))*M_PI/180,e=(el1+(el0-el1)*((y+jy)/HH))*M_PI/180;
   V d=mk(sinf(a)*cosf(e),sinf(e),cosf(a)*cosf(e));V p0=mk(0,eye,200);
   float t=300,pt=t,hit=-1;float cl=0;V clc=mk(0,0,0);float ct=-1; // 雲の透け
   for(int k=0;k<900;k++){V p=add(p0,mul(d,t));if(t>29500||p.z>N*CELL-60||fabsf(p.x)>N/2*CELL-60)break;if(p.y>3900&&d.y>0)break;
     float h=bil(H,p.x,p.z);float dy=p.y-h;
     float ch=bil(C,p.x,p.z);float dc=p.y-ch;
     float step=fmaxf(6+t*.0011f,fminf(dy*.42f,320));
     if(dc<260)step=fminf(step,30+t*.004f+fmaxf(0,dc)*.35f);
     if(dc<40){float den=sm(40,-120,dc)*.0105f;float ab=1-expf(-den*step);if(ab>0){float ex=bil(C,p.x+60,p.z)-bil(C,p.x-60,p.z),ez=bil(C,p.x,p.z+60)-bil(C,p.x,p.z-60);V n=nrm(mk(-ex*2.6f,120,-ez*2.6f));float l=.22f+1.05f*fmaxf(0,dot(n,sun));float dep=sm(-160,30,dc);V c=add(mul(sunc,l*.50f*(.45f+.55f*dep)),mul(amb,.80f));clc=add(clc,mul(c,ab*(1-cl)));cl+=ab*(1-cl);if(ct<0)ct=t;}if(cl>.985f){hit=-2;break;}}
     if(dy<0){float lo=pt,hi=t;for(int q=0;q<9;q++){float m=(lo+hi)/2;V r=add(p0,mul(d,m));if(r.y<bil(H,r.x,r.z))hi=m;else lo=m;}hit=(lo+hi)/2;break;}
     pt=t;t+=step;}
   float up=fmaxf(0,d.y);V sky=mix(hor,top,powf(sm(-.02f,.52f,up),.72f));float sd=fmaxf(0,dot(d,nrm(mk(sun.x,sun.y*.4f,.55f))));sky=add(sky,mul(sunc,.05f*powf(sd,6)));
   {float cx=d.x/(up+.10f),cz=d.z/(up+.10f);float ci=fbm(cx*.55f+3,cz*1.5f,6,500)+.18f;ci=sm(.10f,.75f,ci)*sm(.02f,.22f,up)*.34f;sky=mix(sky,mk(1.02f,1.02f,1.04f),ci);}
   V col=sky;
   if(hit>0){V p=add(p0,mul(d,hit));float e1=fmaxf(CELL*.8f,hit*.0016f);float hx=bil(H,p.x+e1,p.z)-bil(H,p.x-e1,p.z),hz=bil(H,p.x,p.z+e1)-bil(H,p.x,p.z-e1);
    float kx=p.x/1000,kz=p.z/1000;float fade=1/(1+hit/9000);float bx=fbm(kx*24,kz*24+p.y*.006f,5,700)*34*fade,bz=fbm(kx*24+40,kz*24+p.y*.006f,5,720)*34*fade;
    V n=nrm(mk(-hx-bx,2*e1,-hz-bz)),gn=nrm(mk(-hx,2*e1,-hz));
    float nz=fbm(kx*7,kz*7+p.y*.0016f,6,800);float st=gn.y+nz*.30f+(p.y-2300)*.00009f;float sn=sm(.50f,.68f,st)*sm(1250,1900,p.y+nz*420);
    float streak=fbm(kx*30,p.y*.012f,5,820);V rk=mix(rockA,rockB,sm(-.35f,.4f,streak+nz*.5f));V al=mix(rk,snow,sn);
    float ndl=fmaxf(0,dot(n,sun));float shd=1;if(ndl>0){float q=30;V b=mk(p.x,p.y+6,p.z);for(int k=0;k<70;k++){V r=add(b,mul(sun,q));float g=r.y-bil(H,r.x,r.z);if(g<0){shd=0;break;}shd=fminf(shd,g*14/q);q+=fmaxf(16,g*.5f);if(q>7000||r.y>3900)break;}}shd=sm(0,1,shd);
    float ao=0;for(int q=0;q<6;q++){float an=q*1.0472f;float r=160;float dh=bil(H,p.x+cosf(an)*r,p.z+sinf(an)*r)-p.y;ao+=fmaxf(0,atanf(dh/r)/1.5708f);r=520;dh=bil(H,p.x+cosf(an)*r,p.z+sinf(an)*r)-p.y;ao+=fmaxf(0,atanf(dh/r)/1.5708f);}ao=1-ao/12*1.25f;if(ao<.25f)ao=.25f;
    V li=add(mul(sunc,ndl*shd),mul(amb,(.55f+.45f*n.y)*ao*1.12f));li=add(li,mul(sunc,.07f*(1-n.y)));
    col=mm(al,li);
    float fd=1-expf(-hit*.0000250f*(1+2.6f*expf(-(p.y-deck)/420)));V fc=add(fog,mul(sunc,.05f*powf(sd,4)));col=mix(col,fc,fd);}
   if(cl>0){float fd=1-expf(-ct*.000045f);V c=mul(clc,1/cl);c=mix(c,mix(fog,hor,.5f),fd);if(hit==-2)cl=1;col=mix(col,c,cl);}
   else if(hit<0&&d.y<0.0f)col=mix(sky,fog,.4f);
   acc=add(acc,col);}
  acc=mul(acc,1.f/(AA*AA));float v[3]={acc.x,acc.y,acc.z};for(int q=0;q<3;q++){float c=v[q]*1.02f;c=(c*(2.51f*c+.03f))/(c*(2.43f*c+.59f)+.14f);c=c<0?0:c>1?1:c;c=powf(c,1/2.05f);int g=(int)(c*255+rnd());o[((y-y0)*W+x)*3+q]=g>255?255:g;}}
 fwrite(o,3,W*(y1-y0),stdout);return 0;}
