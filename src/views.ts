import { esc, SANDBOX, type DocRow, type User } from "./lib";

// ---------------------------------------------------------------------------
// 見た目の土台（トークン・部品）。外部のフォントや CDN は使わない。
// ---------------------------------------------------------------------------

const CSS = `
:root{
  --bg:#f6f6f4;--surface:#fff;--surface-2:#f1f0ed;--hover:rgba(20,20,15,.05);
  --fg:#1c1c1a;--fg-2:#3b3b38;--muted:#6c6b66;--line:#e5e4e0;--line-2:#d2d1cb;
  --accent:#2f5fd0;--accent-h:#2550b8;--accent-fg:#fff;--accent-soft:rgba(47,95,208,.10);
  --danger:#c2362c;--danger-soft:rgba(194,54,44,.09);--ok:#1f9d55;
  --shadow-1:0 1px 2px rgba(20,20,15,.05);
  --shadow-2:0 2px 6px rgba(20,20,15,.05),0 10px 28px rgba(20,20,15,.08);
  --shadow-3:0 18px 50px rgba(20,20,15,.22);
  --av-s:52%;--av-l:87%;--av-fg:30%;
  --thumb-bg:#fff;
  color-scheme:light;
}
@media (prefers-color-scheme:dark){:root{
  --bg:#151514;--surface:#1f1f1d;--surface-2:#292927;--hover:rgba(255,255,255,.06);
  --fg:#ecebe7;--fg-2:#cfcec9;--muted:#9d9c96;--line:#30302d;--line-2:#42423e;
  --accent:#7393ff;--accent-h:#8ba6ff;--accent-fg:#0c1230;--accent-soft:rgba(115,147,255,.16);
  --danger:#f2766c;--danger-soft:rgba(242,118,108,.14);--ok:#43d184;
  --shadow-1:0 1px 2px rgba(0,0,0,.4);
  --shadow-2:0 4px 18px rgba(0,0,0,.45);
  --shadow-3:0 20px 60px rgba(0,0,0,.65);
  --av-s:32%;--av-l:31%;--av-fg:86%;
  color-scheme:dark;
}}
*{box-sizing:border-box}
[hidden]{display:none!important}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
h1,h2,h3{color:var(--fg);line-height:1.3;margin:0}
h1{font-size:26px;font-weight:700;letter-spacing:.01em}
h2{font-size:18px;font-weight:650}
h3{font-size:16px;font-weight:650}
p{margin:0 0 12px}
code,pre,kbd{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13.5px}
:not(pre)>code{background:var(--surface-2);padding:1px 6px;border-radius:5px}
.setup{margin:18px 0}
.setup pre{white-space:pre-wrap;font-size:13.5px;padding-right:96px}
.codebox{position:relative}
.copy-in{position:absolute;top:8px;right:8px;background:var(--surface);gap:6px}
pre{background:var(--surface-2);border:1px solid var(--line);padding:14px 16px;border-radius:10px;overflow:auto;line-height:1.6;margin:8px 0 4px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.muted{color:var(--muted)}
.sp{flex:1}
svg{flex:none}

/* ボタン */
.btn{font:inherit;font-size:14px;font-weight:550;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 15px;border-radius:9px;border:1px solid var(--line-2);background:var(--surface);color:var(--fg);cursor:pointer;white-space:nowrap;text-decoration:none;transition:background .12s,border-color .12s,box-shadow .12s}
.btn:hover{background:var(--surface-2);text-decoration:none}
.btn:focus-visible,.icon-btn:focus-visible,.tab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
.btn.primary:hover{background:var(--accent-h);border-color:var(--accent-h)}
.btn.danger{background:var(--danger);border-color:var(--danger);color:#fff}
.btn.danger:hover{filter:brightness(.94)}
.btn.ghost{border-color:transparent;background:transparent}
.btn.ghost:hover{background:var(--hover)}
.btn.sm{height:30px;padding:0 11px;font-size:13px;border-radius:8px}
.btn.lg{height:44px;padding:0 20px;font-size:15px;border-radius:10px}
.btn:disabled{opacity:.5;cursor:default;pointer-events:none}
.icon-btn{font:inherit;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:8px;border:0;background:transparent;color:var(--muted);cursor:pointer;flex:none;text-decoration:none}
.icon-btn:hover{background:var(--hover);color:var(--fg);text-decoration:none}
.link-btn{font:inherit;border:0;background:none;color:var(--accent);padding:0;cursor:pointer}
.link-btn:hover{text-decoration:underline}

/* 入力 */
.field{display:block;width:100%;font:inherit;color:var(--fg);background:var(--surface);border:1px solid var(--line-2);border-radius:9px;height:42px;padding:0 13px;outline:none;transition:border-color .12s,box-shadow .12s}
.field:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.label{display:block;font-size:13px;font-weight:600;color:var(--fg-2);margin:0 0 6px}

/* ヘッダー */
.top{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:saturate(1.4) blur(10px);-webkit-backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--line)}
.top-in{max-width:1148px;margin:0 auto;padding:0 24px;height:60px;display:flex;align-items:center;gap:28px}
.brand{display:inline-flex;align-items:center;gap:9px;font-weight:700;font-size:16px;color:var(--fg);letter-spacing:.01em}
.brand:hover{text-decoration:none}
.logo{width:28px;height:28px;border-radius:8px;background:var(--accent);color:var(--accent-fg);display:inline-flex;align-items:center;justify-content:center}
.nav{display:flex;gap:4px}
.nav a{color:var(--muted);font-size:14.5px;font-weight:550;padding:6px 12px;border-radius:8px}
.nav a:hover{color:var(--fg);background:var(--hover);text-decoration:none}
.nav a.on{color:var(--fg);background:var(--surface-2)}
.userbtn{border:0;background:none;padding:2px;border-radius:50%;cursor:pointer;display:inline-flex}
.userbtn:hover{box-shadow:0 0 0 3px var(--hover)}
.wrap{max-width:1148px;margin:0 auto;padding:32px 24px 96px}
.wrap.narrow{max-width:820px}
.pagehead{display:flex;align-items:center;gap:16px;margin-bottom:24px;flex-wrap:wrap}
.lead{color:var(--muted);font-size:15px;margin:8px 0 0}
.crumb{display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:14px;margin:0 0 14px}
.crumb:hover{color:var(--fg);text-decoration:none}

/* タブ */
.tabs{display:flex;gap:6px;border-bottom:1px solid var(--line);flex:1;min-width:0}
.tab{font:inherit;font-size:16px;font-weight:600;color:var(--muted);background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;padding:10px 6px 12px;margin-right:18px;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.tab:hover{color:var(--fg)}
.tab[aria-selected=true]{color:var(--fg);border-bottom-color:var(--fg)}
.count{font-size:12.5px;font-weight:600;color:var(--muted);background:var(--surface-2);border-radius:999px;padding:0 8px;line-height:20px}
.tabbar{display:flex;align-items:flex-end;gap:16px;margin-bottom:26px}
.tabbar .btn{margin-bottom:9px}

/* カード一覧 */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:22px}
.doc{position:relative;background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:var(--shadow-1);transition:box-shadow .15s,border-color .15s}
.doc:hover{box-shadow:var(--shadow-2);border-color:var(--line-2)}
.doc:has(.doc-link:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
.doc-link{position:absolute;inset:0;z-index:1}
.doc-link:focus{outline:none}
.thumb{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--thumb-bg);border-bottom:1px solid var(--line)}
.thumb iframe{position:absolute;top:0;left:0;width:1200px;height:750px;border:0;transform-origin:0 0;transform:scale(var(--scale,.21));pointer-events:none;background:#fff}
.thumb .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--line-2)}
.doc-meta{padding:12px 10px 13px 15px}
.doc-row{display:flex;align-items:center;gap:6px}
.doc-title{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.doc-row .icon-btn{position:relative;z-index:2;width:30px;height:30px;margin:-4px 0}
.doc-sub{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:13px;color:var(--muted);min-height:24px;padding-right:6px}
.doc-sub .who{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.doc-sub time{white-space:nowrap}
.dot{color:var(--line-2)}

/* アバター */
.av{--sz:24px;width:var(--sz);height:var(--sz);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:calc(var(--sz)*.46);font-weight:650;line-height:1;flex:none;background:hsl(var(--h,220) var(--av-s) var(--av-l));color:hsl(var(--h,220) 45% var(--av-fg));user-select:none}
.av.g{border-radius:30%}
.av.xs{--sz:20px}.av.md{--sz:32px}.av.lg{--sz:38px}
.avs{display:inline-flex;align-items:center}
.avs .av{box-shadow:0 0 0 2px var(--surface)}
.avs .av+.av{margin-left:-6px}
.av.more{background:var(--surface-2);color:var(--muted);font-size:10.5px}

/* 空の状態 */
.empty{border:1.5px dashed var(--line-2);border-radius:16px;padding:52px 24px;text-align:center;background:var(--surface)}
.empty .ill{width:56px;height:56px;border-radius:16px;background:var(--accent-soft);color:var(--accent);display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px}
.empty h2{margin-bottom:8px}
.empty p{color:var(--muted);max-width:460px;margin:0 auto 20px}
.hint{display:flex;gap:14px;text-align:left;max-width:560px;margin:30px auto 0;padding:16px 18px;border-radius:12px;background:var(--surface-2);font-size:14px}
.hint .ic{color:var(--accent);margin-top:2px}
.hint b{display:block;margin-bottom:2px}
.hint p{margin:0;color:var(--fg-2);max-width:none}

/* ドロップの全面表示 */
.dropzone{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:color-mix(in srgb,var(--accent) 14%,color-mix(in srgb,var(--bg) 80%,transparent));backdrop-filter:blur(2px)}
.dropzone.on{display:flex}
.dropzone .box{border:2.5px dashed var(--accent);border-radius:22px;padding:48px 64px;text-align:center;background:var(--surface);box-shadow:var(--shadow-3);color:var(--fg)}
.dropzone .box .ill{color:var(--accent);margin-bottom:10px}
.dropzone .box b{display:block;font-size:20px;margin-bottom:4px}

/* メニュー */
.menu{position:fixed;z-index:80;min-width:208px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-2);padding:6px;animation:pop .12s ease-out}
.menu-item{font:inherit;font-size:14px;display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:var(--fg);padding:8px 10px;border-radius:7px;cursor:pointer;text-align:left}
.menu-item:hover,.menu-item:focus-visible{background:var(--hover);outline:none}
.menu-item .ic{color:var(--muted);display:inline-flex}
.menu-item.danger,.menu-item.danger .ic{color:var(--danger)}
.menu-sep{height:1px;background:var(--line);margin:6px 4px}
.menu-head{padding:8px 10px 10px;font-size:13px;color:var(--muted);border-bottom:1px solid var(--line);margin-bottom:6px;word-break:break-all}
.menu-head b{display:block;color:var(--fg);font-size:14px}
@keyframes pop{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}

/* ダイアログ */
dialog.dlg{border:0;padding:0;border-radius:16px;background:var(--surface);color:var(--fg);box-shadow:var(--shadow-3);width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:visible}
dialog.dlg.wide{width:min(600px,calc(100vw - 32px))}
dialog.dlg::backdrop{background:rgba(15,15,12,.42)}
dialog.dlg[open]{animation:pop .14s ease-out}
.dlg-in{display:flex;flex-direction:column;max-height:calc(100vh - 48px)}
.dlg-head{display:flex;align-items:center;gap:10px;padding:20px 20px 4px 24px}
.dlg-head h2{flex:1;min-width:0;font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlg-body{padding:12px 24px 8px}
.dlg-body>p{color:var(--fg-2)}
.dlg-foot{display:flex;justify-content:flex-end;gap:10px;padding:14px 24px 22px}

/* チップ入力 */
.chipwrap{position:relative}
.chipbox{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:46px;padding:6px 8px;border:1px solid var(--line-2);border-radius:10px;background:var(--surface);cursor:text;transition:border-color .12s,box-shadow .12s}
.chipbox:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.chip-in{flex:1;min-width:140px;border:0;outline:none;background:none;font:inherit;color:var(--fg);height:32px;padding:0 6px}
.tok{display:inline-flex;align-items:center;gap:6px;max-width:100%;height:30px;padding:0 4px 0 5px;border-radius:999px;background:var(--surface-2);border:1px solid var(--line);font-size:14px}
.tok-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tok.bad{background:var(--danger-soft);border-color:var(--danger);color:var(--danger)}
.tok-x{border:0;background:none;color:var(--muted);width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.tok-x:hover{background:var(--hover);color:var(--fg)}
.suggest{position:absolute;z-index:5;left:0;right:0;top:calc(100% + 6px);background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-2);padding:6px;max-height:300px;overflow:auto}
.sg-h{font-size:12px;font-weight:600;color:var(--muted);padding:6px 10px 4px}
.sg{display:flex;align-items:center;gap:11px;padding:7px 10px;border-radius:8px;cursor:pointer}
.sg:hover{background:var(--hover)}
.sg.on{background:var(--accent-soft)}
.sg-t{min-width:0;line-height:1.35}
.sg-t div:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sg-s{font-size:12.5px;color:var(--muted)}
.chip-err{color:var(--danger);font-size:13px;margin:6px 2px 0}

/* トグル */

/* 共有ダイアログ */
.share-act{display:flex;align-items:center;gap:12px;margin-top:14px;flex-wrap:wrap}
.share-hint{font-size:13px;color:var(--muted);margin:8px 2px 0}
.sec-h{font-size:13.5px;font-weight:650;color:var(--fg-2);margin:22px 0 6px}
.people{display:flex;flex-direction:column;margin:0 -8px}
.share-dlg .people{max-height:min(320px,36vh);overflow:auto}
.person{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px}
.person:hover{background:var(--hover)}
.person .pt{flex:1;min-width:0;line-height:1.35}
.person .pn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14.5px}
.person .ps{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.person .role{font-size:13px;color:var(--muted);padding:0 8px}
.person.gp{cursor:pointer}
.person .chev{display:inline-flex;transition:transform .15s;color:var(--muted)}
.person.open .chev{transform:rotate(90deg)}
.gmembers{margin:0 8px 6px 60px;padding:6px 0 6px 12px;border-left:2px solid var(--line);font-size:13.5px;color:var(--fg-2);line-height:1.8}
.gmembers div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip-pv{font-size:12.5px;color:var(--muted);margin-top:6px;line-height:1.6}
.chip-pv b{color:var(--fg-2);font-weight:600}
.linkbox{margin:20px -24px -8px;padding:16px 24px 18px;border-top:1px solid var(--line);background:var(--surface-2);border-radius:0 0 16px 16px}
.linkrow{display:flex;gap:8px;align-items:center}
.linkrow .url{flex:1;min-width:0;font-size:13.5px;color:var(--fg-2);background:var(--surface);border:1px solid var(--line);border-radius:9px;height:36px;line-height:34px;padding:0 12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.linkrow .btn.done{color:var(--ok);border-color:var(--ok)}
.linknote{display:flex;align-items:center;gap:7px;font-size:13px;color:var(--muted);margin-top:10px}
.skel{height:44px;border-radius:10px;background:linear-gradient(90deg,var(--surface-2),var(--hover),var(--surface-2));background-size:200% 100%;animation:sk 1.2s infinite;margin:6px 8px}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}

/* トースト */
#toasts{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:100;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;width:max-content;max-width:calc(100vw - 32px)}
.toast{display:flex;align-items:center;gap:10px;background:#232321;color:#f3f2ee;font-size:14px;padding:10px 16px;border-radius:10px;box-shadow:var(--shadow-3);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:auto}
.toast.in{opacity:1;transform:none}
.toast .ic{display:inline-flex;color:#7ee2a8}
.toast.err .ic{color:#ff8f86}
@media (prefers-color-scheme:dark){.toast{background:#efeeea;color:#1c1c1a}.toast .ic{color:#1f9d55}.toast.err .ic{color:#c2362c}}

/* 共有グループ */
.gcard{position:relative;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:20px 20px 18px;box-shadow:var(--shadow-1);transition:box-shadow .15s,border-color .15s;display:flex;flex-direction:column;gap:14px;min-height:150px;color:inherit}
.gcard:hover{box-shadow:var(--shadow-2);border-color:var(--line-2);text-decoration:none}
.gcard .gh{display:flex;align-items:center;gap:12px}
.gcard .gmore{flex:none;margin:-6px -8px 0 0;align-self:flex-start}
.gcard h3{font-size:16.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gcard .gs{font-size:13px;color:var(--muted)}
.gcard .foot{margin-top:auto;display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted)}
.gicon{width:40px;height:40px;border-radius:11px;background:var(--accent-soft);color:var(--accent);display:inline-flex;align-items:center;justify-content:center;flex:none}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px 24px;box-shadow:var(--shadow-1);margin-bottom:20px}
.panel>h2{margin-bottom:14px}
.inline-title{font:inherit;color:inherit;background:none;border:1px solid transparent;border-radius:8px;padding:0 6px;margin:0 -7px;cursor:text;text-align:left;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.inline-title:hover{border-color:var(--line-2)}
.inline-input{font:inherit;color:var(--fg);background:var(--surface);border:1px solid var(--accent);box-shadow:0 0 0 3px var(--accent-soft);border-radius:8px;padding:0 6px;margin:0 -7px;outline:none;width:100%;max-width:640px}

/* ログインなど 1 枚のカード */
.auth{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 16px}
.auth-brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;margin-bottom:22px;color:var(--fg)}
.auth-brand:hover{text-decoration:none}
.auth-brand .logo{width:34px;height:34px;border-radius:10px}
.google-btn{display:flex;justify-content:center;gap:10px;width:100%;text-decoration:none}
.auth-card{width:100%;max-width:420px;background:var(--surface);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow-2);padding:34px 32px 30px}
.auth-card h1{font-size:23px;margin-bottom:8px}
.auth-card h1+.google-btn{margin-top:20px}
.auth-card .sub{color:var(--muted);margin:0 0 24px}
.auth-card form{display:flex;flex-direction:column;gap:14px}
.auth-card .btn.lg{width:100%}
.auth-foot{margin-top:18px;font-size:13px;color:var(--muted);text-align:center;max-width:420px}
.auth-ill{width:52px;height:52px;border-radius:15px;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center;margin-bottom:18px}
.auth-ill.ok{background:color-mix(in srgb,var(--ok) 14%,transparent);color:var(--ok)}
.auth-ill.warn{background:var(--danger-soft);color:var(--danger)}
.form-err{color:var(--danger);font-size:13.5px;margin:-4px 0 0}
.code-big{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;letter-spacing:.14em;font-weight:700;text-align:center;padding:18px 0;margin:4px 0 18px;border-radius:12px;background:var(--surface-2)}
.btns{display:flex;gap:10px;margin-top:20px}
.btns .btn{flex:1}

/* 使い方 */
.howto{display:grid;gap:20px}
.more-howto>summary{cursor:pointer;font-weight:600;color:var(--accent);padding:6px 0;list-style-position:inside}
.more-howto[open]>summary{margin-bottom:4px}
.howto .panel{margin:0;scroll-margin-top:80px}
.howto .ph,.setup .ph{display:flex;align-items:center;gap:14px;margin-bottom:16px}
.howto .ph p,.setup .ph p{margin:2px 0 0;color:var(--muted);font-size:14px}
.steps{margin:0;padding:0 0 0 22px}
.steps li{margin:0 0 14px;padding-left:4px}
.steps li:last-child{margin-bottom:0}
.steps li::marker{color:var(--muted);font-weight:600}
.toc{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 26px}

@media (max-width:640px){
  .top-in{padding:0 14px;gap:12px;height:56px}
  .brand .bt{display:none}
  .nav a{padding:6px 9px}
  .wrap{padding:22px 16px 80px}
  .tabbar{flex-direction:column;align-items:stretch;gap:12px}
  .tabbar .btn{align-self:flex-end;margin:0}
  .tab{margin-right:10px;font-size:15px}
  .grid{grid-template-columns:1fr 1fr;gap:14px}
  .auth-card{padding:28px 22px 24px}
}
@media (max-width:420px){.grid{grid-template-columns:1fr}}
`;

