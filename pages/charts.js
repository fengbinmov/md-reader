let chartId=0,cleanups=[],initialized=false;
function clearCharts(){for(const fn of cleanups)fn();cleanups=[]}
// Only rewrite explicit decision nodes, not quoted text, labels or style directives.
function compactFlow(src){
 return src.replace(/%%[^\n]*|"[^"\n]*"|\[[^\]\n]*\]|\|[^|\n]*\||([\p{L}\p{N}_-]+)(\s*)\{(?!\{)((?:"[^"\n]*"|[^{}"\n])+)\}/gu,
  (raw,id,gap,label)=>id?`${id}${gap}{{${label}}}`:raw);
}
async function layout(src,pre){
 let {svg}=await mermaid.render('mdChart'+(++chartId),src);
 if(/^\s*(flowchart|graph)\s+/im.test(src)){
  const dark=document.documentElement.dataset.appearance==='dark';
  const [fill,border,ink,branch,accent,line,bg]=dark?
   ['#213139','#537783','#edf7fa','#163f39','#53c7b2','#91acb9','#181818']:
   ['#edf4f8','#9ebac9','#17374a','#daf6ee','#299b85','#607f92','#fafafa'];
  const css=`.node:is(.default) :is(rect,path,polygon,circle,ellipse){fill:${fill}!important;stroke:${border}!important;stroke-width:1.2px!important}
  .node.default rect{rx:8px;ry:8px}
  .node.default polygon{fill:${branch}!important;stroke:${accent}!important;stroke-linejoin:round}
  .node.default text,.node.default tspan,.edgeLabel text,.edgeLabel tspan{fill:${ink}!important;font-family:system-ui,sans-serif!important;font-weight:500}
  .edgePaths .flowchart-link{stroke:${line}!important;stroke-linecap:round;stroke-linejoin:round}
  .edgePaths .edge-thickness-normal{stroke-width:1.55px!important}
  marker[id*="point"] path{stroke:none!important;fill:${line}!important}
  .edgeLabel rect{fill:${bg}!important;opacity:1!important;rx:4px}
  .cluster rect{rx:10px;fill:${fill}!important;fill-opacity:.36;stroke:${border}!important}`;
  svg=svg.replace('</svg>',`<style>${css}</style></svg>`);
 }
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
  const pre=code.parentNode;
  try{
   if(!initialized){
    const dark=document.documentElement.dataset.appearance==='dark';
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',suppressErrorRendering:true,theme:dark?'dark':'default',htmlLabels:false,fontFamily:'system-ui, sans-serif',flowchart:{htmlLabels:false,nodeSpacing:16,rankSpacing:24,padding:7,diagramPadding:4,curve:'basis'},themeVariables:{primaryColor:dark?'#174740':'#dbf7ef',primaryBorderColor:dark?'#53cdb7':'#168473',primaryTextColor:dark?'#ecfffa':'#163930',lineColor:dark?'#aad5cc':'#47746c'}});
    initialized=true;
   }
   const raw=code.textContent,header=/^(\s*(?:flowchart|graph)\s+)(LR|RL|TB|TD|BT)\b/im;
   const match=raw.match(header),src=match?compactFlow(raw):raw;
   let first;
   try{first=await layout(src,pre)}catch(err){if(src===raw||!pre.isConnected)throw err;first=await layout(raw,pre)}
   const variants=[first];
   if(match&&pre.isConnected){
    const alt=src.replace(header,(_,prefix,dir)=>prefix+(/LR|RL/i.test(dir)?'TB':'LR'));
    try{variants.push(await layout(alt,pre))}catch{/* Keep the original orientation. */}
   }
   if(pre.isConnected)mountChart(pre,variants,t);
  }catch{
   const details=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent=t('Mermaid 渲染失败 · 查看源码','Mermaid render failed · Show source');pre.replaceWith(details);details.append(summary,pre);
  }
 }
}
function mountChart(pre,variants,t){
 let {image,box}=variants[0];
 const frame=document.createElement('figure'),dialog=document.createElement('dialog');
 frame.className=dialog.className='diagram';
 frame.innerHTML='<div class="tools"><b>Mermaid</b></div><div class="viewport" tabindex="0"><div class="sheet"></div></div>';
 const [tools,view]=frame.children;view.firstChild.append(image);pre.replaceWith(frame);document.body.append(dialog);
 let mode='auto',scale=1,drag;
 function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;tools.append(b);return b}
 const fit=button(t('全图','Fit'),()=>size('fit')),wide=button(t('适宽','Width'),()=>size('width'));
 button('−',()=>size('manual',scale/1.25));const percent=button('100%',()=>size('auto'));percent.title=t('恢复自动大小','Reset to auto');button('+',()=>size('manual',scale*1.25));
 const expand=button(t('放大','Expand'),()=>{
  if(dialog.open)return dialog.close();
  frame.style.height=frame.offsetHeight+'px';dialog.append(tools,view);dialog.showModal();expand.textContent=t('关闭','Close');size('fit');
 });
 dialog.onclose=()=>{frame.append(tools,view);frame.style.height='';expand.textContent=t('放大','Expand');size('auto')};
 function size(next,value=scale){
  const w=view.clientWidth-25,h=(dialog.open?view.clientHeight:innerHeight*.7)-25;
  if(variants.length>1&&(next==='fit'||next==='auto')){
   // Prefer readable labels, then less vertical scrolling at equal type size.
   const score=({box:b})=>Math.min(w/b.width,h/b.height,next==='auto'?1.35:3);
   const [a,b]=variants;
   const best=score(b)>score(a)*1.03||(score(a)===score(b)&&b.box.height<a.box.height)?b:a;
   if(image!==best.image){image=best.image;box=best.box;view.firstChild.replaceChildren(image)}
  }
  const width=w/box.width,height=h/box.height;
  const x=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth,y=(view.scrollTop+view.clientHeight/2)/view.scrollHeight;
  mode=next;
  scale=mode==='auto'?Math.max(.71,Math.min(width,height,1.35)):mode==='fit'?Math.min(width,height,3):mode==='width'?width:Math.max(.05,Math.min(8,value));
  scale=Math.max(.001,scale);image.style.width=box.width*scale+'px';image.style.height=box.height*scale+'px';
  percent.textContent=Math.round(scale*100)+'%';fit.classList.toggle('active',mode==='fit');wide.classList.toggle('active',mode==='width');
  view.scrollLeft=mode==='manual'?x*view.scrollWidth-view.clientWidth/2:0;view.scrollTop=mode==='manual'?y*view.scrollHeight-view.clientHeight/2:0;
 }
 view.onpointerdown=e=>{if(e.pointerType!=='mouse'||e.button)return;drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop];view.setPointerCapture(e.pointerId)};
 view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};view.onlostpointercapture=()=>drag=null;
 let last='';
 const resize=()=>{const dim=view.clientWidth+':'+innerHeight;if(last!==dim&&mode!=='manual')size(mode);last=dim};
 const observer=new ResizeObserver(resize);observer.observe(frame);observer.observe(dialog);window.addEventListener('resize',resize);resize();
 cleanups.push(()=>{observer.disconnect();window.removeEventListener('resize',resize);dialog.remove()});
}
