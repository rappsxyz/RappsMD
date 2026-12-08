(() => {
 const $=s=>document.querySelector(s);
 const display=$('#calcDisplay'), result=$('#calcResult');
 function calculate(){
  const raw=display.value.trim();
  if(!raw){result.textContent='Masukkan ekspresi terlebih dahulu.';return;}
  if(!/^[0-9+\-*/().%\s]+$/.test(raw)){result.textContent='Ekspresi tidak valid.';return;}
  try{
   const value=Function('"use strict";return ('+raw+')')();
   if(typeof value!=='number'||!Number.isFinite(value)) throw new Error('invalid');
   result.textContent='= '+Number(value.toPrecision(12)).toLocaleString('id-ID');
  }catch{result.textContent='Tidak dapat menghitung ekspresi tersebut.';}
 }
 $('#calculateBtn')?.addEventListener('click',calculate);
 display?.addEventListener('keydown',e=>{if(e.key==='Enter')calculate();});
 $('#clearCalc')?.addEventListener('click',()=>{display.value='';result.textContent='Hasil akan tampil di sini';display.focus();});
 const input=$('#textInput');
 function updateStats(){const value=input.value;$('#charCount').textContent=value.length;$('#wordCount').textContent=(value.trim().match(/\S+/g)||[]).length;$('#lineCount').textContent=value?value.split(/\r\n|\r|\n/).length:0;}
 input?.addEventListener('input',updateStats);
 document.querySelectorAll('[data-case]').forEach(btn=>btn.addEventListener('click',()=>{
  const type=btn.dataset.case;let v=input.value;
  if(type==='upper')v=v.toLocaleUpperCase('id-ID');
  if(type==='lower')v=v.toLocaleLowerCase('id-ID');
  if(type==='title')v=v.toLocaleLowerCase('id-ID').replace(/(^|\s)\S/g,s=>s.toLocaleUpperCase('id-ID'));
  input.value=v;updateStats();input.focus();
 }));
 $('#copyText')?.addEventListener('click',async()=>{
  const feedback=$('#textFeedback');
  try{await navigator.clipboard.writeText(input.value);feedback.textContent='Text copied.';}
  catch{feedback.textContent='Clipboard tidak tersedia di browser ini.';}
 });
 updateStats();
})();