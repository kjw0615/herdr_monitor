// Inspect only the current footer, never matching quoted prompts or old history.
export function isPinnedCodexView(text){
 const footer=String(text).split(/\r?\n/).slice(-14).join('\n');
 return /^\s*(?:New activity\s*[·•]\s*)?(?:↓\s*)?Back to bottom\s*[·•]\s*esc\s*$/im.test(footer);
}
export async function readLatestScreen({hcCall,address,agent,status,followTerminal=true}){
 // Nonzero history reads may scroll the Codex application while reconstructing
 // its transcript. Poll the current screen only; never drive history navigation.
 let screen=JSON.parse(await hcCall(['read',address,'--json','--lines','0']));
 const wasPinned=agent==='codex'&&isPinnedCodexView(screen.text);
 if(wasPinned&&followTerminal&&status!=='blocked'){
  // Ctrl+End navigates; Esc could interrupt a running turn and is never used here.
  await hcCall(['keys',address,'ctrl+end']);
  screen=JSON.parse(await hcCall(['read',address,'--json','--lines','0']));
 }
 return {...screen,wasPinned,pinned:agent==='codex'&&isPinnedCodexView(screen.text)};
}
