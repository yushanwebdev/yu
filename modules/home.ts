import { required } from "./dom.js";
 const clock = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Colombo',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
 const time=required<HTMLTimeElement>('.place time'),hourHand=required<SVGElement>('#hour'),minuteHand=required<SVGElement>('#minute'),secondHand=required<SVGElement>('#second');
 let clockTimer: number | undefined;
 function tick(){
   clearTimeout(clockTimer);
   if(document.hidden)return;
   const now=new Date(),local=clock.format(now);
   const [hour,minute]=local.split(':').map(Number);
   const seconds=now.getSeconds(),minutes=minute+seconds/60;
   if(time.dateTime!==local){
     time.dateTime=local;
     time.textContent=(hour%12||12)+':'+String(minute).padStart(2,'0')+(hour<12?' am':' pm');
   }
   hourHand.setAttribute('transform','rotate('+(hour%12*30+minutes*.5)+' 12 12)');
   minuteHand.setAttribute('transform','rotate('+(minutes*6)+' 12 12)');
   secondHand.setAttribute('transform','rotate('+(seconds*6)+' 12 12)');
   clockTimer=setTimeout(tick,1000-now.getMilliseconds());
 }
 document.addEventListener('visibilitychange',tick);
 tick();
 document.documentElement.classList.add('clock-ready');
 const navigation=required('ui-collapsible'),menu=required('#menu');
 const narrow=matchMedia('(max-width:740px)');
 const collapse=()=>{navigation.open=!narrow.matches};
 customElements.whenDefined('ui-collapsible').then(collapse);
 narrow.addEventListener('change',()=>{collapse();markCurrent(location.hash)});
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&narrow.matches&&navigation.open){collapse();menu.focus()}
 });
 for(const name of ['pointerdown','focusin']){
   document.addEventListener(name,e=>{
     if(narrow.matches && navigation.open && e.target instanceof Element && !e.target.closest('header'))collapse();
   });
 }
 function markCurrent(target: string){
   for(const link of document.querySelectorAll<HTMLAnchorElement>('nav a')){
     if(link.hash===target)link.setAttribute('aria-current','location');
     else link.removeAttribute('aria-current');
   }
 }
 // Sample the reading position when opening, without running work on every scroll.
 navigation.addEventListener('openchange', e=>{
   if(!e.detail.value || !narrow.matches)return;
   const top=Math.max(155,innerHeight*.3);
   const atEnd=scrollY+innerHeight>=document.documentElement.scrollHeight-1;
   if(atEnd || required('#about').getBoundingClientRect().top<=top)markCurrent('#about');
   else if(required('#writing').getBoundingClientRect().top<=top)markCurrent('#writing');
   else markCurrent('');
 });
 function navigate(){
   const target=location.hash;
   markCurrent(target);
   if(target==='#about'||target==='#writing'){
     required(target+' h2').focus({preventScroll:true});
   }
   // Keep bookmarks from the portable Signal concept working.
   for(const link of document.querySelectorAll<HTMLAnchorElement>('#writing a.piece:not([target])')){
     if(target==='#'+link.getAttribute('href')?.slice(0,-1))location.replace(link.href);
   }
 }
 required('header').addEventListener('click', e=>{if(e.target instanceof Element && e.target.closest('a'))collapse()});
 addEventListener('hashchange',navigate);
 navigate();