// Lucide 風の線のアイコン（自前で描いたもの）
const P = (d: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: P(`<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>`),
  more: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>`,
  share: P(`<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>`),
  upload: P(`<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>`),
  link: P(`<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`),
  external: P(`<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>`),
  trash: P(`<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>`),
  pencil: P(`<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>`),
  replace: P(`<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>`),
  x: P(`<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`),
  users: P(`<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`),
  check: P(`<path d="M20 6 9 17l-5-5"/>`),
  chevron: P(`<path d="m9 18 6-6-6-6"/>`),
  copy: P(`<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`),
  plus: P(`<path d="M12 5v14"/><path d="M5 12h14"/>`),
  file: P(`<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/>`),
  mail: P(`<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>`),
  lock: P(`<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`),
  terminal: P(`<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>`),
  spark: P(`<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/><path d="M19 17v4"/><path d="M17 19h4"/>`),
  monitor: P(`<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>`),
  logout: P(`<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>`),
  alert: P(`<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>`),
  help: P(`<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>`),
  inbox: P(`<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>`),
};
const LOGO = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/></svg>`;

function big(svg: string, size = 26): string {
  return svg.replace(/width="18" height="18"/, `width="${size}" height="${size}"`);
}

// ---------------------------------------------------------------------------
// どの画面でも使うブラウザ側の部品（API・トースト・メニュー・ダイアログ・チップ入力・共有ダイアログ）
// String.raw で埋め込むので、バッククォートと「ドル記号＋波かっこ」を含めないこと。
// alert / confirm / prompt は使わない（ブラウザの自動操作が止まるため）。
// ---------------------------------------------------------------------------

const CORE_JS = String.raw`
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function h(tag, attrs) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.slice(0, 2) === "on" && typeof v === "function") e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (let i = 2; i < arguments.length; i++) {
    const c = arguments[i];
    const list = Array.isArray(c) ? c : [c];
    for (const x of list) if (x != null && x !== false) e.append(x.nodeType ? x : String(x));
  }
  return e;
}
function svgAt(name, size) { return (ICON[name] || "").replace('width="18" height="18"', 'width="' + size + '" height="' + size + '"'); }
function icon(name, size) { return h("span", { class: "ic", style: "display:inline-flex", html: size ? svgAt(name, size) : ICON[name] }); }
async function api(method, path, body) {
  const r = await fetch(path, { method, headers: body !== undefined ? { "Content-Type": "application/json" } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error((j && j.message) || ("エラーが発生しました（" + r.status + "）"));
  return j;
}
const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

// ---- 時刻 ----
function relTime(t) {
  const ms = typeof t === "number" ? t : Date.parse(t);
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 45) return "たった今";
  const m = Math.floor(s / 60); if (m < 60) return Math.max(1, m) + " 分前";
  const hr = Math.floor(m / 60); if (hr < 24) return hr + " 時間前";
  const d = Math.floor(hr / 24); if (d === 1) return "昨日"; if (d < 7) return d + " 日前";
  const dt = new Date(ms), now = new Date();
  const md = (dt.getMonth() + 1) + "月" + dt.getDate() + "日";
  return dt.getFullYear() === now.getFullYear() ? md : dt.getFullYear() + "年" + md;
}
function fullTime(t) { return new Date(t).toLocaleString("ja-JP", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }); }
function updatedText(t) { const r = relTime(t); return r === "たった今" ? "たった今更新" : r + "に更新"; }
function timeEl(t, updated) {
  const e = h("time", { "data-t": String(t), datetime: new Date(t).toISOString(), title: fullTime(t) }, updated ? updatedText(t) : relTime(t));
  if (updated) e.dataset.updated = "1";
  return e;
}
setInterval(() => $$("time[data-t]").forEach((e) => { const t = +e.dataset.t; e.textContent = e.dataset.updated ? updatedText(t) : relTime(t); }), 30000);

// ---- アバター（イニシャルの丸。共有グループは角丸の四角） ----
function hue(s) { let x = 7; for (const c of String(s)) x = (x * 31 + c.codePointAt(0)) >>> 0; return x % 360; }
function initial(s) { const t = String(s || "?").trim(); return (Array.from(t)[0] || "?").toUpperCase(); }
function avatar(label, opt) {
  opt = opt || {};
  const e = h("span", { class: "av" + (opt.group ? " g" : "") + (opt.size ? " " + opt.size : ""), title: opt.title || null, "aria-hidden": opt.title ? null : "true" }, initial(label));
  e.style.setProperty("--h", hue(label));
  return e;
}
function avatarStack(items, max, size) {
  const box = h("span", { class: "avs" });
  items.slice(0, max).forEach((it) => box.append(avatar(it.label, { group: it.group, size, title: it.title || it.label })));
  if (items.length > max) box.append(h("span", { class: "av more" + (size ? " " + size : "") }, "+" + (items.length - max)));
  return box;
}

// ---- トースト ----
function toast(msg, kind) {
  let box = $("#toasts");
  if (!box) { box = h("div", { id: "toasts", role: "status", "aria-live": "polite" }); document.body.append(box); }
  const t = h("div", { class: "toast " + (kind || "") }, icon(kind === "err" ? "alert" : "check", 16), h("span", null, msg));
  box.append(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("in")));
  setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 250); }, kind === "err" ? 5200 : 2600);
}

// ---- メニュー ----
let curMenu = null;
function closeMenu() { if (!curMenu) return; curMenu.m.remove(); curMenu.a.setAttribute("aria-expanded", "false"); curMenu = null; }
function openMenu(anchor, items, head) {
  if (curMenu && curMenu.a === anchor) { closeMenu(); return; }
  closeMenu();
  const m = h("div", { class: "menu", role: "menu" });
  if (head) m.append(head);
  for (const it of items) {
    if (it === "-") { m.append(h("div", { class: "menu-sep" })); continue; }
    m.append(h("button", { type: "button", class: "menu-item" + (it.danger ? " danger" : ""), role: "menuitem", onclick: (e) => { e.stopPropagation(); closeMenu(); it.run(); } }, icon(it.icon), it.label));
  }
  document.body.append(m);
  const r = anchor.getBoundingClientRect();
  const w = m.offsetWidth, hh = m.offsetHeight;
  let left = r.right - w; if (left < 8) left = Math.min(r.left, innerWidth - w - 8);
  let top = r.bottom + 6; if (top + hh > innerHeight - 8) top = Math.max(8, r.top - hh - 6);
  m.style.left = left + "px"; m.style.top = top + "px";
  anchor.setAttribute("aria-expanded", "true");
  curMenu = { m, a: anchor };
  const first = m.querySelector(".menu-item"); if (first) first.focus({ preventScroll: true });
}
document.addEventListener("mousedown", (e) => { if (curMenu && !curMenu.m.contains(e.target) && !curMenu.a.contains(e.target)) closeMenu(); });
document.addEventListener("keydown", (e) => {
  if (!curMenu) return;
  if (e.key === "Escape") { const a = curMenu.a; closeMenu(); a.focus(); }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const its = $$(".menu-item", curMenu.m); const i = its.indexOf(document.activeElement);
    const n = e.key === "ArrowDown" ? (i + 1) % its.length : (i - 1 + its.length) % its.length; its[n].focus();
  }
});
addEventListener("resize", closeMenu);
addEventListener("scroll", closeMenu, true);

// ---- ダイアログ ----
function dialog(opt) {
  const d = h("dialog", { class: "dlg " + (opt.cls || ""), "aria-label": opt.title });
  const close = h("button", { type: "button", class: "icon-btn", "aria-label": "閉じる", onclick: () => d.close() }, icon("x"));
  const inner = h("div", { class: "dlg-in" }, h("div", { class: "dlg-head" }, h("h2", null, opt.title), close), h("div", { class: "dlg-body" }, opt.body));
  if (opt.actions && opt.actions.length) inner.append(h("div", { class: "dlg-foot" }, opt.actions));
  d.append(inner);
  let downOnBackdrop = false;
  d.addEventListener("mousedown", (e) => { downOnBackdrop = e.target === d; });
  d.addEventListener("click", (e) => { if (e.target === d && downOnBackdrop) d.close(); });
  d.addEventListener("close", () => { d.remove(); if (opt.onClose) opt.onClose(); });
  document.body.append(d);
  d.showModal();
  return d;
}
function confirmDialog(opt) {
  return new Promise((resolve) => {
    let ok = false;
    const okBtn = h("button", { type: "button", class: "btn " + (opt.danger ? "danger" : "primary"), onclick: () => { ok = true; d.close(); } }, opt.ok || "OK");
    const d = dialog({ title: opt.title, body: h("p", null, opt.message), actions: [h("button", { type: "button", class: "btn", onclick: () => d.close() }, "キャンセル"), okBtn], onClose: () => resolve(ok) });
    okBtn.focus();
  });
}
function inputDialog(opt) {
  return new Promise((resolve) => {
    let val = null;
    const inp = h("input", { class: "field", type: "text", value: opt.value || "", "aria-label": opt.label || opt.title });
    const form = h("form", { onsubmit: (e) => { e.preventDefault(); if (!inp.value.trim()) return; val = inp.value.trim(); d.close(); } }, opt.label ? h("label", { class: "label" }, opt.label) : null, inp);
    const d = dialog({ title: opt.title, body: form, actions: [h("button", { type: "button", class: "btn", onclick: () => d.close() }, "キャンセル"), h("button", { type: "button", class: "btn primary", onclick: () => form.requestSubmit() }, opt.ok || "保存")], onClose: () => resolve(val) });
    inp.focus(); inp.select();
  });
}

// ---- その場で名前を変える ----
function inlineEdit(btn, getValue, save) {
  btn.addEventListener("click", () => {
    const old = getValue();
    const inp = h("input", { class: "inline-input", type: "text", value: old, "aria-label": "名前" });
    inp.style.font = getComputedStyle(btn).font;
    btn.replaceWith(inp); inp.focus(); inp.select();
    let done = false;
    async function finish(commit) {
      if (done) return; done = true;
      const v = inp.value.trim();
      inp.replaceWith(btn);
      if (!commit || !v || v === old) return;
      btn.textContent = v;
      try { await save(v); toast("名前を変更しました"); } catch (e) { btn.textContent = old; toast(e.message, "err"); }
    }
    inp.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      if (e.key === "Escape") { e.preventDefault(); finish(false); btn.focus(); }
    });
    inp.addEventListener("blur", () => finish(true));
  });
}

// ---- リンクのコピー ----
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h("textarea", { style: "position:fixed;opacity:0" }); ta.value = text; document.body.append(ta); ta.select();
    try { document.execCommand("copy"); } catch {} ta.remove();
  }
  if (btn) {
    const lab = btn.querySelector(".lab") || btn;
    if (!btn.dataset.label) btn.dataset.label = lab.textContent;
    lab.textContent = "コピーしました"; btn.classList.add("done");
    clearTimeout(btn._t); btn._t = setTimeout(() => { lab.textContent = btn.dataset.label; btn.classList.remove("done"); }, 2000);
  } else toast("リンクをコピーしました");
}

// ---- 宛先（メール・共有グループ）の候補つきチップ入力 ----
let contactsP = null;
function loadContacts(force) { if (!contactsP || force) contactsP = api("GET", "/api/contacts").catch((e) => { contactsP = null; throw e; }); return contactsP; }
// 前に共有した人を先に、そのあとに社内の名簿の人を出す（名前でも引ける）
function peopleCands(c) {
  const names = new Map((c.directory || []).map((p) => [p.email, p.name]));
  const recent = (c.emails || []).map((e) => ({ type: "email", value: e, name: names.get(e), sub: names.get(e) }));
  const seen = new Set(c.emails || []);
  return recent.concat((c.directory || []).filter((p) => !seen.has(p.email)).map((p) => ({ type: "email", value: p.email, name: p.name, sub: p.name, dir: true })));
}
function chipInput(opt) {
  const tokens = [];
  const input = h("input", { class: "chip-in", type: "text", placeholder: opt.placeholder, autocomplete: "off", spellcheck: "false", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-label": opt.placeholder });
  const box = h("div", { class: "chipbox", onclick: (e) => { if (e.target === box) input.focus(); } }, input);
  const list = h("div", { class: "suggest", role: "listbox" }); list.hidden = true;
  const err = h("div", { class: "chip-err" }); err.hidden = true;
  const pv = h("div", { class: "chip-pv" }); pv.hidden = true;
  const wrap = h("div", { class: "chipwrap" }, box, list, err, pv);
  let items = [], active = -1;
  const keyOf = (t) => t.type === "group" ? "g:" + t.id : "e:" + t.value;
  const has = (t) => tokens.some((x) => keyOf(x) === keyOf(t));
  const isBad = (t) => t.type === "email" && !EMAIL_RE.test(t.value);
  const label = (t) => t.type === "group" ? t.name : t.value;
  // 共有グループのチップ・候補にカーソルを乗せると、メンバーのメールアドレスを 1 行ずつ出す
  const groupTip = (t) => t.name + "（" + t.count + " 人）" + (t.members && t.members.length ? "\n" + t.members.join("\n") : "");
  function add(t) { if (!has(t)) tokens.push(t); render(); }
  function render() {
    $$(".tok", box).forEach((e) => e.remove());
    for (const t of tokens) {
      const bad = isBad(t);
      box.insertBefore(h("span", { class: "tok" + (bad ? " bad" : ""), title: bad ? "メールアドレスの形が正しくありません" : (t.type === "group" ? groupTip(t) : t.value) },
        avatar(t.name || label(t), { group: t.type === "group", size: "xs" }),
        h("span", { class: "tok-t" }, (t.type === "email" && t.name ? t.name : label(t)) + (t.type === "group" ? "（" + t.count + " 人）" : "")),
        h("button", { type: "button", class: "tok-x", "aria-label": label(t) + " を取り消す", html: svgAt("x", 14), onclick: (e) => { e.stopPropagation(); tokens.splice(tokens.indexOf(t), 1); render(); input.focus(); } })), input);
    }
    input.placeholder = tokens.length ? "" : opt.placeholder;
    // 共有グループを入れたら、誰が入っているかを入力欄の下に出す（カーソルを乗せなくても分かるように）
    const gs = tokens.filter((t) => t.type === "group" && t.members && t.members.length);
    pv.hidden = !gs.length;
    pv.replaceChildren(...gs.map((t) => h("div", null, h("b", null, t.name + "："), t.members.join("、"))));
    const bads = tokens.filter(isBad);
    err.hidden = !bads.length;
    err.textContent = bads.length ? "メールアドレスの形が正しくありません: " + bads.map((t) => t.value).join("、") : "";
    if (opt.onChange) opt.onChange();
  }
  function cands() { return (opt.getCandidates() || []).filter((x) => !has(x) && !(opt.exclude && opt.exclude(x))); }
  function commitText() {
    const raw = input.value.trim().replace(/[、,;]+$/, "");
    input.value = "";
    if (raw) {
      const g = (opt.getCandidates() || []).find((c) => c.type === "group" && c.name.toLowerCase() === raw.toLowerCase());
      if (g) add(g);
      else for (const p of raw.split(/[,;、\s]+/).filter(Boolean)) add({ type: "email", value: p.toLowerCase() });
    }
    hideList();
    if (opt.onChange) opt.onChange();
  }
  function hideList() { list.hidden = true; input.setAttribute("aria-expanded", "false"); }
  function showList() {
    const q = input.value.trim().toLowerCase();
    let c = cands();
    if (q) c = c.filter((x) => (label(x) + " " + (x.name || "") + " " + (x.sub || "")).toLowerCase().includes(q));
    items = c.slice(0, 8);
    if (!items.length) { hideList(); return; }
    if (q) { const ex = items.findIndex((x) => label(x).toLowerCase() === q); active = ex >= 0 ? ex : (EMAIL_RE.test(q) ? -1 : 0); }
    else active = -1;
    draw(); list.hidden = false; input.setAttribute("aria-expanded", "true");
  }
  function draw() {
    list.replaceChildren();
    let lastType = null;
    items.forEach((it, i) => {
      const kind = it.type === "group" ? "共有グループ" : it.dir ? "社内の人" : "前に共有した人";
      if (kind !== lastType) { list.append(h("div", { class: "sg-h" }, kind)); lastType = kind; }
      list.append(h("div", { class: "sg" + (i === active ? " on" : ""), title: it.type === "group" ? groupTip(it) : null, role: "option", "aria-selected": i === active ? "true" : "false", onmousedown: (e) => { e.preventDefault(); pick(i); } },
        avatar(it.name || label(it), { group: it.type === "group", size: "md" }),
        h("div", { class: "sg-t" }, h("div", null, it.type === "email" && it.name ? it.name : label(it)), (it.type === "email" && it.name ? it.value : it.sub) ? h("div", { class: "sg-s" }, it.type === "email" && it.name ? it.value : it.sub) : null)));
    });
    const on = list.querySelector(".sg.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function pick(i) { add(items[i]); input.value = ""; showList(); input.focus(); }
  input.addEventListener("mousedown", () => { if (document.activeElement === input) showList(); else setTimeout(showList, 0); });
  input.addEventListener("input", () => { if (/[,;、\n]/.test(input.value)) commitText(); else showList(); if (opt.onChange) opt.onChange(); });
  input.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== input) { if (input.value.trim()) commitText(); hideList(); } }, 150));
  input.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.hidden) { showList(); return; }
      if (!items.length) return;
      active = e.key === "ArrowDown" ? (active + 1) % items.length : (active <= 0 ? items.length - 1 : active - 1);
      draw();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!list.hidden && active >= 0) pick(active);
      else if (input.value.trim()) commitText();
      else if (opt.onSubmit) opt.onSubmit();
    } else if (e.key === "," || e.key === ";" || (e.key === "Tab" && input.value.trim())) {
      e.preventDefault(); commitText();
    } else if (e.key === "Backspace" && !input.value && tokens.length) {
      tokens.pop(); render();
    } else if (e.key === "Escape" && !list.hidden) {
      e.preventDefault(); e.stopPropagation(); hideList();
    }
  });
  return {
    el: wrap,
    input,
    tokens: () => tokens.slice(),
    bad: () => tokens.filter(isBad),
    clear() { tokens.length = 0; render(); },
    commit: commitText,
    focus: () => input.focus(),
    refresh: () => { if (document.activeElement === input && input.value.trim()) showList(); },
  };
}

// ---- 共有ダイアログ（一覧と閲覧ページで共通） ----
function openShare(doc, onChange) {
  let shares = null, contacts = { emails: [], groups: [] };
  const openGroups = new Set();
  const btn = h("button", { type: "button", class: "btn primary", disabled: true }, "共有");
  const ci = chipInput({
    placeholder: "メールアドレスか共有グループ名を入力",
    getCandidates: () => contacts.groups.map((g) => ({ type: "group", id: g.id, name: g.name, count: g.member_count, members: g.members, sub: g.member_count + " 人" + (g.members && g.members.length ? "：" + g.members.slice(0, 3).join("、") + (g.members.length > 3 ? " ほか " + (g.members.length - 3) + " 人" : "") : "") }))
      .concat(peopleCands(contacts)),
    exclude: (x) => !shares ? false : x.type === "group" ? shares.groups.some((g) => g.id === x.id) : (shares.emails.includes(x.value) || x.value === ME.email),
    onChange: () => { btn.disabled = !ci.tokens().length && !ci.input.value.trim(); },
    onSubmit: submit,
  });
  btn.addEventListener("click", submit);
  const people = h("div", { class: "people" }, h("div", { class: "skel" }), h("div", { class: "skel" }));
  const url = location.origin + "/d/" + doc.id;
  const copyBtn = h("button", { type: "button", class: "btn", onclick: () => copyText(url, copyBtn) }, icon("link", 16), h("span", { class: "lab" }, "リンクをコピー"));
  const body = h("div", null,
    ci.el,
    h("p", { class: "share-hint" }, "Enter かカンマで確定します。決まった顔ぶれに何度も送るなら ", h("a", { href: "/groups#new" }, "共有グループを作る"), " と便利です。"),
    h("div", { class: "share-act" }, h("span", { class: "sp" }), btn),
    h("div", { class: "sec-h" }, "アクセスできる人"),
    people,
    h("div", { class: "linkbox" },
      h("div", { class: "linkrow" }, h("div", { class: "url", title: url }, url), copyBtn),
      h("div", { class: "linknote" }, icon("lock", 15), "リンクを知っていても、ここにいる人しか見られません。")));
  let changed = false;
  dialog({ title: "「" + doc.title + "」を共有", body, cls: "wide share-dlg", onClose: () => { if (changed && onChange) onChange(shares); } });
  setTimeout(() => ci.focus(), 30);

  function renderPeople() {
    people.replaceChildren(
      h("div", { class: "person" }, avatar(ME.email, { size: "lg" }), h("div", { class: "pt" }, h("div", { class: "pn" }, ME.email + "（自分）")), h("span", { class: "role" }, "オーナー")),
      ...shares.groups.flatMap((g) => {
        const ms = g.members || [];
        const detail = h("div", { class: "gmembers" }, ms.length ? ms.map((m) => h("div", null, m)) : h("div", null, "メンバーはいません"));
        detail.hidden = !openGroups.has(g.id);
        const row = h("div", { class: "person gp" + (openGroups.has(g.id) ? " open" : ""), role: "button", tabindex: "0", "aria-expanded": openGroups.has(g.id) ? "true" : "false" },
          avatar(g.name, { group: true, size: "lg" }),
          h("div", { class: "pt" }, h("div", { class: "pn" }, g.name), h("div", { class: "ps" }, "共有グループ" + (g.member_count != null ? "・" + g.member_count + " 人" : "") + "・押すとメンバーを表示")),
          h("span", { class: "chev", html: svgAt("chevron", 16) }),
          h("button", { type: "button", class: "btn sm", onclick: (e) => { e.stopPropagation(); remove({ groups: [g.id] }, g.name, e.currentTarget); } }, "外す"));
        const flip = () => { const o = detail.hidden; detail.hidden = !o; row.classList.toggle("open", o); row.setAttribute("aria-expanded", o ? "true" : "false"); if (o) openGroups.add(g.id); else openGroups.delete(g.id); };
        row.addEventListener("click", flip);
        row.addEventListener("keydown", (e) => { if (e.target === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flip(); } });
        return [row, detail];
      }),
      ...shares.emails.map((em) => h("div", { class: "person" }, avatar(em, { size: "lg" }),
        h("div", { class: "pt" }, h("div", { class: "pn" }, em)),
        h("button", { type: "button", class: "btn sm", onclick: (e) => remove({ emails: [em] }, em, e.currentTarget) }, "外す"))));
    if (!shares.groups.length && !shares.emails.length) people.append(h("p", { class: "muted", style: "font-size:13.5px;margin:6px 8px 0" }, "まだ誰にも共有していません。今はあなただけが見られます。"));
  }
  async function remove(target, name, b) {
    b.disabled = true;
    try { shares = await api("POST", "/api/docs/" + doc.id + "/shares", { remove: target }); changed = true; renderPeople(); toast(name + " を外しました"); }
    catch (e) { b.disabled = false; toast(e.message, "err"); }
  }
  async function submit() {
    ci.commit();
    const t = ci.tokens();
    if (!t.length) return;
    if (ci.bad().length) { toast("形が正しくないメールアドレスがあります", "err"); return; }
    btn.disabled = true; btn.textContent = "共有しています…";
    try {
      const r = await api("POST", "/api/docs/" + doc.id + "/shares", {
        add: { emails: t.filter((x) => x.type === "email").map((x) => x.value), groups: t.filter((x) => x.type === "group").map((x) => x.id) },
      });
      shares = r; changed = true; ci.clear(); renderPeople();
      toast("共有しました");
      const fresh = t.filter((x) => x.type === "email").map((x) => x.value).filter((e) => !contacts.emails.includes(e));
      contacts.emails = fresh.concat(contacts.emails);
    } catch (e) { toast(e.message, "err"); }
    finally { btn.textContent = "共有"; btn.disabled = !ci.tokens().length; }
  }
  Promise.all([api("GET", "/api/docs/" + doc.id + "/shares"), loadContacts(true)])
    .then(([s, c]) => { shares = s; contacts = c; renderPeople(); ci.refresh(); })
    .catch((e) => { people.replaceChildren(h("p", { class: "muted" }, "読み込めませんでした。")); toast(e.message, "err"); });
}

// ---- 共有グループの複製（一覧と詳細で共通） ----
// 複製: 自分がオーナーの新しい共有グループを作る。元のオーナーが自分でなければメンバーに入れ、自分はメンバーから外す（オーナーは見られるため）
function duplicateGroup(g) {
  const name = h("input", { class: "field", type: "text", value: g.name + " のコピー", "aria-label": "共有グループ名" });
  const members = [...new Set([...g.members, g.owner_email])].filter((m) => m !== ME.email);
  const go = h("button", { type: "button", class: "btn primary" }, "複製する");
  const d = dialog({ title: "共有グループを複製", body: h("div", null, h("label", { class: "label" }, "共有グループ名"), name, h("p", { class: "share-hint" }, "メンバー " + members.length + " 人をそのまま写します。新しい共有グループのオーナーはあなたです。共有先は写しません。")),
    actions: [h("button", { type: "button", class: "btn", onclick: () => d.close() }, "キャンセル"), go] });
  name.focus(); name.select();
  const run = async () => {
    if (!name.value.trim()) { toast("共有グループ名を入れてください", "err"); name.focus(); return; }
    go.disabled = true;
    try { const r = await api("POST", "/api/groups", { name: name.value.trim(), members }); location.href = "/groups/" + r.id; }
    catch (e) { toast(e.message, "err"); go.disabled = false; }
  };
  name.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); run(); } });
  go.addEventListener("click", run);
}

// ---- ヘッダーのユーザーメニュー ----
async function logout() { try { await api("POST", "/api/logout"); } finally { location.href = "/"; } }
(function () {
  const b = document.getElementById("userbtn");
  if (!b || !ME) return;
  b.append(avatar(ME.email, { size: "md", title: ME.email }));
  b.addEventListener("click", () => openMenu(b, [
    { label: "使い方", icon: "help", run: () => { location.href = "/help"; } },
    "-",
    { label: "ログアウト", icon: "logout", run: logout },
  ], h("div", { class: "menu-head" }, h("b", null, "ログイン中"), ME.email)));
})();
`;

// ---------------------------------------------------------------------------
// サーバー側の組み立て
// ---------------------------------------------------------------------------

function json(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

type Nav = "home" | "groups" | "help" | null;

function head(title: string, extraCss = ""): string {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(title)}</title><style>${CSS}${extraCss}</style></head>`;
}

function scripts(user: User | null, data: unknown, script: string): string {
  const me = user ? { email: user.email, can_upload: user.can_upload } : null;
  return `<script>const ICON=${json(ICON)};const ME=${json(me)};const DATA=${json(data ?? null)};</script><script>${CORE_JS}</script>${script ? `<script>${script}</script>` : ""}`;
}

function layout(opts: { title: string; body: string; user: User | null; nav?: Nav; data?: unknown; script?: string; narrow?: boolean }): string {
  const { title, body, user, nav = null, data, script = "", narrow } = opts;
  const link = (href: string, key: Nav, text: string) => `<a href="${href}"${nav === key ? ` class="on" aria-current="page"` : ""}>${text}</a>`;
  const header = `<header class="top"><div class="top-in">
<a class="brand" href="/"><span class="logo">${LOGO}</span><span class="bt">HTML Share</span></a>
${user && user.can_upload ? `<nav class="nav" aria-label="メイン">${link("/", "home", "HTML")}${link("/groups", "groups", "共有グループ")}</nav>` : ""}
<span class="sp"></span>
${user ? `<button class="userbtn" id="userbtn" aria-label="アカウント（${esc(user.email)}）" aria-haspopup="menu"></button>` : `<a class="btn sm" href="/">ログイン</a>`}
</div></header>`;
  return `${head(`${title} - HTML Share`)}<body>${header}<main class="wrap${narrow ? " narrow" : ""}">${body}</main>${scripts(user, data, script)}</body></html>`;
}


/** ログイン・確認・CLI の許可などの、中央に 1 枚のカードを置く画面 */
function authLayout(title: string, card: string, opts: { user?: User | null; script?: string; data?: unknown; foot?: string } = {}): string {
  return `${head(`${title} - HTML Share`)}<body><div class="auth">
<a class="auth-brand" href="/"><span class="logo">${LOGO}</span>HTML Share</a>
<div class="auth-card">${card}</div>
${opts.foot ? `<div class="auth-foot">${opts.foot}</div>` : ""}
</div>${scripts(opts.user ?? null, opts.data, opts.script ?? "")}</body></html>`;
}

// ---- ログイン ----

const GOOGLE_G = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

export function loginPage(next: string): string {
  const href = "/login/google" + (next && next !== "/" ? "?next=" + encodeURIComponent(next) : "");
  const card = `<h1>ログイン</h1>
<a class="btn lg google-btn" href="${esc(href)}">${GOOGLE_G}Google でログイン</a>`;
  return authLayout("ログイン", card);
}

export function messagePage(title: string, text: string, user: User | null): string {
  const card = `<div class="auth-ill warn">${big(ICON.alert)}</div>
<h1>${esc(title)}</h1>
<p class="sub">${esc(text)}</p>
<a class="btn primary lg" href="/">${user ? "一覧へ戻る" : "ログイン画面へ"}</a>`;
  return authLayout(title, card, { user, foot: user ? `${esc(user.email)} でログイン中` : undefined });
}

// ---- 一覧 ----

export type ShareSummary = { emails: string[]; groups: { id: string; name: string; member_count: number; members?: string[] }[] };

export function homePage(user: User, mine: DocRow[], shared: DocRow[], shareMap: Map<string, ShareSummary>): string {
  const data = {
    mine: mine.map((d) => ({ id: d.id, title: d.title, version: d.version, updated_at: d.updated_at, shares: shareMap.get(d.id) ?? { emails: [], groups: [] } })),
    shared: shared.map((d) => ({ id: d.id, title: d.title, version: d.version, updated_at: d.updated_at, owner_email: d.owner_email })),
  };
  const uploadBtn = user.can_upload
    ? `<button class="btn primary" id="upbtn">${ICON.upload}アップロード</button><input type="file" id="file" accept=".html,.htm,text/html" multiple hidden>`
    : "";
  const body = `<h1 class="sr">HTML</h1>
<div class="tabbar">
<div class="tabs" role="tablist">
${user.can_upload ? `<button class="tab" role="tab" id="tab-mine" aria-controls="grid-mine">自分の HTML <span class="count">${mine.length}</span></button>` : ""}
<button class="tab" role="tab" id="tab-shared" aria-controls="grid-shared">共有された HTML <span class="count">${shared.length}</span></button>
</div>
${uploadBtn}
</div>
<section id="grid-mine" role="tabpanel" aria-labelledby="tab-mine" hidden></section>
<section id="grid-shared" role="tabpanel" aria-labelledby="tab-shared" hidden></section>
${user.can_upload ? "" : `<p class="muted" style="margin-top:28px;font-size:14px">このアカウント（${esc(user.email)}）は閲覧専用です。アップロードできるのは決められたドメインのメールだけです。</p>`}
${user.can_upload ? `<div class="dropzone" id="drop" aria-hidden="true"><div class="box"><div class="ill">${big(ICON.upload, 40)}</div><b>ドロップしてアップロード</b><span class="muted">HTML ファイル（1 つ 10MB まで）</span></div></div>` : ""}`;
  const script = String.raw`
const BASE_W = 1200;
const tabs = { mine: $("#tab-mine"), shared: $("#tab-shared") };
let tab = location.hash === "#shared" || !ME.can_upload ? "shared" : "mine";
function setTab(t, push) {
  tab = t;
  for (const k of ["mine", "shared"]) {
    if (tabs[k]) tabs[k].setAttribute("aria-selected", String(k === t));
    $("#grid-" + k).hidden = k !== t;
  }
  if (push) history.replaceState(null, "", t === "shared" ? "#shared" : location.pathname);
  fitThumbs();
}
for (const k in tabs) if (tabs[k]) tabs[k].addEventListener("click", () => setTab(k, true));

function shareTargets(s) {
  return s.groups.map((g) => ({ label: g.name, group: true, title: g.name + "（" + g.member_count + " 人）" }))
    .concat(s.emails.map((e) => ({ label: e })));
}
function shareLabel(s) {
  if (!s.emails.length && !s.groups.length) return "自分だけ";
  const n = s.emails.length + s.groups.reduce((a, g) => a + (g.member_count || 0), 0);
  return n + " 人と共有";
}
function subMine(d) {
  const t = shareTargets(d.shares);
  return [t.length ? avatarStack(t, 4, "xs") : icon("lock", 14),
    h("span", { class: "who" }, shareLabel(d.shares)), h("span", { class: "dot" }, "·"), timeEl(d.updated_at)];
}
function card(d, mine) {
  const moreBtn = h("button", { type: "button", class: "icon-btn", "aria-label": "「" + d.title + "」のメニュー", "aria-haspopup": "menu", html: ICON.more });
  const titleEl = h("div", { class: "doc-title", title: d.title }, d.title);
  const sub = h("div", { class: "doc-sub" }, mine ? subMine(d) : [avatar(d.owner_email, { size: "xs" }), h("span", { class: "who", title: d.owner_email }, d.owner_email), h("span", { class: "dot" }, "·"), timeEl(d.updated_at)]);
  const el = h("article", { class: "doc" },
    h("div", { class: "thumb" }, h("div", { class: "ph", html: svgAt("file", 36) }),
      h("iframe", { src: "/raw/" + d.id + "?v=" + d.version, sandbox: "allow-scripts", loading: "lazy", tabindex: "-1", "aria-hidden": "true", title: "" })),
    h("a", { class: "doc-link", href: "/d/" + d.id, "aria-label": d.title }),
    h("div", { class: "doc-meta" }, h("div", { class: "doc-row" }, titleEl, moreBtn), sub));
  moreBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const common = [
      { label: "新しいタブで開く", icon: "external", run: () => window.open("/d/" + d.id, "_blank", "noopener") },
      { label: "リンクをコピー", icon: "link", run: () => copyText(location.origin + "/d/" + d.id) },
    ];
    const items = mine ? [
      { label: "共有", icon: "share", run: () => openShare(d, (s) => { d.shares = s; sub.replaceChildren(...subMine(d)); }) },
      { label: "名前を変更", icon: "pencil", run: () => rename(d, titleEl) },
    ].concat(common, ["-", { label: "削除", icon: "trash", danger: true, run: () => del(d, el) }]) : common;
    openMenu(moreBtn, items);
  });
  return el;
}
async function rename(d, titleEl) {
  const v = await inputDialog({ title: "名前を変更", value: d.title, ok: "変更" });
  if (!v || v === d.title) return;
  try { const r = await api("PATCH", "/api/docs/" + d.id, { title: v }); d.title = r.title; titleEl.textContent = r.title; titleEl.title = r.title; toast("名前を変更しました"); }
  catch (e) { toast(e.message, "err"); }
}
async function del(d, el) {
  const ok = await confirmDialog({ title: "「" + d.title + "」を削除しますか？", message: "共有した人も見られなくなります。元に戻せません。", ok: "削除", danger: true });
  if (!ok) return;
  try {
    await api("DELETE", "/api/docs/" + d.id);
    DATA.mine = DATA.mine.filter((x) => x !== d);
    el.remove(); $(".count", tabs.mine).textContent = DATA.mine.length;
    if (!DATA.mine.length) render("mine");
    toast("削除しました");
  } catch (e) { toast(e.message, "err"); }
}
function emptyMine() {
  return h("div", { class: "empty" },
    h("div", { class: "ill", html: svgAt("upload", 28) }),
    h("h2", null, "HTML をここにドロップ"),
    h("p", null, "ファイルを画面のどこかに落とすとアップロードされ、そのまま共有の画面が開きます。1 つ 10MB まで。"),
    h("button", { type: "button", class: "btn primary", onclick: () => $("#file").click() }, icon("upload"), "ファイルを選ぶ"),
    h("div", { class: "hint" }, h("span", { class: "ic", html: ICON.spark }),
      h("div", null, h("b", null, "Claude Code から共有する"),
        h("p", null, "プラグインを入れると「この HTML を〇〇さんに共有して」と頼むだけで共有できます。Claude が直すたびに相手の画面も変わります。 ", h("a", { href: "/help#setup" }, "入れ方を見る")))));
}
function emptyShared() {
  return h("div", { class: "empty" },
    h("div", { class: "ill", html: svgAt("inbox", 28) }),
    h("h2", { style: "margin-bottom:0" }, "共有された HTML はまだありません"));
}
function render(k) {
  const box = $("#grid-" + k);
  const list = DATA[k];
  box.replaceChildren();
  if (!list.length) { box.append(k === "mine" ? emptyMine() : emptyShared()); return; }
  box.append(h("div", { class: "grid" }, list.map((d) => card(d, k === "mine"))));
  fitThumbs();
}
function fitThumbs() {
  const t = $(".thumb", $("#grid-" + tab));
  if (t && t.clientWidth) document.documentElement.style.setProperty("--scale", String(t.clientWidth / BASE_W));
}
new ResizeObserver(fitThumbs).observe(document.body);
if (tabs.mine) render("mine");
render("shared");
setTab(tab, false);

