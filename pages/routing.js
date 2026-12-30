// Geometry only for unambiguous Mermaid constructs. Leave all other syntax to Mermaid.
const RoutedDiagram=(()=>{
 const ctx=document.createElement('canvas').getContext('2d');
 function lines(value,limit,size){
  ctx.font=`500 ${size}px system-ui,sans-serif`;
  const result=[];let line='';
  for(const part of value.match(/[a-zA-Z0-9_]+|./gu)||[]){
   if(line&&ctx.measureText(line+part).width>limit){result.push(line);line=''}
   line+=part;
  }
  if(line)result.push(line);
  if(result.length===2&&result[1].length<4&&/^[\u3000-\u9fff]+$/.test(value)){
   const cut=Math.ceil(value.length/2);result.splice(0,2,value.slice(0,cut),value.slice(cut));
  }
  return {text:result,width:Math.ceil(Math.max(0,...result.map(s=>ctx.measureText(s).width)))+10,height:result.length*(size+4)+6};
 }
 function parse(raw){
  if(raw.includes('%%{')||raw.length>25000)return;
  const rows=raw.split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('%%'));
  const header=rows.shift(),state=header==='stateDiagram-v2';
  if(!state&&!/^(flowchart|graph) (LR|TD|TB)$/.test(header))return;
  if(rows.length>160)return;
  const graph=()=>({nodes:new Map(),edges:[]});
  const root=graph(),stack=[root],scope=new Map();let serial=0;
  function node(token,end=false){
   const group=stack.at(-1);
   let id=token,label=token,kind='normal';
   if(state&&token==='[*]'){id=kind=end?'$end':'$start';label=''}
   if(!state){
    const m=token.match(/^([\p{L}\p{N}_-]+)(?:\[([^\[\]{}<>"]+)\]|\{([^\[\]{}<>"]+)\})?$/u);
    if(!m)throw Error('native');
    id=m[1];label=m[2]||m[3]||id;kind=m[3]?'choice':'normal';
   }
   if(state&&!id.startsWith('$')){
    if(scope.has(id)&&scope.get(id)!==group)throw Error('Cross-scope state');
    scope.set(id,group);
   }
   if(!group.nodes.has(id))group.nodes.set(id,{id:'n'+serial++,label,kind});
   const entry=group.nodes.get(id);
   if(!state&&token!==id)Object.assign(entry,{label,kind});
   return entry;
  }
  for(const row of rows){
   let m;
   if(state){
    if(row==='}'){if(stack.length===1)return;stack.pop();continue}
    if((m=row.match(/^state "([^"<>]+)" as ([\w-]+)\s*(\{)?$/))){
     const item=node(m[2]);item.label=m[1];
     if(m[3]){item.sub=graph();stack.push(item.sub)}continue;
    }
    if((m=row.match(/^state ([\w-]+) <<choice>>$/))){node(m[1]).kind='choice';continue}
    m=row.match(/^(\[\*\]|[\w-]+)\s*-->\s*(\[\*\]|[\w-]+)(?:\s*:\s*([^<>]+))?$/);
   }else{
    const f=row.match(/^(.+?)\s+(-->|-\.->)(?:\|([^|<>]+)\|)?\s+(.+)$/);
    if(f)m=[row,f[1],f[4],f[3],f[2]==='-.->'];
   }
   if(!m)return;
   const a=node(m[1]),b=node(m[2],true),caption=m[3]||'';
   if(caption.length>160||[a.label,b.label].some(s=>s.length>160))return;
   stack.at(-1).edges.push({id:'e'+serial++,a,b,caption,dashed:m[4],label:lines(caption,143,14)});
  }
  if(stack.length!==1||serial>145||root.edges.length<(state?7:12))return;
  root.state=state;
  return root;
 }
 // A chain of decisions with terminal side branches can be folded without
 // crossing any edges. Only use this when every node and edge is accounted for.
 function decisionChain(group){
  if(group.state||group.edges.length!==group.nodes.size-1)return;
  const outgoing=n=>group.edges.filter(e=>e.a===n);
  const roots=[...group.nodes.values()].filter(n=>!group.edges.some(e=>e.b===n));
  if(roots.length!==1||group.edges.some(e=>e.label.width>48||e.dashed))return;
  const chain=[],seen=new Set();let node=roots[0];
  while(node){
   if(seen.has(node))return;
   seen.add(node);
   const exits=outgoing(node),through=exits.filter(e=>outgoing(e.b).length);
   if(exits.length>2||through.length>1)return;
   const next=through[0]||exits.at(-1),side=exits.find(e=>e!==next);
   if(side){if(seen.has(side.b))return;seen.add(side.b)}
   chain.push({node,next,side});node=next?.b;
  }
  if(seen.size===group.nodes.size&&chain.length>=6)return chain;
 }
 function foldChain(chain,columns){
  const nodes=[],edges=[];
  function make(n){
   const title=lines(n.label,114,16);
   const item={...n,title,width:Math.max(78,title.width+(n.kind==='choice'?28:16)),height:title.height+14};
   nodes.push(item);return item;
  }
  const cells=chain.map(c=>({...c,main:make(c.node),leaf:c.side?make(c.side.b):null}));
  const widths=Array(columns).fill(0);
  const gap=Math.max(38,...chain.map(c=>c.next?.caption?c.next.label.width+20:0));
  cells.forEach((c,i)=>{
   c.row=Math.floor(i/columns);c.dir=c.row%2?-1:1;
   c.col=c.dir===1?i%columns:columns-1-i%columns;
   widths[c.col]=Math.max(widths[c.col],c.main.width,c.leaf?.width||0);
  });
  const pad=gap*.7+8,axis=[];let w=pad,h=8;
  for(const width of widths){axis.push(w+width/2);w+=width+gap}
  w+=pad-gap;
  const connect=(edge,a,b,points,x,y)=>edges.push({...edge,a,b,points,label:{...edge.label,x:x-edge.label.width/2,y:y-edge.label.height/2}});
  for(let start=0;start<cells.length;start+=columns){
   const row=cells.slice(start,start+columns);
   const mainH=Math.max(...row.map(c=>c.main.height)),leafH=Math.max(...row.map(c=>c.leaf?.height||0));
   const mid=h+mainH/2;
   for(const c of row){
    const {main,leaf,side,col}=c,x=axis[col];
    main.x=x-main.width/2;main.y=mid-main.height/2;
    if(leaf){
     leaf.x=x-leaf.width/2;leaf.y=h+mainH+44;
     const y=main.y+main.height;
     connect(side,main,leaf,[{x,y},{x,y:leaf.y}],x,(y+leaf.y)/2-2);
    }
   }
   h+=mainH+(leafH?44+leafH:0)+26;
  }
  cells.slice(0,-1).forEach((c,i)=>{
   const a=c.main,b=cells[i+1].main;
   const p={x:a.x+(c.dir>0?a.width:0),y:a.y+a.height/2};
   const turns=c.row!==cells[i+1].row;
   const q={x:b.x+((turns?c.dir>0:c.dir<0)?b.width:0),y:b.y+b.height/2};
   if(turns){
    const x=c.dir>0?w-pad/2:pad/2;
    connect(c.next,a,b,[p,{x,y:p.y},{x,y:q.y},q],x,(p.y+q.y)/2);
   }else connect(c.next,a,b,[p,q],(p.x+q.x)/2-c.dir*2,p.y);
  });
  return {nodes,edges,width:w,height:h-18};
 }
 let engine;
 async function arrange(group,dir){
  const nodes=[...group.nodes.values()].map(n=>({...n}));
  const edges=group.edges.map(e=>({...e,a:nodes.find(n=>n.id===e.a.id),b:nodes.find(n=>n.id===e.b.id)}));
  for(const n of nodes){
   n.title=lines(n.label,162,16);
   n.width=Math.max(74,n.title.width+(n.kind==='choice'?34:18));n.height=n.title.height+14;
   if(n.kind.startsWith('$'))n.width=n.height=18;
   if(n.sub){n.inside=await arrange(n.sub,dir);n.width=Math.max(n.width,n.inside.width+20);n.height=n.inside.height+46}
  }
  const star=hubLayout(nodes,edges,dir==='DOWN');
  if(star)return star;
  engine??=new ELK();
  for(const n of nodes){
   const degree=edges.filter(e=>e.a===n||e.b===n).length;
   if(!n.inside&&degree>4){
    if(dir==='DOWN')n.width=Math.max(n.width,degree*16);else n.height=Math.max(n.height,degree*16);
   }
  }
  const result=await engine.layout({id:'root',layoutOptions:{
   'elk.algorithm':'layered','elk.direction':dir,'elk.edgeRouting':'ORTHOGONAL',
   'elk.spacing.nodeNode':'32','elk.spacing.edgeNode':'20','elk.spacing.edgeEdge':'15',
   'elk.layered.spacing.edgeEdgeBetweenLayers':'15','elk.layered.spacing.edgeNodeBetweenLayers':'18',
   'elk.layered.spacing.nodeNodeBetweenLayers':'48','elk.layered.mergeEdges':'false',
   'elk.layered.nodePlacement.strategy':'NETWORK_SIMPLEX','elk.layered.considerModelOrder.strategy':'NODES_AND_EDGES',
   'elk.layered.cycleBreaking.strategy':'MODEL_ORDER','elk.layered.feedbackEdges':'true','elk.edgeLabels.placement':'CENTER',
   'elk.layered.edgeLabels.centerLabelPlacementStrategy':'MEDIAN_LAYER'
  },children:nodes.map(({id,width,height})=>({id,width,height})),
  edges:edges.map(e=>({id:e.id,sources:[e.a.id],targets:[e.b.id],labels:e.caption?[{text:e.caption,width:e.label.width,height:e.label.height}]:[]}))});
  for(const child of result.children)Object.assign(nodes.find(n=>n.id===child.id),{x:child.x,y:child.y});
  for(const route of result.edges){
   const edge=edges.find(e=>e.id===route.id),s=route.sections[0];
   edge.points=[s.startPoint,...s.bendPoints||[],s.endPoint];
   if(edge.caption)Object.assign(edge.label={...edge.label},{x:route.labels[0].x,y:route.labels[0].y});
  }
  return {nodes,edges,width:result.width,height:result.height};
 }
 // A single decision with many reciprocal branches needs distinct outbound and
 // return ports. Route paired arrows in parallel, on opposite sides of the hub.
 function hubLayout(nodes,edges,vertical){
  const hub=nodes.find(n=>n.kind==='choice'&&edges.filter(e=>e.a===n).length>=5);
  if(!hub||hub.sub)return;
  if(nodes.some(n=>n.sub))return nestedHub(nodes,edges,hub,vertical);
  const start=nodes.find(n=>n.kind==='$start'),end=nodes.find(n=>n.kind==='$end');
  const leaves=edges.filter(e=>e.a===hub).map(e=>e.b).filter((v,i,a)=>a.indexOf(v)===i);
  if(nodes.some(n=>![hub,start,end,...leaves].includes(n)))return;
  if(edges.some(e=>e.a===e.b||!(e.a===hub||e.b===hub||e.b===end)))return;
  if(edges.filter(e=>e.a===start).length>1||edges.filter(e=>e.b===end).length>1)return;
  const half=vertical?leaves.length:Math.ceil(leaves.length/2),gap=Math.max(...edges.map(e=>e.label.width))+40;
  const leafW=Math.max(...leaves.map(n=>n.width));
  const center=leafW+gap+hub.width/2+44;
  let top=start?70:14;
  for(let i=0;i<half;i++){
   const row=[leaves[i],leaves[half+i]];
   const bundles=row.map(n=>edges.filter(e=>e.a===hub&&e.b===n||e.b===hub&&e.a===n));
   const heights=bundles.map(es=>es.reduce((v,e)=>v+e.label.height+14,0));
   const height=Math.max(...heights,...row.map(n=>n?.height||0));
   row.forEach((n,k)=>{
    if(!n)return;
    const side=k?1:-1,near=center+side*hub.width/2,far=near+side*gap;
    n.x=side>0?far:far-n.width;n.height=Math.max(n.height,heights[k]-4);n.y=top+(height-n.height)/2;
    let y=top+(height-heights[k])/2;
    for(const e of bundles[k]){
     const level=y+e.label.height/2+7;
     e.points=[{x:near,y:level},{x:far,y:level}];
     if(e.b===hub)e.points.reverse();
     e.label={...e.label,x:(near+far-e.label.width)/2,y:level-e.label.height/2};
     y+=e.label.height+14;
    }
   });
   top+=height+14;
  }
  hub.x=center-hub.width/2;hub.y=start?58:8;hub.height=top-hub.y-6;hub.bus=true;
  for(const e of edges){
   if(e.points)continue;
   if(e.a===start&&e.b===hub&&!e.caption){start.x=center-9;start.y=6;e.points=[{x:center,y:24},{x:center,y:hub.y}]}
   else if(e.b===end&&leaves.includes(e.a)&&!e.caption){
    const n=e.a,side=n.x<center?-1:1,x=n.x+(side>0?n.width:0),y=n.y+n.height/2;
    end.x=x+side*31-9;end.y=y-9;e.points=[{x,y},{x:x+side*22,y}];
   }else return;
  }
  return {nodes,edges,width:vertical?center+hub.width/2+6:center*2,height:top};
 }
 // One composite branch and a reciprocal pair between adjacent leaves.
 function nestedHub(nodes,edges,hub,vertical){
  const composite=nodes.filter(n=>n.inside),start=nodes.find(n=>n.kind==='$start');
  if(composite.length!==1||!start)return;
  const sub=composite[0],leaves=nodes.filter(n=>![start,hub,sub].includes(n));
  const pair=edges.filter(e=>leaves.includes(e.a)&&leaves.includes(e.b));
  if(pair.length!==2||pair[0].a!==pair[1].b||pair[0].b!==pair[1].a||pair[0].a===pair[0].b)return;
  const [down,up]=pair;
  const sequence=[down.a,down.b,...leaves.filter(n=>![down.a,down.b].includes(n))];
  const branches=[...sequence,sub].map(n=>({n,es:edges.filter(e=>e.a===hub&&e.b===n||e.b===hub&&e.a===n)}));
  const entry=edges.find(e=>e.a===start&&e.b===hub&&!e.caption);
  if(!entry||branches.some(b=>b.es.length!==2)||edges.length!==branches.length*2+3)return;
  const gap=52+Math.max(...branches.flatMap(b=>b.es.map(e=>e.label.width)));
  const left=Math.max(...leaves.map(n=>n.width),down.label.width*2+64,up.label.width*2+64)/2+6;
  const mid=left+Math.max(...leaves.map(n=>n.width))/2+gap+hub.width/2;
  const extra=Math.max(...pair.map(e=>e.label.height))+20;
  let y=55;
  for(const {n,es} of branches){
   if(n===sub)break;
   const height=Math.max(n.height,es[0].label.height+es[1].label.height+28);
   n.height=height;n.x=left-n.width/2;n.y=y;
   y+=height+(n===down.a?extra:16);
  }
  const bottom=vertical?y-16:Math.max(y-16,55+sub.height);
  sub.x=mid+hub.width/2+gap;sub.y=(bottom+55-sub.height)/2;
  hub.x=mid-hub.width/2;hub.y=55;hub.height=bottom-55;hub.bus=true;
  start.x=mid-9;start.y=5;entry.points=[{x:mid,y:23},{x:mid,y:55}];
  for(const {n,es} of branches){
   const from=n===sub?hub.x+hub.width:hub.x,to=n===sub?n.x:n.x+n.width;
   for(const e of es){
    const dir=e.a===hub?-1:1;
    const level=n.y+n.height/2+dir*(e.label.height/2+6);
    e.points=[{x:from,y:level},{x:to,y:level}];if(dir===1)e.points.reverse();
    e.label={...e.label,x:(from+to-e.label.width)/2,y:level-e.label.height/2};
   }
  }
  for(const e of pair){
   const x=left+(e===down?-10:10),top=down.a.y+down.a.height;
   e.points=[{x,y:top},{x,y:down.b.y}];if(e===up)e.points.reverse();
   e.label={...e.label,x:e===down?x-e.label.width-6:x+6,y:top+(extra-e.label.height)/2};
  }
  if(vertical){
   const links=branches.at(-1).es;
   const pad=Math.max(...links.map(e=>e.label.height))+46;
   sub.x=Math.max(6,mid-sub.width/2);sub.y=bottom+pad;
   for(const e of links){
    const forward=e.a===hub,x=mid+(forward?-13:13);
    e.points=[{x,y:bottom},{x,y:sub.y}];if(!forward)e.points.reverse();
    e.label={...e.label,x:forward?x-e.label.width-5:x+5,y:bottom+(pad-e.label.height)/2};
   }
   return {nodes,edges,width:Math.max(sub.x+sub.width,...links.map(e=>e.label.x+e.label.width))+6,height:sub.y+sub.height+6};
  }
  return {nodes,edges,width:sub.x+sub.width+6,height:bottom+6};
 }
 function path(points){
  const at=(a,b)=>{const k=Math.min(.45,9/Math.hypot(b.x-a.x,b.y-a.y));return `${a.x+(b.x-a.x)*k} ${a.y+(b.y-a.y)*k}`};
  let d=`M${points[0].x} ${points[0].y}`;
  for(let i=1;i<points.length-1;i++){
   const p=points[i];d+=` L${at(p,points[i-1])} Q${p.x} ${p.y} ${at(p,points[i+1])}`;
  }
  return d+` L${points.at(-1).x} ${points.at(-1).y}`;
 }
 function paint(graph){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  function add(parent,tag,attrs){const item=document.createElementNS(svg.namespaceURI,tag);for(const [key,v] of Object.entries(attrs))item.setAttribute(key,v);parent.append(item);return item}
  const box={width:graph.width+8,height:graph.height+8};
  svg.setAttribute('viewBox',`-4 -4 ${box.width} ${box.height}`);svg.classList.add('routed');
  const items=[];
  function text(parent,label,x,y,size){
   label.text.forEach((line,i)=>{add(parent,'text',{x,y:y+(i-(label.text.length-1)/2)*(size+4)+size*.34,'font-size':size}).textContent=line});
  }
  function draw(parent,g){
   for(const e of g.edges){
    const reverse=e.b.kind==='choice'&&e.a.kind!=='$start';
    const item=add(parent,'g',{class:'wire'+(reverse?' back':'')});
    const paths=add(item,'g',{}),d=path(e.points);
    add(paths,'path',{d,class:'clear'});add(paths,'path',{d,'stroke-dasharray':e.dashed?'5 5':'none'});
    const p=e.points.at(-1),q=e.points.at(-2);
    add(paths,'polygon',{points:'0,0 -9,-4 -9,4',transform:`translate(${p.x} ${p.y}) rotate(${Math.atan2(p.y-q.y,p.x-q.x)*180/Math.PI})`});
    e.parts=[item];
   }
   for(const e of g.edges){
    if(e.caption){
     const l=e.label,label=add(parent,'g',{class:'wire-label'});e.parts.push(label);
     add(label,'rect',{x:l.x,y:l.y,width:l.width,height:l.height,rx:5});text(label,l,l.x+l.width/2,l.y+l.height/2,14);
    }
    items.push({parts:e.parts,nodes:[e.a,e.b],edge:e});
   }
   for(const n of g.nodes){
    const item=add(parent,'g',{transform:`translate(${n.x} ${n.y})`,class:`vertex ${n.kind}${n.inside?' compound':''}`});
    const w=n.width,h=n.height;
    if(n.kind.startsWith('$')){
     add(item,'circle',{cx:9,cy:9,r:8});if(n.kind==='$end')add(item,'circle',{cx:9,cy:9,r:5,class:'terminal'});
    }else{
     if(n.kind==='choice'&&!n.bus)add(item,'polygon',{points:`0,9 9,0 ${w-9},0 ${w},9 ${w},${h-9} ${w-9},${h} 9,${h} 0,${h-9}`});
     else add(item,'rect',{width:w,height:h,rx:10});
     if(n.bus)add(item,'polygon',{points:'0,-9 9,0 0,9 -9,0',transform:`translate(${w/2} ${h/2-28})`});
     text(item,n.title,w/2,n.inside?19:h/2,16);
    }
    if(n.inside)draw(add(item,'g',{transform:'translate(10 36)'}),n.inside);
    items.push({parts:[item],nodes:[n],node:n});
   }
  }
  draw(svg,graph);
  function focus(active){
   const adjacent=new Set(active.nodes);
   if(active.node)for(const i of items)if(i.nodes.includes(active.node))i.nodes.forEach(n=>adjacent.add(n));
   for(const i of items){
    if(i.node?.inside)continue;
    const on=i.node?adjacent.has(i.node):active.node?i.nodes.includes(active.node):i===active;
    i.parts.forEach(p=>{p.classList.toggle('fade',!on);p.classList.toggle('trace',on)});
   }
  }
  for(const i of items)for(const p of i.parts){
   p.onpointerenter=e=>{if(!e.buttons)focus(i)};
   p.onpointerleave=()=>items.forEach(j=>j.parts.forEach(q=>q.classList.remove('fade','trace')));
  }
  return {image:svg,box};
 }
 return async raw=>{
  const group=parse(raw);if(!group)return;
  const first=await arrange(group,'DOWN');
  const vars=[paint(first)];
  vars.push(paint(await arrange(group,'RIGHT')));
  const chain=decisionChain(group);
  if(chain){
   for(const cols of new Set([2,3,Math.ceil(chain.length/3),Math.ceil(chain.length/2)])){
    vars.push(paint(foldChain(chain,cols)));
   }
  }
  return vars;
 };
})();
