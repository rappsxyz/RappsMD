(() => {
 const $=s=>document.querySelector(s), key='rapps-calendar-events-v1';
 const today=new Date();let shown=new Date(today.getFullYear(),today.getMonth(),1);let selected=iso(today);
 function iso(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
 function read(){try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {};}}
 function write(data){localStorage.setItem(key,JSON.stringify(data));}
 function render(){
  const year=shown.getFullYear(),month=shown.getMonth();
  $('#monthLabel').textContent=shown.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  const first=new Date(year,month,1).getDay(),count=new Date(year,month+1,0).getDate(),prevCount=new Date(year,month,0).getDate();
  const events=read(),days=$('#calendarDays');days.innerHTML='';
  for(let i=0;i<42;i++){
   let n,date,other=false;
   if(i<first){n=prevCount-first+i+1;date=new Date(year,month-1,n);other=true;}
   else if(i>=first+count){n=i-first-count+1;date=new Date(year,month+1,n);other=true;}
   else{n=i-first+1;date=new Date(year,month,n);}
   const keyDate=iso(date),btn=document.createElement('button');btn.className='day-cell'+(other?' muted-day':'')+(keyDate===iso(today)?' is-today':'')+(keyDate===selected?' selected-day':'')+((events[keyDate]||[]).length?' has-event':'');btn.textContent=n;btn.type='button';btn.setAttribute('aria-label',date.toLocaleDateString('id-ID',{dateStyle:'full'}));btn.addEventListener('click',()=>{selected=keyDate;if(other)shown=new Date(date.getFullYear(),date.getMonth(),1);render();});days.append(btn);
  }
  $('#selectedLabel').textContent=new Date(selected+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const list=$('#eventList');list.innerHTML='';const items=events[selected]||[];
  if(!items.length){const empty=document.createElement('p');empty.className='microcopy';empty.textContent='Belum ada agenda untuk tanggal ini.';list.append(empty);}
  items.forEach((item,index)=>{const row=document.createElement('div');row.className='event-row';const title=document.createElement('span');title.textContent=item;const del=document.createElement('button');del.type='button';del.className='icon-btn event-delete';del.setAttribute('aria-label','Hapus agenda');del.innerHTML='<i data-lucide="trash-2"></i>';del.addEventListener('click',()=>{const data=read();data[selected].splice(index,1);if(!data[selected].length)delete data[selected];write(data);render();window.lucide?.createIcons();});row.append(title,del);list.append(row);});
  window.lucide?.createIcons();
 }
 $('#prevMonth').addEventListener('click',()=>{shown.setMonth(shown.getMonth()-1);render();});
 $('#nextMonth').addEventListener('click',()=>{shown.setMonth(shown.getMonth()+1);render();});
 $('#eventForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#eventTitle'),value=input.value.trim();if(!value)return;const data=read();data[selected]??=[];data[selected].push(value);write(data);input.value='';render();});
 render();
})();