// ---- アップロード（ボタンと全面ドロップ） ----
if (ME.can_upload) {
  const fileIn = $("#file");
  $("#upbtn").addEventListener("click", () => fileIn.click());
  fileIn.addEventListener("change", () => { const fs = Array.from(fileIn.files); fileIn.value = ""; upload(fs); });
  const dz = $("#drop"); let depth = 0;
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
  addEventListener("dragenter", (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; dz.classList.add("on"); });
  addEventListener("dragover", (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
  addEventListener("dragleave", (e) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) dz.classList.remove("on"); });
  addEventListener("drop", (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; dz.classList.remove("on"); upload(Array.from(e.dataTransfer.files)); });
}
async function upload(files) {
  const ok = files.filter((f) => /\.html?$/i.test(f.name) || f.type === "text/html");
  if (files.length && !ok.length) { toast("HTML ファイル（.html）を選んでください", "err"); return; }
  const done = [];
  for (const f of ok) {
    if (f.size > 10 * 1024 * 1024) { toast(f.name + " は 10MB を超えるので置けません", "err"); continue; }
    try {
      const html = await f.text();
      const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = (m && m[1].replace(/\s+/g, " ").trim()) || f.name.replace(/\.html?$/i, "");
      toast("「" + title + "」をアップロードしています…");
      done.push(await api("POST", "/api/docs", { title, html }));
    } catch (e) { toast(f.name + ": " + e.message, "err"); }
  }
  if (done.length === 1) { location.href = "/d/" + done[0].id + "#share"; return; }
  if (done.length) {
    for (const r of done.reverse()) DATA.mine.unshift({ id: r.id, title: r.title, version: r.version, updated_at: Date.parse(r.updated_at), shares: { emails: [], groups: [] } });
    $(".count", tabs.mine).textContent = DATA.mine.length;
    render("mine"); setTab("mine", true);
    toast(done.length + " 件アップロードしました");
  }
}
`;
  return layout({ title: "HTML", body, user, nav: "home", data, script });
}

// ---- 閲覧ページ ----

export function viewerPage(user: User, doc: DocRow, opts: { firstTimer?: boolean } = {}): string {
  const isOwner = doc.owner_id === user.id;
  const css = `
