const $=s=>document.querySelector(s), doc=$('article'), nav=$('nav'), explorer=$('#explorer'),fileToggle=$('#files'),tree=$('#tree'),search=$('#search'), note=$('#notice');
const t=(cn,en)=>document.documentElement.lang.startsWith('zh')?cn:en;
// Keep both handles on the centered article, independent of scroll and outline width.
const reading=$('#reading'),grips=[...document.querySelectorAll('.grip')],minWidth=340;
let preferred=0,dragWidth=null,widthChanged=false;
function placeGrips(){
 const area=reading.getBoundingClientRect(),page=doc.getBoundingClientRect();

 grips.forEach((el,i)=>{
  el.hidden=area.width<=minWidth;
  el.style.left=(i?Math.min(area.right-14,page.right-7):Math.max(area.left,page.left-7))+'px';
  el.setAttribute('aria-valuemax',Math.round(area.width));
  el.setAttribute('aria-valuenow',Math.round(page.width));
 });
}
function setReadingWidth(width){
 preferred=width;
 reading.style.setProperty('--reading-width',width?`${width}px`:'100%');
 placeGrips();
}
function commitWidth(){widthChanged=true;omg.store.set('readingWidth',preferred)}
omg.store.get('readingWidth').then(w=>{if(!widthChanged&&!dragWidth&&Number.isFinite(w)&&w>=minWidth)setReadingWidth(w)});
const widthObserver=new ResizeObserver(placeGrips);
for(const node of [reading,doc])widthObserver.observe(node);
grips.forEach((el,i)=>{
 const sign=i?1:-1;
 el.tabIndex=0;el.setAttribute('role','separator');el.setAttribute('aria-orientation','vertical');el.setAttribute('aria-valuemin',minWidth);
 el.title=t('拖动调整正文宽度，双击恢复满宽','Drag to resize · Double-click for full width');el.setAttribute('aria-label',el.title);
 function resize(w){setReadingWidth(w>=reading.clientWidth-1?0:Math.max(minWidth,Math.round(w)))}
 el.onpointerdown=e=>{
  if(e.button!==0||dragWidth)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);
  dragWidth={x:e.clientX,start:doc.getBoundingClientRect().width,old:preferred,id:e.pointerId};
  document.body.classList.add('sizing');
 };
 el.onpointermove=e=>{
  if(dragWidth?.id===e.pointerId&&el.hasPointerCapture(e.pointerId))resize(dragWidth.start+2*sign*(e.clientX-dragWidth.x));
 };
 el.onpointercancel=()=>{if(dragWidth)setReadingWidth(dragWidth.old)};
 el.onlostpointercapture=()=>{dragWidth=null;document.body.classList.remove('sizing');commitWidth()};
 el.ondblclick=()=>{setReadingWidth(0);commitWidth()};
 el.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='Home')setReadingWidth(0);
  else if(['ArrowRight','ArrowLeft'].includes(e.key))resize(doc.offsetWidth+sign*(e.key==='ArrowRight'?32:-32));
  else return;
  e.preventDefault();commitWidth();
 };
});
const outline=$('#outline'),compact=matchMedia('(max-width:799px)');
let showSide=false,popup=false,showFiles=true,drawer=false;
let sections=[],currentRow=null,frameId=0;
function trackSection(){
 if(frameId)return;
 frameId=requestAnimationFrame(()=>{
  frameId=0;
  if(nav.hidden||!sections.length)return;
  const atEnd=scrollY>1&&scrollY+innerHeight>=document.documentElement.scrollHeight-2;
  let index=0,hi=sections.length;
  while(index+1<hi){
   const mid=(index+hi)>>1;
   if(sections[mid].heading.getBoundingClientRect().top<=32)index=mid;else hi=mid;
  }
  let entry=sections[atEnd?sections.length-1:index];
  while(entry.parent&&entry.link.closest('ul[hidden]'))entry=entry.parent;
  if(currentRow===entry.row)return;
  currentRow?.classList.remove('current');currentRow?.querySelector('a').removeAttribute('aria-current');
  currentRow=entry.row;currentRow.classList.add('current');entry.link.setAttribute('aria-current','location');
  const list=nav.querySelector('ul');
  const bounds=list.getBoundingClientRect(),r=currentRow.getBoundingClientRect();
  if(r.top<bounds.top||r.bottom>bounds.bottom)list.scrollTop+=r.top-bounds.top-list.clientHeight/3;
 });
}
window.addEventListener('scroll',trackSection,{passive:true});
new ResizeObserver(trackSection).observe(doc);
outline.textContent=t('目录','Outline');
function syncOutline(){
 outline.hidden=!nav.childElementCount;
 nav.hidden=compact.matches?!popup:!showSide;
 explorer.hidden=compact.matches?!drawer:!showFiles;
 $('#openFiles').hidden=!explorer.hidden;
 fileToggle.setAttribute('aria-pressed',String(!explorer.hidden));
 fileToggle.setAttribute('aria-expanded',String(!explorer.hidden));
 trackSection();placeGrips();
 outline.setAttribute('aria-pressed',String(!nav.hidden));
}
function dismiss(){popup=false;drawer=false;syncOutline()}
const opener=$('#openFiles');
opener.title=t('展开文件树','Show files');fileToggle.title=t('收起文件树','Hide files');
for(const button of [opener,fileToggle])button.setAttribute('aria-label',button.title);
opener.onclick=()=>{fileToggle.click();fileToggle.focus()};
fileToggle.onclick=()=>{
 popup=false;
 if(compact.matches)drawer=!drawer;
 else{showFiles=!showFiles;omg.store.set('showFiles',showFiles)}
 syncOutline();
 if(!explorer.hidden)revealFile();else opener.focus();
};
omg.store.get('showFiles').then(value=>{showFiles=value!==false;syncOutline()});
outline.onclick=()=>{
 drawer=false;
 if(compact.matches)popup=!popup;
 else{showSide=!showSide;omg.store.set('showOutline',showSide)}
 syncOutline();
};
document.addEventListener('pointerdown',e=>{if((popup&&!nav.contains(e.target)&&!outline.contains(e.target))||(drawer&&!explorer.contains(e.target)&&!fileToggle.contains(e.target)))dismiss()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(popup||drawer))dismiss()});
compact.addEventListener('change',dismiss);
omg.store.get('showOutline').then(value=>{showSide=value===true;syncOutline()});
const md=window.markdownit({html:false});
md.renderer.rules.image=(tokens,i)=>`<img alt="${md.utils.escapeHtml(tokens[i].content)}" data-path="${md.utils.escapeHtml(tokens[i].attrGet('src')||'')}">`;
md.renderer.rules.link_open=(tokens,i)=>`<a role="link" tabindex="0" data-path="${md.utils.escapeHtml(tokens[i].attrGet('href')||'')}">`;
let files=[],key,path='',source=null,revision=0,urls=[],busy=false;
const sample=t(`# Markdown 预览
展开左侧文件树，搜索项目里的 **.md** 文件。保存修改后，预览会自动更新。

> 这是示例文档。新建文件后，点击「刷新」重新扫描项目。

~~~mermaid
flowchart LR
 A[灯塔] --> B[点灯] --> C[渡船]
~~~

## 关卡笔记
| 地点 | 目标 |
| --- | --- |
| 灯塔 | 点亮信号灯 |
| 码头 | 找到渡船 |

## 示例代码
~~~js
const destination = '灯塔';
~~~`,`# Markdown preview
Open the left sidebar to find a **.md** file. Save your edits to see the updated preview.

> This is a sample. Refresh to find newly created files.

~~~mermaid
flowchart LR
 A[Beacon] --> B[Light] --> C[Ferry]
~~~

## Level notes
| Location | Objective |
| --- | --- |
| Lighthouse | Light the beacon |
| Dock | Find the ferry |

## Example code
~~~js
const destination = 'Lighthouse';
~~~`);
const folders=new Set(),fileButtons=new Map();
const icons={chevron:'M6 3l5 5-5 5',folder:'M1 3h5l2 2h7v9H1Z',file:'M3 1h6l4 4v10H3ZM9 1v5h4M6 9h4M6 12h4'};
function glyph(name){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const size=name==='chevron'?10:15;
 icon.setAttribute('width',size);icon.setAttribute('height',size);icon.setAttribute('viewBox','0 0 16 16');
 icon.innerHTML=`<path d="${icons[name]}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/>`;
 return icon;
}
function revealFile(){
 const row=fileButtons.get(path);
 if(row&&!explorer.hidden&&row.getClientRects().length){
  const r=row.getBoundingClientRect(),b=tree.getBoundingClientRect();
  if(r.bottom>b.bottom||r.top<b.top)tree.scrollTop+=r.top-b.top-b.height/3;
 }
}
function buildFiles(reveal=false){
 const query=search.value.trim().toLowerCase(),root=new Map();
 const previous=tree.scrollTop;
 tree.replaceChildren();fileButtons.clear();
 for(const file of files){
  if(!file.toLowerCase().includes(query))continue;
  let level=root;
  for(const part of file.split('/')){
   if(!level.has(part))level.set(part,new Map());
   level=level.get(part);
  }
 }
 function branch(container,level,prefix,depth){
  const entries=[...level].sort(([a,x],[b,y])=>Number(!!y.size)-Number(!!x.size)||a.localeCompare(b,undefined,{numeric:true}));
  for(const [name,children] of entries){
   const full=prefix+name,button=document.createElement('button'),label=document.createElement('span');
   label.textContent=name;button.title=full;button.style.setProperty('--depth',depth);container.append(button);
   if(children.size){
    const items=document.createElement('div');container.append(items);button.append(glyph('chevron'),glyph('folder'),label);
    if(reveal&&path.startsWith(full+'/'))folders.add(full);
    function expand(open){
     items.hidden=!open;button.setAttribute('aria-expanded',String(open));
     if(open&&!items.childElementCount)branch(items,children,full+'/',depth+1);
    }
    expand(!!query||folders.has(full));
    button.onclick=()=>{if(!query){if(items.hidden)folders.add(full);else folders.delete(full)}expand(items.hidden)};
   }else{
    button.append(glyph('file'),label);fileButtons.set(full,button);
    if(full===path)button.setAttribute('aria-current','page');
    button.onclick=()=>{dismiss();openFile(full)};
   }
  }
 }
 branch(tree,root,'',0);
 if(!root.size){const msg=document.createElement('p');msg.textContent=files.length?t('没有匹配的文件','No matches'):t('项目中暂无 Markdown 文件','No Markdown files');tree.append(msg)}
 tree.scrollTop=previous;if(reveal)revealFile();
}
search.placeholder=t('搜索文件或路径','Search files or paths');search.setAttribute('aria-label',search.placeholder);
search.oninput=()=>buildFiles();
function relative(raw){
 if(!raw||/^(?:[a-z]+:|[/\\])/i.test(raw))return '';
 try{return decodeURIComponent(new URL(raw,'https://local/'+path.split('/').map(encodeURIComponent).join('/')).pathname.slice(1))}catch{return ''}
}
function action(a,fn){a.tabIndex=0;a.onclick=fn;a.onkeydown=e=>{if(e.key==='Enter')fn()}}
// Measure actual Markdown cells once per font/padding change. Reserve short
// columns first, then divide the remaining width among prose columns.
const tableObserver=new ResizeObserver(entries=>{
 for(const {target} of entries)if(target.isConnected)fitTable(target);
});
const measurements=new WeakMap();
function fitTable(wrap){
 const table=wrap.firstElementChild,head=table.rows[0],available=wrap.clientWidth;
 if(!head||!available)return;
 const style=getComputedStyle(head.cells[0]);
 const em=parseFloat(style.fontSize),pad=parseFloat(style.paddingLeft)*2;
 let info=measurements.get(table);
 if(!info||info.pad!==pad||info.em!==em){
  table.querySelector('colgroup')?.remove();
  table.style.width='';table.style.tableLayout='';table.classList.add('measure');
  const widths=Array.from(head.cells,c=>Math.ceil(c.getBoundingClientRect().width)+2);
  table.classList.remove('measure');
  const group=document.createElement('colgroup');
  const cols=widths.map(()=>group.appendChild(document.createElement('col')));
  table.prepend(group);table.style.tableLayout='fixed';
  info={widths,cols,pad,em};measurements.set(table,info);
 }
 const {widths,cols}=info;
 const sum=xs=>xs.reduce((a,b)=>a+b,0);
 const minimum=widths.map(w=>Math.min(w,Math.ceil(10*em+pad),available));
 const budget=Math.max(available,sum(minimum));
 const natural=sum(widths);
 let sizes;
 if(natural<=budget){
  sizes=widths.map(w=>w+(budget-natural)*w/natural);
 }else{
  // Find the largest shared cap that fits, leaving shorter cells unwrapped.
  let lo=0,hi=Math.max(...widths);
  while(hi-lo>.25){const mid=(lo+hi)/2;if(sum(widths.map(w=>Math.min(w,mid)))<=budget)lo=mid;else hi=mid}
  sizes=widths.map(w=>Math.min(w,lo));
 }
 table.style.width=budget+'px';cols.forEach((col,i)=>col.style.width=sizes[i]+'px');
}
function buildOutline(headings){
 if(!headings.length)return;
 const label=document.createElement('strong');label.textContent=t('本页目录','On this page');
 const list=document.createElement('ul');nav.append(label,list);
 const stack=[];
 for(const h of headings){
  const level=Number(h.tagName[1]);
  while(stack.length&&stack.at(-1).level>=level)stack.pop();
  const parent=stack.at(-1);
  if(parent&&!parent.children){
   const children=document.createElement('ul'),toggle=document.createElement('button');
   parent.children=children;parent.item.append(children);parent.row.prepend(toggle);
   toggle.setAttribute('aria-label',t('展开或收起：','Toggle: ')+parent.link.textContent);
   toggle.setAttribute('aria-expanded','true');
   toggle.onclick=()=>{children.hidden=!children.hidden;toggle.setAttribute('aria-expanded',String(!children.hidden));trackSection()};
  }
  const item=document.createElement('li'),row=document.createElement('div'),link=document.createElement('a');
  link.textContent=h.textContent.trim()||h.querySelector('img')?.alt||t('未命名','Untitled');
  link.setAttribute('role','link');action(link,()=>{dismiss();h.scrollIntoView()});
  row.append(link);item.append(row);(parent?.children||list).append(item);
  const entry={level,item,row,link,parent,heading:h};stack.push(entry);sections.push(entry);
 }
}
function render(text){
 tableObserver.disconnect();
 clearCharts();
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
 sections=[];currentRow=null;doc.innerHTML=md.render(text);nav.replaceChildren();
 if(!doc.childElementCount)doc.textContent=t('空文档','Empty document');
 const headings=[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')];
 buildOutline(headings);
 dismiss();
 for(const table of doc.querySelectorAll('table')){const wrap=document.createElement('div');wrap.className='grid';table.replaceWith(wrap);wrap.append(table);tableObserver.observe(wrap);wrap.addEventListener('load',()=>{measurements.delete(table);fitTable(wrap)},true)}
 for(const img of doc.images||doc.querySelectorAll('img')){
 const file=relative(img.dataset.path);if(!/\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file))continue;
 omg.fileUrl(file).then(url=>{if(!img.isConnected)return URL.revokeObjectURL(url);urls.push(url);img.src=url}).catch(()=>{});
 }
 for(const a of doc.querySelectorAll('a'))action(a,async()=>{
 const raw=a.dataset.path,target=relative(raw);
 if(files.includes(target)){await openFile(target)}
 else if(!raw.startsWith('#')){if(/^https?:/i.test(raw)&&raw.length<=10000){await omg.copy(raw);note.textContent=t('链接已复制','Link copied')}else note.textContent=t('无法预览该链接','Cannot preview this link');return}
 if(raw.includes('#')){const slug=s=>s.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-');let id=raw.split('#')[1];try{id=decodeURIComponent(id)}catch{}[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')].find(h=>slug(h.textContent)===id)?.scrollIntoView()}
 });
 drawCharts(doc,t);
 omg.state(path.slice(0,480)||'Markdown sample',{path});
}
async function openFile(file){
 const id=++revision;
 if(path!==file){clearCharts();source=null;path=file;sections=[];search.value='';buildFiles(true);$('#filename').textContent=file.split('/').pop()||t('示例文档','Sample');$('#filename').title=file;doc.textContent=t('读取中…','Loading…');nav.replaceChildren();window.scrollTo(0,0)}
 try{
 const text=file?new TextDecoder().decode((await omg.file(file)).bytes):sample;
 if(id!==revision)return;
 if(text!==source){const y=window.scrollY;render(text);source=text;note.textContent='';window.scrollTo(0,y);if(file)await omg.store.set(key,file)}
 }catch{if(id===revision){note.textContent=t('读取失败，请刷新文件列表。','Read failed. Refresh the file list.');source=null}}
}
async function scan(){
 if(busy)return;busy=true;$('#refresh').busy=true;note.textContent='';
 try{const {data}=await omg.call('md_reader_documents',{});files=data.files;key=data.key;
 const saved=path||await omg.store.get(key);
 const file=files.includes(saved)?saved:files.find(f=>/^readme\.md$/i.test(f))||files[0]||'';
 if(file===path){buildFiles();if(!file)$('#filename').textContent=t('示例文档','Sample')}
 await openFile(file)
 }catch{await openFile('');note.textContent=t('无法扫描项目，请重试。','Project scan failed. Try again.')}finally{busy=false;$('#refresh').busy=false}
}
$('#refresh').textContent=t('刷新','Refresh');$('#refresh').onclick=scan;
doc.textContent=t('读取中…','Loading…');scan();omg.subscribe(['chat.finished'],scan);
setInterval(async()=>{if(path&&!busy&&!document.hidden){busy=true;try{await openFile(path)}finally{busy=false}}},2200);
