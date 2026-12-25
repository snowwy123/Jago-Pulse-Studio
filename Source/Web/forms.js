// SPDX-License-Identifier: MIT
// Original harmonic sculptures and optical interference, evaluated directly from time.
(function(root){'use strict';const C=(v,a,b,f)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:f)),TAU=Math.PI*2;
function normalise(v={},look=0,engine='sculpture'){v=v&&typeof v==='object'?v:{};return{surface:['threads','ribbons','beads'].includes(v.surface)?v.surface:engine==='sculpture'?(look===1?'ribbons':look===2?'beads':'threads'):'threads',lobes:Math.round(C(v.lobes,2,12,5)),twist:C(v.twist,0,2,.5),spread:C(v.spread,.1,1.5,look>=3?1.2:.8),width:C(v.width,.2,4,1),tilt:C(v.tilt,-1,1,.35),rotation:C(v.rotation,-1,1,.2)};}
function render(g,p,t,s,E){const m=normalise(s.form,s.look,s.engine),W=p.width,H=p.height,unit=Math.min(W,H),cs=E.colours(p,t,s),a=E.signals(p,t,s),beat=a.beat*s.reaction,bass=a.bass*s.reaction,high=a.treble*s.reaction,clock=E.travel(p,t,s),alpha=g.globalAlpha??1;
g.save();if(!p.transparent){g.fillStyle='#050712';g.fillRect(0,0,W,H);}g.translate(W*(.5+Math.sin(clock*.09)*s.drift*.12),H*(.5+Math.cos(clock*.07)*s.drift*.1));g.lineCap='round';g.lineJoin='round';g.shadowBlur=s.glow*unit*.014;g.shadowColor=cs[0];const strong=p.presence>0,line=(pts,c,width,opacity)=>{g.globalAlpha=alpha*(strong?Math.min(1,opacity*1.35):opacity);g.strokeStyle=c;g.lineWidth=strong?Math.max(width,width*unit/540*1.15):width;g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.stroke();};
if(s.engine==='sculpture'){
 const yaw=clock*m.rotation*.18,pitch=m.tilt*.9,project=(x,y,z)=>{const X=x*Math.cos(yaw)+z*Math.sin(yaw),Z=z*Math.cos(yaw)-x*Math.sin(yaw),Y=y*Math.cos(pitch)-Z*Math.sin(pitch),depth=y*Math.sin(pitch)+Z*Math.cos(pitch),k=unit*.43*m.spread/(2.8+depth*.4);return[X*k,Y*k,depth];},curves=[],ribs=Math.round(12+s.density*40),steps=144;
 for(let ribbon=0;ribbon<ribs;ribbon++){const v=ribbon/ribs*TAU,pts=[],world=[];for(let i=0;i<=steps;i++){const u=i/steps*TAU,breath=1+bass*.12+Math.sin(u*m.lobes-clock*.7)*beat*.08;let x,y,z;
 if(s.look===0){const r=2.2+Math.cos(v+(m.surface==='ribbons'?Math.sin(u)*m.twist:u*m.twist))*.65*breath*(m.surface==='ribbons'?m.width:1);x=Math.cos(u)*r;y=Math.sin(u)*r;z=Math.sin(v+(m.surface==='ribbons'?Math.sin(u)*m.twist:u*m.twist))*.8*(m.surface==='ribbons'?m.width:1)+Math.sin(u*m.lobes-clock*.3)*s.distortion*.25;}
 else if(s.look===1){const q=u*2,r=(1.6+.65*Math.cos(u*3))*(1+s.distortion*.12*Math.sin(u*m.lobes+clock*.1)),twist=v+Math.sin(u*3)*m.twist,cross=Math.cos(twist)*.35*m.width*breath;x=Math.cos(q)*(r+cross);y=Math.sin(q)*(r+cross);z=Math.sin(u*3)*1.2+Math.sin(twist)*.14*m.width*breath;}
 else if(s.look===3){const r=1.5+.45*Math.sin(u*3+v+clock*.15);x=Math.cos(u)*r;y=Math.sin(v+u*2)*.9;z=Math.sin(u)*r;}else if(s.look===4){const r=1.2+.35*Math.cos(v);x=Math.cos(u*3+v)*r;y=Math.sin(u)*1.8;z=Math.sin(u*3+v)*r;}else if(s.look===5){const r=(.45+u/TAU*1.7)*(1+.18*Math.cos(v));x=Math.cos(u*2)*r;y=Math.sin(u*2)*r;z=Math.sin(v)*.5+Math.cos(u)*.65;}else{const r=(1.4+.65*Math.cos(u*m.lobes+v*m.twist+clock*.2))*breath;x=Math.cos(u)*r;y=Math.sin(u)*r;z=Math.cos(v)*1.2+Math.sin(u*m.lobes+v)*.4;}
 world.push([x,y,z]);pts.push(project(x,y,z));}curves.push({pts,world,depth:pts.reduce((n,v)=>n+v[2],0)/pts.length,index:ribbon});}
 if(m.surface==='ribbons'&&root.PulseScenerySurface){
  const queue=[],dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);},rotate=n=>{const x=n[0]*Math.cos(yaw)+n[2]*Math.sin(yaw),z=n[2]*Math.cos(yaw)-n[0]*Math.sin(yaw);return[x,n[1]*Math.cos(pitch)-z*Math.sin(pitch),n[1]*Math.sin(pitch)+z*Math.cos(pitch)];},light=unit([-.6,-.8,-1]),half=unit([-.6,-.8,-2]),centerX=W*(.5+Math.sin(clock*.09)*s.drift*.12),centerY=H*(.5+Math.cos(clock*.07)*s.drift*.1),point=v=>{const q=project(...v);return[q[0]+centerX,q[1]+centerY,2.8+q[2]*.4];};
  const normal=(r,u)=>{const a=curves[(r+ribs-1)%ribs].world[u],b=curves[(r+1)%ribs].world[u],c=curves[r].world[(u+steps-1)%steps],d=curves[r].world[(u+1)%steps];let n=unit(rotate(cross(sub(b,a),sub(d,c))));if(n[2]>0)n=n.map(v=>-v);return{shade:.18+Math.max(0,dot(n,light))*.85,spec:Math.pow(Math.max(0,dot(n,half)),48)*.55};};
  for(let r=0;r<ribs;r++){const next=(r+1)%ribs,role=Math.min(2,Math.floor(r/(ribs/3)));for(let u=0;u<steps;u++){const v=[curves[r].world[u],curves[next].world[u],curves[next].world[u+1],curves[r].world[u+1]],q=v.map(point),shade=normal(r,u);queue.push({type:'face',q,d:q.reduce((s,p)=>s+p[2],0)/4,role,shade:shade.shade,spec:shade.spec,alpha:1,cornerShades:[shade,normal(next,u),normal(next,u+1),normal(r,u+1)]});}}
  const tint=(role,shade=1,fog=0,spec=0)=>'rgb('+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(cs[role].slice(i,i+2),16)*shade+spec*180))).join(',')+')';
  g.shadowBlur=0;if(root.PulseScenerySurface.render(g,W,H,queue,tint,centerX,centerY)){g.restore();return;}
 }
 curves.sort((a,b)=>b.depth-a.depth);for(const c of curves){const fade=.62-c.depth*.08;const colour=cs[Math.min(2,Math.floor(c.index/(ribs/3)))],weight=m.width*unit/540;line(c.pts,colour,weight*(m.surface==='ribbons'?2+bass*2:.55+high*.8),Math.max(.12,Math.min(.8,fade))*(m.surface==='beads'?.3:1));if(m.surface==='beads'){g.fillStyle=colour;g.globalAlpha=alpha*.8;for(let k=c.index%6;k<c.pts.length;k+=8){g.beginPath();g.arc?.(c.pts[k][0],c.pts[k][1],weight*(.9+beat*.7),0,TAU);g.fill?.();}}if(c.index%9===0)line(c.pts,cs[2],m.width*.5,.5+beat*.3);}
}else{
 if(strong){
 // Three printed screens laid over one another, coarse enough for the bands between them to show.
 g.shadowBlur=0;g.rotate(m.tilt*.2);const span=Math.hypot(W,H)*.62,layers=2,gap=unit*(.030-.012*s.density)*Math.max(.5,m.spread);g.lineCap='butt';
 for(let layer=0;layer<layers;layer++){g.save();const turn=clock*m.rotation*.05*(layer?1:-1);g.rotate(s.look===0?layer*Math.PI/2+turn:s.look===1?layer*(.09+.05*Math.sin(clock*.11)):s.look===2?Math.PI/2+layer*.045+turn*.3:s.look===5?layer*1.05+turn:0);const shift=layer*(unit*.05*Math.sin(clock*.13)+unit*.03);
  const rows=Math.ceil((s.look===3||s.look===4?1.05:1)*span/gap);for(let row=s.look===3||s.look===4?1:-rows;row<=rows;row++){const pts=[],y=row*gap,ny=y/unit;
   if(s.look===3||s.look===4){const lobes=s.look===3?m.lobes:0;for(let k=0;k<=150;k++){const a=k/150*TAU,r=y*(1+(s.look===3?.09*m.twist*Math.sin(a*lobes+clock*.25*(layer?-1:1)):0))+(s.look===4?Math.sin(ny*9-clock*.6)*unit*.022*(1+m.twist)+Math.sin(a*3+ny*6+clock*.3*(layer?-1:1))*unit*.02:0);pts.push([Math.cos(a)*r+shift,Math.sin(a)*r+shift*.6]);}}
   else for(let k=0;k<=80;k++){const x=(k/80-.5)*2*span,n=x/unit;let Y=y;
    if(s.look===0)Y+=Math.sin(n*(3+m.lobes*.5)+clock*.4+ny*2.4)*unit*(.02+.03*m.twist)*(1+bass);
    else if(s.look===1){const r=Math.hypot(n,ny);Y+=Math.sin(r*(4+m.lobes*.6)-clock*.5)*unit*.035*(1+m.twist)*(layer?1:-1);}
    else if(s.look===2)Y+=Math.sin(n*2.6+clock*.45+Math.sin(ny*3)*1.4+layer*.5)*unit*(.05+.04*m.twist);
    else Y+=Math.abs(((n*1.4+ny*.5+clock*.06+100)%1)-.5)*unit*.16*(layer?1:-1);
    pts.push([x,Y+shift*.4]);}
   const lit=.5+.5*Math.sin(ny*5-clock*.7+layer*2);const thick=gap*(.34+.16*lit+high*.12)*Math.min(1.5,m.width);g.globalAlpha=alpha*Math.min(1,layer?.9:.42+.4*lit+beat*.18);g.strokeStyle=layer?cs[lit>.86?2:1]:cs[0];g.lineWidth=thick;g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.stroke();}
  g.restore();}
 g.restore();return;}
 g.rotate(m.tilt*.2);const reach=Math.max(.7,.74/m.spread),rows=Math.round(((s.look===1?36:18)+s.density*(s.look===1?46:36))*reach/.7),steps=100,span=Math.max(W,H)*.8;
 for(let layer=0;layer<(s.look===1?2:3);layer++){g.save();g.rotate((s.look===1?layer*(.05+Math.sin(clock*.08)*.035):s.look===2?layer*.015:layer*Math.PI/2.1)+m.rotation*clock*.07);for(let row=-rows;row<=rows;row++){const pts=[],offset=row/rows*span*reach;for(let k=0;k<=steps;k++){const x=(k/steps-.5)*span*2,n=x/unit,y=offset/unit;let X=x,Y=offset;
 if(s.look===0){const wave=Math.sin(n*(6+m.lobes)+clock*.25+layer)*Math.cos(y*4-clock*.17);Y+=wave*unit*(.025+m.twist*.035+bass*.035);X+=Math.sin(y*8+clock*.12)*unit*s.distortion*.035;}
 else if(s.look===1){const r=Math.hypot(n,y),angle=Math.atan2(y,n)+m.twist*Math.sin(r*(2+m.lobes)-clock*.15)*.3;X=Math.cos(angle)*r*unit;Y=Math.sin(angle)*r*unit+Math.sin(n*7+clock*.15+layer)*unit*.02;}
 else if(s.look===3){const a=Math.atan2(y,n),r=Math.hypot(n,y);X+=Math.sin(a*m.lobes-clock*.4)*r*unit*.06*m.twist;Y+=Math.cos(r*12-clock*.3+layer)*unit*(.04+bass*.02);}
 else if(s.look===4){const r=Math.hypot(n,y);Y+=Math.sin(r*(8+m.lobes)+clock*.4)*unit*(.08+m.twist*.05+beat*.04);X+=Math.sin(y*5+clock*.1)*unit*.04;}
 else if(s.look===5){Y+=Math.sin(n*3+layer+clock*.2)*unit*.22*Math.cos(y*2);X+=Math.sin(y*6-clock*.2)*unit*.08*m.twist;}
 else{const bend=Math.sin(n*m.lobes+clock*.2+layer)*Math.exp(-Math.abs(y)*.5);Y+=bend*unit*(.1+m.twist*.08+s.distortion*.05+beat*.025);X+=Math.cos(y*6-clock*.1)*unit*.02;}
 pts.push([X*m.spread,Y*m.spread]);}line(pts,cs[layer],m.width*(s.look===2?.8:.85),s.look===2?.28+high*.12:.38+beat*.08);}g.restore();}
}g.restore();}
const api={normalise,render};if(typeof module!=='undefined')module.exports=api;else root.PulseForms=api;
})(typeof globalThis!=='undefined'?globalThis:this);