html,body{height:100%;overflow:hidden}
.vbar{display:flex;align-items:center;gap:10px;height:56px;padding:0 12px 0 10px;border-bottom:1px solid var(--line);background:var(--surface);white-space:nowrap}
.vt{min-width:0;display:flex;flex-direction:column;justify-content:center;line-height:1.3}
.vt-title{font-size:15.5px;font-weight:650;color:var(--fg);overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:56vw}
.vt-title .inline-title{max-width:100%;display:block;margin:0}
.vt-title>span,.vt-meta{padding-left:7px}
.vt-title>span{display:block;overflow:hidden;text-overflow:ellipsis}
.vt-meta{font-size:12.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;padding-right:7px}
.try-link{font-size:13px;color:var(--muted);padding:4px 8px;border-radius:8px}
.try-link:hover{color:var(--accent);background:var(--hover);text-decoration:none}
.live{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:550;color:var(--muted);padding:4px 10px;border-radius:999px;background:var(--surface-2)}
.live i{width:7px;height:7px;border-radius:50%;background:var(--ok);display:inline-block;animation:pulse 2.4s infinite}
.live.off i{background:var(--muted);animation:none}.live.err i{background:var(--danger);animation:none}
.live-wrap{position:relative;display:inline-flex;align-items:center}
button.live{border:0;font-family:inherit;cursor:help}
button.live:hover,button.live:focus-visible{background:var(--hover);color:var(--fg)}
.live .qmark{width:15px;height:15px;border-radius:50%;border:1px solid currentColor;font-size:10px;font-weight:700;line-height:13px;text-align:center;opacity:.75;margin-left:1px}
.live:hover+.tip,.live:focus-visible+.tip,.live-wrap.show .tip{opacity:1;visibility:visible;transform:none}
.tip{position:absolute;top:calc(100% + 8px);right:0;z-index:30;width:260px;white-space:normal;text-align:left;padding:10px 12px;border-radius:10px;background:var(--fg);color:var(--bg);font-size:12.5px;font-weight:400;line-height:1.6;box-shadow:var(--shadow-2);opacity:0;visibility:hidden;transform:translateY(-2px);transition:opacity .12s,transform .12s,visibility .12s;pointer-events:none}
@keyframes pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--ok) 45%,transparent)}70%{box-shadow:0 0 0 6px transparent}100%{box-shadow:0 0 0 0 transparent}}
#f{display:block;width:100%;height:calc(100% - 56px);border:0;background:#fff}
@media (max-width:640px){.vt-meta .own{display:none}.live .lt{display:none}.live{padding:6px}.vbar .btn .lab{display:none}.vbar .btn{padding:0 10px}}
`;
  const titleHtml = isOwner
    ? `<button class="inline-title" id="t" title="クリックで名前を変更">${esc(doc.title)}</button>`
    : `<span id="t">${esc(doc.title)}</span>`;
  const body = `<header class="vbar">
