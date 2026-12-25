// SPDX-License-Identifier: MIT
// Fire, black holes, clouds and carved land. Original Jago shaders: every picture depends only on the time asked for,
// so previews, jumps, loops and exports agree. The land method and light bending are standard published physics.
(function () {
  'use strict';
  const N = PulseNature, Land = JagoLand; let host = null, failure = '';
  const vertex = `#version 300 es
in vec2 position;out vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`;
  const head = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 outColour;
uniform vec2 resolution;uniform float time,seed,beat,bass,high,energy,glow,drift,tint,transparent,c0,c1,c2,c3,c4,c5,stage,dawn;uniform vec3 palette[3];uniform float bands[16];uniform sampler3D volume;uniform sampler2D land;
const float PI=3.14159265;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash1(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float vn(vec3 p){return texture(volume,p).r;}
float vw(vec3 p){return texture(volume,p).g;}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.03+.37)*.28+vn(p*4.1+.71)*.17;}
vec3 night(vec3 d,float amount,float dust){vec3 sum=vec3(0);vec3 a=abs(d);vec2 q;float face;if(a.x>a.y&&a.x>a.z){q=d.yz/a.x;face=d.x>0.?1.:2.;}else if(a.y>a.z){q=d.xz/a.y;face=d.y>0.?3.:4.;}else{q=d.xy/a.z;face=d.z>0.?5.:6.;}
 for(int i=0;i<3;i++){float grid=38.+float(i)*47.;vec2 s=q*grid,cell=floor(s),f=fract(s)-.5;float r=hash(cell+face*71.+float(i)*19.);vec2 off=vec2(hash(cell+face*13.+7.),hash(cell+face*29.+3.))*.6-.3;float size=mix(260.,60.,pow(hash(cell+face*3.),12.));float point=exp(-dot(f-off,f-off)*size)*step(1.-.16*amount,r);sum+=mix(vec3(.75,.85,1.),mix(vec3(1.,.8,.6),palette[i],tint),hash(cell+face))*point*(.8+.6*hash(cell-face))*(1.+high*.5);}
 float band=exp(-pow(dot(d,normalize(vec3(.3,.9,.25)))*2.4,2.)),cloud=fbm(d*.42+.2);sum+=(mix(vec3(.34,.36,.55),palette[1],tint*.8)*pow(cloud,2.2)*1.6+mix(vec3(.5,.28,.2),palette[2],tint*.8)*pow(fbm(d*.7+.6),4.)*2.)*band*dust;return sum;}
vec3 tone(vec3 c){c=max(c,0.);return 1.-exp(-c);}
`;
  const shaders = {
    fire: `
// c: height spread wild wind sparks smoke
float flameHeight(float x){float f=clamp(x*.5+.5,0.,1.)*15.;int i=int(floor(f));return mix(bands[i],bands[min(15,i+1)],smoothstep(0.,1.,fract(f)));}
float heat(vec3 p,float tall,out float rise){
 vec3 q=p;float lean=(c3-.5)*1.5;q.x-=lean*max(0.,p.y)*max(0.,p.y)*.55;float up=time*1.25;
 float calm=smoothstep(0.,.5,p.y);vec3 w=vec3(fbm(vec3(q.x*.42,q.y*.3-up*.34,q.z*.42+seed)),fbm(vec3(q.x*.42+.5,q.y*.3-up*.34,q.z*.42+seed+.3)),0.)-.5;
 q.x+=w.x*(.25+c2*1.7)*calm;q.z+=w.y*(.25+c2*1.4)*calm;
 float lick=fbm(vec3(q.x*.85,q.y*.42-up*.72,q.z*.85-seed)),body;
#if LOOK==0
 float r=length(q.xz)/(.35+c1*.75);rise=p.y/tall;body=1.15-r*(1.+rise*1.5)-rise*.95;
 float tongues=sin(atan(q.z,q.x)*3.+up*.7+seed*9.)*.1;body+=tongues*calm;
#elif LOOK==1
 float across=q.x/(.9+c1*1.5),level=.16+flameHeight(across)*1.25;rise=p.y/(tall*level+.05);body=1.05-abs(q.z)*2.4-rise-smoothstep(.92,1.08,abs(across))*3.;
#elif LOOK==2
 float big=.55+c1*1.05,r=length(vec2(length(q.xz)-big,0.));rise=p.y/(tall*.62);body=1.-r*3.6*(1.+rise*.6)-rise*1.05;
#else
 float s=p.y*2.3-up*.9;q.x+=sin(s)*.16*calm*(1.+c2);q.z+=cos(s)*.16*calm*(1.+c2);float r=length(q.xz)/(.16+c1*.36);rise=p.y/(tall*1.12);body=1.05-r*(.75+rise*1.9)-rise*.82;
#endif
 body+=(lick-.52)*(1.5+c2*1.5)*(.35+min(1.4,max(0.,rise)))*1.2;if(p.y<0.)body-=-p.y*9.;return body;}
vec3 burn(float k,float rise){vec3 real=vec3(1.7,.42,.05)*smoothstep(0.,.42,k)+vec3(1.2,.95,.18)*smoothstep(.25,.8,k)+vec3(.7,.9,1.)*smoothstep(.7,1.25,k);
 vec3 own=palette[1]*1.7*smoothstep(0.,.45,k)+palette[2]*1.1*smoothstep(.22,.8,k)*(1.-.5*rise)+(palette[0]*.6+.5)*smoothstep(.55,1.15,k);return mix(real,own,tint);}
void main(){vec2 p=(uv*2.-1.)*vec2(resolution.x/resolution.y,1.);
 float tall=(.75+c0*1.75)*(1.+bass*.32+beat*.13);vec3 ro=vec3(0.,1.02,-3.5),rd=normalize(vec3(p.x,p.y-.02,2.15));
#if LOOK==2
 ro=vec3(0.,2.05,-3.5);rd=normalize(vec3(p.x,p.y-.93,2.));
#endif
 float near=1.6,far=5.6,offset=hash(gl_FragCoord.xy);const int steps=52;float dt=(far-near)/float(steps);vec3 light=vec3(0);float soot=0.,through=1.,glowNear=0.;
 for(int i=0;i<steps;i++){vec3 q=ro+rd*(near+(float(i)+offset)*dt);if(q.y>tall*1.9+.6||q.y<-.25)continue;float rise,k=heat(q,tall,rise);
  if(k>0.){float d=1.-exp(-k*dt*7.);light+=burn(k,clamp(rise,0.,1.))*d*through*1.15;through*=1.-d*.33;}
  glowNear+=exp(k*2.6-2.6)*dt*step(k,0.);
  if(c5>0.&&q.y>.35){vec3 s=vec3(q.x*.3-(c3-.5)*q.y*.35,q.y*.19-time*.21,q.z*.3+seed);float width=.35+q.y*.36+c1*.6;float m=smoothstep(.5,.78,fbm(s))*smoothstep(width*1.6,width*.3,length(q.xz-vec2((c3-.5)*q.y*q.y*.7,0.)))*smoothstep(.35,1.5,q.y);soot+=m*dt*c5*through;}
 }
 vec3 ember=mix(vec3(1.,.33,.07),palette[1],tint);
 float floorY=ro.y+rd.y*(-ro.y/min(-.001,rd.y));vec3 col=vec3(.012,.010,.014)+mix(vec3(.02,.012,.02),palette[1]*.045,tint);
 if(rd.y<0.){float d=-ro.y/rd.y;vec3 g=ro+rd*d;float grain=.6+.6*fbm(vec3(g.xz*.6,seed)),fade=exp(-dot(g.xz,g.xz)*.32);col+=ember*grain*fade*(.16+.12*bass+.1*beat)*smoothstep(9.,2.,d);}
 col+=ember*glowNear*(.05+glow*.12);col=mix(col,mix(vec3(.10,.085,.085),palette[0]*.13,tint)+ember*.06,clamp(soot*.9,0.,.75));
 col+=light*(1.05+glow*.5+beat*.25);
 // Sparks: each has its own birthplace, life and drift, so any moment can be drawn directly.
 for(int i=0;i<34;i++){float n=float(i)+1.;if(n>4.+c4*30.)break;float life=1.4+hash1(n)*1.9,cycle=time/life+hash1(n+.5)*9.,k=fract(cycle),turn=floor(cycle)+n*17.;vec2 from=vec2((hash1(turn)-.5)*(.6+c1*1.7),-.48);
  vec2 at=from+vec2((c3-.5)*k*k*2.2+sin(k*7.+turn)*.13*k+(hash1(turn+2.)-.5)*.7*k,k*(1.1+hash1(turn+1.)*1.1));vec2 d=p*vec2(.93)-at;d.y*=.72;float size=.0026+.0042*hash1(turn+3.);float s=size*size/(dot(d,d)+size*size*.28);col+=(ember*1.4+.35)*s*(1.-k)*smoothstep(0.,.08,k)*.42*(.7+beat*.8);}
 float mask=clamp(max(col.r,max(col.g,col.b))*1.8+soot*.5,0.,1.);col=tone(col*1.25);outColour=vec4(col,transparent>.5?mask:1.);}`,
    gravity: `
// c: tilt near disc spin stars dust
vec3 discLight(vec3 p,vec3 dir,float r,float inner,float outer,out float cover){
 float a=atan(p.z,p.x),spin=(.25+c3*1.6)*1.7*pow(inner/r,1.5),cycle=14.,ph=fract(time/cycle),t0=ph*cycle,t1=fract(ph+.5)*cycle,mixer=abs(ph*2.-1.);
 vec2 q0=vec2(cos(a-spin*t0),sin(a-spin*t0))*r,q1=vec2(cos(a-spin*t1),sin(a-spin*t1))*r;
 float g0=fbm(vec3(q0*.16,seed))*.6+vn(vec3(r*.62,q0*.035+seed))*.55,g1=fbm(vec3(q1*.16,seed+.4))*.6+vn(vec3(r*.62,q1*.035+seed+.4))*.55,grain=mix(g0,g1,mixer);
 float rings=.72+.28*sin(r*5.2+fbm(vec3(r*.3,seed,0.))*9.);
 float edge=smoothstep(inner,inner*1.12,r)*(1.-smoothstep(outer*.55,outer,r)),heat=pow(inner/r,1.55);
 float pulse=exp(-pow((r-inner-(1.-beat)*(outer-inner)*.85)*1.1,2.))*beat;
 vec3 along=normalize(vec3(-p.z,0.,p.x));float speed=min(.62,.72*sqrt(1./max(1.,r-.6))),dop=1./(1.+speed*dot(along,dir)),beam=pow(dop,3.);
 float body=smoothstep(.28,.95,grain)*rings;cover=clamp(edge*(body*1.35+.12),0.,1.)*c2;
 vec3 warm=mix(vec3(1.,.34,.08),vec3(1.,.80,.50),clamp(heat*.95*dop,0.,1.)),own=mix(palette[1]*palette[1]*1.3,mix(palette[2],palette[0],.35),clamp(heat*1.1,0.,1.));
 return mix(warm,own,tint)*(heat*3.1*body+.05+pulse*1.6)*beam*(1.+bass*.4)*edge;}
#if LOOK==2
// The hole drifts across a bright band of stars, so there is something for it to bend into a ring.
vec3 galaxy(vec3 d){vec3 axis=normalize(vec3(-.35,.74,.56)),side=normalize(cross(axis,vec3(0.,0.,1.)));float high=dot(d,axis),along=atan(dot(d,side),dot(d,cross(axis,side)));
 vec3 q=d*3.1+seed;float broad=fbm(q),fine=fbm(q*2.7+broad*1.6),bend=high+(broad-.5)*.22;
 float band=exp(-bend*bend*22.),core=exp(-bend*bend*70.),knots=pow(clamp(fine*1.25-.18,0.,1.),2.2),lane=smoothstep(.42,.70,fbm(q*1.05+vec3(7.,2.,4.)))*exp(-pow(bend-.02,2.)*120.);
 vec3 cool=mix(vec3(.20,.36,.95),palette[1]*palette[1]*1.3,tint),warm=mix(vec3(1.,.72,.46),palette[2],tint),rose=mix(vec3(.95,.25,.50),palette[0],tint);
 vec3 c=cool*band*(.22+knots*1.5)+warm*core*(.35+.9*broad)*(.65+.35*sin(along+1.))+rose*band*smoothstep(.60,.78,fbm(q*2.2+11.))*1.1;
 c*=1.-lane*.78;float grey=dot(c,vec3(.3,.55,.15));return max(vec3(0.),mix(vec3(grey),c,1.45));}
#endif
void main(){vec2 p=(uv*2.-1.)*vec2(resolution.x/resolution.y,1.);float dist=mix(27.,11.5,c1),tilt=mix(.045,1.35,c0)+sin(time*.09)*.03,turn=time*.035*(.4+drift*2.);
#if LOOK==2
 p-=vec2(sin(time*.13+seed)*.62,cos(time*.17+seed)*.28);turn=time*.018;
#elif LOOK==3
 p=mat2(.94,.34,-.34,.94)*p;p.x+=.42;p.y+=.1;
#endif
 vec3 ro=vec3(cos(turn)*cos(tilt),sin(tilt),sin(turn)*cos(tilt))*dist,f=normalize(-ro),s=normalize(cross(vec3(0,1,0),f)),u=cross(f,s);vec3 rd=normalize(f*1.75+s*p.x+u*p.y);
 vec3 pos=ro,dir=rd,col=vec3(0);float through=1.,inner=2.7,outer=mix(6.5,12.5,c2);vec3 h=cross(pos,dir);float h2=dot(h,h);bool fell=false;float closest=99.;
 for(int i=0;i<150;i++){float r=length(pos);closest=min(closest,r);if(r<1.02){fell=true;break;}if(r>dist*1.35&&dot(pos,dir)>0.)break;float dt=clamp((r-1.)*.16,.035,1.5);if(abs(pos.y)<1.2&&r<outer*1.1)dt=min(dt,max(.06,abs(pos.y)*.8+.05));
  dir-=1.5*h2*pos/pow(r,5.)*dt;vec3 next=pos+dir*dt;
  if(c2>.01&&pos.y*next.y<0.){float k=pos.y/(pos.y-next.y);vec3 hit=mix(pos,next,k);float rr=length(hit);if(rr>inner&&rr<outer){float cover;vec3 l=discLight(hit,normalize(dir),rr,inner,outer,cover);col+=l*through;through*=1.-cover*.82;}}
  if(c2>.01){float rr=length(next);if(rr>inner*.95&&rr<outer)col+=mix(vec3(1.,.5,.22),palette[1],tint)*exp(-abs(next.y)*3.4)*pow(inner/rr,2.6)*dt*.03*(1.+bass)*c2*through;}
  pos=next;}
 if(!fell){vec3 d=normalize(dir);
#if LOOK==2
 col+=(night(d,c4*2.2,.12)+galaxy(d)*c5*.62*(1.+bass*.35))*through;}
#else
 col+=night(d,c4*2.2,c5*1.5+.15)*through;}
#endif
 float ring=exp(-pow((closest-1.5)*7.,2.));if(!fell)col+=mix(vec3(1.,.82,.6),palette[0],tint)*ring*(.28+glow*.5+beat*.35)*through;
 col=tone(col*(1.1+glow*.5));outColour=vec4(col,transparent>.5?clamp(max(col.r,max(col.g,col.b))*2.+(fell?1.:0.),0.,1.):1.);}`,
    clouds: `
