import {createHash} from 'node:crypto';
export default [{name:'documents',summary:'List project Markdown documents',scope:'project',agents:false,risk:'read',input:{type:'object',properties:{}},examples:[{about:'Find Markdown files',input:{}}],
 async run(_,host){
 const files=[],queue=['.'];
 for(let i=0;i<queue.length && i<2500;i++){
 const dir=queue[i];
 for(const name of await host.list(dir).catch(()=>[])){
 if(name.startsWith('.')||['node_modules/','vendor/','dist/','build/','target/'].includes(name)) continue;
 const path=(dir==='.'?'':dir+'/')+name;
 if(name.endsWith('/')) queue.push(path.slice(0,-1));
 else if(/\.(md|markdown|mdown)$/i.test(name)) files.push(path);
 }}
 return {text:`${files.length} documents`,data:{files,key:createHash('sha256').update(host.project).digest('hex')}};
 }}];