<a class="icon-btn" href="/" aria-label="一覧に戻る" title="一覧に戻る">${ICON.back}</a>
<div class="vt"><div class="vt-title">${titleHtml}</div><div class="vt-meta"><span class="own">${isOwner ? "自分" : esc(doc.owner_email)} · </span><span id="u"></span></div></div>
<span class="sp"></span>
<!-- 自動更新の印は出さない（オーナーには自明なため）。読み直しの処理はこの要素を使うので残す -->
<span class="live-wrap" style="display:none"><button type="button" class="live" id="live" aria-describedby="livetip"><i></i><span class="lt" id="livet">自動更新</span><span class="qmark" aria-hidden="true">?</span></button><span class="tip" role="tooltip" id="livetip">ローカルで中身を変更すると、自動で更新されます。</span></span>
${opts.firstTimer ? `<a class="try-link" href="/help#setup">自分の HTML も共有してみる</a>` : ""}
${isOwner ? `<button class="btn primary" id="share">${ICON.share}<span class="lab">共有</span></button>` : ""}
<button class="icon-btn" id="more" aria-label="その他の操作" aria-haspopup="menu">${ICON.more}</button>
${isOwner ? `<input type="file" id="file" accept=".html,.htm,text/html" hidden>` : ""}
</header>
<iframe id="f" sandbox="${SANDBOX}" src="/raw/${esc(doc.id)}?v=${doc.version}" title="${esc(doc.title)}"></iframe>`;
  const data = { id: doc.id, title: doc.title, version: doc.version, updated_at: doc.updated_at, is_owner: isOwner };
  const script = String.raw`