// c: cover altitude sun puff haze travel
float shape(vec3 p,float fine){float lo=0.,hi=3.4;
 float k=clamp((p.y-lo)/(hi-lo),0.,1.);
#if LOOK==1
 float tower=exp(-dot(p.xz-vec2(.6,cam()),p.xz-vec2(.6,cam()))*.045);
#elif LOOK==2
 float tower=smoothstep(.5,2.8,abs(p.x+sin(p.z*.23)*1.1))*1.05;
#else
 float tower=.42+vn(vec3(p.xz*.018,.4+seed))*.75-.22;
#endif
 float top=mix(.32,1.12,tower),grad=smoothstep(0.,.09,k)*(1.-smoothstep(top*.55,top,k));
 float big=vn(p*vec3(.055,.075,.055)+seed)*.62+vw(p*.085+seed)*.52;float need=.80-c0*.40-tower*.10;
#if LOOK==0||LOOK==3
 need-=.13*(1.-smoothstep(.1,.45,k));grad=smoothstep(0.,.05,k)*(1.-smoothstep(top*.5,top,k));
#elif LOOK==1
 float trunk=exp(-dot(p.xz-vec2(.6,cam()),p.xz-vec2(.6,cam()))*mix(.10,.028,smoothstep(.45,.95,k)));top=1.;grad=smoothstep(0.,.06,k)*(1.-smoothstep(.86,1.,k));need=1.02-c0*.30-trunk*.60;need-=.14*(1.-smoothstep(.0,.16,k));
#elif LOOK==2
 need-=.24*(1.-smoothstep(.04,.24,k));
#endif
 float d=(big-need)*grad*3.4;
 if(d<=0.)return 0.;d-=(1.-vw(p*(.23+c3*.12)+vec3(0.,-time*.004,0.)))*(.28+c3*.34)*(1.-d*.5);if(fine>.5)d-=vn(p*.82)*.15;return max(0.,d)*1.5;}
