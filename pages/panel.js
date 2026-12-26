const $=s=>document.querySelector(s), doc=$('article'), nav=$('nav'), picker=$('omg-combobox'), note=$('#notice');
const t=(cn,en)=>document.documentElement.lang.startsWith('zh')?cn:en;
// Keep both handles on the centered article, independent of scroll and outline width.
const reading=$('#reading'),grips=[...document.querySelectorAll('.grip')],minWidth=340;
let preferred=0,dragWidth=null,widthChanged=false;
function placeGrips(){
 const area=reading.getBoundingClientRect(),page=doc.getBoundingClientRect();
 reading.style.setProperty('--bar-bottom',$('header').offsetHeight+'px');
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
for(const node of [reading,doc,$('header')])widthObserver.observe(node);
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
let showSide=false,popup=false;
outline.textContent=t('目录','Outline');
function syncOutline(){
 outline.hidden=!nav.childElementCount;
 nav.hidden=compact.matches?!popup:!showSide;
 outline.setAttribute('aria-pressed',String(!nav.hidden));
}
function dismiss(){popup=false;syncOutline()}
outline.onclick=()=>{
 if(compact.matches)popup=!popup;
 else{showSide=!showSide;omg.store.set('showOutline',showSide)}
 syncOutline();
};
document.addEventListener('pointerdown',e=>{if(popup&&!nav.contains(e.target)&&!outline.contains(e.target))dismiss()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&popup)dismiss()});
compact.addEventListener('change',dismiss);
omg.store.get('showOutline').then(value=>{showSide=value===true;syncOutline()});
const md=window.markdownit({html:false});
md.renderer.rules.image=(tokens,i)=>`<img alt="${md.utils.escapeHtml(tokens[i].content)}" data-path="${md.utils.escapeHtml(tokens[i].attrGet('src')||'')}">`;
md.renderer.rules.link_open=(tokens,i)=>`<a role="link" tabindex="0" data-path="${md.utils.escapeHtml(tokens[i].attrGet('href')||'')}">`;
let files=[],key,path='',source=null,revision=0,urls=[],busy=false;
const sample=t(`# Markdown 预览
在上方搜索项目里的 **.md** 文件。保存修改后，预览会自动更新。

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
Search for a **.md** file above. Save your edits to see the updated preview.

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
function render(text){
 tableObserver.disconnect();
 clearCharts();
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
 doc.innerHTML=md.render(text);nav.replaceChildren();
 if(!doc.childElementCount)doc.textContent=t('空文档','Empty document');
 const headings=[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')];
 if(headings.length){const label=document.createElement('strong');label.textContent=t('本页目录','On this page');nav.append(label);
 for(const h of headings){const a=document.createElement('a');a.textContent=h.textContent;action(a,()=>{dismiss();h.scrollIntoView()});nav.append(a)}}
 dismiss();
 for(const table of doc.querySelectorAll('table')){const wrap=document.createElement('div');wrap.className='grid';table.replaceWith(wrap);wrap.append(table);tableObserver.observe(wrap);wrap.addEventListener('load',()=>{measurements.delete(table);fitTable(wrap)},true)}
 for(const img of doc.images||doc.querySelectorAll('img')){
 const file=relative(img.dataset.path);if(!/\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file))continue;
 omg.fileUrl(file).then(url=>{if(!img.isConnected)return URL.revokeObjectURL(url);urls.push(url);img.src=url}).catch(()=>{});
 }
 for(const a of doc.querySelectorAll('a'))action(a,async()=>{
 const raw=a.dataset.path,target=relative(raw);
 if(files.includes(target)){picker.value=target;await openFile(target)}
 else if(!raw.startsWith('#')){if(/^https?:/i.test(raw)&&raw.length<=10000){await omg.copy(raw);note.textContent=t('链接已复制','Link copied')}else note.textContent=t('无法预览该链接','Cannot preview this link');return}
 if(raw.includes('#')){const slug=s=>s.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-');let id=raw.split('#')[1];try{id=decodeURIComponent(id)}catch{}[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')].find(h=>slug(h.textContent)===id)?.scrollIntoView()}
 });
 drawCharts(doc,t);
 omg.state(path.slice(0,480)||'Markdown sample',{path});
}
async function openFile(file){
 const id=++revision;
 if(path!==file){clearCharts();source=null;path=file;doc.textContent=t('读取中…','Loading…');nav.replaceChildren();window.scrollTo(0,0)}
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
 picker.replaceChildren(...(files.length?files:[t('示例文档','Sample')]).map(f=>new Option(f,f)));await Promise.resolve();picker.disabled=!files.length;picker.value=file||picker.firstChild.value;await openFile(file)
 }catch{await openFile('');note.textContent=t('无法扫描项目，请重试。','Project scan failed. Try again.')}finally{busy=false;$('#refresh').busy=false}
}
$('#refresh').textContent=t('刷新','Refresh');$('#refresh').onclick=scan;picker.placeholder=t('搜索 Markdown 文件','Search Markdown files');picker.addEventListener('change',()=>{if(files.includes(picker.value))openFile(picker.value)});
doc.textContent=t('读取中…','Loading…');scan();omg.subscribe(['chat.finished'],scan);
setInterval(async()=>{if(path&&!busy&&!document.hidden){busy=true;try{await openFile(path)}finally{busy=false}}},2200);