(function () {
  const id = DATA.id;
  let version = DATA.version;
  const f = document.getElementById("f");
  const live = document.getElementById("live"), livet = document.getElementById("livet");
  const tEl = document.getElementById("t");
  const u = document.getElementById("u");
  const editing = () => document.activeElement && document.activeElement.classList.contains("inline-input");
  function setUpdated(t) { u.replaceChildren(timeEl(t, true)); }
  function setTitle(t) { DATA.title = t; tEl.textContent = t; document.title = t + " - HTML Share"; f.title = t; }
  setUpdated(DATA.updated_at);
  let pos = { x: 0, y: 0 };
  // 読み直しの間は、古いページが消えるときや新しいページの読み込み中に届く
  // 「位置 0」の通知で覚えた位置を上書きしないよう、通知を無視する。
  let reloading = false;
  // スライドの HTML を ← → でめくれるように、閲覧ページで押された左右キーを中の HTML に渡す
  // （中の HTML にフォーカスがあるときは、キーはそのまま中に届くので何もしない）
  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector("dialog[open], .dlg-back, [role=dialog]")) return;
    e.preventDefault();
    f.contentWindow.postMessage({ __hs: "key", key: e.key, code: e.key, kc: e.key === "ArrowLeft" ? 37 : 39 }, "*");
  });
  window.addEventListener("message", (e) => {
    if (e.source !== f.contentWindow) return;
    const d = e.data;
    if (!d || typeof d !== "object") return;
    if (d.__hs === "scroll") { if (!reloading) pos = { x: +d.x || 0, y: +d.y || 0 }; }
    else if (d.__hs === "ready") {
      f.contentWindow.postMessage({ __hs: "restore", x: pos.x, y: pos.y }, "*");
      // 復元の scrollTo は 500ms 後にもう一度走るので、それが終わってから通知を受け付け直す。
      setTimeout(() => { reloading = false; }, 700);
    }
  });
  function loadVersion(v) {
    version = v;
    reloading = true;
    f.src = "/raw/" + id + "?v=" + version;
  }
  const tipEl = document.getElementById("livetip"), LIVE_TIP = tipEl.textContent;
  const qb = live, lw = document.querySelector(".live-wrap");
  qb.addEventListener("click", (e) => { e.stopPropagation(); lw.classList.toggle("show"); });
  document.addEventListener("click", () => lw.classList.remove("show"));
  let busy = false;
  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const r = await fetch("/api/docs/" + id + "/meta", { cache: "no-store" });
      if (r.status === 401 || r.status === 403 || r.status === 404) { live.className = "live err"; livet.textContent = "見られなくなりました"; tipEl.textContent = "削除されたか、共有先から外されました。これ以上は新しい版に変わりません。"; clearInterval(timer); return; }
      if (!r.ok) throw new Error();
      const m = await r.json();
      live.className = "live"; livet.textContent = "自動更新"; tipEl.textContent = LIVE_TIP;
      if (m.version !== version) {
        loadVersion(m.version);
        if (!editing()) setTitle(m.title);
        setUpdated(Date.parse(m.updated_at));
        toast("更新されました");
      } else if (m.title !== DATA.title && !editing()) setTitle(m.title);
    } catch { live.className = "live err"; livet.textContent = "接続を待っています"; tipEl.textContent = "サーバーにつながらないため、いまは新しい版を受け取れません。つながると自動で戻ります。"; }
    finally { busy = false; }
  }
  const timer = setInterval(poll, 2000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { live.className = "live off"; livet.textContent = "一時停止中"; } else poll();
  });

  const url = location.origin + "/d/" + id;
  const items = [
    { label: "新しいタブで開く", icon: "external", run: () => window.open("/raw/" + id + "?v=" + version, "_blank", "noopener") },
    { label: "リンクをコピー", icon: "link", run: () => copyText(url) },
  ];
  if (DATA.is_owner) {
    inlineEdit(tEl, () => DATA.title, async (v) => { const r = await api("PATCH", "/api/docs/" + id, { title: v }); setTitle(r.title); });
    const share = () => openShare({ id, title: DATA.title });
    document.getElementById("share").addEventListener("click", share);
    const fileIn = document.getElementById("file");
    fileIn.addEventListener("change", async () => {
      const file = fileIn.files[0]; fileIn.value = "";
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) { toast("10MB を超えるファイルは置けません", "err"); return; }
      try {
        const r = await api("PUT", "/api/docs/" + id + "/content", { html: await file.text() });
        loadVersion(r.version); setUpdated(Date.parse(r.updated_at));
        toast("中身を差し替えました。開いている人の画面も変わります");
      } catch (e) { toast(e.message, "err"); }
    });
    items.push("-",
      { label: "名前を変更", icon: "pencil", run: () => tEl.click() },
      { label: "中身を差し替え", icon: "replace", run: () => fileIn.click() },
      "-",
      { label: "削除", icon: "trash", danger: true, run: async () => {
        const ok = await confirmDialog({ title: "「" + DATA.title + "」を削除しますか？", message: "共有した人も見られなくなります。元に戻せません。", ok: "削除", danger: true });
        if (!ok) return;
        try { await api("DELETE", "/api/docs/" + id); location.href = "/"; } catch (e) { toast(e.message, "err"); }
      } });
    if (location.hash === "#share") { history.replaceState(null, "", location.pathname); share(); }
  }
  const more = document.getElementById("more");
  more.addEventListener("click", () => openMenu(more, items));
})();
`;
  return `${head(`${doc.title} - HTML Share`, css)}<body>${body}${scripts(user, data, script)}</body></html>`;
}

// ---- 共有グループ ----

type GroupView = { id: string; name: string; is_owner: boolean; owner_email: string; members: string[] };

export function groupsPage(user: User, groups: GroupView[]): string {
  const body = `<div class="pagehead">