void main(){vec2 p=(uv*2.-1.)*vec2(resolution.x/resolution.y,1.);
 float z=cam();vec3 ro=vec3(sin(time*.07)*.5*drift,mix(.7,4.7,c1),z-7.2);
#if LOOK==1
 ro.z-=2.6;ro.y=mix(.5,2.6,c1);
#elif LOOK==2
 ro.x=-sin(ro.z*.23)*1.1;ro.y=mix(.8,3.2,c1);
#endif
 float pitch=c1>.5?-.2*c1:.1;
#if LOOK==1
 pitch=.16;
#endif
 vec3 rd=normalize(vec3(p.x+sin(time*.05)*.05,p.y+pitch,1.7));
#if LOOK==2
 float yaw=-cos(ro.z*.23)*.22;rd.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*rd.xz;rd.y-=.08;
#endif
 float se=mix(.03,1.05,c2);vec3 sun=normalize(vec3(.42,sin(se),cos(se)));float low=exp(-c2*3.2),facing=max(0.,dot(rd,sun));
 vec3 zen=mix(mix(vec3(.13,.32,.68),vec3(.12,.15,.36),low),palette[0]*.32,tint*.85),hor=mix(mix(vec3(.62,.76,.9),vec3(1.,.52,.3),low),palette[1]*.9,tint),sunC=mix(mix(vec3(1.,.95,.85),vec3(1.,.62,.32),low),palette[2],tint*.85);
#if LOOK==1
 zen*=.22;hor*=.34;sunC*=.5;
#endif
 float up=clamp(rd.y*1.5+.12,0.,1.);vec3 sky=mix(hor,zen,pow(up,.55));sky+=sunC*(pow(facing,2600.)*9.+pow(facing,60.)*.3+pow(facing,5.)*.16);
 vec3 shade=mix(zen*1.05+hor*.12,hor*.32,.25);float t0=.4,t1=34.;if(ro.y>3.4&&rd.y<0.)t0=(3.4-ro.y)/rd.y;else if(ro.y>3.4)t1=0.;if(rd.y<0.)t1=min(t1,(-.05-ro.y)/rd.y);else if(rd.y>.001)t1=min(t1,(3.45-ro.y)/rd.y);
 vec3 sum=vec3(0);float through=1.,far=t1,first=-1.,t=t0+hash(gl_FragCoord.xy)*.22;
 for(int i=0;i<84;i++){if(t>t1||through<.02)break;vec3 q=ro+rd*t;float d=shape(q,1.),dt=max(.09,t*.026);
  if(d>.003){if(first<0.)first=t;float blocked=0.;for(int j=1;j<=5;j++)blocked+=shape(q+sun*float(j)*float(j)*.085,0.)*float(j)*.1;
   float beer=exp(-blocked*2.1),powder=1.-exp(-d*3.2),phase=.62+1.9*pow(facing,6.)+.5*pow(facing,1.5);
   vec3 lit=sunC*beer*mix(1.,powder,.55)*phase*1.5+shade*(.55+.55*clamp(q.y/3.2,0.,1.));
#if LOOK==1
   vec3 bolt=vec3(.6+sin(floor(time*bpmRate)*3.7)*1.5,1.5+sin(floor(time*bpmRate)*1.9)*.6,z+cos(floor(time*bpmRate)*2.3)*1.1);vec3 e=q-bolt;lit+=mix(vec3(.75,.82,1.5),palette[2]*1.7,tint)*beat*beat*4.2*exp(-dot(e,e)*.62);
#endif
   float a=1.-exp(-d*dt*2.7),fog=1.-exp(-t*(.008+c4*.075));lit=mix(lit,hor*.92+sunC*pow(facing,5.)*.3,fog);sum+=lit*a*through;through*=1.-a;}
  else dt*=1.7;t+=dt;}
 vec3 under=rd.y<0.?mix(hor*.75,shade*.7,.4):sky;if(rd.y<0.)under=mix(under*(LOOK==1?.35:1.),hor,exp(rd.y*(LOOK==1?16.:7.)));vec3 col=sum+(rd.y<0.?under:sky)*through;col+=sunC*pow(facing,10.)*(.08+glow*.2+bass*.1);
 col=pow(tone(col*1.35),vec3(.94));float a=transparent>.5?clamp(1.-through,0.,1.):1.;outColour=vec4(transparent>.5&&a>.001?tone(sum*1.35/max(a,.05)):col,a);}`,
    land: `
