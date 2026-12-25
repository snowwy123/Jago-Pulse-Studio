// SPDX-License-Identifier: MIT
// Original JAGO analytic sea / atmosphere. No external shaders or textures.
(function(root){'use strict';
const clamp=(v,a,b,d)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:d)),TAU=Math.PI*2;
const defaults={enabled:false,style:'natural',seed:37,period:12,amplitude:.22,scale:1,choppy:.45,wind:25,foamLook:'sea',foam:.4,foamSize:1,foamTrail:.45,sunElevation:9,sunAzimuth:-18,haze:.32,clouds:.35,exposure:1.15,water:'#073343',horizon:'#df8872',sky:'#17213c',light:'#ffcb86',cameraHeight:3.2,cameraDistance:8,targetHeight:0,fov:52,drift:.12,quality:640,level:-12,units:100,extent:6000,react:.35,pixel:1};
// How foam is drawn. Water saved before 0.3 has no choice stored and keeps the speckled foam it was made with.
const foamLooks={sea:'Sea foam',speckled:'Speckled'};
const styles=['natural','chrome','neon','wire'];
function settings(input={}){const s={...defaults,...input};s.enabled=input.enabled===true;if(!styles.includes(s.style))s.style='natural';if(!Object.hasOwn(foamLooks,input.foamLook))s.foamLook=input.enabled===true?'speckled':'sea';for(const [k,a,b]of [['seed',0,999999],['period',2,120],['amplitude',0,1.5],['scale',.2,5],['choppy',0,1],['wind',-180,180],['foam',0,1],['foamSize',.4,3],['foamTrail',0,1],['sunElevation',-12,70],['sunAzimuth',-180,180],['haze',0,1],['clouds',0,1],['exposure',.2,3],['cameraHeight',.4,30],['cameraDistance',0,80],['targetHeight',-20,20],['fov',25,110],['drift',0,1],['level',-300,300],['units',10,500],['extent',600,16000],['react',0,1],['pixel',1,16]])s[k]=clamp(s[k],a,b,defaults[k]);s.seed=Math.floor(s.seed);s.quality=[320,640,960,1280].includes(s.quality)?s.quality:640;for(const k of ['water','horizon','sky','light'])if(!/^#[0-9a-f]{6}$/i.test(s[k]))throw Error('Choose a valid '+k+' colour.');return s;}
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)%10000;}
function phase(t,s){return((t%s.period)+s.period)%s.period/s.period*TAU;}
function height(x,z,t,input={}){const s=settings(input),a=s.wind*Math.PI/180,p=phase(t,s);let h=0;for(let i=0;i<8;i++){const angle=a+i*2.39996,k=(.12+i*.085)*s.scale,f=x*Math.cos(angle)*k+z*Math.sin(angle)*k+p*(1+i%4)+s.seed*.013+i*1.7;h+=(Math.sin(f)+s.choppy*.16*Math.sin(2*f))/(1+i*.72);}return h*s.amplitude*.65;}
const presets=[
 {name:'Sunset swell',style:'natural',water:'#073343',horizon:'#df8872',sky:'#17213c',light:'#ffcb86',sunElevation:9},
 {name:'Liquid chrome',style:'chrome',water:'#142437',horizon:'#bac5d9',sky:'#080c18',light:'#f5cb8b',foam:.15,sunElevation:20},
 {name:'Midnight neon',style:'neon',water:'#030417',horizon:'#131650',sky:'#010109',light:'#ff512f',sunElevation:5,foam:.65},
 {name:'Contour currents',style:'wire',water:'#020a11',horizon:'#164c66',sky:'#01080c',light:'#85efd4',foam:.25,sunElevation:15}
];
const glsl=`
uniform float jePhase,jeAmplitude,jeScale,jeChoppy,jeWind,jeFoam,jeFoamSize,jeFoamTrail,jeSunElevation,jeSunAzimuth,jeHaze,jeClouds,jeExposure,jeStyle,jeSeed,jeFoamLook;
uniform vec3 jeWater,jeHorizon,jeSky,jeLight;
float jeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float jeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(jeHash(i),jeHash(i+vec2(1,0)),f.x),mix(jeHash(i+vec2(0,1)),jeHash(i+vec2(1)),f.x),f.y);}
vec3 jeField(vec2 p){vec3 v=vec3(0);for(int i=0;i<8;i++){float n=float(i),a=jeWind+n*2.39996,k=(.12+n*.085)*jeScale;vec2 d=vec2(cos(a),sin(a));float q=dot(p,d)*k+jePhase*(1.+mod(n,4.))+jeSeed*.013+n*1.7;float w=.65/(1.+n*.72),h=sin(q)+jeChoppy*.16*sin(2.*q),s=(cos(q)+jeChoppy*.32*cos(2.*q))*k;v+=vec3(h,s*d.x,s*d.y)*w;}return v*jeAmplitude;}
vec3 jeSun(){return normalize(vec3(sin(jeSunAzimuth)*cos(jeSunElevation),sin(jeSunElevation),-cos(jeSunAzimuth)*cos(jeSunElevation)));}
vec3 jeSkyAt(vec3 ray){float y=max(ray.y,0.);vec3 c=mix(jeHorizon,jeSky,pow(clamp(y,0.,1.),.38));float h=exp(-y*7.);c+=jeHorizon*h*jeHaze*.35;vec3 sun=jeSun();float a=max(dot(ray,sun),0.);c+=jeLight*(pow(a,220.)*1.8+pow(a,2200.)*16.);vec2 uv=ray.xz/max(.13,ray.y+.13)*.8;float cloud=jeNoise(uv+vec2(sin(jePhase),cos(jePhase))*.11)*.6+jeNoise(uv*2.7)*.28+jeNoise(uv*7.1)*.12;float veil=smoothstep(.65-jeClouds*.25,.86-jeClouds*.25,cloud)*jeClouds*smoothstep(0.,.12,ray.y);c=mix(c,mix(jeHorizon,jeLight,.35)*(.8+y*.2),veil*.6);if(jeStyle>1.5){c*=.3;float disk=smoothstep(.9994,.9997,a);c+=jeLight*disk*2.;}return max(c,vec3(0));}

// Curvature selects crest ribbons; lagged analytic samples leave repeatable residue.
float jeBreaking(vec2 p,float phase){float h=0.,curve=0.;for(int i=0;i<8;i++){float n=float(i),a=jeWind+n*2.39996,k=(.12+n*.085)*jeScale;vec2 d=vec2(cos(a),sin(a));float q=dot(p,d)*k+phase*(1.+mod(n,4.))+jeSeed*.013+n*1.7,w=.65/(1.+n*.72);h+=(sin(q)+jeChoppy*.16*sin(2.*q))*w;curve+=(sin(q)+jeChoppy*.64*sin(2.*q))*k*k*w;}float sharp=smoothstep(.10,.52,curve/max(.01,jeScale*jeScale*.16));return sharp*smoothstep(-.12,.42,h)*smoothstep(.012,.11,jeAmplitude*jeScale*(.4+.6*jeChoppy));}
float jeFoamPores(vec2 p,float softness){vec2 cell=floor(p);float edge=10.;for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 c=cell+vec2(float(x),float(y));vec2 jitter=vec2(jeHash(c+jeSeed*.03),jeHash(c+vec2(53.7,91.2)+jeSeed*.03));vec2 centre=c+.12+jitter*.76;float radius=.12+.15*jeHash(c+17.3);edge=min(edge,length(p-centre)-radius);}}return smoothstep(-softness,softness,edge);}
float jeFoamMask(vec2 p,vec3 eye){if(jeFoam<.001||jeAmplitude<.001)return 0.;float crest=jeBreaking(p,jePhase),trail=jeBreaking(p,jePhase-.3)*.62+jeBreaking(p,jePhase-.72)*.28;float born=max(crest,trail*jeFoamTrail);vec2 d=vec2(cos(jeWind),sin(jeWind)),q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)))/jeFoamSize;vec2 drift=vec2(sin(jePhase),cos(jePhase))*.17;float distanceToEye=length(vec3(p.x,0.,p.y)-eye);vec2 warp=vec2(sin(q.y*1.31+sin(q.x*.73)),cos(q.x*1.17+sin(q.y*.57)))*.7;vec2 organic=mat2(.8,.6,-.6,.8)*q+warp;float islands=jeNoise(organic*1.7+drift)*.55+jeNoise(organic*3.9-drift)*.3+jeNoise(organic*7.3+drift)*.15;float lace=smoothstep(.24,.67,islands);float detail=exp(-distanceToEye*.08);float bubbles=jeFoamPores(organic*9.+drift,.075+min(.2,distanceToEye*.003));float texture=mix(.78,bubbles,detail)*mix(.25,1.,lace);return clamp(born*texture*jeFoam*1.35,0.,1.);}

// Sea foam. x is how thickly it lies, y the milky water left around it.
// Fresh foam is nearly solid. As it ages the holes in it open up, until only a thin net of white is left.
float jeCrest(vec2 p,float phase){float h=0.,curve=0.;for(int i=0;i<8;i++){float n=float(i),a=jeWind+n*2.39996,k=(.12+n*.085)*jeScale;vec2 d=vec2(cos(a),sin(a));float q=dot(p,d)*k+phase*(1.+mod(n,4.))+jeSeed*.013+n*1.7,w=.65/(1.+n*.72);h+=(sin(q)+jeChoppy*.16*sin(2.*q))*w;curve+=(sin(q)+jeChoppy*.64*sin(2.*q))*k*k*w;}return curve/max(.01,jeScale*jeScale*.16)*.62+h*.34;}
float jeNet(vec2 p){vec2 cell=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 c=cell+vec2(float(x),float(y));vec2 j=vec2(jeHash(c+jeSeed*.03),jeHash(c+vec2(53.7,91.2)+jeSeed*.03));float d=length(p-c-.08-j*.84);if(d<a){b=a;a=d;}else if(d<b)b=d;}}return b-a;}
// How close the water is to something standing in it. A host that knows its objects replaces this.
float jeShore(vec2 p){return 0.;}
vec2 jeSeaFoam(vec2 p,vec3 eye){
 if(jeFoam<.001||jeAmplitude<.001)return vec2(0.);
 float away=length(vec3(p.x,0.,p.y)-eye),calm=smoothstep(-.03,.40,jeAmplitude*jeScale*(.4+.6*jeChoppy)),reach=mix(1.,-.05,sqrt(jeFoam));
 vec2 d=vec2(cos(jeWind),sin(jeWind)),q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)))/jeFoamSize;
 vec2 sway=vec2(sin(jePhase),cos(jePhase))*.09,warp=vec2(jeNoise(q*.8+3.1),jeNoise(q*.8+17.7))-.5;
 warp+=(vec2(jeNoise(q*2.7+7.),jeNoise(q*2.7+29.))-.5)*.4;
 // Ragged along the crest, with gaps where a wave has not broken.
 vec2 along=q*vec2(1.,.55);
 float rag=(jeNoise(along*.6+sway)*.5+jeNoise(along*1.9-sway+warp)*.32+jeNoise(q*5.3+warp*2.)*.18-.5)*1.25;
 float fresh=smoothstep(reach,reach+.95,jeCrest(p,jePhase)+rag);
 float old=0.;for(int i=1;i<=3;i++){float n=float(i);old=max(old,smoothstep(reach-.02,reach+1.05,jeCrest(p,jePhase-n*.22)+rag)*(1.-n*.2));}
 float lies=clamp(max(fresh,old*jeFoamTrail*1.3),0.,1.)*calm;
 float shore=jeShore(p);if(shore>0.){float lap=.5+.5*sin(jePhase*3.+jeNoise(q*.7)*6.);lies=max(lies,smoothstep(.10,.62,shore*(1.05+lap*.25)+(jeNoise(q*2.3+sway*2.)-.5)*.42)*(.5+.5*sqrt(jeFoam)));}
 if(lies<.004)return vec2(0.);
 vec2 net=q*vec2(2.1,1.55)+warp*1.5+sway;float blur=min(.5,away*.006);
 float full=sqrt(lies),open=mix(.02,.52,full*lies),fine=mix(.03,.62,full);
 float big=1.-smoothstep(open-.05-blur*.5,open+.10+blur,jeNet(net)),small=1.-smoothstep(fine-.12-blur,fine+.12+blur*1.5,jeNet(net*2.7+warp*2.1+9.));
 float bubbles=1.-smoothstep(.16,.6,jeNet(net*7.+warp*4.))*.5*exp(-away*.045);
 float churn=smoothstep(.50,.95,lies)*(.55+.45*jeNoise(q*3.3+sway*2.));
 float lace=big*(.45+.55*small)+small*full*.5;
 float seen=clamp(mix(lace,1.,churn*.6)*bubbles,0.,1.);
 seen=mix(seen,lies*.55,smoothstep(30.,95.,away));
 // Thin foam is a film of bubbles you can see through; only breaking water is solid white.
 float froth=smoothstep(.22,.66,jeNoise(q*17.+warp*3.)*.6+jeNoise(q*43.+warp*5.)*.4);froth=mix(froth*1.25,.8,smoothstep(6.,28.,away));
 seen*=mix((.28+.5*jeNoise(q*1.7+sway+warp))*froth,1.,smoothstep(.10,.66,lies));
 return vec2(seen*smoothstep(0.,.22,lies),lies);
}

vec3 jeShade(vec3 p,vec3 eye){vec3 f=jeField(p.xz);float detailFade=1.-smoothstep(35.,180.,length(p-eye));vec3 n=normalize(vec3(-f.y*detailFade,1.,-f.z*detailFade)),v=normalize(eye-p),sun=jeSun();float fres=.025+.975*pow(1.-max(dot(n,v),0.),5.);vec3 reflected=jeSkyAt(reflect(-v,n));float sparkle=pow(max(dot(reflect(-sun,n),v),0.),max(16.,150.-length(p-eye)*.15));vec3 c=mix(jeWater*(.35+.65*max(n.y,0.)),reflected,clamp(fres+.25,0.,1.));c+=jeLight*sparkle*3.;float crest=smoothstep(.2,.85,f.x/max(.02,jeAmplitude)),seaFade=1.-smoothstep(55.,180.,length(p-eye)),foam=0.,milk=0.;if(jeFoamLook<.5)foam=jeFoamMask(p.xz,eye)*seaFade;else{vec2 lie=jeSeaFoam(p.xz,eye)*seaFade;foam=lie.x;milk=lie.y;}if(jeStyle>.5&&jeStyle<1.5)c=reflected*(.45+fres*.7)+jeLight*sparkle*5.+jeWater*.1;if(jeStyle>1.5&&jeStyle<2.5){c=jeWater*.16+jeHorizon*(.04+crest*.17)+jeLight*sparkle*4.+vec3(.04,.6,.8)*foam*.7;}if(jeStyle>2.5){float line=1.-smoothstep(.018,.06,abs(fract(f.x*12.+.5)-.5));float grid=1.-smoothstep(.025,.065,min(abs(fract(p.x*.18)-.5),abs(fract(p.z*.18)-.5)));c=jeWater*.08+jeLight*(line*.55+grid*.12)+jeHorizon*foam;}if(jeStyle<1.5&&jeFoamLook>.5){float sunny=max(sun.y+.12,0.)/(max(sun.y,0.)+.3);vec3 air=jeHorizon*.6+jeSky*.5+vec3(.055,.065,.075),lit=vec3(.95,.97,.98)*(air*1.12+jeLight*sunny*(.74+.55*max(dot(n,sun),0.)));vec3 under=(jeWater*1.5+vec3(.02,.075,.075))*(.35+lit*.95);c=mix(c,under,milk*(1.-foam)*.55);c=mix(c,lit,foam*.96);}
 else if(jeStyle<1.5){vec3 foamColour=vec3(.70,.79,.80)+jeLight*.16;foamColour*=.7+.3*max(dot(n,sun),0.);c=mix(c,foamColour,foam*.92);}float fog=1.-exp(-length(p-eye)*(.0008+jeHaze*.003));return mix(c,jeSkyAt(normalize(p-eye)),clamp(fog,0.,.92));}
vec3 jeTone(vec3 c){return pow(vec3(1.)-exp(-max(c,vec3(0))*jeExposure),vec3(1./2.2));}
`;
function rgb(hex,linear=true){const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);return linear?v.map(n=>Math.pow(n,2.2)):v;}
function values(input,t=0,signals={}){const s=settings(input),bass=clamp(signals.bass,0,1,0),high=clamp(signals.treble,0,1,0);return {jePhase:phase(t,s),jeAmplitude:s.amplitude*(1+bass*s.react*.55),jeScale:s.scale,jeChoppy:s.choppy,jeWind:s.wind*Math.PI/180,jeFoam:Math.min(1,s.foam*(1+high*s.react*.5)),jeFoamSize:s.foamSize,jeFoamTrail:s.foamTrail,jeFoamLook:s.foamLook==='sea'?1:0,jeSunElevation:s.sunElevation*Math.PI/180,jeSunAzimuth:s.sunAzimuth*Math.PI/180,jeHaze:s.haze,jeClouds:s.clouds,jeExposure:s.exposure,jeStyle:styles.indexOf(s.style),jeSeed:s.seed,jeWater:rgb(s.water),jeHorizon:rgb(s.horizon),jeSky:rgb(s.sky),jeLight:rgb(s.light)};}
function createRenderer(canvas){const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl)throw Error('Water needs WebGL. Choose another visual on this device.');let dead=false,lost=false;const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(error);}return sh;};
 const vs=compile(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0,1);}'),fs=compile(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 uv;uniform vec2 resolution;uniform vec3 eye,target;uniform float fov;${glsl}
 void main(){vec2 q=(uv*2.-1.)*vec2(resolution.x/resolution.y,1.);vec3 fw=normalize(target-eye),rt=normalize(cross(fw,vec3(0,1,0))),up=cross(rt,fw),ray=normalize(fw+(rt*q.x+up*q.y)*tan(fov*.5));vec3 col=jeSkyAt(ray);if(ray.y<-.001){float d=clamp(-eye.y/ray.y,.1,2500.);for(int i=0;i<5;i++){vec3 p=eye+ray*d,f=jeField(p.xz)*(1.-smoothstep(45.,220.,d));float err=p.y-f.x,den=ray.y-dot(f.yz,ray.xz);d=clamp(d-clamp(err*den/(den*den+.025),-max(.1,jeAmplitude*2.),max(.1,jeAmplitude*2.)),.1,2500.);}vec3 p=eye+ray*d;col=jeShade(p,eye);}gl_FragColor=vec4(jeTone(col),1.);}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(program,'position'),loc=new Map();const location=k=>{if(!loc.has(k))loc.set(k,gl.getUniformLocation(program,k));return loc.get(k);};
 const onLost=e=>{e.preventDefault();lost=true;};canvas.addEventListener('webglcontextlost',onLost);
 function renderAt(t,input={},signals={}){if(dead||lost)throw Error('Water graphics context is unavailable. Reopen the preview.');const s=settings(input),w=canvas.width,h=canvas.height;gl.viewport(0,0,w,h);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);for(const[k,v]of Object.entries(values(s,t,signals)))Array.isArray(v)?gl.uniform3fv(location(k),v):gl.uniform1f(location(k),v);const turn=Math.sin(phase(t,s))*s.drift*.6;gl.uniform2f(location('resolution'),w,h);gl.uniform3f(location('eye'),turn*2,s.cameraHeight,s.cameraDistance);gl.uniform3f(location('target'),turn*8,s.targetHeight,-45);gl.uniform1f(location('fov'),s.fov*Math.PI/180);gl.drawArrays(gl.TRIANGLES,0,6);return canvas;}
 function dispose(){if(dead)return;dead=true;canvas.removeEventListener('webglcontextlost',onLost);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();}
 return {renderAt,dispose,maxEdge:gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),get lost(){return lost;},canvas};
}
const api={version:'0.3.0',foamLooks,defaults,styles,presets,settings,phase,height,hash,glsl,values,createRenderer};root.JagoEnvironment=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
