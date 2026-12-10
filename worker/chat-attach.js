// 채팅 이미지 첨부: 파일 선택·붙여넣기, 브라우저 축소, 썸네일 칩, 업로드.
// chatAttach 는 함수 본문 그대로 페이지 스크립트에 들어가므로 페이지의 전역($, el, sessions, selected 등)만 사용한다.
// 첨부는 세션별로 메모리에만 두며 새로고침하면 사라진다.

export function chatAttach(){
 const TYPES=['image/png','image/jpeg','image/webp'],MAX_COUNT=3,MAX_EDGE=2000,MAX_BYTES=1024*1024,MAX_SOURCE=20*1024*1024;
 // 서버의 임시 보관(10분)보다 조금 짧게 잡아, 지난 ID 는 다시 올린다.
 const KEEP=9*60000;
 const ERRORS={signin_required:'로그인이 필요합니다.',too_large:'이미지가 너무 큽니다.',unsupported_image:'지원하지 않는 이미지입니다.',invalid_image:'이미지 파일을 확인해 주세요.',project_unbound:'PC 연결을 확인해 주세요.'};
 const store=new Map(),preparing=new Map();
 const items=id=>store.get(draftKey(id))||[];
 const pendingCount=id=>preparing.get(draftKey(id))||0;
 const note=text=>{$('notice').textContent=text};
 const target=id=>sessions().find(s=>s.id===id);
 const allowed=id=>{const s=target(id);return !busy&&data?.auth===true&&!!s?.canSend&&/^t[0-9a-z]+$/.test(s.id)};
 const sizeText=n=>n<1024*1024?Math.max(1,Math.round(n/1024))+'KB':(n/1024/1024).toFixed(1)+'MB';
 const toBlob=(canvas,type,quality)=>new Promise(done=>canvas.toBlob(done,type,quality));
 const dataUrl=blob=>new Promise((done,fail)=>{const r=new FileReader();r.onload=()=>done(r.result);r.onerror=fail;r.readAsDataURL(blob)});
 // 긴 변 2000px, 1MB 이하가 되도록 줄인다. 이미 작으면 원본을 그대로 쓴다.
 async function shrink(file){
  const image=await createImageBitmap(file);
  try{
   const long=Math.max(image.width,image.height);
   if(long<=MAX_EDGE&&file.size<=MAX_BYTES)return file;
   const canvas=document.createElement('canvas'),draw=canvas.getContext('2d');
   for(let scale=Math.min(1,MAX_EDGE/long);;scale*=.8){
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    draw.drawImage(image,0,0,canvas.width,canvas.height);
    if(file.type==='image/png'){const png=await toBlob(canvas,'image/png');if(png&&png.size<=MAX_BYTES)return png}
    // JPEG 는 투명을 지원하지 않으므로 흰 바탕을 깐다.
    draw.globalCompositeOperation='destination-over';draw.fillStyle='#fff';draw.fillRect(0,0,canvas.width,canvas.height);draw.globalCompositeOperation='source-over';
    for(const quality of [.9,.75,.6]){const jpeg=await toBlob(canvas,'image/jpeg',quality);if(jpeg&&jpeg.size<=MAX_BYTES)return jpeg}
    if(canvas.width<=64||canvas.height<=64)throw Error('too_large');
   }
  }finally{image.close?.()}
 }
 function changed(){pending=null;enable()}
 async function add(id,files){
  if(!id||!files.length)return;
  if(!allowed(id))return note('이 세션에는 이미지를 첨부할 수 없습니다.');
  const key=draftKey(id),good=files.filter(f=>TYPES.includes(f.type)&&f.size<=MAX_SOURCE);
  const room=Math.max(0,MAX_COUNT-items(id).length-pendingCount(id)),take=good.slice(0,room);
  if(good.length<files.length)note('PNG·JPEG·WebP 이미지(20MB 이하)만 첨부할 수 있습니다.');
  else if(take.length<good.length)note('이미지는 메시지당 '+MAX_COUNT+'장까지 첨부할 수 있습니다.');
  else note('');
  if(!take.length)return;
  preparing.set(key,(preparing.get(key)||0)+take.length);changed();
  for(const file of take){
   try{const blob=await shrink(file),url=await dataUrl(blob);store.set(key,[...(store.get(key)||[]),{blob,url,size:blob.size,id:'',at:0}])}
   catch{note('이미지를 읽지 못했습니다: '+(file.name||'붙여넣은 이미지'))}
   preparing.set(key,preparing.get(key)-1);changed();
  }
 }
 function remove(key,item){if(busy)return;store.set(key,(store.get(key)||[]).filter(x=>x!==item));changed()}
 // 전송이 접수된 첨부만 지운다.
 function sent(key,list){store.set(key,(store.get(key)||[]).filter(x=>!list.includes(x)))}
 async function upload(list){
  const ids=[];
  for(const item of list){
   if(!item.id||Date.now()-item.at>KEEP){
    const r=await fetch('/api/uploads',{method:'POST',headers:{'Content-Type':item.blob.type},body:item.blob,signal:AbortSignal.timeout(30000)});
    const v=await r.json().catch(()=>({}));
    if(!r.ok||!v.id)throw Error('이미지 업로드 실패: '+(ERRORS[v.error]||'잠시 후 다시 시도해 주세요.'));
    item.id=v.id;item.at=Date.now();
   }
   ids.push(item.id);
  }
  return ids;
 }
 // 서버에 없다고 하면 다음 전송 때 다시 올린다.
 function expire(list){for(const item of list)item.id=''}
 function paint(box,list,key,waiting){
  if(!box)return;
  const signature=[key,waiting,!!busy,...list.map(x=>x.url.length+':'+x.url.slice(-24))].join('|');
  if(box._signature===signature)return;box._signature=signature;
  const nodes=list.map((item,i)=>{
   const chip=el('span','','attach-chip'),image=el('img','');image.src=item.url;image.alt='첨부 이미지 '+(i+1);
   chip.append(image,el('small',sizeText(item.size)));
   if(key){const x=el('button','×');x.type='button';x.disabled=!!busy;x.setAttribute('aria-label','첨부 이미지 '+(i+1)+' 제거');x.onclick=()=>remove(key,item);chip.append(x)}
   return chip});
  if(waiting)nodes.push(el('small','이미지 준비 중…','attach-wait'));
  box.replaceChildren(...nodes);
 }
 // 입력창 하나(칩 상자, 첨부 버튼)를 해당 세션 상태로 맞춘다.
 function show(box,button,id){
  paint(box,items(id),draftKey(id),pendingCount(id));
  if(button)button.disabled=!allowed(id)||items(id).length+pendingCount(id)>=MAX_COUNT;
 }
 function bind(textarea,button,input,session){
  button.onclick=()=>input.click();
  input.onchange=()=>{const files=[...input.files||[]];input.value='';add(session(),files)};
  textarea.onpaste=e=>{
   const files=[...e.clipboardData?.items||[]].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
   if(!files.length)return;
   // 글과 이미지가 함께 있으면 글은 그대로 붙여넣는다.
   if(!e.clipboardData.getData('text/plain'))e.preventDefault();
   add(session(),files);
  };
 }
 bind($('prompt'),$('attachButton'),$('attachFile'),()=>selected);
 return {items,bind,show,paint,upload,expire,sent,preparing:id=>pendingCount(id)>0,main:()=>show($('attachChips'),$('attachButton'),selected)};
}

export const ATTACH_SCRIPT=chatAttach.toString();

export const ATTACH_CSS=String.raw`
.attach-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}.attach-chips:empty{display:none}
.attach-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 6px 3px 3px;border:1px solid var(--line);border-radius:8px;background:var(--surface-soft)}
.attach-chip img{width:36px;height:36px;object-fit:cover;border-radius:5px}
.attach-chip small,.attach-wait{font-size:11px;color:var(--muted)}
.attach-chip button{width:auto;margin:0;padding:0 5px;border:0;background:none;color:inherit;font-size:15px;line-height:1.4;cursor:pointer}
.attach-button{width:auto;margin:0;padding:4px 10px;font-size:12px;white-space:nowrap}
@media(min-width:641px){body.desk .win-say{flex-wrap:wrap}body.desk .win-say .attach-chips{flex:1 0 100%;margin:0}body.desk .win-say .attach-button{padding:6px 10px}body.desk .win-say .attach-chip button{padding:0 5px}}
`;