// c: relief carve snow water sun travel. land texture: raw height, fully carved height, river, unused
vec4 at(vec2 p){return texture(land,p*.052);}
float mixH(vec4 v){return mix(v.r,v.g,stage);}
float H(vec2 p){return mixH(at(p))*(.5+c0*2.7);}
void main(){vec2 p=(uv*2.-1.)*vec2(resolution.x/resolution.y,1.);float top=.5+c0*2.7,level=c3*top*.62,go=time*(.08+c5*.75)+seed*3.;
 vec3 ro=vec3(sin(go*.16+seed)*2.4,0.,go);float g=0.;for(int i=0;i<5;i++)g=max(g,H(ro.xz+vec2(0.,float(i)*.55)));float smoothG=0.;for(int i=-3;i<=3;i++)smoothG+=H(ro.xz+vec2(0.,float(i)*1.1+1.))/7.;
 ro.y=max(level,smoothG)+1.15+c0*.75+.1*sin(go*.4);vec3 rd=normalize(vec3(p.x+cos(go*.16+seed)*.1,p.y-.40,1.6));
 float se=mix(.05,1.,c4);vec3 sun=normalize(vec3(-.75,sin(se)*1.15,.55));float low=exp(-c4*3.),facing=max(0.,dot(rd,sun));
 vec3 zen=mix(mix(vec3(.18,.36,.66),vec3(.15,.17,.38),low),palette[0]*.22,tint),hor=mix(mix(vec3(.7,.8,.88),vec3(1.,.6,.38),low),palette[1]*.5,tint),sunC=mix(mix(vec3(1.,.94,.82),vec3(1.,.66,.4),low),palette[2],tint);
 vec3 sky=mix(hor,zen,pow(clamp(rd.y*2.2+.1,0.,1.),.6))+sunC*(pow(facing,700.)*5.+pow(facing,16.)*.35);
#if LOOK==3
 hor=palette[1]*.16;sky=mix(palette[1]*.16,vec3(.006,.008,.02),clamp(rd.y*3.2,0.,1.))+night(rd,1.2,.5)*step(0.,rd.y);
#endif
 float t=.1,last=.1,hit=-1.;for(int i=0;i<190;i++){vec3 q=ro+rd*t;if(q.y>top+.3&&rd.y>0.)break;float d=q.y-max(level,H(q.xz));if(d<.0012*t){hit=t;break;}last=t;t+=max(.012,d*.42);if(t>26.)break;}
 vec3 col=sky;float a=0.;
 if(hit>0.){a=1.;for(int i=0;i<6;i++){float m=(last+hit)*.5;vec3 q=ro+rd*m;if(q.y<max(level,H(q.xz)))hit=m;else last=m;}
  vec3 q=ro+rd*hit;vec4 v=at(q.xz);float ground=mixH(v)*top;bool wet=ground<level+.002;float e=.012+hit*.0016;vec3 n=normalize(vec3(H(q.xz-vec2(e,0.))-H(q.xz+vec2(e,0.)),2.*e,H(q.xz-vec2(0.,e))-H(q.xz+vec2(0.,e))));
  float shadow=1.;float s=.04;for(int i=0;i<26;i++){vec3 k=q+sun*s;float d=k.y-H(k.xz);shadow=min(shadow,smoothstep(-.02,.05,d/s*1.1+.02));s+=max(.03,d*.7);if(shadow<.02||s>5.)break;}
  float k=clamp(ground/top,0.,1.),steep=1.-n.y,patchy=fbm(vec3(q.xz*.35,seed)),speck=fbm(vec3(q.xz*2.1,seed+.3));
#if LOOK==3
  float line=ground*13.-time*.0,w=fwidth(line);float c=1.-smoothstep(0.,1.6,abs(fract(line-.5)-.5)/max(w,.0001));float index=step(.8,fract(floor(line+.5)*.2));float wave=exp(-pow((fract(beatRadius)*20.-length(q.xz-ro.xz-vec2(0.,1.)))*.9,2.))*beat;
  vec3 land=mix(palette[1],palette[2],smoothstep(.15,.85,k));col=vec3(.008,.01,.022)+land*(.05+.13*max(0.,dot(n,sun)))+land*c*(.55+index*.6)*(1.+wave*2.5+bass*.4);if(wet)col=palette[0]*.06+palette[1]*.25*exp(-abs(fract(q.z*3.+time*.2+patchy*2.)-.5)*22.);
#else
  vec3 rock=mix(vec3(.30,.27,.25),vec3(.43,.38,.33),speck),soil=vec3(.25,.27,.13),sand=vec3(.60,.48,.33);
#if LOOK==1
  float strata=fract(ground*7.+patchy*.7);rock=mix(vec3(.52,.24,.13),vec3(.83,.52,.31),smoothstep(.1,.5,strata)*(1.-smoothstep(.75,1.,strata)))*(.75+.4*speck);soil=vec3(.72,.46,.27);sand=vec3(.8,.58,.38);
#endif
  rock*=1.12;rock=mix(rock,palette[1]*.75,tint*.8);soil=mix(soil,palette[2]*.62,tint*.8);sand=mix(sand,palette[0]*.7,tint*.7);
  vec3 base=mix(soil,rock,smoothstep(.12,.42,steep+patchy*.16));base=mix(base,sand,smoothstep(level/top+.055,level/top+.005,k)*(1.-smoothstep(.2,.5,steep)));base=mix(base,base*.55+vec3(.02,.05,.05),smoothstep(.35,.95,v.b)*.7*stage);
  float line=1.02-c2*.85+(patchy-.5)*.28;float snow=smoothstep(line,line+.07,k)*smoothstep(.62,.34,steep)*step(.01,c2);base=mix(base,vec3(.90,.94,1.),snow);
  float diff=max(0.,dot(n,sun))*shadow,skyLight=.5+.5*n.y;col=base*(sunC*diff*2.05+zen*skyLight*.95+hor*.16+sunC*max(0.,dot(n,normalize(vec3(-sun.x,.15,-sun.z))))*.14);
  if(wet){vec3 wn=normalize(vec3((vn(vec3(q.xz*1.4,time*.05))-.5)*.10,1.,(vn(vec3(q.xz*1.4+.5,time*.05))-.5)*.10));vec3 r=reflect(rd,wn);float fres=.04+.96*pow(1.-max(0.,-dot(rd,wn)),5.);vec3 rs=mix(hor,zen,pow(clamp(r.y*2.2+.1,0.,1.),.6))+sunC*pow(max(0.,dot(r,sun)),220.)*4.;float depth=clamp((level-ground)*5.,0.,1.);
   vec3 mirror=rs;float m=.12;for(int i=0;i<14;i++){vec3 y=q+r*m;if(y.y<H(y.xz)){mirror=mix(base*.4+hor*.12,rs,clamp(m*.12,0.,1.));break;}m*=1.42;}
   col=mix(mix(base*.55,mix(vec3(.02,.10,.12),palette[1]*.14,tint),depth),mirror,fres*.9+.06);}
#endif
  float fog=1.-exp(-pow(hit*.072,2.));col=mix(col,LOOK==3?hor:sky*.35+hor*(.62+.2*pow(facing,4.)),fog);}
 col+=sunC*pow(facing,12.)*(.05+glow*.16+bass*.08)*(LOOK==3?0.:1.);col=pow(tone(col*1.5),vec3(.95));outColour=vec4(col,transparent>.5?a:1.);}`,
  };
  const extra = { clouds: 'uniform float bpmRate;float cam(){return time*(.15+c5*2.2);}\n', land: 'uniform float beatRadius;\n' };

  function noiseVolume(gl) { // Red: smooth noise. Green: rounded cells for billows. Both repeat, so nothing ever shows a seam.
    const S = 64, r = N.random(90210), data = new Uint8Array(S * S * S * 2), grid = (n) => { const a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }, wrap = (v, n) => ((v % n) + n) % n;
    const lattice = [4, 8, 16].map((n) => ({ n, v: Float32Array.from({ length: n * n * n }, r) })), cells = [4, 8].map((n) => ({ n, v: grid(n) }));
    const value = ({ n, v }, x, y, z) => { const X = x * n, Y = y * n, Z = z * n, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), f = (t) => t * t * (3 - 2 * t), a = f(X - i), b = f(Y - j), c = f(Z - k), g = (p, q, w) => v[wrap(i + p, n) + wrap(j + q, n) * n + wrap(k + w, n) * n * n]; const l = (p, q, t) => p + (q - p) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), a), l(g(0, 1, 0), g(1, 1, 0), a), b), l(l(g(0, 0, 1), g(1, 0, 1), a), l(g(0, 1, 1), g(1, 1, 1), a), b), c); };
    const cell = ({ n, v }, x, y, z) => { const X = x * n, Y = y * n, Z = z * n, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let best = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const o = (wrap(i + a, n) + wrap(j + b, n) * n + wrap(k + c, n) * n * n) * 3, dx = i + a + v[o] - X, dy = j + b + v[o + 1] - Y, dz = k + c + v[o + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; } return 1 - Math.min(1, Math.sqrt(best)); };
    let o = 0; for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = x / S, b = y / S, c = z / S; data[o++] = 255 * (value(lattice[0], a, b, c) * 0.5 + value(lattice[1], a, b, c) * 0.32 + value(lattice[2], a, b, c) * 0.18); data[o++] = 255 * (cell(cells[0], a, b, c) * 0.68 + cell(cells[1], a, b, c) * 0.32); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, S, S, S, 0, gl.RG, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
    return t;
  }
  // Land is worked out once for each seed and shape, then only drawn. The rain falls in short bursts so the page never
  // freezes: a live picture shows it being carved, while exports and thumbnails wait for the finished land.
  const carved = new Map(), SHOWERS = 48, DROPS = 2000; let falling = 0; const waiting = new Set();
  function landData(seed, look) {
    const key = seed + ':' + look; if (carved.has(key)) return carved.get(key);
    const S = 512, before = Land.ground(S, seed, { ridges: [0.75, 0.3, 0.55, 0.65][look], scale: [4, 3, 4, 4][look] }), after = before.slice();
    if (look === 1) for (const a of [before, after]) for (let i = 0; i < a.length; i++) { const k = a[i] * 5, f = Math.floor(k), u = k - f; a[i] = (f + Math.min(1, Math.max(0, (u - 0.3) / 0.36)) * 0.8 + u * 0.2) / 5; }
    const v = { size: S, seed, before, after, flow: new Float32Array(S * S), data: new Float32Array(S * S * 4), showers: 0, version: 0 }; pack(v); carved.set(key, v); while (carved.size > 5) carved.delete(carved.keys().next().value); return v;
  }
  function pack(v) { const { data, before, after, flow } = v; for (let i = 0; i < before.length; i++) { data[i * 4] = before[i]; data[i * 4 + 1] = after[i]; data[i * 4 + 2] = Math.min(1, Math.log1p(flow[i]) / 6.5); data[i * 4 + 3] = 1; } v.version++; }
  function shower(v, ms) { const until = performance.now() + ms; while (v.showers < SHOWERS) { Land.rain(v.after, v.size, v.size, { drops: DROPS, seed: v.seed + 5 + v.showers * 7919, wrap: true, rivers: v.flow }); v.showers++; if (performance.now() > until) break; } return v.showers >= SHOWERS; }
  function drizzle() { falling = 0; const v = [...carved.values()].reverse().find((k) => k.showers < SHOWERS); if (!v) return; const done = shower(v, 14); if (done || v.showers % 8 === 0) { pack(v); for (const canvas of [...waiting]) { if (done) waiting.delete(canvas); window.dispatchEvent(new CustomEvent('pulse-flow-ready', { detail: { canvas } })); } } falling = setTimeout(drizzle, 8); }
  const seedOf = (p, s) => N.hash(p.seed + ':' + s.nature.seed);
  async function finish(p, cancel = () => false) { for (const scene of p.scenes) { const x = scene.experimental; if (!x || x.enabled === false) continue; for (const s of [x, ...(x.stack?.layers || []).map((l) => l.settings)]) { if (s.engine !== 'land') continue; const q = PulseExperimental.normalise(s, true), v = landData(seedOf(p, q), q.look); if (v.showers >= SHOWERS) continue; while (!shower(v, 24)) { if (cancel()) throw Error('Export cancelled'); await new Promise((r) => setTimeout(r, 0)); } pack(v); } } }
  function open() {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false });
    if (!gl) throw Error('This visual needs WebGL 2. Choose a drawn look on this device.');
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const h = { canvas, gl, buffer, programs: new Map(), lands: new Map(), lost: false, linear: gl.getExtension('OES_texture_float_linear') }; h.volume = noiseVolume(gl); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); h.lost = true; }); return h;
  }
  function close() { if (!host) return; host.gl.getExtension('WEBGL_lose_context')?.loseContext(); host = null; }
  function program(h, engine, look) {
    const key = engine + look; if (h.programs.has(key)) return h.programs.get(key);
    const gl = h.gl, p = gl.createProgram(), source = head.replace('#version 300 es', '#version 300 es\n#define LOOK ' + look) + (extra[engine] || '') + shaders[engine];
    for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(engine + ' ' + look + ': ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const item = { program: p, at: new Map() }; h.programs.set(key, item); return item;
  }
  function landTexture(h, seed, look) {
    const key = seed + ':' + look, v = landData(seed, look), old = h.lands.get(key); if (v.showers < SHOWERS) { waiting.add(h.owner); if (!falling) falling = setTimeout(drizzle, 0); }
    if (old?.version === v.version) return old.t;
    const gl = h.gl, t = old?.t || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, h.linear ? gl.RGBA32F : gl.RGBA16F, v.size, v.size, 0, gl.RGBA, gl.FLOAT, v.data); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    h.lands.set(key, { t, version: v.version }); while (h.lands.size > 4) { const [k, was] = h.lands.entries().next().value; gl.deleteTexture(was.t); h.lands.delete(k); } return t;
  }
  // Sixteen parts of the sound, each following the last tenth of a second. With no music the beat grid stands in.
  function bands(p, t, s, a) {
    const out = new Float32Array(16), rows = p.analysis?.spectrum, step = p.analysis?.step || 0.05, at = Math.floor((t + (p.audioStart || 0)) / step), back = Math.max(1, Math.round(0.12 / step));
    for (let i = 0; i < 16; i++) { let v = 0, n = 0; if (rows?.length) for (let k = 0; k < back; k++) { const w = 1 - k / (back + 1); v += (rows[Math.max(0, Math.min(rows.length - 1, at - k))]?.[i] || 0) * w; n += w; } v = n ? v / n : 0.28 + 0.2 * Math.sin(i * 1.7 + t * 1.3) + 0.12 * Math.sin(i * 0.6 - t * 2.1) + a.beat * 0.5 * Math.exp(-i * 0.16); out[i] = Math.max(0.05, Math.min(1.2, v * (0.45 + s.reaction))); }
    return out;
  }
  function render(g, p, t, s, E) {
    try {
      if (host?.lost) host = null; const h = host || (host = open()), gl = h.gl, m = s.nature, item = program(h, s.engine, s.look), edge = Math.min(s.quality || 640, 1920), k = Math.min(1, edge / Math.max(p.width, p.height)), w = Math.max(32, Math.round(p.width * k)), tall = Math.max(32, Math.round(p.height * k));
      if (h.canvas.width !== w || h.canvas.height !== tall) { h.canvas.width = w; h.canvas.height = tall; }
      gl.viewport(0, 0, w, tall); gl.useProgram(item.program); gl.bindBuffer(gl.ARRAY_BUFFER, h.buffer); const pos = gl.getAttribLocation(item.program, 'position'); gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      const set = (name, fn, ...v) => { if (!item.at.has(name)) item.at.set(name, gl.getUniformLocation(item.program, name)); const at = item.at.get(name); if (at) gl[fn](at, ...v); }, a = E.signals(p, t, s), seed = seedOf(p, s); h.owner = g.canvas;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, h.volume); set('volume', 'uniform1i', 0);
      if (s.engine === 'land') { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, landTexture(h, seed, s.look)); set('land', 'uniform1i', 1); }
      set('resolution', 'uniform2f', w, tall); N.controls[s.engine].forEach(([key], i) => set('c' + i, 'uniform1f', m[key]));
      const span = Math.max(1, p._experimentalSceneDuration || s.arc?.duration || p.duration), local = p._experimentalSceneTime ?? t, values = { time: E.travel(p, t, s), seed: (seed % 1000) / 1000, beat: a.beat * s.reaction * 1.4, bass: a.bass * s.reaction * 1.4, high: a.treble * s.reaction, energy: a.energy, glow: s.glow, drift: s.drift, tint: m.tint, transparent: p.transparent ? 1 : 0, bpmRate: (p.bpm || 120) / 60, beatRadius: 1 - a.beat, stage: m.carve * (m.growing ? Math.min(1, Math.max(0, local / span)) : 1) };
      for (const [key, v] of Object.entries(values)) set(key, 'uniform1f', v);
      if (s.engine === 'fire') set('bands[0]', 'uniform1fv', bands(p, t, s, a));
      set('palette[0]', 'uniform3fv', new Float32Array(E.colours(p, t, s).flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))));
      gl.drawArrays(gl.TRIANGLES, 0, 6); g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(h.canvas, 0, 0, p.width, p.height); g.restore(); failure = ''; return true;
    } catch (e) { failure = e.message; throw e; }
  }
  const before = PulseExperimental.prepareFrame; PulseExperimental.prepareFrame = async (owner, p, t, images, cancel, track) => { await before(owner, p, t, images, cancel, track); await finish(p, cancel); };
  window.PulseNatureRenderer = { render, reset: close, noiseVolume, diagnostics: () => ({ error: failure, contexts: host ? 1 : 0 }) };
  window.addEventListener('pagehide', close);
})();
