// Moving controls: the wave button, recording by hand, a MIDI knob and Undo, in the built page.
const {chromium}=require(process.env.PULSE_PLAYWRIGHT||process.env.PLAYWRIGHT_PATH||'playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.goto(require('url').pathToFileURL(path.resolve(__dirname,'../../index.html')).href);await p.waitForFunction(()=>window.PulseDrivesUI&&window.PulseShell);await p.waitForTimeout(600);
 await p.evaluate(()=>{selected=project.scenes[0].layers[0].id;sync()});const steps=()=>p.evaluate(()=>history.length),shot=t=>p.evaluate(t=>{const c=document.createElement('canvas');P.render(c,project,t,images);return c.toDataURL()},t);
 const plain=[await shot(.5),await shot(1)];let was=await steps();await p.locator('label:has(#size)').hover();await p.locator('.drive-button[data-target=size]').click();assert.equal(await steps(),was+1);assert.equal(await p.locator('#drivePanel').isVisible(),true);
 assert.notEqual(await shot(1),plain[1]);assert(await p.evaluate(()=>Number.isInteger(project.drives[0].high)));
 // Recording by hand writes one Undo step and ends when stopped.
 await p.locator('#driveSource').selectOption('hand');was=await steps();await p.locator('#driveRecord').click();for(let i=0;i<=10;i++){await p.locator('#driveFader').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},i/10);await p.waitForTimeout(60)}await p.locator('#driveRecord').click();await p.waitForTimeout(200);
 const taken=await p.evaluate(()=>project.drives[0].points);assert(taken.length>1&&taken.at(-1)[1]>.9,JSON.stringify(taken));assert.equal(await steps(),was+1);assert.equal(await p.evaluate(()=>playing),false);
 // A knob with recorded moves only borrows the control; an empty one sets the resting place.
 await p.evaluate(()=>{project.drives=PulseDrives.normalise([{...project.drives[0],points:[],midi:{kind:'knob',channel:0,number:21}}]);PulseDrivesUI.heard({data:[0xb0,21,127]});PulseDrivesUI.heard({data:[0xb0,22,0]})});await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>project.drives[0].rest),1);
 const saved=await p.evaluate(()=>JSON.stringify(P.validate(snapshot()).drives));assert.equal(saved,await p.evaluate(()=>JSON.stringify(project.drives)));
 await p.locator('#driveRemove').click();assert.equal(await p.evaluate(()=>project.drives.length),0);assert.equal(await shot(1),plain[1]);await p.evaluate(()=>undo());await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>project.drives.length),1);
 // Finish controls can move without any layer selected, and the song sections window opens cleanly.
 await p.locator('#tasks button',{hasText:'Music'}).click();await p.locator('#driveBoard select').selectOption('fxglow');assert.equal(await p.evaluate(()=>project.drives.at(-1).target),'fxglow');await p.locator('#driveClose').click();
 await p.evaluate(()=>PulseMusicWorkspace.open());assert.equal(await p.locator('#musicControlDialog').evaluate(e=>e.open),true);await p.evaluate(()=>{document.querySelector('[data-music-tab=routes]').click();document.querySelector('#musicRouteAdd').click();document.querySelector('#musicRouteList button').click()});
 assert.deepEqual(errors,[]);console.log('Moving control checks passed.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
