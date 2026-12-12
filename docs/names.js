import {api,encode} from './storage.js';

export const namesFile='duet-cartridge-names.json';
export async function readNames(config){
  let file;
  try{
    file=await (await api(config,'/contents/'+namesFile+'?ref='+encodeURIComponent(config.branch))).json();
  }catch(error){if(error.status!==404)throw error;return {names:{},sha:null}}
  const bytes=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
  const names=JSON.parse(new TextDecoder().decode(bytes));
  if(!names||Array.isArray(names)||typeof names!=='object')throw Error('The GitHub cartridge names file could not be read.');
  return {names,sha:file.sha};
}

export async function updateName(config,id,name,onlyMissing=false){
  for(let attempt=0;;attempt++){
    const {names,sha}=await readNames(config);
    if((onlyMissing&&names[id])||names[id]===name)return names;
    names[id]=name;
    const content=encode(new TextEncoder().encode(JSON.stringify(names,null,2)));
    const data={branch:config.branch,content,message:'Rename cartridge to '+name};
    if(sha)data.sha=sha;
    try{await api(config,'/contents/'+namesFile,{method:'PUT',body:JSON.stringify(data)});return names}
    catch(error){if(attempt>=2||![409,422].includes(error.status))throw error}
  }
}
