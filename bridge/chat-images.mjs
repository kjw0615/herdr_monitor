import {mkdir,mkdtemp,lstat,realpath,writeFile,unlink,rmdir} from 'node:fs/promises';
import path from 'node:path';
import {IMAGE_LIMIT,imageMime} from '../shared/chat-image.mjs';
import {UUID_V4 as UUID} from '../shared/session-create.mjs';
import {samePath} from './discovery.mjs';
const extensions={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
export async function prepareChatImages({workspace,command,download}){
 const ids=command.attachmentIds;
 if(!ids?.length)return command;
 if(ids.length>3||new Set(ids).size!==ids.length||!ids.every(id=>typeof id==='string'&&UUID.test(id)))throw Error('Invalid attachments');
 const base=path.join(await realpath(workspace),'.session-desk-uploads');
 await mkdir(base).catch(e=>{if(e.code!=='EEXIST')throw e});
 const st=await lstat(base);
 if(!st.isDirectory()||st.isSymbolicLink()||!samePath(await realpath(base),base))throw Error('Unsafe attachment directory');
 const dir=await mkdtemp(path.join(base,'chat-')),saved=[];
 try{
  for(const id of ids){
   const {bytes,mime}=await download(id,command.id);
   if(bytes.length>IMAGE_LIMIT||!extensions[mime]||imageMime(bytes)!==mime)throw Error('Invalid attachment');
   const file=path.join(dir,id+'.'+extensions[mime]);
   await writeFile(file,bytes,{flag:'wx'});saved.push(file);
  }
  return {...command,text:command.text+'\n\nAttached images (local files):\n'+saved.map(file=>'- '+JSON.stringify(file.split(path.sep).join("/"))).join('\n')};
 }catch(error){
  for(const file of saved)await unlink(file).catch(()=>{});
  await rmdir(dir).catch(()=>{});
  throw error;
 }
}
