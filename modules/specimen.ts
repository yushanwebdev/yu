function yuDial({value=65,scale=true,disabled=false,label='Level',onChange=()=>{}}={}) {
 const state={value,scale,disabled};
  let ticks='';
  for(let k=0;k<=50;k++){
   const angle=k*4.8-120;
   ticks+='<path d="M100 3v'+(k%5?5:10)+'" transform="rotate('+angle+' 100 100)" stroke-width="'+(k%5?.58:1.3)+'"/>';
  }
  const content='<div class="knob"><div tabindex="'+(state.disabled?-1:0)+'" class="dial" role="slider" aria-label="Level" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-disabled="'+state.disabled+'"><svg viewBox="0 0 200 200" stroke="currentColor">'+(state.scale?ticks:'')+'</svg><span class="rim"><span class="face"><span class="pointer"></span></span></span></div><output></output></div>';
 const template=document.createElement('template');
 template.innerHTML=content;
 const knob=template.content.firstElementChild;
 const el=selector=>knob.querySelector(selector);
 el('.dial').setAttribute('aria-label',label);
 const dial=el('.dial');
 function set(v){
  state.value=Math.max(0,Math.min(100,Math.round(v)));
  dial.setAttribute('aria-valuenow',state.value);dial.setAttribute('aria-valuetext',state.value+'%');
  dial.style.setProperty('--axis',state.value/100);el('output').textContent=state.value+'%';
 }
 set(state.value);
 if(state.disabled)return knob;
 dial.onpointerdown=e=>{
  if(e.button!==0 || !e.isPrimary || knob.endDrag)return;
  const start=state.value, origin=e.clientY;
  dial.focus({preventScroll:true});
  dial.classList.add('drag');
  knob.endDrag=YuControls.bindDrag(dial,e,{
   cancelOnEscape:true,
   onMove:({y})=>{set(start+(origin-y)/1.5);onChange(state.value)},
   onEnd:(_,cancelled)=>{
    delete knob.endDrag;
    dial.classList.remove('drag');
    if(cancelled){set(start);onChange(state.value)}
   }
  });
 };
 dial.onkeydown=e=>{
  const d={ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,PageUp:10,PageDown:-10,Home:-100,End:100}[e.key];
  if(d!==undefined){e.preventDefault();set(state.value+d);onChange(state.value)}
 };
 return knob;
}

export function initType(root){
 const specimen=root.querySelector('.spec-text'),controls=[...root.querySelectorAll('input[type=range]')];
 const mount=root.querySelector('.yu-adjust');
 let mono=25;
 function showType(){
   const axes=controls.map(input=>{
     input.nextElementSibling.value=input.value;
     return '"'+input.dataset.tag+'" '+input.value;
   });
   axes.push('"MONO" '+mono/100);
   specimen.style.fontVariationSettings=axes.join(',');
 }
 function makeDial(){
   const knob=yuDial({value:mono,label:'Monospace amount',onChange:value=>{mono=value;showType()}});
   mount.replaceChildren(knob);
   showType();
 }
 controls.forEach(input=>input.addEventListener('input',showType));
 root.querySelector('.reset').addEventListener('click',()=>{
   mono=25;
   specimen.value=specimen.defaultValue;
   controls.forEach(i=>i.value=i.defaultValue);
   makeDial();
 });
 makeDial();
}
