// SPDX-License-Identifier: MIT
{
const existing=$('previewQuality'),label=existing.closest('label');existing.replaceChildren(...[['economy','Economy · lowest load'],['light','Light · slower PCs'],['balanced','Balanced'],['detailed','Detailed · faster PCs']].map(([value,text])=>new Option(text,value)));label.firstChild.textContent='Playback quality ';label.title='Editing preview only. Light reduces resolution and procedural detail; saved designs and export quality stay unchanged.';let chosen='balanced';try{chosen=localStorage.getItem('pulse-preview-mode')||chosen;}catch{}existing.value=PulsePreview.setMode(chosen);window.PulsePreviewMax=PulsePreview.modes[PulsePreview.mode].edge;
const note=document.createElement('span');note.id='previewBudgetNote';note.className='hint';note.textContent='Preview only · export keeps authored detail';const row=$('previewBudgetRow'),home=row.parentElement;row.append(label,note);const move=()=>{if(PulseLab.dialog.open)(PulseLab.dialog.querySelectorAll('.labTools')[1]||PulseLab.dialog.querySelector('.expGrid>div')).append(row);else home.querySelector('.acts').before(row);};new MutationObserver(move).observe(PulseLab.dialog,{attributes:true,attributeFilter:['open']});
existing.onchange=()=>{PulsePreview.setMode(existing.value);window.PulsePreviewMax=PulsePreview.modes[PulsePreview.mode].edge;try{localStorage.setItem('pulse-preview-mode',PulsePreview.mode);}catch{}PulseExperimental.reset();draw();if(PulseLab.dialog.open)PulseLab.preview();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!exporting)pause();});

}