<div><h1>共有グループ</h1><p class="lead">決まった顔ぶれをまとめて登録できます。</p></div>
<span class="sp"></span>
<button class="btn primary" id="new">${ICON.plus}新しい共有グループ</button>
</div>
<section id="list"></section>`;
  const script = String.raw`
function gcard(g) {
  const members = g.members.map((m) => ({ label: m }));
  const more = h("button", { type: "button", class: "icon-btn gmore", "aria-label": "「" + g.name + "」のメニュー", "aria-haspopup": "menu", html: ICON.more,
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); openMenu(more, [{ label: "複製", icon: "copy", run: () => duplicateGroup(g) }]); } });
  return h("a", { class: "gcard", href: "/groups/" + g.id },
    h("div", { class: "gh" }, avatar(g.name, { group: true, size: "lg" }), h("div", { style: "min-width:0;flex:1" }, h("h3", null, g.name), h("div", { class: "gs" }, g.is_owner ? "自分がオーナー" : "オーナー: " + g.owner_email)), more),
    h("div", { class: "foot" }, members.length ? avatarStack(members, 6, "md") : null, h("span", null, members.length ? members.length + " 人" : "メンバーはまだいません")));
}
function render() {
  const box = $("#list");
  if (!DATA.groups.length) {
    box.replaceChildren(h("div", { class: "empty" },
      h("div", { class: "ill", html: svgAt("users", 28) }),
      h("h2", null, "共有グループはまだありません"),
      h("p", null, "よく共有する相手をまとめておくと、共有のときに名前を 1 つ入れるだけで済みます。"),
      h("button", { type: "button", class: "btn primary", onclick: create }, icon("plus"), "共有グループを作る")));
    return;
  }
  box.replaceChildren(h("div", { class: "grid" }, DATA.groups.map(gcard)));
}
function create() {
  const name = h("input", { class: "field", type: "text", placeholder: "例: 開発チーム", "aria-label": "共有グループ名" });
  let contacts = { emails: [], groups: [] };
  const ci = chipInput({ placeholder: "メールアドレスを入力（Enter で確定）", getCandidates: () => peopleCands(contacts) });
  loadContacts().then((c) => { contacts = c; ci.refresh(); }).catch(() => {});
  const go = h("button", { type: "button", class: "btn primary" }, "作る");
  const d = dialog({ title: "新しい共有グループ", body: h("div", null, h("label", { class: "label" }, "共有グループ名"), name, h("div", { style: "height:16px" }), h("label", { class: "label" }, "メンバー"), ci.el),
    actions: [h("button", { type: "button", class: "btn", onclick: () => d.close() }, "キャンセル"), go] });
  name.focus();
  name.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); ci.focus(); } });
  go.addEventListener("click", async () => {
    ci.commit();
    if (!name.value.trim()) { toast("共有グループ名を入れてください", "err"); name.focus(); return; }
    if (ci.bad().length) { toast("形が正しくないメールアドレスがあります", "err"); return; }
    go.disabled = true;
    try { const g = await api("POST", "/api/groups", { name: name.value.trim(), members: ci.tokens().map((t) => t.value) }); location.href = "/groups/" + g.id; }
    catch (e) { toast(e.message, "err"); go.disabled = false; }
  });
}
$("#new").addEventListener("click", create);
render();
function fromHash() { if (location.hash === "#new") { history.replaceState(null, "", location.pathname); create(); } }
fromHash();
addEventListener("hashchange", fromHash);
`;
  return layout({ title: "共有グループ", body, user, nav: "groups", data: { groups }, script });
}

export function groupPage(user: User, g: GroupView): string {
  const body = `<a class="crumb" href="/groups">${ICON.back}共有グループ</a>
