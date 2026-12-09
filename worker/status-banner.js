// 세션 패널 상단 한 줄 상태 요약 배너: 상태 칩 · 마지막 화면 갱신 시각 · 현재 작업/최근 응답 한 줄.
// bannerInfo/fmtAgo 는 순수 함수이며(parseChat 은 페이지 스크립트의 전역 함수, 테스트에서는 import) 함수 본문 그대로 CHAT_SCRIPT 처럼 페이지에 들어간다.
import {parseChat} from './chat-cards.js';

// 화면 텍스트와 상태로 "지금 하는 일 / 최근 응답" 한 줄을 고른다. 화면 캡처를 해석한 추정이다.
export function bannerInfo(text,status){
 const one=s=>String(s).replace(/\s+/g,' ').trim();
 const clip=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
 const firstLine=s=>one(String(s||'').split('\n').find(l=>l.trim())||'');
 let msgs=[];try{msgs=parseChat(String(text||'').split('\n'))}catch{}
 const working=status==='working'||status==='running';
 const show=m=>m.kind==='tool'?{tag:'작업',line:one(m.head)}
  :m.kind==='ai'?{tag:working?'작업':'응답',line:firstLine(m.text)}
  :m.kind==='hc'?{tag:'지시',line:(m.from?'['+m.from+'] ':'')+firstLine(m.text)}
  :{tag:'지시',line:firstLine(m.text)};
 let pick=null;
 if(working)pick=msgs.at(-1)||null;                                   // 작업 중: 가장 최근 항목(도구 실행 포함)
 else pick=[...msgs].reverse().find(m=>m.kind==='ai')||[...msgs].reverse().find(m=>m.kind==='tool')||msgs.at(-1)||null;
 const r=pick?show(pick):{tag:'',line:''};
 return {tag:r.tag,line:clip(r.line,140)};
}

export function fmtAgo(updatedAt,now){
 if(!updatedAt)return '갱신 시각 없음';
 const sec=Math.max(0,Math.round((now-updatedAt)/1000));
 if(sec<5)return '방금 갱신';
 if(sec<60)return sec+'초 전';
 if(sec<3600)return Math.floor(sec/60)+'분 전';
 return Math.floor(sec/3600)+'시간 전';
}

export const BANNER_SCRIPT=[bannerInfo,fmtAgo].map(f=>f.toString()).join('\n');

export const BANNER_CSS=String.raw`
.statusbanner{display:flex;align-items:center;gap:10px;min-width:0;padding:6px 14px;font-size:12px;line-height:1.5;border-bottom:1px solid var(--line);border-left:4px solid var(--sb,#8a948c);background:var(--sbbg,transparent);flex-shrink:0}
.statusbanner .sb-chip{font-weight:700;white-space:nowrap;color:var(--sb,var(--ink))}
.statusbanner .sb-time{color:var(--muted);white-space:nowrap}
.statusbanner .sb-line{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink)}
.statusbanner .sb-tag{color:var(--muted);margin-right:6px}
.sb-working{--sb:#5c8b44}
.sb-done{--sb:#3f8f78}
.sb-starting{--sb:#8a948c}
.sb-waiting{--sb:#d9791a;--sbbg:rgba(224,138,30,.16)}
.sb-error{--sb:#d6443a;--sbbg:rgba(214,68,58,.16)}
.sb-disconnected{--sb:#8a948c;opacity:.8}
@media(max-width:640px){.statusbanner{padding:6px 10px;gap:8px}.statusbanner .sb-time{display:none}}
`;
