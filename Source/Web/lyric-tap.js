// SPDX-License-Identifier: MIT
// Tap along: hear the song, press Space as each line (or word) is sung, and keep the lot as one undoable change.
(()=>{'use strict';
const L=PulseLyrics,open=document.createElement('button');open.id='tapLyrics';open.className='wide primary';open.textContent='Tap along to time lyrics…';$('lyricEditor').prepend(open);
const d=document.createElement('dialog');d.id='lyricTap';d.innerHTML=`<h2>Tap along</h2><div id="tapSetup"><p>Press <b>Space</b> the moment each one starts. Hold it down to mark how long it lasts. <b>Backspace</b> takes the last tap back.</p><label id="tapTextLabel">Your lyrics, one line per phrase<textarea id="tapText" rows="8"></textarea></label><div class="pair"><label>Tap for each<select id="tapUnit"><option value="line">Line</option><option value="word">Word</option></select></label><label>Begin from<select id="tapFrom"><option value="start">The beginning</option><option value="here">The playhead</option></select></label></div><label>My taps land late by <output id="tapLateValue">0 ms</output><input id="tapLate" type="range" min="0" max="250" step="10" value="0"></label></div><div id="tapStage" hidden><p id="tapBefore"></p><p id="tapNow" aria-live="off"></p><p id="tapAfter"></p><div id="tapBar"><i></i></div><p id="tapCount" role="status"></p><button id="tapPad">Tap</button></div><div class="pair"><button id="tapGo" class="primary">Start the music</button><button id="tapCancel">Cancel</button></div>`;document.body.append(d);
let ending=0,units=[],taps=[],held=-1,running=false,source=[];
const line=$('tapNow');
function lines(){return $('tapText').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,2000);}
function begin(){
 const text=lines();if(!text.length){$('tapText').focus();return status('Type or paste the lyrics first.');}const old=project.captions||[];source=text.map((t,i)=>({text:t,old:old.length===text.length?old[i]:null}));
 units=$('tapUnit').value==='word'?source.flatMap((s,i)=>s.text.split(/\s+/).map((t,w)=>({text:t,line:i,word:w}))):source.map((s,i)=>({text:s.text,line:i,word:0}));taps=[];held=-1;running=true;
 $('tapSetup').hidden=true;$('tapStage').hidden=false;$('tapGo').textContent='Finish';if($('tapFrom').value==='start')seek(0);else pause();show();play();$('tapPad').focus();requestAnimationFrame(tick);
}
function show(){const i=taps.length,u=units[i];$('tapBefore').textContent=(u?source[u.line-1]:source.at(-1))?.text||'';line.replaceChildren();if(!u)line.textContent='That was the last one';else if($('tapUnit').value==='word')source[u.line].text.split(/\s+/).forEach((w,n)=>{const s=document.createElement(n===u.word?'b':'span');s.textContent=w;if(n<u.word)s.className='done';line.append(s,' ');});else line.textContent=u.text;const next=u?source[u.line+1]:null;$('tapAfter').textContent=next?.text||'';$('tapCount').textContent=i+' of '+units.length+' tapped';}
function tick(){if(!running)return;$('tapBar').firstChild.style.width=Math.min(100,time/project.duration*100)+'%';if(taps.length&&!playing&&!playPending&&time>=project.duration-.05)return finish();requestAnimationFrame(tick);}
const now=()=>Math.max(0,(project.audioStart||0)+time-+$('tapLate').value/1000);
function press(){if(!running||held>=0||taps.length>=units.length||!playing)return;const at=now(),last=taps.at(-1);if(last&&at<=last.start+.04)return;if(last&&last.end>at)last.end=null;taps.push({start:at,end:null});held=taps.length-1;d.dataset.beat=taps.length%2;show();}
function release(){if(held<0)return;const t=taps[held],at=now();held=-1;if(t&&at-t.start>.32)t.end=at;if(taps.length===units.length)ending=setTimeout(()=>{if(running)finish();},700);}
function undo(){if(held>=0)return;clearTimeout(ending);taps.pop();show();}
function build(){
 const word=$('tapUnit').value==='word',out=[];
 for(let i=0;i<taps.length;i++){const u=units[i],t=taps[i],next=taps[i+1]?.start,end=Math.min(600,t.end??Math.min(next??Infinity,t.start+(word?1.2:6)));const stop=Math.max(t.start+.05,next===undefined?end:Math.min(end,next));
  if(!word)out.push({start:t.start,end:stop,text:u.text,wordTiming:'estimated'});else{const w={text:u.text,start:t.start,end:stop};if(u.word===0)out.push({start:w.start,end:w.end,text:'',words:[w],wordTiming:'timed'});else{const c=out.at(-1);c.words.push(w);c.end=w.end;}}}
 // A line stopped half way still keeps all its words, spaced after the last tap.
 if(word&&out.length){const c=out.at(-1),all=source[units[taps.length-1].line].text.split(/\s+/);for(const t of all.slice(c.words.length)){const s=c.words.at(-1).end;c.words.push({text:t,start:s,end:s+.3});c.end=s+.3;}for(const c of out)c.text=c.words.map(w=>w.text).join(' ');}
 // Lines not reached keep their old place if that still comes later, otherwise they follow on.
 for(let i=out.length,at=out.at(-1)?.end||0;i<source.length;i++){const o=source[i].old,start=o&&o.start>=at?o.start:at,end=Math.min(600,o&&o.start>=at?o.end:start+2);if(end-start<.05)break;out.push(o&&o.start>=at?structuredClone(o):{start,end,text:source[i].text,wordTiming:'estimated'});at=end;}
 return out;
}
function finish(){if(!running)return;release();running=false;pause();if(!taps.length){d.close();return status('Nothing was tapped. Your lyrics are unchanged.');}const n=taps.length;try{const next=L.normalise({captions:build()}).captions;d.close();change(()=>project.captions=next,true);renderCues();waveform();status(n+(n===1?' tap':' taps')+' saved. Play it back, or undo to return to the old timing.');}catch(e){d.close();status(e.message);}}
open.onclick=()=>{pause();clearTimeout(ending);running=false;held=-1;taps=[];$('tapSetup').hidden=false;$('tapStage').hidden=true;$('tapGo').textContent='Start the music';$('tapText').value=(project.captions||[]).map(c=>c.text.replace(/\s*\n\s*/g,' ')).join('\n')||$('plainLyrics')?.value||'';d.showModal();$(($('tapText').value?'tapGo':'tapText')).focus();};
$('tapGo').onclick=()=>running?finish():begin();$('tapCancel').onclick=()=>d.close();d.addEventListener('close',()=>{if(running){running=false;pause();}});$('tapLate').oninput=()=>$('tapLateValue').textContent=$('tapLate').value+' ms';
$('tapPad').onpointerdown=e=>{e.preventDefault();$('tapPad').setPointerCapture(e.pointerId);press();};$('tapPad').onpointerup=$('tapPad').onpointercancel=release;
d.addEventListener('keydown',e=>{if(!running)return;if(e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)press();}else if(e.code==='Backspace'){e.preventDefault();e.stopPropagation();undo();}});d.addEventListener('keyup',e=>{if(running&&e.code==='Space'){e.preventDefault();e.stopPropagation();release();}});
})();
