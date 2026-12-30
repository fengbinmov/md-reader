let chartId=0,cleanups=[],initialized=false;
function clearCharts(){for(const fn of cleanups)fn();cleanups=[]}
// Only rewrite explicit decision nodes, not quoted text, labels or style directives.
function compactFlow(src){
 return src.replace(/%%[^\n]*|"[^"\n]*"|\[[^\]\n]*\]|\|[^|\n]*\||([\p{L}\p{N}_-]+)(\s*)\{(?!\{)((?:"[^"\n]*"|[^{}"\n])+)\}/gu,
  (raw,id,gap,label)=>id?`${id}${gap}{{${label}}}`:raw);
}
async function layout(src,pre){
 let {svg}=await mermaid.render('mdChart'+(++chartId),src);
 svg=svg.replace('</svg>',`<style>${diagramTheme.css}</style></svg>`);
 if(!pre.isConnected)throw Error('Detached');
 const box=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement.viewBox?.baseVal;
 if(!box?.width||!box.height)throw Error('SVG');
 const image=new Image();image.alt='Mermaid';
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 cleanups.push(()=>URL.revokeObjectURL(url));image.src=url;await image.decode();
 return {image,box};
}
async function drawCharts(doc,t){
 for(const code of doc.querySelectorAll('pre > code')){
  if(!/^language-mermaid$/i.test(code.className)||!code.isConnected)continue;
  const pre=code.parentNode,title=diagramTheme.title(code.textContent,t);
  try{
   if(!initialized){
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',suppressErrorRendering:true,theme:'base',htmlLabels:false,fontFamily:'system-ui, sans-serif',flowchart:{htmlLabels:false,nodeSpacing:16,rankSpacing:24,padding:7,diagramPadding:4,curve:'basis'},themeVariables:diagramTheme.vars});
    initialized=true;
   }
   const raw=code.textContent,header=/^(\s*(?:flowchart|graph)\s+)(LR|RL|TB|TD|BT)\b/im;
   try{
    const routed=await RoutedDiagram(raw);
    if(routed&&pre.isConnected){mountChart(pre,routed,t,title);continue}
   }catch{/* Other syntax or layout failure: use the native Mermaid renderer. */}
   const match=raw.match(header),src=match?compactFlow(raw):raw;
   let first;
   try{first=await layout(src,pre)}catch(err){if(src===raw||!pre.isConnected)throw err;first=await layout(raw,pre)}
   const variants=[first];
   const state=/^\s*stateDiagram-v2\s*$/m;
   if((match||state.test(src))&&pre.isConnected){
    const direction=/^(direction\s+)(LR|RL|TB|TD|BT)\b/im;
    const flip=(_,prefix,dir)=>prefix+(/LR|RL/i.test(dir)?'TB':'LR');
    const alt=match?src.replace(header,flip):direction.test(src)?src.replace(direction,flip):src.replace(state,'$&\ndirection LR');
    try{variants.push(await layout(alt,pre))}catch{/* Keep the original orientation. */}
   }
   if(pre.isConnected)mountChart(pre,variants,t,title);
  }catch{
   const details=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent=title.label+t(' 渲染失败 · 查看源码',' render failed · Show source');pre.replaceWith(details);details.append(summary,pre);
  }
 }
}
// Compare the actual size of the smallest labels at full fit, not canvas area.
function chooseLayout(variants,w,h){
 return variants.map(v=>{
  const fit=Math.min(w/v.box.width,h/v.box.height);
  const font=v.image.classList.contains('routed')?14:16;
  return {...v,fit,font,readable:fit*font};
 }).sort((a,b)=>b.readable-a.readable||a.box.height-b.box.height)[0];
}
function mountChart(pre,variants,t,title){
 let {image,box}=variants[0];
 const frame=document.createElement('figure'),dialog=document.createElement('dialog');
 frame.className=dialog.className='diagram';
 frame.innerHTML='<div class="tools"><b>Mermaid</b></div><div class="viewport" tabindex="0"><div class="sheet"></div></div>';
 const [tools,view]=frame.children;
 tools.firstChild.textContent=title.label;tools.firstChild.title=title.type;
 dialog.setAttribute('aria-label',title.label);frame.setAttribute('aria-label',title.label);
 for(const v of variants)v.image.setAttribute('aria-label',title.label);
 view.firstChild.append(image);pre.replaceWith(frame);document.body.append(dialog);
 let mode='fit',scale=1,drag;
 function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;tools.append(b);return b}
 const fit=button(t('全图','Fit'),()=>size('fit')),wide=button(t('适宽','Width'),()=>size('width'));
 button('−',()=>size('manual',scale/1.25));const percent=button('100%',()=>size('fit'));percent.title=t('恢复全图','Fit diagram');button('+',()=>size('manual',scale*1.25));
 const expand=button(t('放大','Expand'),()=>{
  if(dialog.open)return dialog.close();
  frame.style.height=frame.offsetHeight+'px';dialog.append(tools,view);dialog.showModal();expand.textContent=t('关闭','Close');size('fit');
 });
 dialog.onclose=()=>{frame.append(tools,view);frame.style.height='';expand.textContent=t('放大','Expand');size('fit')};
 function size(next,value=scale){
  const available=dialog.open?dialog.clientHeight-tools.offsetHeight:Math.max(120,innerHeight-tools.offsetHeight-20);
  view.style.maxHeight=available+'px';
  const w=Math.max(1,view.offsetWidth-25),h=Math.max(1,available-25);
  const best=chooseLayout(variants,w,h);
  if(next==='fit'&&image!==best.image){
   image=best.image;box=best.box;view.firstChild.replaceChildren(image);
  }
  const width=w/box.width;
  const x=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth,y=(view.scrollTop+view.clientHeight/2)/view.scrollHeight;
  mode=next;
  // Fit may shrink a diagram, never magnify it. Explicit zoom is independent.
  scale=mode==='fit'?Math.min(best.fit,1):mode==='width'?width:Math.max(.05,Math.min(8,value));
  scale=Math.max(.001,scale);image.style.width=box.width*scale+'px';image.style.height=box.height*scale+'px';
  percent.textContent=Math.round(scale*100)+'%';fit.classList.toggle('active',mode==='fit');wide.classList.toggle('active',mode==='width');
  view.scrollLeft=mode==='manual'?x*view.scrollWidth-view.clientWidth/2:0;view.scrollTop=mode==='manual'?y*view.scrollHeight-view.clientHeight/2:0;
 }
 view.onpointerdown=e=>{if(e.pointerType!=='mouse'||e.button)return;drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop];view.setPointerCapture(e.pointerId)};
 view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};view.onlostpointercapture=()=>drag=null;
 let last='';
 const resize=()=>{const dim=[view.offsetWidth,innerHeight,tools.offsetHeight,dialog.open].join(':');if(last!==dim&&mode!=='manual')size(mode);last=dim};
 const observer=new ResizeObserver(resize);observer.observe(frame);observer.observe(dialog);observer.observe(tools);window.addEventListener('resize',resize);resize();
 cleanups.push(()=>{observer.disconnect();window.removeEventListener('resize',resize);dialog.remove()});
}