<div class="pagehead" style="align-items:center;flex-wrap:nowrap">
<span id="gav"></span>
<div style="min-width:0;flex:1">
<h1>${g.is_owner ? `<button class="inline-title" id="t" title="クリックで名前を変更">${esc(g.name)}</button>` : esc(g.name)}</h1>
<p class="lead" style="margin-top:2px">${g.is_owner ? "自分がオーナー" : `オーナー: ${esc(g.owner_email)}`} · <span id="cnt">${g.members.length}</span> 人のメンバー</p>
</div>
<button class="icon-btn" id="more" aria-label="その他の操作" aria-haspopup="menu">${ICON.more}</button>
</div>
<div class="panel">
<h2>メンバー</h2>
${g.is_owner ? `<div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:14px"><div id="ci" style="flex:1;min-width:0"></div><button class="btn primary" id="add" style="height:46px">追加</button></div>` : `<p class="muted" style="font-size:14px">メンバーの変更はオーナー（${esc(g.owner_email)}）だけができます。</p>`}
<div class="people" id="people"></div>
</div>`;
  const script = String.raw`
const g = DATA.group;
const gav = avatar(g.name, { group: true, size: "lg" }); gav.style.setProperty("--sz", "52px"); $("#gav").append(gav);
function renderPeople() {
  $("#cnt").textContent = g.members.length;
  const rows = [h("div", { class: "person" }, avatar(g.owner_email, { size: "lg" }), h("div", { class: "pt" }, h("div", { class: "pn" }, g.owner_email + (g.is_owner ? "（自分）" : ""))), h("span", { class: "role" }, "オーナー"))];
  for (const m of g.members) rows.push(h("div", { class: "person" }, avatar(m, { size: "lg" }), h("div", { class: "pt" }, h("div", { class: "pn" }, m + (m === ME.email ? "（自分）" : ""))),
    g.is_owner ? h("button", { type: "button", class: "btn sm", onclick: (e) => patch({ remove: [m] }, m + " を外しました", e.currentTarget) }, "外す") : null));
  if (!g.members.length) rows.push(h("p", { class: "muted", style: "font-size:14px;margin:6px 8px 0" }, "メンバーはまだいません。"));
  $("#people").replaceChildren(...rows);
}
async function patch(body, msg, b) {
  if (b) b.disabled = true;
  try { const r = await api("PATCH", "/api/groups/" + g.id, body); g.members = r.members; g.name = r.name; renderPeople(); if (msg) toast(msg); return true; }
  catch (e) { toast(e.message, "err"); if (b) b.disabled = false; return false; }
}
renderPeople();
if (g.is_owner) {
  let contacts = { emails: [], groups: [] };
  const ci = chipInput({ placeholder: "メールアドレスを入力（Enter で確定）", getCandidates: () => peopleCands(contacts), exclude: (x) => g.members.includes(x.value), onSubmit: () => $("#add").click() });
  $("#ci").append(ci.el);
  loadContacts().then((c) => { contacts = c; ci.refresh(); }).catch(() => {});
  $("#add").addEventListener("click", async () => {
    ci.commit();
    const t = ci.tokens(); if (!t.length) { ci.focus(); return; }
    if (ci.bad().length) { toast("形が正しくないメールアドレスがあります", "err"); return; }
    if (await patch({ add: t.map((x) => x.value) }, t.length + " 人を追加しました")) ci.clear();
  });
  inlineEdit($("#t"), () => g.name, async (v) => { const r = await api("PATCH", "/api/groups/" + g.id, { name: v }); g.name = r.name; document.title = r.name + " - HTML Share"; });
}
const more = $("#more");
more.addEventListener("click", () => openMenu(more, g.is_owner ? [
  { label: "名前を変更", icon: "pencil", run: () => $("#t").click() },
  { label: "複製", icon: "copy", run: () => duplicateGroup(g) },
  "-",
  { label: "共有グループを削除", icon: "trash", danger: true, run: async () => {
    const ok = await confirmDialog({ title: "「" + g.name + "」を削除しますか？", message: "この共有グループへの共有もすべて消え、メンバーは共有された HTML を見られなくなります。", ok: "削除", danger: true });
    if (!ok) return;
    try { await api("DELETE", "/api/groups/" + g.id); location.href = "/groups"; } catch (e) { toast(e.message, "err"); }
  } },
] : [{ label: "複製", icon: "copy", run: () => duplicateGroup(g) }]));
`;
  return layout({ title: g.name, body, user, nav: "groups", data: { group: g }, script, narrow: true });
}

// ---- 使い方 ----

export function helpPage(user: User | null, origin: string): string {
  const o = esc(origin);
  const body = `<h1>使い方</h1>
<p class="lead">Claude の Artifact のように、HTML をかんたんに共有できます。</p>
<section class="panel setup" id="setup">
<div class="ph"><span class="gicon">${ICON.spark}</span><div><h2>環境構築</h2><p>Claude Code に HTML を直してもらう使い方を推奨します。<br>直すたびに、相手の画面も自動で更新されます。<br>初回設定として、Claude Code から HTML Share を使えるようにしてください。</p></div></div>
<div class="codebox"><button type="button" class="btn sm copy-in" id="copy-setup">${ICON.copy}<span class="lab">コピー</span></button><pre id="setup-text">html-share を使えるようにして。
1. \`npm i -g github:ao-atomic/html-share\` で CLI を入れる（Node.js 22 以上）
2. \`html-share setup --server ${o}\` をバックグラウンドで実行する（ブラウザが開くので、私が Google でログインして「許可する」を押す。押すまで待ち続けるので、途中で止めない）
3. 終わったら、私が Claude Code に打つ次の 2 行を案内する
   /plugin marketplace add ao-atomic/html-share
   /plugin install html-share@html-share</pre></div>

</section>
<details class="more-howto">
<summary>くわしい手順</summary>
<div class="toc"><a class="btn sm" href="#web">${ICON.monitor}Web で</a><a class="btn sm" href="#claude">${ICON.spark}Claude Code で</a><a class="btn sm" href="#cli">${ICON.terminal}CLI で</a></div>
<div class="howto">
<section class="panel" id="web">
<div class="ph"><span class="gicon">${ICON.monitor}</span><div><h2>Web で共有する</h2><p>いちばん手軽。インストールは要りません。</p></div></div>
<ol class="steps">
<li><a href="/">HTML の一覧</a>に HTML ファイルをドラッグ＆ドロップするか、右上の「アップロード」から選びます。</li>
<li>開いた画面の「共有」を押し、メールアドレスか共有グループ名を入れて「共有」を押します。お知らせのメールは送らないので、リンクは自分で伝えてください。</li>
<li>直したいときは、閲覧ページの「⋯」→「中身を差し替え」で新しいファイルを選びます。開いている人の画面も変わります。</li>
</ol>
</section>
<section class="panel" id="claude">
<div class="ph"><span class="gicon">${ICON.spark}</span><div><h2>Claude Code から共有する</h2><p>頼むだけで共有。Claude が HTML を直すたびに相手の画面も変わります。</p></div></div>
<ol class="steps">
<li>下の「CLI で共有する」の 1・2 を済ませます（プラグインは CLI を使います）。</li>
<li>Claude Code の中でプラグインを入れます。
<pre>/plugin marketplace add ao-atomic/html-share
/plugin install html-share@html-share</pre></li>
<li>「この HTML を a@example.com に共有して」「開発チームに見せて」「b さんを共有先から外して」のように頼みます。</li>
</ol>
</section>
<section class="panel" id="cli">
<div class="ph"><span class="gicon">${ICON.terminal}</span><div><h2>CLI で共有する</h2><p>エディタで直しながら見せたいとき。保存するたびに相手の画面が変わります。</p></div></div>
<ol class="steps">
<li>CLI を入れます（Node.js 22 以上）。
<pre>npm i -g github:ao-atomic/html-share</pre></li>
<li>ブラウザでログインして CLI を許可します。
<pre>html-share setup --server ${o}</pre></li>
<li>共有します。2 回目からは同じページが更新されます。
<pre>html-share push report.html --to a@example.com --group 開発チーム
html-share watch report.html      # 保存するたびに送る
html-share share report.html --add c@example.com --remove a@example.com
html-share ls</pre></li>
</ol>
</section>
</div>
</details>`;
  const script = String.raw`$("#copy-setup").addEventListener("click", (e) => copyText($("#setup-text").textContent, e.currentTarget));`;
  return layout({ title: "使い方", body, user, nav: "help", narrow: true, script });
}

// ---- CLI のログイン許可 ----

export function cliApprovePage(user: User, code: string, valid: boolean): string {
  const foot = `${esc(user.email)} でログイン中`;
  if (!valid) {
    return authLayout(
      "CLI のログイン",
      `<div class="auth-ill warn">${big(ICON.alert)}</div><h1>このコードは使えません</h1>
<p class="sub">期限が切れたか、すでに使われています。ターミナルでもう一度 <code>html-share login</code> を実行してください。</p>
<a class="btn lg" href="/" style="width:100%">一覧へ戻る</a>`,
      { user, foot },
    );
  }
  const card = `<div id="ask">
<div class="auth-ill">${big(ICON.terminal)}</div>
<h1>CLI のログインを許可しますか？</h1>
<p class="sub" style="margin-bottom:14px">ターミナルに出ているコードと同じか確かめてください。</p>
<div class="code-big">${esc(code)}</div>
<p class="muted" style="font-size:13.5px;margin:0">許可すると、この CLI は <b style="color:var(--fg)">${esc(user.email)}</b> として 1 年間、HTML のアップロードと共有ができます。</p>
<div class="btns"><a class="btn lg" href="/">やめる</a><button class="btn primary lg" id="ok">許可する</button></div>
</div>
<div id="done" hidden>
<div class="auth-ill ok">${big(ICON.check)}</div>
<h1>許可しました</h1>
<p class="sub" style="margin:0">ターミナルに戻ってください。このタブは閉じてかまいません。</p>
</div>`;
  const script = String.raw`
$("#ok").addEventListener("click", async (e) => {
  e.currentTarget.disabled = true;
  try { await api("POST", "/api/cli/approve", { user_code: DATA.code }); $("#ask").hidden = true; $("#done").hidden = false; }
  catch (err) { toast(err.message, "err"); $("#ok").disabled = false; }
});`;
  return authLayout("CLI のログイン", card, { user, script, data: { code }, foot });
}
