(() => {
 const key='rapps-dashboard-tasks-v1', $=s=>document.querySelector(s);
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
 const save=data=>localStorage.setItem(key,JSON.stringify(data));
 function render(){
  const tasks=read(),done=tasks.filter(t=>t.done).length;
  $('#totalTasks').textContent=tasks.length;$('#doneTasks').textContent=done;$('#remainingTasks').textContent=tasks.length-done;
  const list=$('#taskList');list.innerHTML='';
  if(!tasks.length){const empty=document.createElement('p');empty.className='empty-state';empty.textContent='Belum ada task. Tambahkan satu hal yang ingin kamu selesaikan.';list.append(empty);}
  tasks.forEach(task=>{
   const row=document.createElement('div');row.className='task-row'+(task.done?' task-done':'');
   const check=document.createElement('input');check.type='checkbox';check.checked=task.done;check.setAttribute('aria-label','Tandai task selesai');check.addEventListener('change',()=>{const data=read(),item=data.find(x=>x.id===task.id);if(item)item.done=check.checked;save(data);render();});
   const title=document.createElement('span');title.textContent=task.title;
   const remove=document.createElement('button');remove.className='icon-btn';remove.type='button';remove.setAttribute('aria-label','Hapus task');remove.innerHTML='<i data-lucide="trash-2"></i>';remove.addEventListener('click',()=>{save(read().filter(x=>x.id!==task.id));render();});
   row.append(check,title,remove);list.append(row);
  });
  window.lucide?.createIcons();
 }
 $('#taskForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#taskInput'),title=input.value.trim();if(!title)return;const data=read();data.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2),title,done:false});save(data);input.value='';render();});
 $('#clearDone').addEventListener('click',()=>{save(read().filter(t=>!t.done));render();});
 render();
})();