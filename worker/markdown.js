// Markdown is rendered as DOM nodes. Raw HTML and unsafe link schemes stay text.
export function renderMarkdown(doc, source, offset=0) {
 const root=doc.createElement('article');root.className='markdown-body';
 const add=(parent,tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n};
 function inline(parent,text,depth=0){
  if(depth>8){parent.append(doc.createTextNode(text));return}
  const pattern=/(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g;let last=0;
  for(const match of text.matchAll(pattern)){parent.append(doc.createTextNode(text.slice(last,match.index)));const token=match[0];
   if(token[0]==='`')add(parent,'code',token.slice(1,-1));
   else if(token.startsWith('**'))inline(add(parent,'strong'),token.slice(2,-2),depth+1);
   else if(token.startsWith('~~'))inline(add(parent,'del'),token.slice(2,-2),depth+1);
   else if(token[0]==='*')inline(add(parent,'em'),token.slice(1,-1),depth+1);
   else{const m=token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);if(/^https?:\/\//i.test(m[2])){const a=add(parent,'a');a.href=m[2];a.target='_blank';a.rel='noopener noreferrer';inline(a,m[1],depth+1)}else if(/^[^:/\\?#]+\.md$/i.test(m[2])){const a=add(parent,'button');a.type='button';a.className='md-file-link';a.dataset.file=m[2];inline(a,m[1],depth+1)}else parent.append(doc.createTextNode(token))}last=match.index+token.length;
  }parent.append(doc.createTextNode(text.slice(last)));
 }
 const lines=String(source).replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').split('\n');let i=0;
 const cell=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split(/(?<!\\)\|/).map(t=>t.trim().replace(/\\\|/g,'|'));
 const mark=start=>{const n=root.lastChild;if(n&&n.dataset&&n.dataset.start===undefined){n.dataset.start=String(offset+start);n.dataset.end=String(offset+i)}};let begin=-1;
 while(i<lines.length){if(begin>=0)mark(begin);begin=-1;const line=lines[i];if(!line.trim()){i++;continue}begin=i;
  if(/^\s*(`{3,}|~{3,})/.test(line)){const fence=line.match(/^\s*(`{3,}|~{3,})(.*)$/);i++;const code=[];while(i<lines.length&&!lines[i].trim().startsWith(fence[1]))code.push(lines[i++]);if(i<lines.length)i++;const pre=add(root,'pre');const c=add(pre,'code',code.join('\n'));if(fence[2].trim())c.dataset.language=fence[2].trim();continue}
  const heading=line.match(/^(#{1,6})\s+(.+)$/);if(heading){inline(add(root,'h'+heading[1].length),heading[2]);i++;continue}
  if(/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)){add(root,'hr');i++;continue}
  if(i+1<lines.length&&line.includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i+1])){const table=add(add(root,'div'),'table');const head=add(add(table,'thead'),'tr');for(const c of cell(line))inline(add(head,'th'),c);i+=2;const body=add(table,'tbody');while(i<lines.length&&lines[i].includes('|')&&lines[i].trim()){const row=add(body,'tr');for(const c of cell(lines[i++]))inline(add(row,'td'),c)}continue}
  if(/^\s*>/.test(line)){const quote=[];while(i<lines.length&&/^\s*>/.test(lines[i]))quote.push(lines[i++].replace(/^\s*>\s?/,''));const b=add(root,'blockquote');b.append(...renderMarkdown(doc,quote.join('\n'),offset+i-quote.length).childNodes);continue}
  if(/^\s*(?:[-+*]|\d+[.)])\s+/.test(line)){const ordered=/^\s*\d/.test(line),list=add(root,ordered?'ol':'ul');while(i<lines.length&&/^\s*(?:[-+*]|\d+[.)])\s+/.test(lines[i])){let value=lines[i++].replace(/^\s*(?:[-+*]|\d+[.)])\s+/,'');const li=add(list,'li'),task=value.match(/^\[([ xX])\]\s+/);if(task){const box=add(li,'input');box.type='checkbox';box.disabled=true;box.checked=task[1]!==' ';box.dataset.line=String(offset+i-1);value=value.slice(task[0].length)}inline(li,value)}continue}
  const p=add(root,'p');inline(p,line);i++;while(i<lines.length&&lines[i].trim()&&!/^(#{1,6}\s|\s*>|\s*[-+*]\s|\s*\d+[.)]\s|\s*`{3,}|\s*~{3,})/.test(lines[i])&&!(i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1]))){add(p,'br');inline(p,lines[i++])}
 }
 if(begin>=0)mark(begin);
 return root;
}
