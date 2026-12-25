// SPDX-License-Identifier: MIT
// Two systems with a memory: a real liquid, and a colony of travellers that build roads. Original Jago code using the
// published stable-fluids and slime-mould methods. Time moves in fixed 1/30 s steps from each scene's start, and earlier
// moments are kept, so scrubbing, looping and exporting always show the same picture.
(function () {
  'use strict';
  const E = PulseExperimental, N = PulseNature, STEP = 1 / 30, MAX = 5, KEEP = 60, KEPT = 8, warm = { ink: 48, colony: 210 };
  let host = null, states = [], error = '', serial = 0, failed = new WeakMap();
  const vertex = `#version 300 es
in vec2 position;out vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`;
  const top = `#version 300 es
precision highp float;precision highp int;in vec2 uv;out vec4 o;uniform sampler2D a,b,c;uniform float aspect,dt,time,seed;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
  const source = {
    // a velocity, b dye. Pushes from the emitters, lift from the dye, and swirl put back where the grid smooths it away.
    force: `uniform vec4 at[8],push[8];uniform int count;uniform float swirl,lift,stir,drag;vec2 px;
float curl(vec2 p){return .5*((texture(a,p+vec2(px.x,0.)).y-texture(a,p-vec2(px.x,0.)).y)-(texture(a,p+vec2(0.,px.y)).x-texture(a,p-vec2(0.,px.y)).x));}
void main(){px=1./vec2(textureSize(a,0));vec2 v=texture(a,uv).xy;float z=curl(uv);vec2 g=vec2(abs(curl(uv+vec2(px.x,0.)))-abs(curl(uv-vec2(px.x,0.))),abs(curl(uv+vec2(0.,px.y)))-abs(curl(uv-vec2(0.,px.y))));g/=length(g)+1e-4;
 v+=vec2(g.y,-g.x)*z*swirl*dt;vec4 d=texture(b,uv);v.y+=min(2.,d.r+d.g+d.b)*lift*dt;
 vec2 q=vec2(uv.x*aspect,uv.y)*3.1;float e=.02;vec2 s=vec2(vn(q+vec2(0.,e)+time*.13+seed)-vn(q-vec2(0.,e)+time*.13+seed),-(vn(q+vec2(e,0.)+time*.13+seed)-vn(q-vec2(e,0.)+time*.13+seed)))/e;v+=s*stir*dt;
 for(int i=0;i<count;i++){vec2 r=(uv-at[i].xy)*vec2(aspect,1.);v+=push[i].xy*exp(-dot(r,r)/(at[i].z*at[i].z))*dt*30.*.2;v+=vec2(-r.y,r.x)/at[i].z*push[i].z*exp(-dot(r,r)/(at[i].z*at[i].z))*dt;}
 v*=exp(-dt*drag);o=vec4(clamp(v,-3.,3.),0.,1.);}`,
    divergence: `void main(){vec2 p=1./vec2(textureSize(a,0));o=vec4(.5*(texture(a,uv+vec2(p.x,0.)).x-texture(a,uv-vec2(p.x,0.)).x+texture(a,uv+vec2(0.,p.y)).y-texture(a,uv-vec2(0.,p.y)).y),0.,0.,1.);}`,
    pressure: `void main(){vec2 p=1./vec2(textureSize(a,0));o=vec4((texture(a,uv+vec2(p.x,0.)).x+texture(a,uv-vec2(p.x,0.)).x+texture(a,uv+vec2(0.,p.y)).x+texture(a,uv-vec2(0.,p.y)).x-texture(b,uv).x)*.25,0.,0.,1.);}`,
    project: `void main(){vec2 p=1./vec2(textureSize(a,0));vec2 v=texture(a,uv).xy-.5*vec2(texture(b,uv+vec2(p.x,0.)).x-texture(b,uv-vec2(p.x,0.)).x,texture(b,uv+vec2(0.,p.y)).x-texture(b,uv-vec2(0.,p.y)).x);vec2 e=step(p*1.01,uv)*step(uv,1.-p*1.01);o=vec4(v*vec2(e.x,e.y),0.,1.);}`,
    carry: `void main(){vec2 from=uv-texture(a,uv).xy*dt/vec2(aspect,1.);o=vec4(texture(a,from).xy,0.,1.);}`,
    // a dye, b velocity, c the picture. A sharper read than plain blending, held inside its neighbours so it never rings.
    dye: `uniform vec4 at[8],push[8];uniform int count,picture,look;uniform float fade,settle;
vec4 crisp(vec2 p){vec2 s=vec2(textureSize(a,0)),q=p*s-.5,i=floor(q),f=q-i;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o12=w2/w12;vec2 t0=(i-.5)/s,t3=(i+2.5)/s,t12=(i+.5+o12)/s;
 vec4 r=texture(a,vec2(t12.x,t0.y))*w12.x*w0.y+texture(a,vec2(t0.x,t12.y))*w0.x*w12.y+texture(a,t12)*w12.x*w12.y+texture(a,vec2(t3.x,t12.y))*w3.x*w12.y+texture(a,vec2(t12.x,t3.y))*w12.x*w3.y;r/=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
 vec4 A=texture(a,(i+vec2(.5,.5))/s),B=texture(a,(i+vec2(1.5,.5))/s),C=texture(a,(i+vec2(.5,1.5))/s),D=texture(a,(i+vec2(1.5,1.5))/s);return clamp(r,min(min(A,B),min(C,D)),max(max(A,B),max(C,D)));}
void main(){vec2 mid=uv-.5*texture(b,uv).xy*dt/vec2(aspect,1.),from=uv-texture(b,mid).xy*dt/vec2(aspect,1.);vec4 d=crisp(from);
 // A picture is not dissolved: this remembers how far each point has been dragged, so it always springs back sharp.
 if(picture==1){o=vec4(((from-uv)+texture(a,from).xy)*(1.-settle),0.,1.);return;}
 if(look==2){vec3 w=pow(max(d.rgb,0.)+.002,vec3(1.+dt*1.1));d.rgb=mix(d.rgb,w/(w.r+w.g+w.b)*1.1,.9);}
 d*=fade;for(int i=0;i<count;i++){vec2 r=(uv-at[i].xy)*vec2(aspect,1.);float w=vn(r*26./max(.3,at[i].z*9.)+seed*7.+float(i)*5.+time*.7);float k=exp(-dot(r,r)/(at[i].z*at[i].z)*(1.5+w*1.7));k=smoothstep(.18,.55,k)*push[i].w;int role=int(at[i].w);d[role]+=k*max(0.,1.4-d[role])*(1.-exp(-dt*30.));if(role!=0)d.r*=1.-.5*k;if(role!=1)d.g*=1.-.5*k;if(role!=2)d.b*=1.-.5*k;}
 o=vec4(max(d.rgb,0.),1.);}`,
    // Where marbled oil and the other pools begin.
    pour: `uniform int look;void main(){if(look!=2){o=vec4(0.,0.,0.,1.);return;}vec2 p=vec2(uv.x*aspect,uv.y);float n=vn(p*2.3+seed*3.)*.6+vn(p*5.1+seed)*.3+vn(p*11.)*.1;float k=fract(n*3.4);o=vec4(step(k,.36),step(.36,k)*step(k,.7),step(.7,k),1.)*1.1;}`,
    inkShow: `uniform vec3 palette[3];uniform int look;uniform float edge,glow,beat,paper,transparent,k0;
float thick(vec2 p){vec4 d=texture(a,p);return d.r+d.g+d.b;}
void main(){vec4 d=texture(a,uv);vec2 px=1./vec2(textureSize(a,0));
 if(look==4){vec2 q=uv+d.xy;vec4 p=texture(b,vec2(q.x,1.-q.y));vec3 cc=p.a>.001?p.rgb/p.a:vec3(0.);vec2 sx=texture(a,uv+vec2(px.x*3.,0.)).xy-texture(a,uv-vec2(px.x*3.,0.)).xy,sy=texture(a,uv+vec2(0.,px.y*3.)).xy-texture(a,uv-vec2(0.,px.y*3.)).xy;float fold=clamp((sx.x*aspect-sy.y)*30.,-1.,1.),squeeze=length(vec4(sx,sy))*22.;cc*=1.+fold*edge*.7*min(1.,squeeze);cc+=pow(max(0.,fold),3.)*edge*.35;cc*=1.+glow*.3*beat;o=vec4(cc,transparent>.5?p.a:1.);if(transparent<.5)o.rgb=mix(palette[0]*.07,cc,p.a);return;}
 float sum=d.r+d.g+d.b;vec2 g=vec2(thick(uv+vec2(px.x*1.5,0.))-thick(uv-vec2(px.x*1.5,0.)),thick(uv+vec2(0.,px.y*1.5))-thick(uv-vec2(0.,px.y*1.5)));vec3 n=normalize(vec3(-g*(2.+edge*9.),1.));float shine=pow(max(0.,dot(n,normalize(vec3(-.45,.6,.75)))),36.),side=dot(n,normalize(vec3(-.5,.65,.6)));vec3 col;float alpha=clamp(sum*2.,0.,1.);
 if(look==2){vec3 w=pow(d.rgb+.0001,vec3(3.));w/=w.r+w.g+w.b;vec2 q=px*1.6;vec3 m=(texture(a,uv+q).rgb+texture(a,uv-q).rgb-texture(a,uv+vec2(q.x,-q.y)).rgb-texture(a,uv+vec2(-q.x,q.y)).rgb);float seam=1.-smoothstep(.34,.62,max(w.r,max(w.g,w.b)));vec3 gx=texture(a,uv+vec2(px.x*2.,0.)).rgb-texture(a,uv-vec2(px.x*2.,0.)).rgb,gy=texture(a,uv+vec2(0.,px.y*2.)).rgb-texture(a,uv-vec2(0.,px.y*2.)).rgb;vec2 slope=vec2(dot(gx,vec3(1.,.4,-.7)),dot(gy,vec3(1.,.4,-.7)));n=normalize(vec3(-slope*(.6+edge*2.2),1.));side=dot(n,normalize(vec3(-.5,.65,.6)));shine=pow(max(0.,dot(n,normalize(vec3(-.4,.55,.8)))),60.);
  col=palette[0]*w.r+palette[1]*w.g+palette[2]*w.b;col*=mix(1.,.45+.95*side,.35+edge*.6);col+=shine*edge*.55+seam*.05;col*=1.+beat*glow*.3;alpha=1.;}
 else if(paper>.5){vec3 base=mix(vec3(.965,.95,.92),palette[2],.05)*(1.-.10*dot(uv-.5,uv-.5));vec3 absorb=vec3(0.);for(int i=0;i<3;i++)absorb+=(-log(clamp(palette[i],.03,.97))+.10)*d[i];col=base*exp(-absorb*2.1);col*=1.+(side-.6)*edge*.5*min(1.,sum*2.);}
 else{vec3 light=palette[0]*d.r+palette[1]*d.g+palette[2]*d.b;float t=1.-exp(-sum*1.7);light/=max(.001,sum);col=light*t*(look==1?.55+.75*side+.35*t:.6+.75*side)*(1.+glow*.4+beat*.25);col+=light*pow(t,3.)*.35+shine*edge*.35*t;col+=mix(palette[0],vec3(.05,.06,.1),.8)*.10*(1.-t)*(1.-transparent);alpha=t;if(transparent>.5)col/=max(.05,t);}
 o=vec4(col,transparent>.5?alpha:1.);}`,
    birth: `uniform int look;void main(){vec2 k=gl_FragCoord.xy;float r=hash(k+seed*91.),q=hash(k.yx+seed*37.+5.),w=hash(k+17.3);vec2 p=vec2(r,q);
 if(look==0){float an=r*6.2832,d=sqrt(q)*.3;p=vec2(.5)+vec2(cos(an)/aspect,sin(an))*d;o=vec4(p,an+3.14159,w);return;}
 if(look==1){float s=mod(floor(k.x)+floor(k.y)*3.,3.);float an=r*6.2832,d=sqrt(q)*.16;vec2 m=s<.5?vec2(.22,.36):s<1.5?vec2(.78,.4):vec2(.5,.72);p=m+vec2(cos(an)/aspect,sin(an))*d;o=vec4(p,an,w);return;}
 o=vec4(p,w*6.2832,hash(k+3.));}`,
    // a travellers, b trails, c picture. Each looks left, ahead and right, then turns toward the strongest trail.
    walk: `uniform float reach,turn,pace,scatter,wander,food,frame;uniform int look,picture;uniform vec4 at[8];uniform int count;
float smell(vec2 p,int s){vec3 t=texture(b,p).rgb;float v=look==1?t[s]*1.6-(t.r+t.g+t.b):t.r;if(picture==1){vec4 c0=texture(c,vec2(p.x,1.-p.y));v+=dot(c0.rgb,vec3(.3,.59,.11))*c0.a*food;}
 for(int i=0;i<count;i++){vec2 r=(p-at[i].xy)*vec2(aspect,1.);v+=at[i].w*exp(-dot(r,r)/(at[i].z*at[i].z));}return v;}
void main(){vec4 g=texture(a,uv);int s=look==1?int(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*3.,3.)):0;float r=hash(gl_FragCoord.xy+fract(frame*.61803)*517.+g.xy*91.);vec2 inv=vec2(1./aspect,1.);
 float sa=turn*1.15,A=smell(g.xy+vec2(cos(g.z),sin(g.z))*inv*reach,s),L=smell(g.xy+vec2(cos(g.z+sa),sin(g.z+sa))*inv*reach,s),R=smell(g.xy+vec2(cos(g.z-sa),sin(g.z-sa))*inv*reach,s);
 float by=turn*(.7+.6*r);if(A>=L&&A>=R){}else if(A<L&&A<R)g.z+=(r<.5?by:-by);else g.z+=L>R?by:-by;g.z+=(r-.5)*wander;if(hash(gl_FragCoord.yx+frame*1.7)<scatter)g.z+=(r-.5)*5.;
 g.xy=fract(g.xy+vec2(cos(g.z),sin(g.z))*inv*pace*(.75+.5*g.w));if(hash(gl_FragCoord.xy*1.3+frame*2.3)<.0006){g.x=hash(gl_FragCoord.xy+frame);g.y=hash(gl_FragCoord.yx+frame*1.1);}o=g;}`,
    spread: `uniform float fade,spread;uniform int picture;void main(){vec2 p=1./vec2(textureSize(a,0));float hold=fade;if(picture==1){vec4 k=texture(b,vec2(uv.x,1.-uv.y));hold*=mix(.90,1.,smoothstep(.02,.45,dot(k.rgb,vec3(.3,.59,.11))));}vec3 m=texture(a,uv).rgb,s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(a,uv+vec2(x,y)*p).rgb;o=vec4(mix(m,s/9.,spread)*hold,1.);}`,
    colonyShow: `uniform vec3 palette[3];uniform int look;uniform float edge,glow,beat,high,transparent,gain;uniform int picture;
float thick(vec2 p){vec3 d=texture(a,p).rgb;return 1.-exp(-(d.r+d.g+d.b)*gain);}
void main(){vec2 px=1./vec2(textureSize(a,0));vec3 d=texture(a,uv).rgb;float sum=d.r+d.g+d.b,v=1.-exp(-sum*gain);vec2 g=vec2(thick(uv+vec2(px.x,0.))-thick(uv-vec2(px.x,0.)),thick(uv+vec2(0.,px.y))-thick(uv-vec2(0.,px.y)));vec3 n=normalize(vec3(-g*(1.+edge*6.),1.));float side=dot(n,normalize(vec3(-.5,.65,.6))),shine=pow(max(0.,dot(n,normalize(vec3(-.4,.55,.8)))),40.);vec3 col;
 if(look==1){vec3 w=pow(d+.0001,vec3(1.6));w/=w.r+w.g+w.b;col=palette[0]*w.r+palette[1]*w.g+palette[2]*w.b;col*=v*(.55+.8*side);}
 else if(look==2){col=mix(palette[0]*.16,mix(palette[1],palette[2],smoothstep(.45,1.,v)),smoothstep(.12,.55,v))*(.35+.95*side);}
 else if(look==3){col=palette[0]*smoothstep(.0,.5,v)*.55+palette[1]*pow(v,1.6)*.9+palette[2]*pow(v,5.)*1.1;}
 else col=mix(palette[0]*.6,palette[1],smoothstep(.1,.55,v))*smoothstep(0.,.45,v)*(.45+.8*side)+palette[2]*pow(v,3.5)*.8;
 if(picture==1){vec4 p=texture(b,vec2(uv.x,1.-uv.y));vec3 cc=p.rgb/max(p.a,.02);cc=mix(cc,vec3(dot(cc,vec3(.33))),-.25);col=(cc*(.16+1.25*smoothstep(.03,.6,v))*(.5+.75*side)+palette[2]*pow(v,6.)*.12)*p.a+col*(1.-p.a)*.35;}
 col+=shine*edge*.45*v;col*=1.+beat*glow*1.1+high*.25*pow(v,4.);col+=palette[0]*.025*(1.-transparent);float al=clamp(v*1.7,0.,1.);o=vec4(transparent>.5?col/max(.1,al):col,transparent>.5?al:1.);}`,
  };
  const dropVertex = `#version 300 es
precision highp float;uniform sampler2D a;uniform int look;flat out int s;void main(){ivec2 z=textureSize(a,0);ivec2 k=ivec2(gl_VertexID%z.x,gl_VertexID/z.x);vec4 g=texelFetch(a,k,0);s=look==1?(k.x+k.y*3)%3:0;gl_PointSize=1.;gl_Position=vec4(g.xy*2.-1.,0.,1.);}`;
  const dropFragment = `#version 300 es
precision highp float;flat in int s;out vec4 o;uniform float amount;void main(){o=vec4(s==0?amount:0.,s==1?amount:0.,s==2?amount:0.,0.);}`;

  function compile(gl, vs, fs) { const p = gl.createProgram(); for (const [kind, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return { program: p, at: new Map() }; }
  // One graphics context serves every scene and layer; each only owns its own textures.
  function open() {
    if (host && !host.lost) return host; states = [];
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw Error('Ink and networks need a newer graphics driver. Choose a different look on this device.');
    gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    host = { canvas, gl, quad, none: gl.createVertexArray(), programs: {}, lost: false }; const mine = host; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mine.lost = true; }); return host;
  }
  function program(name) { const h = host; if (!h.programs[name]) { const gl = h.gl, item = name === 'drop' ? compile(gl, dropVertex, dropFragment) : compile(gl, vertex.replace('in vec2', 'layout(location=0) in vec2'), top + source[name]); h.programs[name] = item; } return h.programs[name]; }
  function texture(w, h, format, smooth, edge) { const gl = host.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, edge], [gl.TEXTURE_WRAP_T, edge]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h, format }; }
  const pair = (...v) => ({ read: texture(...v), write: texture(...v) }), swap = (p) => { [p.read, p.write] = [p.write, p.read]; };
  const drop = (x) => { if (x && host) { host.gl.deleteTexture(x.t); host.gl.deleteFramebuffer(x.f); } };
  function pass(name, target, textures, values, more) {
    const gl = host.gl, item = program(name); gl.useProgram(item.program); gl.bindVertexArray(host.quad); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, target ? target.w : host.canvas.width, target ? target.h : host.canvas.height);
    const at = (k) => { if (!item.at.has(k)) item.at.set(k, gl.getUniformLocation(item.program, k)); return item.at.get(k); };
    textures.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t || x); gl.uniform1i(at('abc'[i]), i); });
    for (const [k, v] of Object.entries(values)) { const l = at(k); if (l) gl.uniform1f(l, v); }
    more?.(gl, at); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function picture(s) { // The dropped picture, fitted to the frame. Without one, a drawn sunset in the project's colours.
    const image = s.image && (window.PulseMedia?.frame(s.image, 0) || s.image), c = document.createElement('canvas'), k = 1024 / Math.max(s.p.width, s.p.height); c.width = Math.round(s.p.width * k); c.height = Math.round(s.p.height * k); const g = c.getContext('2d'), W = c.width, H = c.height;
    if (image) { const iw = image.naturalWidth || image.videoWidth || image.width, ih = image.naturalHeight || image.videoHeight || image.height, z = Math.max(W / iw, H / ih), fit = Math.min(W / iw, H / ih), use = z / fit > 1.2 ? fit : z, place = (k) => g.drawImage(image, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
      if (use === fit && z > fit) { const tiny = document.createElement('canvas'); tiny.width = tiny.height = 8; const q = tiny.getContext('2d'); q.drawImage(image, 0, 0, 8, 8); const d = q.getImageData(0, 0, 8, 8).data; if ([0, 7, 56, 63].every((i) => d[i * 4 + 3] > 250)) { g.filter = 'blur(38px) brightness(.55)'; place(z * 1.15); g.filter = 'none'; } } // A solid picture of another shape sits on a soft copy of itself.
      place(use); }
    else if (s.engine === 'ink') { const [a, b, d] = E.colours(s.p, s.start, s.s), sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, a); sky.addColorStop(0.72, b); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.fillStyle = d; g.beginPath(); g.arc(W * 0.5, H * 0.5, H * 0.27, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.6 + i * 0.065) + Math.sin(x / W * (5 + i * 1.7) + i * 2) * H * 0.045); g.lineTo(W, H); g.fill(); } }
    const gl = host.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t;
  }
  const signature = (p, s) => { const { _controlPulse, _controlGlow, glow, opacity, colour, colourMotion, quality, ...stable } = s; return JSON.stringify([stable, s.engine === 'ink' && s.look === 4 ? [colour, p.palette, p.rolePalette] : 0, p._visualOffset, p.width / p.height, p.seed, p.bpm, p.beatOffset, p.manualTempo, p.audioStart, p.scenes.map((v) => v.duration), quality <= 320]); };
  function fields(s) { return s.engine === 'ink' ? [s.vel, s.dye, s.press] : [s.walkers, s.trail]; }
  function remove(s) { if (!s || s.dead) return; s.dead = true; clearTimeout(s.timer); for (const f of fields(s)) { if (f) { drop(f.read); drop(f.write); } } drop(s.div); s.kept.forEach((k) => k.copies.forEach(drop)); if (s.art && host) host.gl.deleteTexture(s.art); states = states.filter((v) => v !== s); }
  function create(owner, p, scene, settings, images) {
    open(); while (states.length >= MAX) { const old = states.find((v) => !v.locked); if (!old) throw Error('Ink and networks are busy. Finish or cancel the current export.'); remove(old); }
    const gl = host.gl, n = settings.nature, long = settings.quality <= 320 ? 640 : 1024, aspect = p.width / p.height, size = (edge) => aspect >= 1 ? [edge, Math.max(32, Math.round(edge / aspect))] : [Math.max(32, Math.round(edge * aspect)), edge];
    const s = { owner, p, scene, s: settings, n, engine: settings.engine, look: settings.look, aspect, analysis: p.analysis, image: images?.get(n.asset), imageKey: n.asset, start: p.scenes.slice(0, p.scenes.indexOf(scene)).reduce((k, v) => k + v.duration, 0), key: signature(p, settings), kept: [], timer: 0, dead: false, locked: false, seed: (N.hash(p.seed + ':' + n.seed) % 1000) / 1000, id: ++serial, w: size(long) };
    states.push(s);
    try {
      if (s.engine === 'ink') { const v = aspect >= 1 ? [Math.round(208 * aspect), 208] : [208, Math.round(208 / aspect)]; s.vel = pair(...v, gl.RGBA16F, true, gl.CLAMP_TO_EDGE); s.press = pair(...v, gl.RGBA16F, true, gl.CLAMP_TO_EDGE); s.div = texture(...v, gl.RGBA16F, true, gl.CLAMP_TO_EDGE); s.dye = pair(...s.w, gl.RGBA16F, true, gl.CLAMP_TO_EDGE); }
      else { s.edge = 512; s.walkers = pair(s.edge, s.edge, gl.RGBA32F, false, gl.CLAMP_TO_EDGE); s.trail = pair(...size(1024), gl.RGBA16F, true, gl.REPEAT); }
      if (s.image || s.engine === 'ink' && s.look === 4) s.art = picture(s); begin(s); return s;
    } catch (e) { remove(s); throw e; }
  }
  function begin(s) {
    const gl = host.gl; s.frame = -warm[s.engine] - 1; for (const f of fields(s)) for (const x of [f.read, f.write]) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const base = { aspect: s.aspect, seed: s.seed, time: 0, dt: 0 };
    if (s.engine === 'ink') pass('pour', s.dye.read, [], base, (gl, at) => gl.uniform1i(at('look'), s.look)); else pass('birth', s.walkers.read, [], base, (gl, at) => gl.uniform1i(at('look'), s.look));
  }
  // Where the liquid is pushed and coloured at this moment. Built only from time, seed and music.
  function pours(s, time, sig, beatAt) {
    const n = s.n, out = [], push = 0.35 + n.force * 1.5, r = 0.028 + n.amount * 0.05, pi = Math.PI, h = (k) => { const v = Math.sin((k + s.seed * 100) * 127.1) * 43758.5453; return v - Math.floor(v); }, kick = sig.beat;
    const add = (x, y, vx, vy, size, role, ink, spin = 0) => out.push({ x, y, vx, vy, size, role, ink, spin });
    if (s.look === 0) { const k = Math.floor(beatAt * 0.5), turn = beatAt * 0.5 - k, open = Math.max(0, 1 - turn * 2.6); for (let i = 0; i < 2; i++) { const id = k - i; if (i && turn > 0.4) continue; add(0.14 + 0.72 * h(id * 3.1), 0.9 - 0.2 * h(id * 5.7), (h(id * 7.3) - 0.5) * push * 0.9, -push * (0.8 + 0.8 * kick), r * (0.7 + 0.9 * h(id * 1.7)), ((id % 3) + 3) % 3, (i ? 0.25 : 1) * open * (0.75 + 0.65 * n.amount + 0.3 * kick)); } const a = time * 0.31; add(0.5 + 0.36 * Math.sin(a * 1.3 + s.seed * 6), 0.86 + 0.07 * Math.sin(a * 2.1), Math.cos(a * 2) * 0.35 * push, -0.35 * push, r * 0.6, Math.floor(time / 3.7) % 3, 0.16 + 0.35 * n.amount * sig.bass); }
    else if (s.look === 1) for (let i = 0; i < 3; i++) { const a = time * (0.7 + i * 0.13) + i * 2.1; add(0.5 + (i - 1) * 0.27 + 0.03 * Math.sin(a), 0.035, Math.sin(a * 1.9) * 0.6 * push, push * (0.75 + 0.7 * kick * (i === Math.floor(beatAt) % 3 ? 1 : 0.35)), r * 0.8, i, Math.min(0.62, 0.2 + 0.42 * n.amount + 0.12 * sig.bass)); }
    if (s.look === 2) for (let i = 0; i < 4; i++) { const a = time * (0.42 + 0.09 * i) + i * pi / 2 + s.seed * 6; add(0.5 + 0.38 * Math.sin(a), 0.5 + 0.36 * Math.sin(a * 1.37 + i), Math.cos(a) * push * (0.16 + 0.42 * kick), Math.cos(a * 1.37 + i) * push * (0.16 + 0.42 * kick), 0.12, (Math.floor(beatAt / 8) + i) % 3, 0, (i % 2 ? 1 : -1) * push * 0.5); }
    if (s.look === 2) for (let i = 0; i < 2; i++) { const k = Math.floor(beatAt / 2) - i, u = beatAt / 2 - k; for (let ring = 0; ring < 2; ring++) { const on = u > ring * 0.35 && u < ring * 0.35 + 0.3; if (on) add(0.12 + 0.76 * h(k * 2.9), 0.14 + 0.72 * h(k * 4.3), 0, 0, (ring ? 0.035 : 0.075) * (0.6 + n.amount * 0.9), (((k + ring) % 3) + 3) % 3, 1); } }
    else if (s.look === 3) { const wob = Math.sin(time * 1.3 + s.seed * 6) * 0.35, gate = 0.55 + 0.9 * kick; add(0.03, 0.5 + 0.13 * Math.sin(time * 0.61), push * 1.9 * gate, wob * push, r, 0, 0.6 + 0.4 * n.amount); add(0.97, 0.5 - 0.13 * Math.sin(time * 0.53), -push * 1.9 * gate, -wob * push, r, 1, 0.6 + 0.4 * n.amount); const k = Math.floor(beatAt / 4), u = beatAt / 4 - k, low = k % 2 ? 0.03 : 0.97; add(0.3 + 0.4 * h(k * 2.3), low, 0, (k % 2 ? 1 : -1) * push * 1.7 * Math.max(0, 1 - u * 1.6), r * 0.9, 2, Math.max(0, 0.9 - u * 1.6)); }
    else { const k = Math.floor(beatAt / 2), u = beatAt - k * 2, hit = Math.exp(-u * 5) * (0.35 + sig.beat); for (let i = 0; i < 3; i++) { const a = time * (0.37 + i * 0.11) + i * 2.09 + s.seed * 6; add(0.5 + 0.33 * Math.sin(a), 0.5 + 0.3 * Math.cos(a * 1.21), 0, 0, 0.17 + 0.07 * i, 0, 0, (i % 2 ? 1 : -1) * push * (0.25 + 1.5 * sig.bass)); } const a = h(k * 3.7) * 6.283; add(0.2 + 0.6 * h(k * 1.9), 0.2 + 0.6 * h(k * 2.7), Math.cos(a) * push * hit * 0.9, Math.sin(a) * push * hit * 0.9, 0.13, 0, 0, (h(k * 5.1) - 0.5) * push * hit * 7); }
    return out.slice(0, 8);
  }
  const packed = (list) => { const at = new Float32Array(32), push = new Float32Array(32); list.forEach((v, i) => { at.set([v.x, v.y, v.size, v.role], i * 4); push.set([v.vx, v.vy, v.spin || 0, v.ink], i * 4); }); return (gl, find) => { gl.uniform4fv(find('at[0]'), at); const l = find('push[0]'); if (l) gl.uniform4fv(l, push); gl.uniform1i(find('count'), list.length); }; };
  function step(s) {
    const f = s.frame + 1, local = f * STEP, live = Math.max(0, local), clock = s.start + live, p = s.p, n = s.n, before = Math.max(0, live - STEP);
    const sig = { ...E.signals(p, clock, s.s) }, arc = E.envelope(s.s, clock + (p._visualOffset || 0)); if (f < 0) sig.beat *= 0.5; for (const k of ['beat', 'bass', 'treble', 'energy']) sig[k] *= s.s.reaction * 1.4 * arc;
    const dt = f <= 0 ? STEP * 1.6 : Math.max(0, Math.min(STEP * 4, E.travel(p, clock, s.s) - E.travel(p, s.start + before, s.s))), time = local + warm[s.engine] * STEP, w = E.beatWindow(p, clock), beatAt = f < 0 ? local * 2 : (p.bpm || 120) / 60 * (w.start - (p.beatOffset || 0)) + Math.min(1, Math.max(0, (clock - w.start) / Math.max(0.05, w.end - w.start))), base = { aspect: s.aspect, dt, time, seed: s.seed };
    if (s.engine === 'ink') {
      const list = packed(pours(s, time, sig, Math.round(beatAt * 1000) / 1000)), melt = s.look === 4;
      pass('force', s.vel.write, [s.vel.read, s.dye.read], { ...base, swirl: melt || s.look === 2 ? n.swirl * 3 : 1 + n.swirl * 11, lift: melt ? 0 : (n.rise - 0.5) * 2.6, stir: 0.03 + n.swirl * 0.12, drag: melt ? 2.4 : 0.22 }, list); swap(s.vel);
      pass('divergence', s.div, [s.vel.read], base); for (let i = 0; i < 26; i++) { pass('pressure', s.press.write, [s.press.read, s.div], base); swap(s.press); }
      pass('project', s.vel.write, [s.vel.read, s.press.read], base); swap(s.vel); pass('carry', s.vel.write, [s.vel.read], base); swap(s.vel);
      pass('dye', s.dye.write, [s.dye.read, s.vel.read, ...(s.art ? [s.art] : [])], { ...base, fade: Math.exp(-dt * (1 - n.fade) ** 2 * 1.5), settle: 1 - Math.exp(-dt * (0.35 + (1 - n.fade) * 2.4) * Math.max(0.12, 1 - sig.beat * 1.2)) }, (gl, at) => { list(gl, at); gl.uniform1i(at('picture'), melt ? 1 : 0); gl.uniform1i(at('look'), s.look); }); swap(s.dye);
    } else {
      const gl = host.gl, moving = dt / STEP, stars = []; if (s.look === 3 && !s.art) for (let i = 0; i < 8; i++) { const h = (k) => { const v = Math.sin((k + s.seed * 100) * 91.7) * 43758.5453; return v - Math.floor(v); }; stars.push({ x: 0.1 + 0.8 * ((i * 0.382 + s.seed) % 1), y: 0.14 + 0.72 * h(i * 3.3), size: 0.05, role: 1.6 + 3 * sig.bass, vx: 0, vy: 0, ink: 0 }); }
      if (moving > 0.01) for (let sub = 0; sub < 2; sub++) {
        const list = packed(stars); pass('walk', s.walkers.write, [s.walkers.read, s.trail.read, ...(s.art ? [s.art] : [])], { ...base, reach: (0.006 + n.reach * n.reach * 0.075) * (s.art ? 0.6 : 1), turn: 0.22 + n.turn * 0.95, pace: 0.0021 * moving * (1 + sig.bass * 0.7 + sig.beat * 0.8), scatter: Math.min(0.5, sig.beat * sig.beat * (0.05 + n.wander * 0.35)), wander: n.wander * 0.9, food: 2.2, frame: ((f * 2 + sub) % 4096 + 4096) % 4096 }, (gl, at) => { list(gl, at); gl.uniform1i(at('look'), s.look); gl.uniform1i(at('picture'), s.art ? 1 : 0); }); swap(s.walkers);
        const item = program('drop'); gl.useProgram(item.program); gl.bindVertexArray(host.none); gl.bindFramebuffer(gl.FRAMEBUFFER, s.trail.read.f); gl.viewport(0, 0, s.trail.read.w, s.trail.read.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.walkers.read.t); gl.uniform1i(gl.getUniformLocation(item.program, 'a'), 0); gl.uniform1i(gl.getUniformLocation(item.program, 'look'), s.look); gl.uniform1f(gl.getUniformLocation(item.program, 'amount'), 0.16); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, Math.round(s.edge * s.edge * (0.15 + n.crowd * 0.85))); gl.disable(gl.BLEND);
        pass('spread', s.trail.write, [s.trail.read, ...(s.art ? [s.art] : [])], { ...base, fade: 0.86 + n.fade * 0.125, spread: 0.45 }, (gl, at) => gl.uniform1i(at('picture'), s.art ? 1 : 0)); swap(s.trail);
      }
    }
    s.frame = f; if (f >= 0 && f % (KEEP * s.gap || KEEP) === 0) keep(s);
  }
  function copy(from) { const gl = host.gl, smooth = from.format !== gl.RGBA32F, c = texture(from.w, from.h, from.format, smooth, gl.CLAMP_TO_EDGE); blit(from, c); return c; }
  function blit(from, to) { const gl = host.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f); gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  // Moments to jump back to. When there are too many, every other one is let go and later ones are spaced wider.
  function keep(s) { s.gap = s.gap || 1; if (s.kept.some((k) => k.frame === s.frame)) return; s.kept.push({ frame: s.frame, copies: fields(s).map((f) => copy(f.read)) }); if (s.kept.length > KEPT) { s.gap *= 2; s.kept = s.kept.filter((k) => { if (k.frame % (KEEP * s.gap) === 0) return true; k.copies.forEach(drop); return false; }); } }
  function back(s, target) { const k = s.kept.filter((v) => v.frame <= target).sort((a, b) => b.frame - a.frame)[0]; if (!k) { begin(s); return; } fields(s).forEach((f, i) => blit(k.copies[i], f.read)); s.frame = k.frame; }
  function advance(s, target, budget) { if (s.dead || host.lost) throw Error('The graphics driver restarted. Reopen this visual.'); if (s.frame > target) back(s, target); for (let i = 0; i < budget && s.frame < target; i++) step(s); return s.frame >= target; }
  const frameOf = (local) => Math.max(0, Math.floor(local * 30 + 1e-5));
  function show(s, g, p, settings, clock) {
    const h = host, ink = s.engine === 'ink', src = ink ? s.dye.read : s.trail.read, k = Math.min(1, Math.max(640, settings.quality) / Math.max(p.width, p.height)), w = Math.max(32, Math.round(p.width * k)), tall = Math.max(32, Math.round(p.height * k)); if (h.canvas.width !== w || h.canvas.height !== tall) { h.canvas.width = w; h.canvas.height = tall; }
    const sig = E.signals(p, clock, settings), colours = new Float32Array(E.colours(p, clock, settings).flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)));
    pass(ink ? 'inkShow' : 'colonyShow', null, [src, ...(s.art ? [s.art] : [])], { aspect: s.aspect, edge: s.n.depth, glow: settings.glow, beat: sig.beat * settings.reaction * 1.4, high: sig.treble * settings.reaction, paper: s.n.paper ? 1 : 0, transparent: p.transparent ? 1 : 0, gain: 0.62 }, (gl, at) => { gl.uniform3fv(at('palette[0]'), colours); gl.uniform1i(at('look'), s.look); const pic = at('picture'); if (pic) gl.uniform1i(pic, s.art ? 1 : 0); });
    g.save(); g.imageSmoothingQuality = 'high'; if (settings._controlGlow) g.filter = 'brightness(' + (1 + settings._controlGlow * 0.35) + ')'; const zoom = 1 + (settings._controlPulse || 0) * 0.05 + (settings.musical.structure > 0 ? sig.beat * settings.reaction * settings.musical.structure * 0.065 : 0); if (zoom !== 1) { g.translate(p.width / 2, p.height / 2); g.scale(zoom, zoom); g.translate(-p.width / 2, -p.height / 2); }
    g.globalAlpha *= settings.opacity * (settings.arc?.role === 'ending' ? E.envelope(settings, clock + (p._visualOffset || 0)) : 1); g.drawImage(h.canvas, 0, 0, p.width, p.height); g.restore();
  }
  function stateFor(owner, p, scene, settings, images) { let s = states.find((v) => v.owner === owner && v.scene.id === scene.id); const key = signature(p, settings); if (s && (host?.lost || s.key !== key || s.analysis !== p.analysis || s.image !== images?.get(settings.nature.asset))) { remove(s); s = null; } return s || create(owner, p, scene, settings, images); }
  function schedule(s) { if (s.timer || s.dead || s.locked) return; s.timer = setTimeout(() => { s.timer = 0; if (s.dead) return; try { if (!advance(s, s.desired, 10)) { schedule(s); return; } window.dispatchEvent(new CustomEvent('pulse-flow-ready', { detail: { canvas: s.owner } })); } catch (e) { error = e.message; remove(s); } }, 0); }
  const mine = (scene) => scene.experimental?.enabled !== false && N.living(scene.experimental?.engine);
  function paint(g, p, scene, local, images) { const settings = E.forScene(p, scene, E.normalise(scene.experimental)); if (!settings?.enabled) return false; const key = signature(p, settings); if (failed.get(g.canvas) === key) return false; try { const s = stateFor(g.canvas, p, scene, settings, images); s.desired = frameOf(local); if (!advance(s, s.desired, 10)) schedule(s); show(s, g, p, settings, s.start + local); error = ''; return true; } catch (e) { error = e.message; failed.set(g.canvas, key); return false; } }
  const release = (owner) => states.filter((s) => s.owner === owner).forEach(remove), reset = () => { states.slice().forEach(remove); failed = new WeakMap(); error = ''; };
  const before = { paint: E.paint, prepare: E.prepareFrame, release: E.releaseFrameCanvas, unlock: E.unlockFrameCanvas, reset: E.reset, diagnostics: E.diagnostics };
  E.paint = (g, p, s, t, images) => mine(s) ? paint(g, p, s, t, images) : before.paint(g, p, s, t, images);
  E.prepareFrame = async (owner, p, t, images, cancel = () => false, track) => {
    await before.prepare(owner, p, t, images, cancel, track); states.filter((s) => s.owner === owner).forEach((s) => { s.locked = false; });
    const given = Number.isFinite(p._transitionLocal), at = given ? { scene: p.scenes.find((s) => s.id === p._transitionScene) || p.scenes[0], local: p._transitionLocal } : Pulse.at(p, t), todo = [at], over = Math.min(p.transitionLength ?? 0.35, at.scene.duration * 0.45);
    if (!given && p.transition !== 'cut' && at.local < over && (at.index > 0 || p.loop)) { const old = p.scenes[(at.index - 1 + p.scenes.length) % p.scenes.length]; todo.push({ scene: old, local: old.duration + at.local }); }
    if (p.loop && p.loopBlend && t > p.duration - Math.min(p.loopBlend, p.duration * 0.2)) todo.push({ scene: p.scenes[0], local: 0 });
    for (const v of todo) { if (!mine(v.scene)) continue; const q = window.PulseMusicControls?.sceneProject(p, v.scene) || p, s = stateFor(owner, q, v.scene, E.forScene(q, v.scene, E.normalise(v.scene.experimental)), images); s.locked = true; clearTimeout(s.timer); s.timer = 0; while (!advance(s, frameOf(v.local), 10)) { if (cancel()) throw Error('Export cancelled'); await new Promise((r) => setTimeout(r, 0)); } }
  };
  E.releaseFrameCanvas = (c) => { release(c); before.release?.(c); }; E.unlockFrameCanvas = (c) => { states.filter((s) => s.owner === c).forEach((s) => { s.locked = false; }); before.unlock?.(c); };
  E.reset = () => { reset(); before.reset(); };
  E.diagnostics = () => { const d = before.diagnostics(); return { ...d, living: { states: states.length, frames: states.map((s) => s.frame), pending: states.some((s) => s.frame < s.desired), error }, error: error || d.error }; };
  window.PulseLiving = { reset, peek: () => { const gl = host.gl; return states.map((s) => fields(s).map((f) => { const d = new Float32Array(4 * 64); gl.bindFramebuffer(gl.FRAMEBUFFER, f.read.f); gl.readPixels(f.read.w >> 1, f.read.h >> 1, 64, 1, gl.RGBA, gl.FLOAT, d); return [...d.slice(0, 6)]; }).concat([[gl.getError(), s.frame]])); }, states: () => states.length }; window.addEventListener('pagehide', reset);
})();
