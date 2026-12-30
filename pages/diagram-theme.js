const diagramTheme=(()=>{
 const names={
  flowchart:['流程图','Flowchart'],stateDiagram:['状态图','State diagram'],sequenceDiagram:['时序图','Sequence diagram'],classDiagram:['类图','Class diagram'],erDiagram:['实体关系图','ER diagram'],
  gantt:['甘特图','Gantt chart'],pie:['饼图','Pie chart'],mindmap:['思维导图','Mind map'],journey:['用户旅程图','User journey'],timeline:['时间线','Timeline'],
  gitGraph:['Git 分支图','Git graph'],quadrantChart:['象限图','Quadrant chart'],requirementDiagram:['需求图','Requirements'],xychart:['XY 图','XY chart'],
  sankey:['桑基图','Sankey diagram'],block:['块图','Block diagram'],packet:['数据包图','Packet diagram'],kanban:['看板','Kanban'],architecture:['架构图','Architecture'],radar:['雷达图','Radar chart'],treemap:['矩形树图','Treemap'],zenuml:['时序图','Sequence diagram']
 };
 function title(raw,t){
  const first=raw.trim().replace(/^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/,'').replace(/%%\{[\s\S]*?\}%%/g,'').replace(/^\s*%%.*$/gm,'').trim();
  const type=first.match(/^[\w-]+/)?.[0]||'';
  const key=type.toLowerCase().replace(/-(v2|beta)$/,'').replace(/^graph$/,'flowchart');
  const name=Object.keys(names).find(k=>k.toLowerCase()===key);
  const label=name?t(...names[name]):/^c4/i.test(key)?t('C4 架构图','C4 diagram'):type;
  return {type,label:label?'Mermaid · '+label:'Mermaid'};
 }
 const dark=document.documentElement.dataset.appearance==='dark';
 const [fill,border,ink,branch,accent,line,bg,muted]=dark?
  ['#233744','#578198','#e1edf4','#133f39','#53dcbf','#94b8ce','#181818','#29343b']:
  ['#edf5fa','#92bace','#263e50','#d7f5ec','#018271','#537791','#fafafa','#e6eef2'];
 const colors=dark?['#31796e','#456a8e','#806744','#665784','#834e60','#347788','#506955','#835b40']:['#88d7c3','#9ebfe5','#efcb89','#cbb9ed','#ebaab9','#88cddd','#b8d49e','#f1b999'];
 const vars={darkMode:dark,background:bg,fontFamily:'system-ui, sans-serif',fontSize:'16px',textColor:ink,titleColor:ink,lineColor:line,
  primaryColor:fill,primaryTextColor:ink,primaryBorderColor:border,secondaryColor:branch,secondaryTextColor:ink,secondaryBorderColor:accent,tertiaryColor:muted,tertiaryTextColor:ink,tertiaryBorderColor:border,
  mainBkg:fill,nodeBorder:border,nodeTextColor:ink,edgeLabelBackground:bg,clusterBkg:muted,clusterBorder:border,defaultLinkColor:line,
  actorBkg:fill,actorBorder:border,actorTextColor:ink,actorLineColor:border,signalColor:line,signalTextColor:ink,labelBoxBkgColor:branch,labelBoxBorderColor:accent,labelTextColor:ink,loopTextColor:ink,activationBkgColor:branch,activationBorderColor:accent,sequenceNumberColor:bg,
  noteBkgColor:branch,noteBorderColor:accent,noteTextColor:ink,stateBkg:fill,stateBorder:border,stateLabelColor:ink,compositeBackground:bg,compositeTitleBackground:muted,innerEndBackground:bg,specialStateColor:accent,transitionColor:line,transitionLabelColor:ink,
  attributeBackgroundColorOdd:fill,attributeBackgroundColorEven:muted,classText:ink,relationColor:line,relationLabelBackground:bg,relationLabelColor:ink,
  gridColor:border,sectionBkgColor:muted,altSectionBkgColor:bg,sectionBkgColor2:fill,taskBkgColor:colors[1],taskBorderColor:border,taskTextColor:ink,taskTextOutsideColor:ink,taskTextLightColor:ink,taskTextDarkColor:ink,activeTaskBkgColor:colors[0],activeTaskBorderColor:accent,doneTaskBkgColor:muted,doneTaskBorderColor:border,critBkgColor:colors[4],critBorderColor:colors[4],todayLineColor:accent,
  pieTitleTextColor:ink,pieSectionTextColor:ink,pieLegendTextColor:ink,pieStrokeColor:bg,pieOuterStrokeColor:border,pieOpacity:'1',xyChart:{backgroundColor:bg,titleColor:ink,xAxisTitleColor:ink,yAxisTitleColor:ink,xAxisLabelColor:ink,yAxisLabelColor:ink,plotColorPalette:colors.join(',')}
 };
 for(let i=0;i<12;i++){
  const c=colors[i%colors.length];vars['pie'+(i+1)]=c;vars['cScale'+i]=c;vars['cScaleLabel'+i]=ink;vars['git'+i]=c;
 }
 // Mermaid embeds its own stylesheet in blob images; page CSS cannot reach it.
 const css=`text,tspan{font-family:system-ui,sans-serif!important}
 .node.default :is(rect,path,polygon,circle,ellipse),rect.actor,.statediagram-state rect,.classGroup rect,.er.entityBox{fill:${fill}!important;stroke:${border}!important;stroke-width:1.4px!important}
 .node.default rect,rect.actor,.statediagram-state rect,.classGroup rect{rx:9px;ry:9px}
 .node.default polygon,.node .choice,.state-note rect,rect.note{fill:${branch}!important;stroke:${accent}!important;stroke-linejoin:round}
 .node.default text,.node.default tspan,.edgeLabel text,.edgeLabel tspan,text.actor,text.actor tspan,.messageText,.noteText,.noteText tspan,.statediagram-state text,.classGroup text{fill:${ink}!important;font-weight:500}
 .edgePaths path,.messageLine0,.messageLine1,.transition,.relation{stroke:${line}!important;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.6px}
 .actor-line{stroke:${border}!important;stroke-width:1.2px!important;stroke-dasharray:5 5}
 marker[id*='point'] path,#arrowhead path{stroke:none!important;fill:${line}!important}
 .edgeLabel rect{fill:${bg}!important;opacity:1!important;rx:4px}
 .cluster rect{rx:10px;fill:${fill}!important;fill-opacity:.36;stroke:${border}!important}
 .node.default circle.state-start,.node.default circle.state-end,.node.default.state-start circle,.node.default.state-end circle,.node.default .state-start circle,.node.default .state-end circle{fill:${accent}!important;stroke:${accent}!important}
 .node.default circle.state-end.inner,.node.default.state-end circle.inner,.node.default .state-end circle.inner{stroke:${bg}!important}
 .task{rx:5px;ry:5px}.tick text,.sectionTitle,.taskTextOutsideRight,.taskTextOutsideLeft{fill:${ink}!important}`;
 return {title,vars,css};
})();
