const root=document.querySelector('.reader');
document.documentElement.classList.add('reading-ready');
 const progress=document.querySelector('.progress');

 function measure(){

   const distance=document.documentElement.scrollHeight-innerHeight;
   progress.style.transform='scaleX('+Math.max(0,Math.min(1,distance>0?scrollY/distance:1))+')';
 }
 addEventListener('scroll',measure,{passive:true});
 new ResizeObserver(measure).observe(root);
 for(const dialog of root.querySelectorAll('ui-dialog')){
   const original=dialog.querySelector('.shot img'),big=dialog.querySelector('.zoom img');
   dialog.addEventListener('openchange',e=>{
     if(e.detail.value){big.src=original.src;big.alt=original.alt}
   });
 }

measure();
if(root.querySelector('.spec-text') && typeof YuControls!=='undefined'){
  const {initType}=await import('./specimen.js');
  initType(root);
  document.documentElement.classList.add('type-ready');
}
