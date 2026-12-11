import {DASHBOARD_STALE_MS} from '../shared/dashboard-events.mjs';
import {REQUEST_CSS,REQUEST_HTML,REQUEST_SCRIPT} from './request-page.js';
import {DESK_CSS,DESK_SCRIPT} from './window-desk.js';
import {ATTACH_CSS,ATTACH_SCRIPT} from './chat-attach.js';
import {CHAT_CSS,CHAT_SCRIPT} from './chat-cards.js';
import {BANNER_CSS,BANNER_SCRIPT} from './status-banner.js';
import {SESSION_MODELS} from '../shared/session-create.mjs';
export const HTML=String.raw`<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Session Desk · 원격 작업실</title><style>
__BASE_CSS__
aside{width:222px;padding:27px 20px}aside .eyebrow{margin-bottom:28px}main{margin-left:222px;max-width:none;padding:27px 30px}.project{margin-top:22px}aside .eyebrow{margin-bottom:20px}.side-status{display:flex;flex-direction:column;gap:8px;margin-bottom:18px}.side-status .pill{display:block;text-align:center;background:#2a4033;border-color:#49604e;color:#d9e8dc}.side-status .pill.live{color:#c9e99a}.side-status .pill.offline{color:#f0c987}.side-status .btn{text-align:center}.team-title{display:flex;align-items:center;gap:12px;min-width:0}.add-session{padding:5px 11px;font-size:12px}.add-field{border:0;padding:0;margin:0 0 14px;min-width:0}.add-field legend,.add-field>label[for]{display:block;font-size:12px;font-weight:650;margin-bottom:7px;padding:0}.add-opt{display:inline-flex;align-items:center;gap:6px;margin:0 16px 4px 0;font-weight:500!important;font-size:13px!important}.add-opt input{width:auto;margin:0}.add-warn{color:#a8622a;margin:6px 0 0}.add-status{min-height:20px;font-size:12px;margin:4px 0 12px}.add-status.err{color:#c0392b}.add-status.ok{color:#2f7d4f}#addName{width:100%}.side-conn{display:flex;gap:6px;align-items:stretch}.side-conn .pill{flex:1;min-width:0}.side-conn .reconnect{padding:4px 10px;min-width:34px;white-space:nowrap;font-size:12px;background:#2a4033;border-color:#49604e;color:#d9e8dc}.side-conn .reconnect:disabled{opacity:.8}aside .page-nav{display:flex;flex-direction:column;gap:6px;margin:0}aside .page-nav .btn{text-align:left;padding:6px 12px;font-size:13px;background:transparent;border-color:transparent;color:#d3e0d5}aside .page-nav .btn.active{background:#344b3d;color:var(--lime);border-color:#49604e}aside .project{margin-top:24px;padding-top:18px;border-top:1px solid #49604e}.side-theme{margin-top:auto;padding-top:20px}.side-theme .theme-control{justify-content:space-between;color:#b8c9bd}.side-theme .theme-control select{flex:1;max-width:120px}.sidebottom{margin-top:0;padding-top:14px;border-top:1px solid #49604e;margin-top:14px}@media(max-width:640px){body>aside{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px 12px;position:static;width:auto;padding:10px 14px;background:transparent;color:var(--ink)}aside>*:not(.side-status):not(.side-theme):not(.page-nav){display:none}.side-status{flex-direction:row;margin:0}.side-status .pill{background:var(--surface);color:var(--ink);border-color:var(--line)}aside .page-nav{flex-direction:row;flex:1 1 100%;order:-1}aside .page-nav .btn{background:var(--surface);color:var(--ink);border-color:var(--line)}aside .page-nav .btn.active{background:var(--green);color:#fff;border-color:var(--green)}.side-theme{margin:0;padding:0;margin-left:auto}.side-theme .theme-control{color:var(--muted)}}.quota{margin-top:25px;border-top:1px solid #49604e;padding-top:19px}.side-label,.quota h2{display:block;font-size:12px;font-weight:800;letter-spacing:1.5px;color:var(--lime);margin:0 0 10px;padding:1px 0 1px 9px;border-left:3px solid var(--lime);line-height:1.3}.side-menu-label{margin-top:2px}.quota-provider{margin:15px 0}.quota-provider strong{font-size:13px}.quota-row{font-size:11px;display:flex;justify-content:space-between;margin:6px 0 3px}.quota progress{width:100%;height:5px;accent-color:#c9e99a;display:block}.quota .small{color:#a5baab;font-size:10px}.quota .unavailable{color:#c3cfc5;font-size:11px}.sidebottom{padding-top:20px}.topline{margin-top:25px}.cards{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.card{min-height:73px;padding:13px 15px}.card .role{display:flex;align-items:center;gap:9px}.card .small{margin-left:16px}.workspace{margin-top:16px;grid-template-columns:minmax(0,1.6fr) minmax(300px,1fr)}.viewtools{display:flex;gap:8px}.btn.active{background:var(--green);color:white;border-color:var(--green)}.terminal-grid{display:grid;grid-template-columns:1fr;gap:12px}.session-panel{display:flex;flex-direction:column;min-width:0;min-height:0}.session-panel.selected{border-color:#75935c}.session-panel .terminal{flex:1;height:450px;min-height:0}.session-panel .panelhead{padding:12px 15px;gap:10px}.session-panel .panelhead button{font-size:11px;padding:5px 8px}.session-panel .terminalbar{padding:7px 15px}.session-panel .terminal{padding:16px}.workspace.all{display:block}.workspace.all .terminal-grid{grid-template-columns:repeat(var(--cols,3),minmax(0,1fr));height:calc(100dvh - 325px);min-height:440px;grid-auto-rows:minmax(0,1fr)}.workspace.all .session-panel .terminal{height:auto}.workspace.all #composePanel{margin-top:16px}.workspace.all .composer{display:grid;grid-template-columns:210px minmax(0,1fr) 175px;gap:16px;padding:15px 19px}.workspace.all textarea{height:78px;margin:0}.workspace.all .sendField{align-self:end}.workspace.all .composemeta{margin-bottom:0}.workspace.all .composer .hint,.workspace.all #notice{grid-column:1/-1;margin:0}.workspace.all #composePanel>.panelhead{display:none}.view-header{display:flex;align-items:center;justify-content:space-between;margin:0;font-size:12px;color:var(--muted)}.history{margin-top:18px}.history summary{list-style:none;cursor:pointer}.history summary::-webkit-details-marker{display:none}.history summary:after{content:'펼치기 / 접기';font-size:10px;color:var(--muted);margin-left:auto}.terminal-grid:empty:before{content:'위 세션 카드를 눌러 함께 볼 세션을 선택하세요. 연결된 세션이 없으면 PC 연결을 확인하세요.';padding:40px;color:var(--muted)}.quota-mobile{display:none}.small button{font-size:11px}.hint{line-height:1.6}.quota-reset{color:#c5d6c6}.panelhead h2{overflow-wrap:anywhere}.entry .status{min-width:100px}
@media(max-width:1200px){aside{width:190px;padding:25px 16px}main{margin-left:190px;padding:25px 20px}.workspace{grid-template-columns:1fr}.workspace.all .terminal-grid{grid-template-columns:repeat(2,minmax(0,1fr));min-height:600px;height:70dvh}.workspace.all .composer{grid-template-columns:180px minmax(0,1fr)}.workspace.all .sendField{grid-column:1/-1}.workspace.all .sendField button{width:auto;float:right}.cards{grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}}
@media(max-width:640px){main{margin:0;padding:20px 14px}.topline{align-items:start;gap:10px}.viewtools{flex-wrap:wrap;justify-content:end}.viewtools .btn{font-size:11px;padding:7px 9px}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.card{min-height:70px}.role{font-size:12px}.workspace.all .terminal-grid{grid-template-columns:1fr;height:auto;min-height:0}.workspace.all .session-panel{height:290px}.workspace.all .composer{display:block}.workspace.all .composer>div{margin-bottom:12px}.workspace.all .sendField button{width:100%;float:none}.workspace.all textarea{height:110px}.session-panel .terminal{height:390px}.quota-mobile{display:block;border:1px solid var(--line);border-radius:9px;padding:10px 13px;background:white;margin-top:17px;font-size:11px;color:var(--muted)}.quota-mobile .quota-row{display:inline-flex;gap:10px;margin-right:15px}.quota-mobile .quota-provider{margin:8px 0}.quota-mobile progress{display:none}.quota-mobile .small{font-size:10px}.terminalbar{overflow-wrap:anywhere}}

/* Each pane stays fixed-height; only its terminal output scrolls. */
.workspace.all .terminal-grid{height:auto;min-height:0;grid-auto-rows:500px;align-items:stretch}.workspace.all .session-panel{height:500px;max-height:500px;overflow:hidden}.workspace.all .session-panel .terminal{height:0;min-height:0;flex:1 1 0;overflow-y:auto;overscroll-behavior:contain}.session-panel .panelhead{flex-shrink:0}.session-panel .terminalbar{flex-shrink:0}
@media(max-width:640px){.workspace.all .terminal-grid{grid-auto-rows:340px}.workspace.all .session-panel{height:340px;max-height:340px}}

.session-panel .panelhead{flex-wrap:wrap}.session-panel .panelhead h2{flex:1 1 110px}.more{position:relative;flex-shrink:0;margin-left:auto}.session-panel .panelhead .more-button{font-size:16px;line-height:1;font-weight:700;padding:5px 10px;background:transparent;border-color:transparent;color:inherit}.session-panel .panelhead .more-button:hover,.session-panel .panelhead .more-button[aria-expanded="true"]{background:#7f8c8d38}.more-menu{position:absolute;z-index:40;top:calc(100% + 4px);right:0;display:flex;flex-direction:column;gap:5px;min-width:140px;padding:7px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);box-shadow:0 8px 22px #0002;cursor:default}.more-menu[hidden]{display:none}.session-panel .more-menu>.btn{width:100%;margin:0;text-align:left;white-space:nowrap;background:transparent;border-color:transparent;color:var(--ink)}.session-panel .more-menu>.btn.danger{color:#b4635c}.session-panel .more-menu>.btn:hover:not(:disabled){background:var(--surface-soft)}.session-panel .more-menu .view-tabs button[aria-pressed="true"]{background:var(--selection);color:var(--ink)}.more-menu>.view-tabs{display:flex}.more-menu>.view-tabs button{flex:1}.more-menu [hidden]{display:none}#addSession{white-space:nowrap}.quota-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.usage-refresh{width:26px;height:26px;flex-shrink:0;padding:0;border:1px solid currentColor;border-radius:7px;background:transparent;color:inherit;font-size:14px;line-height:1}summary .usage-refresh{margin-left:8px;vertical-align:middle}.usage-refresh.busy{animation:usage-spin 1s linear infinite}@keyframes usage-spin{to{transform:rotate(360deg)}}.reconnect-icon{display:inline-block;line-height:1}.reconnect[aria-busy="true"] .reconnect-icon{animation:usage-spin .9s linear infinite}.usage-note{margin:4px 0;font-size:11px;overflow-wrap:anywhere}.usage-note[hidden]{display:none}.usage-note.bad{color:#e0766c}.usage-note.warn{color:#c99a4a}.app-view,.close-session{white-space:nowrap}.btn.danger{color:#b13a30;border-color:#d9a29d}#closeConfirm{background:#b13a30;color:#fff;border-color:#b13a30}.close-warn{color:#b13a30;font-size:12px}.app-view-note{padding:6px 14px;font-size:12px;border-bottom:1px solid var(--line);flex-shrink:0;overflow-wrap:anywhere}.app-view-note[hidden]{display:none}.app-view-note.ok{color:#38694a}.app-view-note.warn{color:#9a6d31}.app-view-note.bad{color:#b13a30}

.workspace.individual .session-panel{height:500px;max-height:500px;overflow:hidden}.workspace.individual .session-panel .terminal{height:0;min-height:0;flex:1 1 0;overflow-y:auto}.workspace.individual .terminal-grid{grid-template-columns:1fr}.viewtools{flex-wrap:wrap;justify-content:flex-end}@media(min-width:961px){.workspace.individual{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(290px,1fr)}}@media(max-width:960px){.workspace.individual{grid-template-columns:1fr}}@media(max-width:640px){.workspace.individual .session-panel{height:340px;max-height:340px}}

.workspace.all .terminal-grid{grid-auto-rows:640px}.workspace.all .session-panel{height:640px;max-height:640px}.workspace.individual .session-panel{height:max(640px,calc(100dvh - 230px));max-height:none}@media(max-width:640px){.workspace.all .terminal-grid{grid-auto-rows:480px}.workspace.all .session-panel{height:480px;max-height:480px}.workspace.individual .session-panel{height:520px;max-height:520px}}
.session-panel .terminal{position:relative}.log-toggle{white-space:nowrap;font-size:11px}
.dot{width:9px;height:9px;flex:0 0 9px}.dot.status-connected{background:#419967}.dot.status-done{background:#3983df}.dot.status-disconnected{background:#d95252}.dot.status-working{background:#419967;animation:status-breathe 2s ease-in-out infinite}.dot.status-waiting{background:#d49b28;animation:status-blink 1.8s ease-in-out infinite}.dot.status-error{background:#d95252;animation:status-blink 1.2s ease-in-out infinite}.dot.status-starting{background:#8c9b93;animation:status-breathe 2s ease-in-out infinite}@keyframes status-breathe{0%,100%{opacity:.4;transform:scale(.85);box-shadow:0 0 0 0 #41996700}50%{opacity:1;transform:scale(1.15);box-shadow:0 0 0 5px #41996720}}@keyframes status-blink{0%,100%{opacity:1}50%{opacity:.3}}@media(prefers-reduced-motion:reduce){.dot{animation:none!important}}

:root{color-scheme:light;--surface:#ffffff;--surface-soft:#fafbf8;--selection:#e4eddb;--button:#ffffff;--primary-ink:#ffffff;--success:#38694a;--warning:#815b28}
:root[data-theme="dark"]{color-scheme:dark;--ink:#e5ece7;--muted:#a4b3aa;--bg:#101713;--line:#3c4e42;--green:#b7df8d;--lime:#d7ef9b;--surface:#1b2820;--surface-soft:#202f25;--selection:#30492e;--button:#25382b;--primary-ink:#17230f;--success:#9bd6ad;--warning:#f3cd86}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){color-scheme:dark;--ink:#e5ece7;--muted:#a4b3aa;--bg:#101713;--line:#3c4e42;--green:#b7df8d;--lime:#d7ef9b;--surface:#1b2820;--surface-soft:#202f25;--selection:#30492e;--button:#25382b;--primary-ink:#17230f;--success:#9bd6ad;--warning:#f3cd86}}
body{background:var(--bg);color:var(--ink)}.panel,dialog,.pill,.quota-mobile{background:var(--surface);color:var(--ink)}.card{background:var(--surface-soft)}.card.selected{background:var(--selection)}.btn{background:var(--button);color:var(--ink)}.btn.primary,.btn.active{background:var(--green);color:var(--primary-ink)}select,textarea{background:var(--surface-soft);color:var(--ink)}textarea::placeholder{color:var(--muted)}dialog pre{color:var(--ink)}.live{color:var(--success)}.offline,#notice,#confirmNotice{color:var(--warning)}.header-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10px}.theme-control{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--muted)}.theme-control select{width:auto;min-width:82px;padding:6px 8px;font-size:12px}@media(max-width:640px){header{flex-wrap:wrap}.header-actions{max-width:none;width:100%;justify-content:space-between;gap:7px}.theme-control{gap:4px}.theme-control select{min-width:70px}}
${REQUEST_CSS}
${CHAT_CSS}
${BANNER_CSS}
${DESK_CSS}
${ATTACH_CSS}
a.brand,a.mobilebrand{display:flex;align-items:center;gap:8px;color:inherit;text-decoration:none}a.brand{font-size:19px;letter-spacing:.5px;white-space:nowrap}.logo{width:26px;height:26px;flex:none;color:var(--lime)}a.mobilebrand{display:none}.switcher{position:relative;display:flex;align-items:center;gap:8px}.project-name{margin:2px 0}.project-name strong{flex:1;min-width:0;margin:0;overflow-wrap:anywhere}.switch-button{flex:none;display:grid;place-items:center;width:28px;height:28px;padding:0;border:1px solid var(--line);border-radius:8px;background:var(--surface-soft);color:var(--ink);cursor:pointer}.switch-button[hidden],.switch-menu[hidden]{display:none}.switch-button svg{width:16px;height:16px}.switch-button:hover,.switch-button[aria-expanded="true"]{border-color:#86a86a}aside .switch-button{background:#26382c;border-color:#49604e;color:#e3eee5}aside .switch-button:hover,aside .switch-button[aria-expanded="true"]{background:#2e4435;border-color:#b7df8d}.switch-menu{position:absolute;z-index:30;top:calc(100% + 6px);left:0;right:0;max-height:260px;overflow:auto;padding:5px;border:1px solid #49604e;border-radius:10px;background:#1f2f25;box-shadow:0 14px 34px #0008}.trail-row .switch-menu{right:auto;width:min(260px,100%)}.switch-menu button{display:block;width:100%;padding:8px 10px;border:0;border-radius:7px;background:none;color:#e3eee5;font:inherit;font-size:13px;text-align:left;overflow-wrap:anywhere;cursor:pointer}.switch-menu button:hover,.switch-menu button:focus-visible{outline:none;background:#33493a}:is(#switchDialog,#deleteDialog){box-sizing:border-box;width:min(340px,calc(100% - 32px));padding:18px 20px;border:1px solid #b7df8d;border-radius:0;background:#141e18;color:#e5ece7;box-shadow:0 20px 60px #000c;color-scheme:dark}:is(#switchDialog,#deleteDialog)::backdrop{background:#050906cc;backdrop-filter:blur(2px)}:is(#switchDialog,#deleteDialog) h2{margin:0 0 12px;font-size:17px;color:inherit}:is(#switchDialog,#deleteDialog) input{box-sizing:border-box;width:100%;font:inherit;padding:8px 10px;border:1px solid #3c4e42;border-radius:0;background:#0e1511;color:#e5ece7}:is(#switchDialog,#deleteDialog) input:focus{outline:2px solid #b7df8d;outline-offset:0}:is(#switchError,#deleteError){min-height:18px;margin:8px 0 0;font-size:12px;color:#f2807a}:is(#switchDialog,#deleteDialog) .actions{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}:is(#switchDialog,#deleteDialog) .actions .btn{width:auto;margin:0;padding:5px 16px;border:1px solid #3c4e42;border-radius:0;background:none;color:#e5ece7}:is(#switchDialog,#deleteDialog) .actions .primary{border-color:#b7df8d;background:#b7df8d;color:#17230f;font-weight:700}:is(#switchDialog,#deleteDialog) .actions .btn:disabled{opacity:.5;cursor:default}
#deleteDialog{border-color:#f2807a}#deleteWarn{margin:0 0 12px;font-size:12px;color:#f2807a;line-height:1.6}#deleteDialog .actions .primary{border-color:#f2807a;background:#f2807a;color:#2a0f0d}.project-delete{margin-top:8px;padding:5px 10px;border:1px solid #d9857f;border-radius:8px;background:transparent;color:#c0392b;font:inherit;font-size:11px;cursor:pointer}aside .project-delete{color:#f0a49e;border-color:#8a504c}.project-delete:hover:not(:disabled){background:#f2807a22;border-color:#f2807a}.project-delete:disabled{opacity:.45;cursor:default}.delete-mobile{display:none}@media(max-width:640px){.delete-mobile{display:flex;justify-content:flex-end;margin-top:16px}}
@media(min-width:641px){.trail-row .switch-button,.trail-row .switch-menu{display:none}}
.theme-control select{-webkit-appearance:none;appearance:none;border:1px solid var(--line);border-radius:10px;background:var(--surface-soft) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5 11 1.5' fill='none' stroke='%2386a86a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 10px center/10px 7px;color:var(--ink);padding:7px 28px 7px 11px;cursor:pointer;transition:border-color .15s,background-color .15s,box-shadow .15s}.theme-control select:hover{border-color:#86a86a}.theme-control select:focus-visible{outline:none;border-color:#b7df8d;box-shadow:0 0 0 3px #86a86a55}@media(min-width:641px){aside .theme-control select{background-color:#26382c;border-color:#49604e;color:#e3eee5}aside .theme-control select:hover{background-color:#2e4435;border-color:#86a86a}aside .theme-control select option{background:#1f2f25;color:#e3eee5}}
@media(max-width:640px){a.mobilebrand{display:flex;color:var(--green);margin-bottom:12px}a.mobilebrand .logo{color:var(--green)}.trail-row .eyebrow{margin:0}}
.card-wrap{display:flex;gap:6px;min-width:0}.card-wrap .card{flex:1;min-width:0}.order-tools{display:flex;gap:8px;flex-wrap:wrap}.order-tools[hidden],.order-bar [hidden]{display:none}.order-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:0}.order-bar #orderNote:not(:empty){margin-top:8px}.updated-inline{margin-left:10px;font-weight:400;white-space:nowrap}.topline{margin-bottom:10px}.viewtools{align-items:center}.order-tools{display:inline-flex;gap:8px;flex-wrap:wrap}.order-bar .small{flex:1;min-width:0}/* 넓은 화면: 바깥 스크롤 없이 화면 높이(100dvh)에 맞추고 내부 패널만 스크롤한다. */
@media(min-width:961px) and (min-height:500px){body{height:100dvh;overflow:hidden}aside{overflow-y:auto}main{height:100dvh;display:flex;flex-direction:column;overflow:hidden;padding-top:14px;padding-bottom:10px}main>*{flex-shrink:0}#monitorPage:not([hidden]){flex:1 1 0;min-height:0;display:flex;flex-direction:column}#monitorPage>*{flex-shrink:0}#monitorPage .cards{max-height:24dvh;overflow:auto}#monitorPage>.workspace{flex:1 1 0;min-height:0;margin-top:10px;grid-template-rows:minmax(0,1fr);gap:12px}#viewer{display:flex;flex-direction:column;min-height:0;min-width:0}#monitorPage #terminalGrid{flex:1 1 0;min-height:0;height:auto;overflow:auto}#monitorPage .workspace.individual .terminal-grid{grid-auto-rows:100%}#monitorPage .workspace.individual .session-panel{height:100%;min-height:0;max-height:none}#monitorPage .workspace.individual #composePanel{min-height:0;overflow:auto}#monitorPage .workspace.all{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}#monitorPage .workspace.all .terminal-grid{grid-auto-rows:minmax(340px,100%)}#monitorPage .workspace.all .session-panel{height:100%;min-height:0;max-height:none}#monitorPage .workspace.all #composePanel{margin:0;max-height:34dvh;overflow:auto}#monitorPage .workspace.all #composePanel .panelhead{display:none}#monitorPage .workspace.all .composer{padding:10px 14px}#monitorPage .workspace.all textarea{height:52px;min-height:52px}#monitorPage .foot{margin-top:6px}}
@media(min-width:641px){aside{padding-top:12px;padding-bottom:10px}aside .eyebrow{margin:2px 0 8px}aside .side-status{margin-bottom:6px;gap:6px}aside .side-label{margin:0 0 4px}aside .page-nav{gap:2px}aside .page-nav .btn{padding:4px 12px}aside .project{margin-top:8px;padding-top:8px}aside .project strong{margin:2px 0}aside .side-danger{margin-top:10px}aside .project-delete{display:block;width:100%;margin:0;padding:4px 9px}aside .quota{margin-top:8px;padding-top:8px}aside .quota h2{margin:0 0 4px}aside .quota-provider{margin:5px 0}aside .quota-row{margin:2px 0 1px}aside .quota progress{height:4px}aside .quota-reset{line-height:1.3}aside .side-theme{margin-top:auto;padding-top:8px}aside .theme-control select{padding-top:4px;padding-bottom:4px}}@media(min-width:641px) and (max-height:899px){aside .sidebottom{display:none}}@media(min-width:641px) and (max-height:780px){aside .eyebrow,aside .side-menu-label,aside .quota-reset{display:none}aside a.brand{margin-bottom:8px}aside .quota-provider{margin:3px 0}aside .quota-row{margin:1px 0}}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}@media(max-width:640px){.card-wrap{gap:4px}}header .side-status{flex-direction:row;align-items:center;margin:0 0 0 auto;gap:8px}header .side-status .pill,header .side-status .pill.live,header .side-status .pill.offline{background:var(--surface);color:var(--ink);border-color:var(--line);white-space:nowrap}header .side-status .pill.live{color:var(--green)}header .side-status .pill.offline{color:#a8761a}header .side-conn .reconnect{background:var(--surface);color:var(--ink);border-color:var(--line)}.card-rename{flex:1;min-height:32px;font-size:12px;white-space:nowrap}#renameDialog input{box-sizing:border-box;width:100%;font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface-soft);color:var(--ink)}#renameError{min-height:18px;margin:8px 0;font-size:12px}@media(min-width:641px) and (min-height:781px){aside .page-nav{gap:6px}aside .project{margin-top:18px;padding-top:14px}aside .quota{margin-top:18px;padding-top:14px}aside .quota-provider{margin:9px 0}}
.card-wrap{position:relative;flex-direction:column}.card-box{position:relative;display:flex;flex:1;min-width:0}.card-box .card{flex:1;min-width:0;padding-left:34px;padding-right:34px}.card-grip{position:absolute;z-index:2;left:3px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:28px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--muted);font:700 15px/1 system-ui;letter-spacing:-2px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.card-grip:hover:not(:disabled){background:#7f8c8d2b}.card-grip:disabled{opacity:.35;cursor:default}.card-wrap:has(.more-menu:not([hidden])){z-index:50}.card-more{position:absolute;z-index:3;top:3px;right:3px;margin:0}.card-more .more-button{width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--muted);font-size:15px;line-height:1;font-weight:700}.card-more .more-button:hover,.card-more .more-button[aria-expanded="true"]{background:#7f8c8d2b}.card-more .more-menu{min-width:112px}.card-more .more-menu>.btn{width:100%;min-height:36px;text-align:left;white-space:nowrap}.card-no{flex:none;display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#7f8c8d33;font-size:11px;font-weight:800;font-variant-numeric:tabular-nums}.card-wrap.dragging{z-index:30;opacity:.95;cursor:grabbing}.card-wrap.dragging .card{box-shadow:0 14px 30px #0005}.card-wrap.drop-before::before,.card-wrap.drop-after::after{content:"";position:absolute;top:0;bottom:0;width:4px;border-radius:2px;background:#5f9f3f;z-index:40}.card-wrap.drop-before::before{left:-7px}.card-wrap.drop-after::after{right:-7px}.card-rename{width:100%;min-height:32px;margin:0}#orderTools .btn{width:auto;margin:0;white-space:nowrap}.editing-sessions .card{cursor:default}.editing-sessions #composePanel,.editing-sessions .win-say{pointer-events:none;opacity:.45}#smartArrange[hidden]{display:none}#orderToast{position:fixed;z-index:60;left:50%;bottom:18px;transform:translateX(-50%);display:flex;align-items:center;gap:14px;max-width:calc(100% - 28px);box-sizing:border-box;padding:8px 8px 8px 16px;border-radius:12px;background:#1f2f25;color:#eef5ef;box-shadow:0 12px 30px #0006;font-size:13px;white-space:nowrap}#orderToast[hidden]{display:none}#orderUndo{min-height:36px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:#c9e99a;font:inherit;font-weight:800;cursor:pointer}#orderUndo:hover{background:#ffffff1f}@media(pointer:coarse){.card-grip{width:44px;left:0}.card-box .card{padding-left:46px;padding-right:46px}.card-more{top:0;right:0}.card-more .more-button{width:44px;height:44px}.card-more .more-menu>.btn,.card-rename,#orderUndo{min-height:44px}}
</style></head><body><aside><a class="brand" href="/" title="종합 상황판으로 이동"><svg class="logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 7.5V10M6.2 17.2 9 15M17.8 17.2 15 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><rect x="7.5" y="9.5" width="9" height="6.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10 11.8 1.5 1-1.5 1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="4.8" r="2.6" fill="currentColor"/><circle cx="4.6" cy="18.6" r="2.6" fill="currentColor"/><circle cx="19.4" cy="18.6" r="2.6" fill="currentColor"/></svg><span>SESSION DESK</span></a><div class="eyebrow">YOUR REMOTE WORKSPACE</div><div class="side-label side-menu-label">메뉴</div><nav class="page-nav"><a href="/" class="btn active" data-page="monitor">모니터링</a><a href="/requests" class="btn" data-page="requests">요청파일</a></nav><div class="project"><span class="side-label">WORKSPACE</span><div class="switcher project-name"><strong id="projectName">연결 대기</strong><button type="button" class="switch-button" aria-label="다른 프로젝트로 이동" title="다른 프로젝트로 이동" aria-haspopup="true" aria-expanded="false" hidden><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><div class="switch-menu" role="group" aria-label="프로젝트 목록" hidden></div></div></div><section class="quota" aria-label="계정 남은 사용량"><div class="quota-head"><h2>남은 사용량</h2><button type="button" class="usage-refresh" aria-label="모든 AI 남은 사용량 새로고침" title="모든 AI 남은 사용량을 다시 조회합니다" disabled>↻</button></div><p class="usage-note" role="status" hidden></p><div id="usage"></div></section><div class="side-theme"><label class="theme-control" for="theme">화면 테마<select id="theme" aria-label="화면 테마"><option value="system">자동</option><option value="light">라이트</option><option value="dark">다크</option></select></label></div><div class="side-danger"><button type="button" class="project-delete" disabled>프로젝트 삭제</button></div><div class="sidebottom">PRIVATE ACCESS<br>본인 계정 전용 작업실</div></aside><main><a class="mobilebrand" href="/"><svg class="logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 7.5V10M6.2 17.2 9 15M17.8 17.2 15 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><rect x="7.5" y="9.5" width="9" height="6.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10 11.8 1.5 1-1.5 1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="4.8" r="2.6" fill="currentColor"/><circle cx="4.6" cy="18.6" r="2.6" fill="currentColor"/><circle cx="19.4" cy="18.6" r="2.6" fill="currentColor"/></svg><span>SESSION DESK</span></a><header><div><div class="switcher trail-row"><div class="eyebrow" id="projectTrail">REMOTE WORKSPACE</div><button type="button" class="switch-button" aria-label="다른 프로젝트로 이동" title="다른 프로젝트로 이동" aria-haspopup="true" aria-expanded="false" hidden><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><div class="switch-menu" role="group" aria-label="프로젝트 목록" hidden></div></div></div><div class="side-status"><div class="side-conn"><span class="pill offline" id="connection">● 연결 확인 중</span><button class="btn reconnect" id="reconnect" type="button" title="최신 스냅샷 다시 불러오기" aria-label="새로고침(재연결)"><span class="reconnect-icon" aria-hidden="true">↻</span></button></div><a class="btn" id="loginLink" href="/signin-with-chatgpt?returnTo=%2F" hidden>로그인</a></div></header><div id="monitorPage"><details class="quota-mobile"><summary>남은 사용량 <button type="button" class="usage-refresh" aria-label="모든 AI 남은 사용량 새로고침" title="모든 AI 남은 사용량을 다시 조회합니다" disabled>↻</button></summary><p class="usage-note" role="status" hidden></p><div id="mobileUsage"></div></details><section aria-label="프로젝트 세션"><div class="topline"><div class="team-title"><h2 id="teamTitle" tabindex="-1">팀 세션 <span class="small" id="count">0개</span><span class="small updated-inline" id="updated">수신 대기</span></h2><button class="btn add-session desk-only" id="smartArrange" type="button" title="승인 필요 → 작업 중 → 대기·완료 순으로 큰 칸부터 배치">✨ 스마트 정렬</button></div><div class="viewtools"><button class="btn active" id="individualView" aria-pressed="true">개별 보기</button><button class="btn" id="allView" aria-pressed="false">전체 보기</button><button class="btn" id="singleView" aria-pressed="false">선택 보기</button><button class="btn" id="orderEdit" type="button" hidden>편집</button><span class="order-tools" id="orderTools" role="group" aria-label="세션 편집" hidden><button class="btn add-session" id="addSession" type="button" disabled>+ 세션 추가</button><button class="btn primary" id="orderSave" type="button">완료</button><button class="btn" id="orderReset" type="button">순서 초기화</button></span></div></div><div class="cards" id="cards"></div><div class="order-bar"><span class="small" id="orderNote" aria-live="polite"></span><span class="sr-only" id="orderLive" role="status" aria-live="polite"></span></div></section><div class="workspace individual" id="workspace"><section id="viewer" aria-label="세션 출력"><div class="view-header"><span class="sr-only" id="viewTitle">세션 출력</span></div><div class="terminal-grid" id="terminalGrid"></div></section><section class="panel" id="composePanel"><div class="panelhead"><h2>다음 작업 전달</h2><span class="small">PROMPT</span></div><div class="composer"><div class="targetField"><label for="target">받는 세션</label><select id="target"></select></div><div class="promptField"><label for="prompt">작업 내용</label><div class="attach-chips" id="attachChips"></div><textarea id="prompt" maxlength="8000" enterkeyhint="enter" placeholder="목표, 작업 범위, 완료 기준을 적어 주세요."></textarea><div class="composemeta"><button class="btn attach-button" id="attachButton" type="button" disabled title="PNG·JPEG·WebP, 최대 3장. 입력창에 Ctrl+V 로 붙여넣을 수도 있습니다.">📎 이미지</button><input type="file" id="attachFile" accept="image/png,image/jpeg,image/webp" multiple hidden><span id="saved">초안은 이 기기에 저장됩니다</span><span id="chars">0 / 8,000</span></div></div><div class="sendField"><button class="btn primary" id="preview" disabled>전송</button></div><div id="notice" role="status" aria-live="polite"></div></div></section></div><div class="delete-mobile"><button type="button" class="project-delete" disabled>프로젝트 삭제</button></div><footer class="foot"><span>◈ 본인 계정으로 보호되는 작업 공간</span><span>PC가 켜져 있고 연결되어 있어야 작업할 수 있습니다.</span></footer></div>${REQUEST_HTML}</main><dialog id="addDialog" aria-labelledby="addTitle"><form id="addForm" method="dialog" novalidate><h2 id="addTitle">세션 추가</h2><fieldset class="add-field"><legend>AI 종류</legend><label class="add-opt"><input type="radio" name="addAgent" value="antigravity" checked>안티그래비티</label><label class="add-opt"><input type="radio" name="addAgent" value="claude">클로드</label><label class="add-opt"><input type="radio" name="addAgent" value="codex">코덱스</label></fieldset><div class="add-field"><label for="addModel">모델</label><select id="addModel"></select></div><div class="add-field"><label for="addName">세션 이름</label><input id="addName" type="text" maxlength="80" autocomplete="off" placeholder="예: 클로드2"></div><fieldset class="add-field"><legend>권한 모드</legend><label class="add-opt"><input type="radio" name="addAccess" value="default" checked>기본</label><label class="add-opt"><input type="radio" name="addAccess" value="full">풀 액세스</label><p class="small add-warn" id="addWarn" hidden>풀 액세스는 확인 없이 파일·명령을 실행할 수 있습니다. 신뢰하는 프로젝트에서만 사용하세요.</p></fieldset><p id="addStatus" class="add-status" role="status" aria-live="polite"></p><div class="actions"><button class="btn" id="addCancel" type="button">취소</button><button class="btn primary" id="addSubmit" type="submit">세션 추가</button></div></form></dialog><dialog id="closeDialog" aria-labelledby="closeTitle" aria-describedby="closeText"><h2 id="closeTitle">세션 닫기</h2><p id="closeText"></p><p class="close-warn">실행 중인 AI가 종료되며 되돌릴 수 없습니다.</p><div class="actions"><button type="button" class="btn" id="closeCancel">취소</button><button type="button" class="btn danger" id="closeConfirm">세션 닫기</button></div></dialog><dialog id="switchDialog" aria-labelledby="switchTitle"><form id="switchForm"><h2 id="switchTitle"></h2><input type="password" id="switchPassword" autocomplete="current-password" aria-label="비밀번호" placeholder="비밀번호" required><p id="switchError" role="alert"></p><div class="actions"><button class="btn" id="switchCancel" type="button">취소</button><button class="btn primary" id="switchOk">확인</button></div></form></dialog><dialog id="deleteDialog" aria-labelledby="deleteTitle" aria-describedby="deleteWarn"><form id="deleteForm"><h2 id="deleteTitle"></h2><p id="deleteWarn">이 프로젝트의 세션 기록, 요청 파일 목록, 이벤트가 삭제되며 되돌릴 수 없습니다. PC의 파일은 지워지지 않지만, 삭제한 프로젝트는 PC에서 다시 연결해도 등록되지 않습니다.</p><input type="password" id="deletePassword" autocomplete="current-password" aria-label="비밀번호" placeholder="비밀번호" required><p id="deleteError" role="alert"></p><div class="actions"><button class="btn" id="deleteCancel" type="button">취소</button><button class="btn primary" id="deleteOk">삭제</button></div></form></dialog><dialog id="renameDialog" aria-labelledby="renameTitle"><form id="renameForm"><h2 id="renameTitle">세션 이름 변경</h2><input id="renameName" type="text" maxlength="80" autocomplete="off" aria-label="새 이름" required><p id="renameError" role="alert"></p><div class="actions"><button class="btn" id="renameCancel" type="button">취소</button><button class="btn primary" id="renameOk">저장</button></div></form></dialog><div id="orderToast" role="status" hidden><span id="orderToastText"></span><button type="button" id="orderUndo">되돌리기</button></div><dialog id="sendDialog" aria-labelledby="sendTitle"><h2 id="sendTitle">작업 전송 확인</h2><label>받는 세션</label><p id="confirmTarget"></p><label>작업 내용</label><pre id="confirmText"></pre><div class="attach-chips" id="confirmImages"></div><p id="confirmNotice" role="status" aria-live="polite"></p><div class="actions"><button class="btn" id="cancelSend" autofocus>취소</button><button class="btn primary" id="confirmSend">전송</button></div></dialog><script>
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const themeMedia=window.matchMedia?.('(prefers-color-scheme: dark)');
let themeMode='system';
function applyTheme(choice){themeMode=['system','light','dark'].includes(choice)?choice:'system';document.documentElement.dataset.theme=themeMode==='system'?(themeMedia?.matches?'dark':'light'):themeMode;$('theme').value=themeMode}
try{themeMode=localStorage.getItem('session-desk:theme')||'system'}catch{}applyTheme(themeMode);
$('theme').onchange=()=>{applyTheme($('theme').value);try{localStorage.setItem('session-desk:theme',themeMode)}catch{}};
themeMedia?.addEventListener?.('change',()=>{if(themeMode==='system')applyTheme('system')});

let stateETag='',stateKey='',viewSig='',viewAt=0,viewQueued=false;const viewerId=crypto.randomUUID(),inView=new Set();
let data=null,selected='',visibleIds=new Set(),mode='individual',pending=null,review=null,busy=false,polling=false,failedFetch=false,failCount=0,shownOnline=false,errorNotice='',refreshAgain=false,quickRefreshUntil=0,trackingCommand='',trackingSession='',screenPolling=false,trackingCapture='',serverOffset=0;
const statusName={queued:'PC 전달 대기',delivered:'입력 전달됨 · 이전 방식',submitted:'입력 제출 확인',accepted:'실행/접수 확인',failed:'전달 실패',uncertain:'실행 여부 확인 필요',expired:'대기 만료'};
function sessions(){return(data?.snapshot?.sessions||[]).filter(s=>s.state==='live').map(s=>({...s,id:s.id||s.address,label:s.label||data.roles?.[s.role]||s.name||s.role,name:s.name||s.role}))}
function online(){return !failedFetch&&!!data?.snapshot&&Date.now()+serverOffset-data.snapshot.updatedAt<${DASHBOARD_STALE_MS}}
function draftKey(id=selected){return 'session-desk:draft:'+(data?.snapshot?.project?.key||location.host)+':'+id}
function loadDraft(){try{$('prompt').value=localStorage.getItem(draftKey())||''}catch{$('prompt').value=''}pending=null;countChars()}
function countChars(){$('chars').textContent=$('prompt').value.length+' / 8,000'}
function pick(id){if(selected!==id){selected=id;loadDraft()}render();queueView()}
function toggleView(id){markSeen(id);if(desk.on){desk.open(id);return}if(mode==='individual'){pick(id);return}if(mode==='all'){mode='selection';visibleIds=new Set([id])}else if(visibleIds.has(id))visibleIds.delete(id);else visibleIds.add(id);pick(id)}
function hideView(id){if(mode==='all')visibleIds=new Set(sessions().map(s=>s.id));mode='selection';visibleIds.delete(id);render();queueView()}
function enable(){for(const b of document.querySelectorAll('.project-delete'))b.disabled=!(data?.auth===true&&data?.snapshot?.project?.key);updateUsageRefresh();updateAppViews();updateCloseButtons();desk.enable();const s=sessions().find(s=>s.id===selected);$('preview').disabled=busy||data?.auth!==true||!online()||!s?.canSend||s.state!=='live'||attach.preparing(selected)||!$('prompt').value.trim()&&!attach.items(selected).length;attach.main()}
// ── 앱으로 보기: 세션별 요청 상태는 receiptKey 로 보관해 다시 그려도 유지한다 ──
const appViews=new Map();
function updateAppViews(){for(const panel of document.querySelectorAll('.session-panel')){const s=sessions().find(s=>s.id===panel.dataset.sessionId),b=panel.querySelector('.app-view'),note=panel.querySelector('.app-view-note:not(.close-note)');if(!s||!b||!note)continue;
 const v=appViews.get(receiptKey(s));b.hidden=!/^t[0-9a-z]{1,32}$/.test(s.id);b.disabled=!!v?.busy||data?.auth!==true||!online()||s.state!=='live'||!s.canSend||!data?.snapshot?.project?.key;
 b.textContent=v?.busy?'앱에서 여는 중...':'앱으로 보기';note.hidden=!v?.text||b.hidden;const text=v?.text||'';if(note.textContent!==text)note.textContent=text;note.className='app-view-note'+(v?.cls?' '+v.cls:'')}}
async function openInApp(sessionId){const s=sessions().find(s=>s.id===sessionId),projectKey=data?.snapshot?.project?.key;if(!s||!projectKey)return;const key=receiptKey(s);if(appViews.get(key)?.busy)return;
 const show=(text,cls,busyNow)=>{const v={text,cls,busy:!!busyNow};appViews.set(key,v);updateAppViews();if(!busyNow&&cls==='ok')setTimeout(()=>{if(appViews.get(key)===v){appViews.delete(key);updateAppViews()}},8000)};
 const id=crypto.randomUUID();show('PC의 Herdr 앱에 요청하는 중...','',true);
 try{await api('/api/sessions/open-app',{id,projectKey,terminal:s.id,createdMs:s.createdMs});
  const until=Date.now()+90000;
  while(Date.now()<until){await new Promise(done=>setTimeout(done,1500));let v;try{const r=await fetch('/api/sessions/open-app?id='+id,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;v=await r.json()}catch{continue}
   const detail=v.detail||v.message||'';
   if(v.status==='accepted')return show('Herdr 앱에 표시했습니다. 앱에서 탭을 닫으면 세션이 종료됩니다.','ok');
   if(v.status==='failed')return show('앱으로 보기 실패'+(detail?': '+detail:''),'bad');
   if(v.status==='submitted'||v.status==='uncertain')return show(detail||'결과를 확인하지 못했습니다. PC의 Herdr 앱을 확인해 주세요.','warn')}
  show('응답이 없습니다. PC의 Herdr 앱을 확인해 주세요.','warn')
 }catch(e){show('앱으로 보기 실패: '+e.message,'bad')}}
// ── 세션 닫기: 확인창에서 승인한 대상(id·createdMs)에만 한 번 요청한다 ──
const closing=new Map();let closeTarget=null;
function updateCloseButtons(){for(const panel of document.querySelectorAll('.session-panel')){const s=sessions().find(s=>s.id===panel.dataset.sessionId),b=panel.querySelector('.close-session'),note=panel.querySelector('.close-note');if(!s||!b||!note)continue;
 const v=closing.get(receiptKey(s));b.hidden=!/^t[0-9a-z]{1,32}$/.test(s.id);b.disabled=!!v?.busy||data?.auth!==true||!online()||s.state!=='live'||!s.canSend||!data?.snapshot?.project?.key;
 b.textContent=v?.busy?'닫는 중...':'세션 닫기';note.hidden=!v?.text||b.hidden;const text=v?.text||'';if(note.textContent!==text)note.textContent=text;note.className='app-view-note close-note'+(v?.cls?' '+v.cls:'')}}
function askClose(sessionId){const s=sessions().find(s=>s.id===sessionId),projectKey=data?.snapshot?.project?.key;if(!s||!projectKey||$('closeDialog').open)return;
 closeTarget={id:s.id,createdMs:s.createdMs,projectKey,label:s.label,key:receiptKey(s)};
 $('closeText').textContent="'"+s.label+"' ("+(s.address||s.id)+') 세션을 정말 닫을까요?';$('closeDialog').showModal();$('closeCancel').focus()}
async function confirmClose(){const t=closeTarget;closeTarget=null;$('closeDialog').close();if(!t||closing.get(t.key)?.busy)return;
 const show=(text,cls,busyNow)=>{closing.set(t.key,{text,cls,busy:!!busyNow});updateCloseButtons();$('notice').textContent="'"+t.label+"' "+text};
 const s=sessions().find(s=>s.id===t.id&&s.createdMs===t.createdMs);if(!s||t.projectKey!==data?.snapshot?.project?.key)return show('대상 세션이 변경되어 닫지 않았습니다.','bad');
 const id=crypto.randomUUID();show('세션을 닫는 중...','',true);
 try{await api('/api/sessions/close',{id,projectKey:t.projectKey,terminal:t.id,createdMs:t.createdMs});
  const until=Date.now()+90000;
  while(Date.now()<until){await new Promise(done=>setTimeout(done,1500));let v;try{const r=await fetch('/api/sessions/close?id='+id,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;v=await r.json()}catch{continue}
   const detail=v.detail||v.message||'';
   if(v.status==='accepted'){show('세션을 닫았습니다.','ok');await refresh();setTimeout(refresh,3000);return}
   if(v.status==='failed')return show('세션 닫기 실패'+(detail?': '+detail:''),'bad');
   if(v.status==='uncertain'){show(detail||'종료 여부를 확인하지 못했습니다. 세션 목록을 확인해 주세요.','warn');return refresh()}}
  show('응답이 없습니다. 세션 목록에서 상태를 확인해 주세요.','warn')
 }catch(e){show('세션 닫기 실패: '+e.message,'bad')}}
$('closeCancel').onclick=()=>$('closeDialog').close();$('closeConfirm').onclick=confirmClose;$('closeDialog').onclose=()=>{closeTarget=null};
// ── 남은 사용량 수동 새로고침: 사이드바와 모바일 버튼이 한 상태를 공유한다 ──
let usageBusy=false,usageNote={text:'',cls:''};
function updateUsageRefresh(){const off=usageBusy||data?.auth!==true||!online()||!data?.snapshot?.project?.key;
 for(const b of document.querySelectorAll('.usage-refresh')){b.disabled=off;b.classList.toggle('busy',usageBusy)}
 for(const n of document.querySelectorAll('.usage-note')){n.hidden=!usageNote.text;if(n.textContent!==usageNote.text)n.textContent=usageNote.text;n.className='usage-note'+(usageNote.cls?' '+usageNote.cls:'')}}
async function refreshUsage(){const projectKey=data?.snapshot?.project?.key;if(usageBusy||!projectKey)return;
 const show=(text,cls,busyNow)=>{const v=usageNote={text,cls};usageBusy=!!busyNow;updateUsageRefresh();if(cls==='ok')setTimeout(()=>{if(usageNote===v){usageNote={text:'',cls:''};updateUsageRefresh()}},5000)};
 const id=crypto.randomUUID();show('사용량 조회 중...','',true);
 try{await api('/api/usage/refresh',{id,projectKey});
  const until=Date.now()+90000;
  while(Date.now()<until){await new Promise(done=>setTimeout(done,1500));let v;try{const r=await fetch('/api/usage/refresh?id='+id,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;v=await r.json()}catch{continue}
   const detail=v.detail||'';
   if(v.status==='accepted'){await refresh();setTimeout(refresh,3000);return show(detail||'사용량을 갱신했습니다.',detail?'warn':'ok')}
   if(v.status==='failed')return show('갱신 실패'+(detail?': '+detail:''),'bad');
   if(v.status==='uncertain')return show(detail||'갱신 여부를 확인하지 못했습니다.','warn')}
  show('응답이 없습니다. PC 연결을 확인해 주세요.','warn')
 }catch(e){show('갱신 실패: '+e.message,'bad')}}
for(const b of document.querySelectorAll('.usage-refresh'))b.onclick=e=>{e.preventDefault();e.stopPropagation();refreshUsage()};
function viewMode(v){mode=v;render();queueView()}
// 열린 세션의 AI 만 사용량을 보여 준다. 해당하는 세션이 없으면 셋 다 보여 준다.
function activeProviders(){const found=new Set(sessions().map(s=>s.agent==='antigravity'?'agy':s.agent)),all=['agy','claude','codex'],on=all.filter(n=>found.has(n));return on.length?on:all}
function usageDOM(target){
 const quotas=data?.snapshot?.usage||{},now=Date.now();
 const providers=activeProviders(),signature=providers.join()+'|'+JSON.stringify(quotas)+'|'+Object.values(quotas).map(v=>(v.windows||[]).map(w=>w.resetsAt>0&&w.resetsAt<=now).join(',')).join(';');
 if(target._usageSignature===signature)return;
 target._usageSignature=signature;target.replaceChildren();
 for(const [name,label] of [['agy','안티그래비티'],['claude','클로드'],['codex','코덱스']].filter(([n])=>providers.includes(n))){
  const v=quotas[name],div=el('div','','quota-provider');
  div.append(el('strong',label));
  const groups=new Map();
  for(const w of v?.windows||[]){
   if(w.label!=='5h'&&w.label!=='주간')continue;
   const group=w.group||'';
   if(name==='agy'&&!/^Gemini(?:\s|$)/i.test(group))continue;
   if(!groups.has(group))groups.set(group,new Map());
   groups.get(group).set(w.label,w);
  }
  if(!groups.size)div.append(el('div','사용량 미확인','unavailable'));
  for(const [group,windows] of groups){
   if(group&&name!=='agy')div.append(el('div',group,'small quota-group'));
   for(const [key,period] of [['5h','5시간'],['주간','주간']]){
    const w=windows.get(key),row=el('div','','quota-row');
    row.append(el('span',period),el('span',w?w.remainingPercent.toLocaleString('ko-KR',{maximumFractionDigits:1})+'% 남음':'미확인'));
    div.append(row);
    if(!w)continue;
    const bar=document.createElement('progress');
    bar.max=100;bar.value=w.remainingPercent;
    bar.setAttribute('aria-label',[label,group,period,'남은 사용량'].filter(Boolean).join(' '));
    div.append(bar);
    if(w.resetsAt>0)row.title=w.resetsAt<=now?'이전 값 · 갱신 대기':new Date(w.resetsAt).toLocaleString('ko-KR')+' 리셋';
    if(w.resetsAt>0)div.append(el('div',w.resetsAt<=now?'이전 값 · 갱신 대기':new Date(w.resetsAt).toLocaleString('ko-KR')+' 리셋','small quota-reset'));
   }
  }
  target.append(div);
 }
}
let fullLog=false;try{fullLog=localStorage.getItem('session-desk:full-log')==='1'}catch{}
let panelView='chat';try{if(localStorage.getItem('session-desk:view')==='raw')panelView='raw'}catch{}
// 동작 로그 최소 표시: 도구 실행의 상세 결과줄(⎿ └ │ ├)은 접고 실행 제목 한 줄만 남긴다. 대화 본문은 그대로 둔다.
function compactLines(lines){const out=[];let hidden=0,tool=false,detail=false;const flush=()=>{if(hidden&&out.length)out[out.length-1]={...out[out.length-1],t:out[out.length-1].t+' [+'+hidden+'줄]'};hidden=0};
 const header=/^\s*(?:[●•]\s+(?:[A-Z][A-Za-z]*\(|(?:Ran|Explored|Edited|Read|Searched|Added|Updated|Listed|Called)\b))/,bad=/error|fail|denied|permission|traceback|exception|오류|실패|거부/i;
 for(const l of lines){const line=l.t,mark=/^\s*[⎿└│├]/.test(line),fold=!bad.test(line)&&((/^\s*⎿/.test(line))||(tool&&mark)||(detail&&/^ {4,}\S/.test(line)));
  if(fold){detail=true;hidden++;continue}
  if(bad.test(line)&&(detail||mark)){flush();out.push(l);continue}
  detail=false;flush();tool=header.test(line);out.push(tool&&line.length>96?{...l,t:line.slice(0,95)+'…'}:l)}
 flush();return out}
function compactLog(text){return compactLines(String(text).split('\n').map((t,i)=>({id:i,t}))).map(l=>l.t).join('\n')}
// 세션별 수신 캡처 보존: 페이지를 연 뒤 수락한 원문 캡처 블록만 쌓는다(줄 겹침 추정·삭제 없음). 메모리 전용, 새로고침하면 사라진다.
const MAX_LINES=400,MAX_CHARS=60000,MAX_BUFFERS=20,SEP='── 화면 갱신 ──';
const buffers=new Map(),evictedKeys=new Set();let bufTick=0,lineSeq=0;
const splitLines=t=>String(t).split('\n').map(x=>({id:++lineSeq,t:x}));
const bufLines=b=>b.blocks.reduce((n,bl)=>n+bl.lines.length,0)+Math.max(0,b.blocks.length-1);
const bufChars=b=>b.blocks.reduce((n,bl)=>n+bl.lines.reduce((m,l)=>m+l.t.length,0),0)+SEP.length*Math.max(0,b.blocks.length-1)+bufLines(b);
function trimBuffer(b){const over=()=>bufLines(b)>MAX_LINES||bufChars(b)>MAX_CHARS;
 while(over()&&b.blocks.length>1){b.blocks.shift();b.trimmed=true}
 const bl=b.blocks[0];while(bl&&over()&&bl.lines.length>1){bl.lines.shift();b.trimmed=true}
 if(bl&&bl.lines.length===1&&bl.lines[0].t.length>MAX_CHARS){bl.lines[0]={...bl.lines[0],t:bl.lines[0].t.slice(-MAX_CHARS)};b.trimmed=true}}
function shownKeys(){return new Set([...$('terminalGrid').children].map(n=>n.dataset.key).filter(Boolean))}
const TR_MODE='bridge-captures-v1',trGen=new Map(),resetNote=new Set(),TR_LABEL={sending:'전달 중',submitted:'제출 확인(작업 시작은 미확인)',accepted:'접수 확인',uncertain:'전달 불확실(자동 재전송 안 함)',failed:'전달 실패'};
const isTr=s=>s&&s.transcript&&s.transcript.mode===TR_MODE;
// Server-kept captures (bridge-captures-v1): shown as received, no second accumulation in the browser.
function transcriptLines(s){const t=s.transcript,key=receiptKey(s),raw=String(s.text).split('\n');let ids=null;
 if(Array.isArray(t.blocks)){ids=[];t.blocks.forEach((bl,i)=>{if(i)ids.push('s'+bl[0]);for(let j=0;j<bl[1];j++)ids.push('b'+bl[0]+':'+(bl[2]+j))});if(ids.length!==raw.length)ids=null}
 const prev=trGen.get(key);if(prev&&prev!==t.generation)resetNote.add(key);trGen.set(key,t.generation);const gp='g'+String(t.generation).slice(-6)+':';
 const lines=[];
 if(t.reset||resetNote.has(key))lines.push({id:'n-reset',t:'… 수집이 다시 시작되어 이전 기록은 복구되지 않습니다 …'});
 else lines.push({id:'n-start',t:'… '+new Date(t.startedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' 이후 수집된 화면만 표시합니다 …'});
 if(t.truncated&&t.reason==='line')lines.push({id:'n-trunc',t:'… 일부 긴 줄은 길이 제한으로 잘렸습니다 …'});
 raw.forEach((x,i)=>lines.push({id:gp+(ids?ids[i]:'i'+i),t:x}));
 if(t.latestCommandId)lines.push({id:'n-req',t:'… 최근 요청: '+(TR_LABEL[t.delivery]||'상태 미확인')+(t.requestIncluded?'':' · 요청 본문은 상한으로 생략')+' · '+(t.answerObserved?'이후 새 출력 관찰됨 · 답변 여부 미확인':'이후 답변 미확인')+' …'});
 return lines}
function acceptCapture(s){
 if(isTr(s)){buffers.delete(receiptKey(s));return}
 if(!s||s.state!=='live'||typeof s.text!=='string'||!s.text)return;
 const key=receiptKey(s),at=Number(s.screenUpdatedAt)||0;let b=buffers.get(key);
 if(b&&((at&&at<=b.lastAt)||s.text===b.lastText))return;
 if(!b){b={blocks:[],lastAt:0,lastText:'',trimmed:false,reset:evictedKeys.delete(key),used:0};buffers.set(key,b)}
 b.blocks.push({id:++lineSeq,lines:splitLines(s.text)});b.lastText=s.text;if(at)b.lastAt=at;b.used=++bufTick;trimBuffer(b);
 if(buffers.size>MAX_BUFFERS){const keep=shownKeys();keep.add(key);const old=[...buffers].filter(([k])=>!keep.has(k)).sort((x,y)=>x[1].used-y[1].used)[0];if(old){buffers.delete(old[0]);evictedKeys.add(old[0])}}}
function ingestCaptures(){const all=data?.snapshot?.sessions||[];for(const s of all)acceptCapture(s);const alive=new Set(all.map(receiptKey));for(const k of [...buffers.keys()])if(!alive.has(k))buffers.delete(k)}
// 화면 표시 상한(MONITOR-06): 출력은 개행 기준 최근 VIEW_LINES 줄 + 맨 위 안내 1줄. 표시 배열만 자르며 원문·buffers·transcript 는 그대로다.
const VIEW_LINES=50,VIEW_NOTE='… 이전 기록은 상한으로 생략되었습니다 …';
// 모든 경로(서버/구 raw/빈)가 합류하는 단일 최종 cap. 메타·접기·요청 경고를 모두 끝낸 뒤 tail 하고, 안내 1줄만 앞에 붙인다.
function capLines(lines,s){
 if(!lines.length)lines=[{id:'empty',t:'아직 출력이 없습니다.'}];
 if(lines.length>VIEW_LINES){
  const inc=isTr(s)&&s.transcript.requestIncluded===true;
  if(inc)lines=lines.map(l=>l.id==='n-req'?{...l,t:l.t.replace(/ …$/,' · 요청 본문은 50줄 상한으로 보이지 않을 수 있음 …')}:l);
  lines=lines.slice(-VIEW_LINES)}
 return[{id:'n-cap',t:VIEW_NOTE},...lines]}
function sourceLines(s){let lines;
 if(isTr(s)&&s.text)lines=transcriptLines(s);
 else{
  if(!buffers.has(receiptKey(s)))acceptCapture(s);const b=buffers.get(receiptKey(s));
  if(b){b.used=++bufTick;lines=[];if(b.reset)lines.push({id:'n-reset',t:'… 기록이 초기화되었습니다 …'});b.blocks.forEach((bl,i)=>{if(i)lines.push({id:'s'+bl.id,t:SEP});lines.push(...bl.lines)})}
  else lines=s.text?splitLines(s.text):[]}
 return lines}
function displayLines(s){const lines=sourceLines(s);return capLines(lines.length&&!fullLog?compactLines(lines):lines,s)}
function setScroll(p,v){if(Math.abs((p.scrollTop||0)-v)<1)return;p.scrollTop=v}
function findAnchor(p){for(const c of p.children){const top=Number(c.offsetTop)||0,h=Number(c.offsetHeight)||0;if(top+h>(p.scrollTop||0))return{id:c.dataset.lid,off:(p.scrollTop||0)-top}}return null}
// 맨 아래 근처를 보고 있었다면 새 내용이 들어와도 맨 아래를 따라간다. 위를 읽는 중이면 그대로 둔다.
function atBottom(sc){return !!sc.clientHeight&&sc.scrollHeight-(sc.scrollTop||0)-sc.clientHeight<48}
function paintRaw(panel,s){const p=panel.querySelector('pre'),key=receiptKey(s);
 if(panel.dataset.key!==key){panel.dataset.key=key;panel._shown=null}
 const cols=Math.floor(Number(s.cols))||0;if(cols>=20&&cols<=500){p.style.setProperty('--tcols',String(cols));p.dataset.fit='1'}else{p.style.removeProperty('--tcols');delete p.dataset.fit}
 const lines=displayLines(s),sig=lines.map(l=>l.id+'\u0001'+l.t).join('\u0002');if(panel._shown===sig)return;
 const first=panel._shown===null,stick=!first&&atBottom(p),anchor=first||stick?null:findAnchor(p);
 const nodes=[];lines.forEach((l,i)=>{const sp=document.createElement('span');sp.dataset.lid=String(l.id);sp.textContent=l.t;nodes.push(sp);if(i<lines.length-1)nodes.push(document.createTextNode('\n'))});
 p.replaceChildren(...nodes);panel._shown=sig;
 if(stick)setScroll(p,p.scrollHeight);
 if(anchor){const el=[...p.children].find(c=>c.dataset.lid===String(anchor.id));if(el)setScroll(p,(Number(el.offsetTop)||0)+anchor.off)}}
// ── 대화 카드 보기(기본) / 터미널 원문 보기. 원문 pre 는 항상 갱신하고, 카드는 보이는 동안에만 다시 그린다 ──
function activeScroller(panel){return panelView==='chat'?panel.querySelector('.chatview'):panel.querySelector('pre')}
// ── 카드 헤더의 ··· 메뉴: 보기 방식·앱으로 보기·세션 닫기를 담는다 ──
function closeMenus(){for(const m of document.querySelectorAll('.more-menu')){m.hidden=true;m.previousElementSibling.setAttribute('aria-expanded','false')}}
function moreMenu(...items){const box=el('span','','more'),button=el('button','···','btn more-button'),menu=el('div','','more-menu');button.type='button';button.title='더 보기';button.setAttribute('aria-label','더 보기');button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');menu.setAttribute('role','group');menu.hidden=true;menu.append(...items);
 button.onclick=()=>{const open=menu.hidden;closeMenus();menu.hidden=!open;button.setAttribute('aria-expanded',String(open))};
 box.onkeydown=e=>{if(e.key==='Escape'&&!menu.hidden){e.stopPropagation();closeMenus();button.focus()}};box.append(button,menu);return box}
// 바깥을 누르거나 메뉴 항목을 고르면 닫는다.
document.addEventListener('click',e=>{if(!e.target.closest('.more-button'))closeMenus()});
document.addEventListener('scroll',()=>{if(document.querySelector('.card-more .more-menu:not([hidden])'))closeMenus()},true);
function viewTabs(panel){const w=document.createElement('span');w.className='view-tabs';w.setAttribute('role','group');w.setAttribute('aria-label','보기 방식');for(const [v,label] of [['chat','대화'],['raw','원문']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.view=v;b.onclick=()=>setView(v);w.append(b)}return w}
function setView(v){if(panelView===v)return;panelView=v;try{localStorage.setItem('session-desk:view',v)}catch{}render()}
function paintChat(panel,s){const c=panel.querySelector('.chatview'),texts=sourceLines(s).map(l=>l.t),sig=texts.join('\n');
 if(panel._chatSig===sig)return;
 const top=c.scrollTop||0,stick=panel._chatSig!==undefined&&atBottom(c);renderChatInto(c,panel,parseChat(texts,s.agent),s.label);panel._chatSig=sig;
 setScroll(c,stick?c.scrollHeight:top)}
// 패널을 처음 열거나 대화/원문 보기를 처음 볼 때 최신(맨 아래)으로 간다. 이후 갱신은 맨 아래를 보고 있을 때만 따라간다.
function scrollOnce(panel,s){const flag=panelView==='chat'?'_chatPlaced':'_rawPlaced',sc=activeScroller(panel);if(panel[flag]||!sc.clientHeight||!sourceLines(s).length)return;sc.scrollTop=sc.scrollHeight;panel[flag]=true}
// 상태 요약 배너: 상태 칩 + 마지막 화면 갱신 + 현재 작업/최근 응답 한 줄. 승인·입력 대기는 주황, 오류는 빨강으로 강조한다.
function paintBanner(panel,s){const b=panel.querySelector('.statusbanner');if(!b)return;
 const i=indicator(s);let label=i.label;
 if(s.status==='blocked')label='승인 필요';else if(['needs_input','waiting_for_input'].includes(s.status))label='입력 필요';else if(i.kind==='connected')label='대기 중';
 const ck=(s.text||'')+'\u0001'+(s.status||'');if(panel._sbKey!==ck){panel._sbKey=ck;panel._sbInfo=bannerInfo(s.text,s.status)}
 const info=panel._sbInfo||{tag:'',line:''},ago=fmtAgo(Number(s.screenUpdatedAt)||0,Date.now()+serverOffset);
 const sig=[i.kind,label,ago,info.tag,info.line].join('\u0001');if(b._sig===sig)return;b._sig=sig;
 b.className='statusbanner sb-'+i.kind;b.title=label+' · '+ago+(info.line?' · '+info.tag+': '+info.line:'');
 const chip=document.createElement('span');chip.className='sb-chip';chip.textContent='● '+label;
 const time=document.createElement('span');time.className='sb-time';time.textContent=ago;
 const line=document.createElement('span');line.className='sb-line';
 if(info.line){const tag=document.createElement('span');tag.className='sb-tag';tag.textContent=info.tag;line.append(tag,info.line)}else line.textContent='표시할 내용이 아직 없습니다';
 b.replaceChildren(chip,time,line)}
function paintPanel(panel,s){paintBanner(panel,s);const chat=panelView==='chat',p=panel.querySelector('pre'),c=panel.querySelector('.chatview');
 if(panel.dataset.key!==receiptKey(s)){panel._chatSig=undefined;panel._chatOpen=null;panel._chatPlaced=panel._rawPlaced=false}
 p.hidden=chat;c.hidden=!chat;const lb=panel.querySelector('.log-toggle');if(lb)lb.hidden=chat;
 for(const b of panel.querySelectorAll('.view-tabs button'))b.setAttribute('aria-pressed',String(b.dataset.view===panelView));
 paintRaw(panel,s);if(chat)paintChat(panel,s);scrollOnce(panel,s)}
function toggleLog(){fullLog=!fullLog;try{localStorage.setItem('session-desk:full-log',fullLog?'1':'0')}catch{}render()}
function updateLogButtons(){for(const b of document.querySelectorAll('.log-toggle')){b.textContent='동작 로그: '+(fullLog?'전체':'최소');b.setAttribute('aria-pressed',String(fullLog))}}
const seenMemory=new Map();
function receiptKey(s){return (data?.snapshot?.project?.key||location.host)+':'+s.id+':'+(s.createdMs||0)}
function completionToken(s){return s.completionId||'turn:'+Number(s.turn||0)}
function wasSeen(s){const key=receiptKey(s),token=completionToken(s);let stored=seenMemory.get(key);try{stored=stored||localStorage.getItem('session-desk:seen:'+key)}catch{}return stored===token||data?.seen?.[s.id+':'+(s.createdMs||0)]===token}
function indicator(s){if(!online()||s.state!=='live')return {kind:'disconnected',label:'연결 끊김'};if(['working','running'].includes(s.status))return {kind:'working',label:'작업 중'};if(['blocked','needs_input','waiting_for_input'].includes(s.status))return {kind:'waiting',label:'입력·승인 대기'};if(['error','failed'].includes(s.status))return {kind:'error',label:'오류'};if(['starting','connecting'].includes(s.status))return {kind:'starting',label:'연결 중'};if(s.status==='done'&&!wasSeen(s))return {kind:'done',label:'응답 완료'};return {kind:'connected',label:'연결됨'}}
function markSeen(id){const s=sessions().find(s=>s.id===id);if(!online()||s?.status!=='done'||s.state!=='live')return;const key=receiptKey(s),token=completionToken(s);seenMemory.set(key,token);try{localStorage.setItem('session-desk:seen:'+key,token)}catch{}if(s.completionId)api('/api/seen',{sessionId:id,completionId:s.completionId}).catch(()=>{});}
// ── 목록 순서: 이 브라우저에만 저장하는 식별자(id:createdMs) 배열. 본문·라벨·키 없음, 서버·다른 기기와 공유하지 않는다 ──
const ORDER_KEY='session-desk:order:',ORDER_MAX=200,ORDER_RAW_MAX=20000,ORDER_IDENT=/^[A-Za-z0-9_/-]{1,100}:\d{1,16}$/,ORDER_MISS=3;
let orderProject='',orderList=[],orderStored=false,orderMiss=new Map(),orderCounted=0,orderErr='',orderWanted=null;
// 순서는 바꾸는 즉시 저장하고, 직전 상태는 '되돌리기' 한 번을 위해서만 들고 있는다. 편집 모드는 이름 변경·세션 추가용이다.
let orderFocusLost=false,editing=false,editNote='',orderUndo=null,toastTimer=0,drag=null,menuIdent='';
const ORDER_MSG={read:'저장된 순서를 읽지 못해 기본 순서로 표시합니다.',save:'이 브라우저에 순서를 저장하지 못했습니다. 지금 화면에는 적용되지만 새로고침하면 이전 순서로 돌아갈 수 있습니다.',remove:'저장된 순서를 지우지 못했습니다. 지금은 기본 순서지만 새로고침하면 이전 순서가 다시 나타날 수 있습니다.'};
const EDIT_HINT='편집 중 · 이름 변경과 순서 변경은 바로 적용됩니다. 세션 선택과 입력은 잠시 꺼집니다.';
const identOf=s=>s.id+':'+(Number(s.createdMs)||0);
function orderLoad(pk){orderStored=false;let raw=null;
 try{raw=localStorage.getItem(ORDER_KEY+pk)}catch{orderErr='read';return[]}
 if(!raw||raw.length>ORDER_RAW_MAX)return[];
 let v=null;try{v=JSON.parse(raw)}catch{return[]}
 if(!v||v.v!==1||!Array.isArray(v.ids))return[];
 const out=[];for(const i of v.ids.slice(0,ORDER_MAX*2))if(typeof i==='string'&&ORDER_IDENT.test(i)&&!out.includes(i)&&out.length<ORDER_MAX)out.push(i);
 orderStored=out.length>0;return out}
function orderSave(){try{localStorage.setItem(ORDER_KEY+orderProject,JSON.stringify({v:1,ids:orderList.slice(0,ORDER_MAX)}));orderStored=true;if(orderErr==='save')orderErr=''}catch{orderErr='save'}}
// Called once per accepted /api/state response (not per render, not per screen refresh).
function orderReconcile(){const snap=data?.snapshot,pk=snap?.project?.key;if(!snap||!pk)return;
 if(orderProject!==pk){if(editing)endEdit();hideToast();orderProject=pk;orderErr='';orderMiss.clear();orderCounted=0;orderList=orderLoad(pk)}
 const live=sessions().map(identOf),known=new Set(orderList);
 for(const i of live)if(!known.has(i))orderList.push(i)
 if(failedFetch||!online()){orderMiss.clear();return}
 if(snap.updatedAt===orderCounted)return;
 orderCounted=snap.updatedAt;const liveSet=new Set(live);let pruned=false;
 for(const i of [...orderList]){if(liveSet.has(i)){orderMiss.delete(i);continue}const n=(orderMiss.get(i)||0)+1;if(n>=ORDER_MISS){orderList=orderList.filter(x=>x!==i);orderMiss.delete(i);pruned=true}else orderMiss.set(i,n)}
 if(pruned&&orderStored)orderSave()}
function orderedSessions(list=orderList){const ss=sessions();if(!orderProject||orderProject!==data?.snapshot?.project?.key)return ss;const idx=new Map(list.map((i,n)=>[i,n])),rank=(s,n)=>idx.has(identOf(s))?idx.get(identOf(s)):1e9+n;return ss.map((s,n)=>[s,rank(s,n)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])}
function orderDialogOpen(){return !!$('sendDialog').open}
function orderCanEdit(){return !!orderProject&&orderProject===data?.snapshot?.project?.key&&data?.auth===true}
function endEdit(){editing=false}
function startEdit(){if(editing||orderDialogOpen()||!orderCanEdit())return;closeMenus();editing=true;editNote='';
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();$('orderLive').textContent='편집을 시작했습니다.';render();focusEl($('orderSave'))}
function finishEdit(){if(!editing||orderDialogOpen())return;closeMenus();endEdit();$('orderLive').textContent='편집을 마쳤습니다.';render();afterEditFocus()}
function writeOrder(pk,cand,remove){try{if(remove)localStorage.removeItem(ORDER_KEY+pk);else localStorage.setItem(ORDER_KEY+pk,JSON.stringify({v:1,ids:cand.slice(0,ORDER_MAX)}));return true}catch{return false}}
function focusEl(e){if(e&&e.focus)e.focus()}
function afterEditFocus(){const b=$('orderEdit');if(b&&!b.hidden&&!b.disabled)focusEl(b);else focusEl($('teamTitle'))}
function hideToast(){orderUndo=null;clearTimeout(toastTimer);$('orderToast').hidden=true}
function showToast(text){$('orderToastText').textContent=text;$('orderToast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,8000)}
// cand 는 저장할 전체 식별자 배열. remove 면 저장을 지워 기본 순서로 돌아간다.
function commitOrder(cand,remove,announce){const undo={project:orderProject,list:orderList.slice(),stored:orderStored};
 const ok=writeOrder(orderProject,cand,remove);orderList=cand.slice(0,ORDER_MAX);orderStored=remove?false:ok&&cand.length>0;orderErr=ok?'':remove?'remove':'save';editNote='';
 for(const k of [...orderMiss.keys()])if(!cand.includes(k))orderMiss.delete(k);
 orderUndo=undo;showToast(ok?'순서가 저장됐어요':'순서를 바꿨지만 저장하지 못했어요');$('orderLive').textContent=announce;render()}
function undoOrder(){const u=orderUndo;hideToast();if(!u||u.project!==orderProject)return;
 const ok=writeOrder(u.project,u.list,!u.stored);orderList=u.list;orderStored=u.stored;orderErr=ok?'':'save';$('orderLive').textContent='순서를 되돌렸습니다.';render()}
// 화면에 보이는 세션의 순서(idents)를 바꾼다. 잠시 안 보이는 식별자의 자리는 그대로 둔다.
function applyVisible(idents,id,focusKind){const live=new Set(idents),slots=[];orderList.forEach((x,n)=>{if(live.has(x))slots.push(n)});
 let cand=orderList.slice();if(slots.length===idents.length)slots.forEach((n,k)=>{cand[n]=idents[k]});else cand=[...idents,...cand.filter(x=>!live.has(x))];
 const label=sessions().find(s=>identOf(s)===id)?.label||'';if(focusKind)orderWanted={ident:id,kind:focusKind};
 commitOrder(cand,false,label+'을(를) '+(idents.indexOf(id)+1)+'번째로 이동했습니다.')}
// 세션 하나를 to 번째(0부터) 자리로 옮긴다.
function moveSession(ident,to,focusKind){if(orderDialogOpen()||!orderCanEdit())return;const idents=orderedSessions().map(identOf),i=idents.indexOf(ident),j=Math.max(0,Math.min(idents.length-1,to));if(i<0||i===j)return;
 idents.splice(j,0,...idents.splice(i,1));applyVisible(idents,ident,focusKind)}
function resetOrder(){if(!editing||orderDialogOpen())return;commitOrder(sessions().map(identOf),true,'목록 순서를 기본으로 되돌렸습니다.')}
// ── 세션 이름 변경: PC 브릿지가 접수하면 화면을 다시 읽는다 ──
const canRename=s=>data?.auth===true&&online()&&s.state==='live'&&!!s.canSend&&/^t[0-9a-z]{1,32}$/.test(s.id);
let renameTarget=null,renaming=false;
function openRename(id){const s=sessions().find(s=>s.id===id),projectKey=data?.snapshot?.project?.key;if(!s||!projectKey||renaming||!canRename(s))return;
 renameTarget={terminal:s.id,createdMs:s.createdMs,projectKey,label:s.label};$('renameName').value=s.label;$('renameError').textContent='';$('renameOk').disabled=false;$('renameDialog').showModal();$('renameName').select()}
$('renameCancel').onclick=()=>$('renameDialog').close();
$('renameForm').onsubmit=async e=>{e.preventDefault();const t=renameTarget,displayName=$('renameName').value.trim();if(renaming||!t||!displayName)return;
 if(displayName===t.label){$('renameDialog').close();return}
 renaming=true;$('renameOk').disabled=true;$('renameError').textContent='PC에 반영하는 중…';
 try{const id=crypto.randomUUID();await api('/api/sessions/rename',{id,projectKey:t.projectKey,terminal:t.terminal,createdMs:t.createdMs,displayName},8000);
  const until=Date.now()+45000;let done=false;
  while(!done&&Date.now()<until){await new Promise(r=>setTimeout(r,1000));let v;try{const r=await fetch('/api/sessions/rename?id='+id,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;v=await r.json()}catch{continue}
   if(v.status==='accepted')done=true;else if(v.status==='failed'||v.status==='uncertain')throw Error(v.detail||'이름을 바꾸지 못했습니다.')}
  if(!done)throw Error('응답이 없습니다. PC 연결을 확인해 주세요.');
  $('renameDialog').close();$('orderLive').textContent='이름을 바꿨습니다.';await refresh();setTimeout(refresh,3000);
 }catch(x){$('renameError').textContent=x.message;$('renameOk').disabled=false}finally{renaming=false}};
// ── 그립 드래그(마우스는 바로, 터치는 길게 눌러서) ──
const cardWraps=()=>[...$('cards').children];
function clearMarks(){for(const w of cardWraps())w.classList.remove('drop-before','drop-after')}
function startDrag(){drag.active=true;
 // 스크롤할 것이 없을 때는 띄운 카드가 목록 밖으로 잘리지 않게 한다.
 const c=$('cards');if(c.scrollHeight<=c.clientHeight+1)c.style.overflow='visible';drag.wrap.classList.add('dragging');if(navigator.vibrate&&drag.touch)navigator.vibrate(15)}
function aimDrag(x,y){clearMarks();drag.to=null;let best=null,far=Infinity;
 for(const w of cardWraps()){const r=w.getBoundingClientRect(),dx=x-(r.left+r.width/2),dy=y-(r.top+r.height/2);
  // 끌고 있는 카드는 원래 자리를 기준으로 센다.
  const ox=w===drag.wrap?dx+drag.dx:dx,oy=w===drag.wrap?dy+drag.dy:dy,d=ox*ox+oy*oy;if(d<far){far=d;best=w}}
 if(!best||best===drag.wrap)return;const list=cardWraps(),from=list.indexOf(drag.wrap),at=list.indexOf(best),r=best.getBoundingClientRect(),column=list.every(w=>Math.abs(w.getBoundingClientRect().left-r.left)<2);
 const after=column?y>r.top+r.height/2:x>r.left+r.width/2;let to=at+(after?1:0);if(from<to)to--;if(to===from)return;
 drag.to=to;best.classList.add(after?'drop-after':'drop-before')}
function stopDrag(commit){const d=drag;if(!d)return;drag=null;clearTimeout(d.timer);clearMarks();$('cards').style.overflow='';d.wrap.classList.remove('dragging');d.wrap.style.transform='';
 if(d.active&&commit&&d.to!==null)moveSession(d.ident,d.to,'grip');else if(d.active)render()}
function bindGrip(grip,wrap,ident){
 grip.oncontextmenu=e=>e.preventDefault();
 grip.onpointerdown=e=>{if(drag||(e.pointerType==='mouse'&&e.button!==0)||orderDialogOpen()||!orderCanEdit())return;e.preventDefault();grip.focus();
  const touch=e.pointerType!=='mouse';drag={wrap,ident,touch,id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,active:false,to:null,timer:0};
  try{grip.setPointerCapture(e.pointerId)}catch{}if(touch)drag.timer=setTimeout(()=>{if(drag&&drag.wrap===wrap)startDrag()},350)};
 grip.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.active){if(Math.hypot(dx,dy)<(drag.touch?10:4))return;if(drag.touch){stopDrag(false);return}startDrag()}
  drag.dx=dx;drag.dy=dy;wrap.style.transform='translate('+dx+'px,'+dy+'px) scale(1.03)';aimDrag(e.clientX,e.clientY)};
 grip.onpointerup=e=>{if(drag&&e.pointerId===drag.id)stopDrag(true)};
 grip.onpointercancel=grip.onlostpointercapture=e=>{if(drag&&e.pointerId===drag.id)stopDrag(false)}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){e.preventDefault();stopDrag(false)}});
function cardWrap(s,i,ss,b){const w=el('div','','card-wrap'),box=el('div','','card-box'),ident=identOf(s),several=ss.length>1;w.dataset.sessionId=s.id;w.dataset.ident=ident;
 const grip=el('button','⋮⋮','card-grip');grip.type='button';grip.dataset.move='grip';grip.title='끌어서 순서 변경 (터치는 길게 누르기)';grip.setAttribute('aria-label',s.label+' 순서 변경 손잡이. 방향키로 이동');grip.disabled=!several;
 bindGrip(grip,w,ident);box.append(grip,b);
 const top=el('button','맨 위로','btn'),bottom=el('button','맨 아래로','btn');top.type=bottom.type='button';top.disabled=!several||i===0;bottom.disabled=!several||i===ss.length-1;
 top.onclick=()=>{closeMenus();menuIdent='';moveSession(ident,0,'more')};bottom.onclick=()=>{closeMenus();menuIdent='';moveSession(ident,ss.length-1,'more')};
 const more=moreMenu(top,bottom);more.classList.add('card-more');const mb=more.firstChild;mb.dataset.move='more';mb.setAttribute('aria-label',s.label+' 순서 메뉴');
 // 카드 목록은 스크롤 영역이라 안에 두면 잘린다. 메뉴만 화면 기준으로 띄운다.
 mb.addEventListener('click',()=>{const m=mb.nextElementSibling;if(m.hidden)return;const r=mb.getBoundingClientRect();m.style.position='fixed';m.style.right='auto';m.style.left=Math.max(4,r.right-m.offsetWidth)+'px';m.style.top=(r.bottom+4+m.offsetHeight>innerHeight?r.top-4-m.offsetHeight:r.bottom+4)+'px'});box.append(more);w.append(box);
 // 방향키: 카드(또는 손잡이)에 포커스가 있으면 한 칸씩 옮긴다.
 box.onkeydown=e=>{const step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!step||!several||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('.more'))return;e.preventDefault();moveSession(ident,i+step,e.target.classList.contains('card-grip')?'grip':'card')};
 if(editing){w.classList.add('editing');const r=el('button','이름 변경','btn card-rename');r.type='button';r.dataset.move='rename';r.setAttribute('aria-label',s.label+' 이름 변경');r.disabled=!canRename(s);r.onclick=()=>openRename(s.id);w.append(r)}
 return w}
// Focus is remembered only when it already sits on a card or move button, so polling never takes it from the prompt or dialog.
function captureCardFocus(){if(orderWanted)return orderWanted;const a=document.activeElement,w=a&&a.closest?a.closest('.card-wrap'):null;if(!w||!$('cards').contains(w))return null;return{ident:w.dataset.ident,kind:a.dataset?.move||'card'}}
function restoreCardFocus(f){if(!f||!f.ident)return;const w=cardWraps().find(n=>n.dataset.ident===f.ident);if(!w){orderFocusLost=true;return}
 let t=w.querySelector(f.kind==='card'?'.card':'[data-move="'+f.kind+'"]');if(!t||t.disabled)t=w.querySelector('.card');if(t&&t.focus)t.focus()}
// Panels are moved, never rebuilt (buffers and transcript state stay); their scroll positions are put back after the move.
function reorderPanels(grid,shown){const cur=[...grid.children].map(n=>n.dataset.sessionId),want=shown.map(s=>s.id);if(cur.length===want.length&&cur.every((x,i)=>x===want[i]))return;
 const m=new Map([...grid.children].map(n=>[n.dataset.sessionId,n])),saved=[...m.values()].flatMap(n=>[...n.querySelectorAll('pre.terminal,.chatview')].map(p=>[n,p,p.scrollTop||0]));
 for(const s of shown)if(m.has(s.id))grid.append(m.get(s.id));
 for(const [n,p,top] of saved)if(p)setScroll(p,top)}
function updateOrderUi(){const dlg=orderDialogOpen(),can=orderCanEdit();
 $('orderEdit').hidden=editing||!can;$('orderEdit').disabled=dlg;$('orderTools').hidden=!editing;
 for(const id of ['orderSave','orderReset'])$(id).disabled=dlg;
 // 편집 중에는 입력 영역을 잠근다. 스마트 정렬도 숨긴다.
 document.body.classList.toggle('editing-sessions',editing);$('smartArrange').hidden=editing;
 for(const box of document.querySelectorAll('#composePanel,.win-say'))box.inert=editing;
 $('orderNote').textContent=orderErr?ORDER_MSG[orderErr]:editing?EDIT_HINT:editNote;
 const a=document.activeElement;if(!editing&&!dlg&&a&&a.closest&&a.closest('#orderTools'))afterEditFocus();
 if(orderFocusLost){orderFocusLost=false;if(!dlg){if(editing)focusEl($('orderSave'));else afterEditFocus()}}
 orderWanted=null}
// 표시용 이름: default_settings -> DEFAULT SETTINGS
function projectTitle(name){return String(name||'').replace(/[-_]+/g,' ').trim().toUpperCase()}
function render(){
 window.syncRequestFiles?.(data?.snapshot);
 const cs=orderedSessions(),ss=cs;if(!cs.some(s=>s.id===selected)){selected=cs[0]?.id||'';loadDraft()}
 $('projectName').textContent=projectTitle(data?.snapshot?.project?.name)||'연결 대기';$('projectTrail').textContent='WORKSPACE / '+(projectTitle(data?.snapshot?.project?.name)||'연결 대기');
 shownOnline=online();$('connection').textContent=online()?'● PC 연결됨':'● PC 연결 대기';$('connection').className='pill '+(online()?'live':'offline');$('count').textContent=ss.length+'개';$('updated').textContent=data?.snapshot?'마지막 수신 '+new Date(data.snapshot.updatedAt).toLocaleTimeString('ko-KR'):'수신 대기';
 const cards=$('cards'),cardSignature=JSON.stringify(ss.map((s,i)=>[i,ss.length,editing,orderDialogOpen(),s.createdMs||0,s.id,s.label,indicator(s).kind,mode,desk.on,desk.on&&desk.excluded(s),mode==='individual'||desk.on?s.id===selected:mode==='all'||visibleIds.has(s.id),editing&&canRename(s)]));
 if(!drag&&!cards.querySelector('.more-menu:not([hidden])')&&cards._signature!==cardSignature){cards._signature=cardSignature;const keepFocus=captureCardFocus();cards.replaceChildren();for(const [si,s] of ss.entries()){const state=indicator(s),on=desk.on||mode==='individual'?s.id===selected:mode==='all'||visibleIds.has(s.id),b=el('button','','card'+((desk.on||mode!=='all')&&on?' selected':'')+(desk.on&&desk.excluded(s)?' excluded':''));b.dataset.sessionId=s.id;b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(si+1)+'번 '+s.label+' · '+state.label);let name=el('div','','role'),dot=el('span','','dot status-'+state.kind);dot.title=state.label;dot.setAttribute('aria-label',state.label);const no=el('span',String(si+1),'card-no');no.setAttribute('aria-hidden','true');name.append(no,dot,el('span',s.label));b.append(name,el('div',state.label,'small'));b.onclick=()=>{if(!editing)toggleView(s.id)};if(editing)b.setAttribute('aria-disabled','true');cards.append(cardWrap(s,si,ss,b))}restoreCardFocus(keepFocus)}
 $('loginLink').hidden=data?.auth!==false;for(const l of document.querySelectorAll('[data-page="requests"]'))l.hidden=data?.auth===false;
 const target=$('target');target.replaceChildren();for(const s of cs){let o=el('option',s.label+(s.canSend?'':' · 모니터링 전용'));o.value=s.id;target.append(o)}target.value=selected;
 $('workspace').className='workspace '+(mode==='individual'?'individual':'all');for(const [id,active]of [['allView',mode==='all'],['singleView',mode==='selection'],['individualView',mode==='individual']]){$(id).className='btn'+(active?' active':'');$(id).setAttribute('aria-pressed',String(active))}
 $('viewTitle').textContent=mode==='individual'?(ss.find(s=>s.id===selected)?.label||'세션')+' · 개별 보기':mode==='all'?'전체 세션 · 모든 세션을 동시에 표시합니다.':'선택 세션 '+ss.filter(s=>visibleIds.has(s.id)).length+'개 · 카드를 눌러 추가하거나 제외하세요.';
 const grid=$('terminalGrid'),shown=desk.on?desk.shown(ss):mode==='individual'?ss.filter(s=>s.id===selected):mode==='all'?ss:ss.filter(s=>visibleIds.has(s.id));grid.style.setProperty('--cols',Math.min(3,Math.max(1,Math.ceil(Math.sqrt(shown.length)))));
 const existing=new Map([...grid.children].map(n=>[n.dataset.sessionId,n]));for(const s of shown){let panel=existing.get(s.id);if(!panel){panel=el('section','','panel session-panel');panel.dataset.sessionId=s.id;let head=el('div','','panelhead'),title=el('h2',s.label),only=el('button','보기에서 제외','btn panel-exclude');only.type='button';only.onclick=()=>desk.on?desk.exclude(s.id):hideView(s.id);const logBtn=el('button','동작 로그: 최소','btn log-toggle');logBtn.type='button';logBtn.setAttribute('aria-pressed','false');logBtn.onclick=toggleLog;const appBtn=el('button','앱으로 보기','btn app-view');appBtn.type='button';appBtn.title='PC의 Herdr 앱에서 이 세션을 엽니다. 앱에서 탭을 닫으면 세션이 종료됩니다.';appBtn.onclick=()=>openInApp(s.id);const appNote=el('div','','app-view-note');appNote.setAttribute('role','status');appNote.hidden=true;const closeBtn=el('button','세션 닫기','btn danger close-session');closeBtn.type='button';closeBtn.onclick=()=>askClose(s.id);const closeNote=el('div','','app-view-note close-note');closeNote.setAttribute('role','status');closeNote.hidden=true;head.append(title,only,moreMenu(logBtn,appBtn,closeBtn,viewTabs(panel)));panel.append(head,appNote,closeNote,el('div','','statusbanner'),el('div','','terminalbar'),el('div','','terminal chatview'),el('pre','','terminal'));const chat=panel.querySelector('.chatview');chat.tabIndex=0;chat.onclick=()=>{markSeen(s.id);render()};const output=panel.querySelector('pre');output.tabIndex=0;output.onclick=()=>{markSeen(s.id);render()};grid.append(panel)}existing.delete(s.id);panel.className='panel session-panel'+(s.id===selected?' selected':'');panel.querySelector('h2').textContent=s.label;panel.querySelector('.panel-exclude').hidden=mode==='individual'&&!desk.on;panel.querySelector('.terminalbar').textContent=s.id+' / '+indicator(s).label+(s.canSend?'':' / 모니터링 전용');paintPanel(panel,s)}
 for(const p of existing.values()){viewObserver?.unobserve(p);inView.delete(p.dataset.sessionId);p.remove()};if(!desk.on)reorderPanels(grid,shown);updateOrderUi(cs);updateLogButtons();observePanels();usageDOM($('usage'));usageDOM($('mobileUsage'));desk.sync();
 enable();
}
async function api(path,b,timeout){const r=await fetch(path,{...(timeout?{signal:AbortSignal.timeout(timeout)}:{}),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});const v=await r.json();if(!r.ok)throw Error(v.error||'요청 실패');return v}
function mergeNewerScreens(next){for(const s of next?.snapshot?.sessions||[]){const old=data?.snapshot?.sessions?.find(v=>v.id===s.id&&v.createdMs===s.createdMs);if(s.state==='live'&&old&&(typeof s.text!=='string'||(old.screenUpdatedAt||0)>(s.screenUpdatedAt||0)))Object.assign(s,{text:old.text,transcript:old.transcript,screenUpdatedAt:old.screenUpdatedAt})}return next}
function visibleSessions(){if(desk.on)return desk.visible();if(document.hidden||location.pathname==='/requests'||$('monitorPage').hidden)return[];return sessions().filter(s=>(mode==='individual'?s.id===selected:mode==='all'||visibleIds.has(s.id))&&(!viewObserver||inView.has(s.id)))}
async function syncView(force=false){if(!data?.snapshot?.project?.key)return;const shown=visibleSessions().map(s=>({id:s.id,createdMs:s.createdMs})),sig=JSON.stringify([data.snapshot.project.key,shown]);if(!force&&sig===viewSig&&Date.now()-viewAt<10000)return;
 await api('/api/view',{viewerId,projectKey:data.snapshot.project.key,sessions:shown},4000);viewSig=sig;viewAt=Date.now()}
function queueView(){if(viewQueued||!data)return;viewQueued=true;setTimeout(async()=>{viewQueued=false;syncView().catch(()=>{});if(!polling)await refresh()},0)}
const viewObserver=typeof window.IntersectionObserver==='function'?new window.IntersectionObserver(entries=>{let changed=false;for(const e of entries){const id=e.target.dataset.sessionId,was=inView.has(id);if(e.isIntersecting)inView.add(id);else inView.delete(id);if(was!==inView.has(id))changed=true}if(changed)queueView()}):null;
function observePanels(){for(const p of $('terminalGrid').children)if(viewObserver&&!p._observed){p._observed=true;viewObserver.observe(p)}}
async function refreshTarget(){if(screenPolling||!trackingSession||!data?.snapshot||!visibleSessions().some(s=>s.id===trackingSession))return;screenPolling=true;const id=trackingSession,commandId=trackingCommand;try{const r=await fetch('/api/screen?sessionId='+encodeURIComponent(id)+'&commandId='+encodeURIComponent(commandId)+'&captureId='+encodeURIComponent(trackingCapture),{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('화면을 가져오지 못했습니다. 다시 확인 중입니다.');const v=await r.json();if(v.now)serverOffset=v.now-Date.now();const s=data.snapshot.sessions.find(s=>s.id===id&&s.createdMs===v.session?.createdMs);if(s&&(v.session.screenUpdatedAt||0)>=(s.screenUpdatedAt||0)){Object.assign(s,{text:v.session.text,transcript:v.session.transcript,status:v.session.status,completionId:v.session.completionId,screenUpdatedAt:v.session.screenUpdatedAt});acceptCapture(s);data.snapshot.updatedAt=Math.max(data.snapshot.updatedAt,v.updatedAt||0);render()}if(commandId===trackingCommand&&v.ack)$('notice').textContent=statusName[v.ack.status]||v.ack.status;if(trackingCapture&&v.receipt?.captureId===trackingCapture){$('notice').textContent='화면을 갱신했습니다.';trackingCapture=''}if(v.session?.status==='working')quickRefreshUntil=Date.now()+60000}catch(e){if(commandId===trackingCommand)$('notice').textContent=e.message}finally{screenPolling=false}}
function recover(){failCount=0;failedFetch=false;if(errorNotice&&$('notice').textContent===errorNotice)$('notice').textContent='';errorNotice=''}
function goHome(){window.location.href='/'}
async function refresh(){if(polling)return;polling=true;try{
 const visible=visibleSessions().map(s=>s.id+':'+s.createdMs).sort().join(','),key='/api/state'+(visible?'?visible='+encodeURIComponent(visible):'');
 const r=await fetch(key,{cache:'no-store',headers:stateKey===key&&stateETag?{'If-None-Match':stateETag}:{},signal:AbortSignal.timeout(8000)});
 const now=Number(r.headers?.get('X-Server-Now')),heartbeat=Number(r.headers?.get('X-Snapshot-At'));if(now)serverOffset=now-Date.now();
 if(r.status===304){if(data?.snapshot&&heartbeat)data.snapshot.updatedAt=heartbeat;const recovered=failedFetch;recover();if(recovered||online()!==shownOnline)render();else enable();return}
 if(r.status===404||r.status===410){goHome();return}
 if(!r.ok)throw Error(r.status===401?'로그인이 필요합니다. 페이지를 다시 열어 주세요.':'상태를 불러오지 못했습니다.');
 stateETag=r.headers?.get('ETag')||'';stateKey=key;const next=await r.json();if(data?.snapshot?.project?.key&&!next.snapshot){goHome();return}data=mergeNewerScreens(next);ingestCaptures();if(data.now)serverOffset=data.now-Date.now();recover();orderReconcile();render();
 }catch(e){
 // 일시 오류 한 번은 화면을 그대로 두고 곧바로 다시 시도한다. 연속 2회 실패해야 끊김으로 표시한다.
 if(++failCount<2){setTimeout(refresh,2000);return}
 failedFetch=true;orderMiss.clear();render();errorNotice=e.message;$('notice').textContent=errorNotice;$('connection').textContent='● 연결 끊김';$('connection').className='pill offline'
 }finally{polling=false;if(refreshAgain){refreshAgain=false;setTimeout(refresh,0)}}
}
$('target').onchange=()=>pick($('target').value);$('orderReset').onclick=resetOrder;$('orderEdit').onclick=startEdit;$('orderSave').onclick=finishEdit;$('orderUndo').onclick=undoOrder;$('allView').onclick=()=>viewMode('all');$('singleView').onclick=()=>viewMode('selection');$('individualView').onclick=()=>viewMode('individual');
$('prompt').oninput=()=>{pending=null;try{localStorage.setItem(draftKey(),$('prompt').value);$('saved').textContent='이 기기에 초안 저장됨'}catch{$('saved').textContent='초안 저장 불가'}countChars();enable()};
function previewPrompt(){if(busy||$('sendDialog').open||$('preview').disabled||!$('prompt').value.trim()&&!attach.items(selected).length)return;const s=sessions().find(s=>s.id===selected);review={sessionId:selected,createdMs:s.createdMs,sentValue:$('prompt').value,draftKey:draftKey(),text:$('prompt').value.trim(),files:[...attach.items(selected)]};attach.paint($('confirmImages'),review.files,'',0);$('confirmTarget').textContent=s.label+' / '+s.name+' ('+(s.address||s.id)+')';$('confirmText').textContent=review.text;$('confirmNotice').textContent='';$('sendDialog').showModal();render()}
function cancelSend(){if(busy)return;$('sendDialog').close();review=null;render();if(desk.on)desk.focus(selected);else $('preview').focus()}
async function submitPrompt(){if(busy||!review||!$('sendDialog').open)return;const approved=review,s=sessions().find(s=>s.id===approved.sessionId);if(data?.auth!==true||!online()||!s?.canSend||s.state!=='live'||s.createdMs!==approved.createdMs){$('confirmNotice').textContent='받는 세션의 연결 또는 권한이 바뀌었습니다. 취소 후 다시 확인해 주세요.';return}busy=true;$('preview').disabled=true;$('preview').textContent='전송 중…';$('confirmSend').disabled=true;$('cancelSend').disabled=true;$('confirmSend').textContent='전송 중…';const sentValue=approved.sentValue,sentDraftKey=approved.draftKey,files=approved.files;enable();try{const ids=await attach.upload(files);if(!pending||pending.sessionId!==approved.sessionId||pending.expectedCreatedMs!==approved.createdMs||pending.text!==approved.text||String(pending.attachmentIds||'')!==String(ids))pending={id:crypto.randomUUID(),sessionId:approved.sessionId,expectedCreatedMs:approved.createdMs,text:approved.text,...(ids.length?{attachmentIds:ids}:{})};const sent=pending;await api('/api/commands',sent);attach.sent(sentDraftKey,files);quickRefreshUntil=Date.now()+60000;trackingCommand=sent.id;trackingCapture='';trackingSession=sent.sessionId;const panel=[...$('terminalGrid').children].find(p=>p.dataset.sessionId===sent.sessionId);if(panel){const sc=activeScroller(panel);sc.scrollTop=sc.scrollHeight}try{if(localStorage.getItem(sentDraftKey)===sentValue)localStorage.removeItem(sentDraftKey)}catch{}if(selected===sent.sessionId&&$('prompt').value===sentValue){$('prompt').value='';$('saved').textContent='전송 완료';countChars()}$('notice').textContent='PC 전달 대기 · 터미널 화면 확인 중…';if(pending?.id===sent.id)pending=null;$('sendDialog').close();review=null;await refreshTarget();await refresh()}catch(e){if(e.message==='attachment_unavailable'){attach.expire(approved.files);e=Error('첨부 이미지가 만료됐습니다. 전송을 다시 눌러 주세요.')}$('notice').textContent=e.message;$('confirmNotice').textContent=e.message}finally{busy=false;$('preview').textContent='전송';$('confirmSend').textContent='전송';$('confirmSend').disabled=false;$('cancelSend').disabled=false;enable()}}
$('preview').onclick=previewPrompt;
// 확인창: 키보드는 Ctrl+Enter 로만 전송한다. 마우스 클릭은 detail 이 있고, 키보드로 누른 클릭은 0 이다.
$('confirmSend').onclick=e=>{if(!e||e.detail!==0)submitPrompt()};
$('sendDialog').onkeydown=e=>{if(e.key!=='Enter')return;if(e.ctrlKey||e.metaKey){e.preventDefault();if(!e.repeat)submitPrompt()}else if(e.repeat||e.target!==$('cancelSend'))e.preventDefault()};
$('cancelSend').onclick=cancelSend;
$('sendDialog').oncancel=e=>{e.preventDefault();cancelSend()};$('sendDialog').addEventListener('close',()=>render());
// Keep native textarea Enter/Shift+Enter and mobile return behavior as newlines.
$('prompt').onkeydown=()=>{};
let addBusy=false;
function addSessionEnabled(){const b=$('addSession');if(b)b.disabled=addBusy||data?.auth!==true||!online()||!data?.snapshot?.project?.key}
function addStatus(t,cls){const e=$('addStatus');e.textContent=t;e.className='add-status'+(cls?' '+cls:'')}
const SESSION_MODELS=${JSON.stringify(SESSION_MODELS)};
function fillModels(){const agent=document.querySelector('input[name=addAgent]:checked')?.value;$('addModel').replaceChildren(...(SESSION_MODELS[agent]||[]).map(m=>{const o=el('option',m.label);o.value=m.id;return o}))}
for(const r of document.querySelectorAll('input[name=addAgent]'))r.onchange=fillModels;
function openAdd(){if($('addSession').disabled||$('addDialog').open)return;$('addForm').reset();fillModels();$('addWarn').hidden=true;addStatus('');$('addSubmit').disabled=false;$('addCancel').disabled=false;$('addDialog').showModal();$('addName').focus()}
function closeAdd(){if(addBusy)return;$('addDialog').close()}
async function submitAdd(ev){ev.preventDefault();if(addBusy)return;
 const agent=document.querySelector('input[name=addAgent]:checked').value,fullAccess=document.querySelector('input[name=addAccess]:checked').value==='full',displayName=$('addName').value.trim();
 if(!displayName||displayName.length>80||displayName.startsWith('-')||/[\p{Cc}\p{Cf}]/u.test(displayName)){addStatus('세션 이름을 1~80자로 입력해 주세요. 맨 앞에 - 는 쓸 수 없습니다.','err');$('addName').focus();return}
 const key=data?.snapshot?.project?.key;if(!key||!online()){addStatus('PC 연결을 확인해 주세요.','err');return}
 const id=crypto.randomUUID();addBusy=true;$('addSubmit').disabled=true;$('addCancel').disabled=true;addSessionEnabled();addStatus('세션 생성 요청을 보내는 중…');
 let final=null;
 try{
  await api('/api/sessions/create',{id,projectKey:key,agent,displayName,fullAccess,model:$('addModel').value||'default'});
  addStatus('PC에서 세션을 만드는 중…');
  const end=Date.now()+90000;
  while(Date.now()<end){
   await new Promise(r=>setTimeout(r,1500));
   let v;try{const r=await fetch('/api/sessions/create?id='+encodeURIComponent(id));v=await r.json();if(!r.ok)throw Error(v.error||'조회 실패')}catch(e){if(Date.now()+3000>=end)throw e;continue}
   if(v.status&&v.status!=='pending'){final=v;break}
  }
 }catch(e){addStatus('요청 실패: '+(e&&e.message||'오류'),'err')}
 if(final){
  const ok=final.status==='accepted'||final.status==='submitted',detail=final.detail||final.message||'';
  addStatus((final.status==='accepted'?'세션이 만들어졌습니다.':final.status==='submitted'?'생성 요청이 제출되었습니다. 세션 확인 중입니다.':final.status==='uncertain'?'생성 여부가 불확실합니다. 세션 목록을 확인해 주세요.':'세션 생성에 실패했습니다.')+(detail?' '+detail:''),ok?'ok':'err');
  try{await refresh()}catch{}
 }else if(!$('addStatus').classList.contains('err'))addStatus('시간 안에 결과를 받지 못했습니다. 잠시 뒤 세션 목록을 확인해 주세요.','err');
 addBusy=false;$('addCancel').disabled=false;$('addSubmit').disabled=false;addSessionEnabled();
 if(final&&(final.status==='accepted'||final.status==='submitted'))setTimeout(()=>{if(!addBusy&&$('addDialog').open)$('addDialog').close()},1600);
}
$('addSession').onclick=openAdd;$('addCancel').onclick=closeAdd;$('addForm').onsubmit=submitAdd;
$('addDialog').addEventListener('cancel',e=>{if(addBusy)e.preventDefault()});
document.querySelectorAll('input[name=addAccess]').forEach(i=>i.onchange=()=>{$('addWarn').hidden=document.querySelector('input[name=addAccess]:checked').value!=='full'});
setInterval(addSessionEnabled,2000);addSessionEnabled();
// ↻: 로그인한 상태면 PC 브릿지에 즉시 동기화를 요청하고, 접수(accepted)되면 화면을 다시 읽는다.
async function requestSync(){const projectKey=data?.snapshot?.project?.key;if(data?.auth!==true||!projectKey)return true;
 try{const id=crypto.randomUUID();await api('/api/sync/refresh',{id,projectKey},8000);
  const until=Date.now()+15000;
  while(Date.now()<until){await new Promise(done=>setTimeout(done,1000));let v;try{const r=await fetch('/api/sync/refresh?id='+id,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)continue;v=await r.json()}catch{continue}
   if(v.status==='accepted')return true;if(v.status==='failed'||v.status==='uncertain')return false}
 }catch{}
 return false}
$("reconnect").onclick=async()=>{const b=$("reconnect");if(b.disabled)return;b.disabled=true;b.setAttribute("aria-busy","true");const shown=new Promise(done=>setTimeout(done,600));
 try{await requestSync();syncView(true).catch(()=>{});for(let i=0;i<20&&polling;i++)await new Promise(r=>setTimeout(r,150));await refresh()}catch{}
 await shown;b.removeAttribute("aria-busy");b.disabled=false};
// ── 프로젝트 전환: 목록은 /api/dashboard, 진입은 상황판과 같은 비밀번호 확인(POST /login)을 거친다 ──
const currentSlug=String(location.pathname||'').split('/')[1]||'';
let switchTarget='';
async function loadProjects(){
 // 문자열을 나눠 두어 프로젝트 경로(/<slug>/api/)로 바뀌지 않게 한다.
 try{const r=await fetch('/'+'api/dashboard',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)return;const others=((await r.json()).projects||[]).filter(p=>p.slug!==currentSlug);
  for(const box of document.querySelectorAll('.switcher')){const button=box.querySelector('.switch-button'),menu=box.querySelector('.switch-menu');if(!menu.hidden)continue;
   menu.replaceChildren(...others.map(p=>{const title=projectTitle(p.name||p.slug),b=el('button',title+(p.online?'':' · 끊김'));b.type='button';b.title='Ctrl+클릭: 새 탭에서 열기';
    b.onclick=e=>{closeSwitchers();if(e.ctrlKey||e.metaKey)openTab(p.slug);else openSwitch(p.slug,title)};return b}));button.hidden=!others.length}
 }catch{}}
function closeSwitchers(){for(const box of document.querySelectorAll('.switcher')){box.querySelector('.switch-menu').hidden=true;box.querySelector('.switch-button').setAttribute('aria-expanded','false')}}
// 새 탭은 그 탭에서 비밀번호를 확인한다.
function openTab(slug){window.open('/'+slug,'_blank','noopener')}
function openSwitch(slug,title){switchTarget=slug;$('switchTitle').textContent=title+' 모니터링 열기';
 $('switchPassword').value='';$('switchError').textContent='';$('switchOk').disabled=false;$('switchDialog').showModal();$('switchPassword').focus()}
for(const box of document.querySelectorAll('.switcher')){const button=box.querySelector('.switch-button'),menu=box.querySelector('.switch-menu');
 button.onclick=()=>{const open=menu.hidden;closeSwitchers();if(!open)return;menu.hidden=false;button.setAttribute('aria-expanded','true')};
 box.addEventListener('keydown',e=>{if(e.key!=='Escape'||menu.hidden)return;closeSwitchers();button.focus()});
 box.addEventListener('focusout',e=>{if(e.relatedTarget&&!box.contains(e.relatedTarget))closeSwitchers()})}
document.addEventListener('click',e=>{if(!e.target.closest('.switcher'))closeSwitchers()});
$('switchCancel').onclick=()=>$('switchDialog').close();
$('switchDialog').onclose=()=>{$('switchPassword').value=''};
$('switchForm').onsubmit=async e=>{e.preventDefault();$('switchOk').disabled=true;$('switchError').textContent='';const to='/'+switchTarget;
 try{
  // 303 을 따라가면 일회용 입장 쿠키가 먼저 소모되므로, 따라가지 않고 직접 이동한다.
  const r=await fetch('/login',{method:'POST',redirect:'manual',body:new URLSearchParams({password:$('switchPassword').value,returnTo:to})});
  if(r.type!=='opaqueredirect'){$('switchError').textContent=r.status===401?'비밀번호가 올바르지 않습니다.':'이동하지 못했습니다.';$('switchOk').disabled=false;$('switchPassword').select();return}
  $('switchDialog').close();location.assign(to);
 }catch{$('switchError').textContent='서버에 연결하지 못했습니다.';$('switchOk').disabled=false}};
loadProjects();setInterval(()=>{if(!document.hidden)loadProjects()},60000);
// ── 프로젝트 삭제: 비밀번호를 다시 확인한 뒤 서버 기록을 지우고 메인 화면으로 간다 ──
let deleteKey='';
for(const b of document.querySelectorAll('.project-delete'))b.onclick=()=>{const project=data?.snapshot?.project;if(data?.auth!==true||!project?.key)return;deleteKey=project.key;
 $('deleteTitle').textContent=projectTitle(project.name)+' 프로젝트 삭제';$('deletePassword').value='';$('deleteError').textContent='';$('deleteOk').disabled=false;$('deleteDialog').showModal();$('deletePassword').focus()};
$('deleteCancel').onclick=()=>$('deleteDialog').close();
$('deleteDialog').onclose=()=>{$('deletePassword').value=''};
$('deleteForm').onsubmit=async e=>{e.preventDefault();$('deleteOk').disabled=true;$('deleteError').textContent='';
 try{const r=await fetch('/api/project/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectKey:deleteKey,password:$('deletePassword').value}),signal:AbortSignal.timeout(20000)});
  const v=await r.json().catch(()=>({}));
  if(r.ok){window.location.href=v.redirectTo||'/';return}
  if(r.status===404||r.status===410){goHome();return}
  $('deleteError').textContent=v.error==='invalid_password'?'비밀번호가 올바르지 않습니다.':r.status===401?'로그인이 필요합니다. 페이지를 다시 열어 주세요.':r.status===409?'프로젝트 연결이 변경되었습니다. 새로고침 후 다시 시도해 주세요.':'삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  $('deleteOk').disabled=false;$('deletePassword').select();
 }catch{$('deleteError').textContent='서버에 연결하지 못했습니다.';$('deleteOk').disabled=false}};
var attach=chatAttach();var desk=windowDesk();
render();refresh().then(()=>queueView());setInterval(()=>{syncView(true).catch(()=>{});refresh()},10000);setInterval(()=>{if(Date.now()<quickRefreshUntil&&!document.hidden)refreshTarget()},500);document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(polling)refreshAgain=true;else refresh()}queueView()});
${CHAT_SCRIPT}
${BANNER_SCRIPT}
${DESK_SCRIPT}
${ATTACH_SCRIPT}
${REQUEST_SCRIPT}
</script></body></html>`;
