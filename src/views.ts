import { esc, SANDBOX, type DocRow, type User } from "./lib";

const CSS = `
:root{--bg:#f6f7f9;--card:#fff;--fg:#1f2328;--muted:#59636e;--line:#d8dee4;--accent:#2563eb;--accent-fg:#fff;--danger:#c62828;--chip:#eef2f7;--ok:#16a34a}
@media (prefers-color-scheme:dark){:root{--bg:#0f1115;--card:#171a21;--fg:#e6e8eb;--muted:#9aa4af;--line:#2b313a;--accent:#4f8cff;--accent-fg:#fff;--danger:#ef5350;--chip:#232833;--ok:#22c55e}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.7 -apple-system,BlinkMacSystemFont,"Hiragino Sans","Noto Sans JP","Segoe UI",sans-serif}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
header.top{display:flex;align-items:center;gap:16px;padding:12px 20px;border-bottom:1px solid var(--line);background:var(--card)}
header.top .brand{font-weight:700;color:var(--fg)}
header.top nav{display:flex;gap:14px;margin-left:auto;align-items:center;font-size:14px}
header.top .me{color:var(--muted)}
main{max-width:880px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:22px;margin:0 0 16px}h2{font-size:17px;margin:28px 0 10px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin-bottom:16px}
.muted{color:var(--muted)}.small{font-size:13px}
input[type=text],input[type=email],input:not([type]),select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;min-width:0}
input[type=file]{font:inherit;max-width:100%}
button,.btn{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:8px;padding:7px 14px;cursor:pointer;display:inline-block}
button.primary,.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
button.danger{color:var(--danger);border-color:var(--danger);background:transparent}
button:disabled{opacity:.5;cursor:default}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.row>input[type=text],.row>input[type=email],.row>input:not([type]){flex:1}
table{width:100%;border-collapse:collapse}td,th{padding:9px 6px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{font-size:13px;color:var(--muted);font-weight:500}
tr:last-child td{border-bottom:0}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}
.chip{background:var(--chip);border-radius:999px;padding:3px 6px 3px 12px;font-size:14px;display:inline-flex;align-items:center;gap:4px}
.chip button{border:0;background:transparent;padding:0 6px;color:var(--muted);font-size:16px;line-height:1}
.chip.group{padding-left:10px}.chip.group:before{content:"👥";font-size:12px}
.empty{color:var(--muted);padding:6px 0}
.msg{margin-top:10px;font-size:14px}.msg.err{color:var(--danger)}.msg.ok{color:var(--ok)}
pre,code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
pre{background:var(--chip);padding:12px 14px;border-radius:8px;overflow:auto}
.code-big{font-family:ui-monospace,Menlo,monospace;font-size:30px;letter-spacing:.12em;font-weight:700;text-align:center;padding:12px 0}
@media (max-width:600px){.hide-sm{display:none}}
`;

const API_JS = `
async function api(method, path, body) {
  const r = await fetch(path, { method, headers: body !== undefined ? { "Content-Type": "application/json" } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error((j && j.message) || ("エラーが発生しました（" + r.status + "）"));
  return j;
}
function showMsg(el, text, ok) { el.textContent = text; el.className = "msg " + (ok ? "ok" : "err"); }
function fmtTime(iso) { const d = new Date(iso); return d.toLocaleString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); }
document.querySelectorAll("time[datetime]").forEach(t => { t.textContent = fmtTime(t.getAttribute("datetime")); });
async function logout() { try { await api("POST", "/api/logout"); } finally { location.href = "/"; } }
`;

function json(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function time(ms: number): string {
  const d = new Date(ms).toISOString();
  return `<time datetime="${d}">${d}</time>`;
}

export function layout(title: string, body: string, user: User | null, script = ""): string {
  const nav = user
    ? `<nav><a href="/">HTML 一覧</a><a href="/groups">グループ</a><span class="me hide-sm">${esc(user.email)}</span><a href="#" onclick="logout();return false">ログアウト</a></nav>`
    : "";
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} - HTML Share</title><style>${CSS}</style></head>
<body><header class="top"><a class="brand" href="/">HTML Share</a>${nav}</header><main>${body}</main><script>${API_JS}${script}</script></body></html>`;
}

export function loginPage(next: string): string {
  const body = `<h1>ログイン</h1>
<div class="card">
<p>メールアドレスにログイン用のリンクを送ります。共有された HTML を見るときも、同じようにログインしてください。</p>
<form id="f" class="row"><input id="email" type="email" required placeholder="you@example.com" autocomplete="email"><button class="primary">リンクを送る</button></form>
<div id="msg"></div>
</div>`;
  const script = `
const next = ${json(next)};
document.getElementById("f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("msg"); const btn = e.target.querySelector("button");
  btn.disabled = true;
  try {
    const r = await api("POST", "/api/login", { email: document.getElementById("email").value, next });
    showMsg(msg, "メールを送りました。届いたリンクを開いてください（15 分間有効）。", true);
    if (r.dev_link) { const p = document.createElement("p"); p.className = "small"; p.innerHTML = "開発用: <a></a>"; p.querySelector("a").href = r.dev_link; p.querySelector("a").textContent = r.dev_link; msg.appendChild(p); }
  } catch (err) { showMsg(msg, err.message, false); } finally { btn.disabled = false; }
});`;
  return layout("ログイン", body, null, script);
}

export function verifyPage(token: string): string {
  const body = `<h1>ログイン</h1>
<div class="card">
<p>下のボタンを押すとログインします。</p>
<form method="post" action="/login/verify"><input type="hidden" name="token" value="${esc(token)}"><button class="primary">ログインする</button></form>
</div>`;
  return layout("ログイン", body, null);
}

export function messagePage(title: string, text: string, user: User | null): string {
  return layout(title, `<h1>${esc(title)}</h1><div class="card"><p>${esc(text)}</p><p><a href="/">トップへ戻る</a></p></div>`, user);
}

type ListDoc = DocRow & { share_count?: number };

export function homePage(user: User, mine: ListDoc[], shared: ListDoc[], origin: string): string {
  const mineRows = mine.length
    ? `<table><tr><th>タイトル</th><th class="hide-sm">更新</th><th class="hide-sm">版</th><th class="hide-sm">共有先</th><th></th></tr>${mine
        .map(
          (d) =>
            `<tr><td><a href="/d/${esc(d.id)}">${esc(d.title)}</a></td><td class="hide-sm muted small">${time(d.updated_at)}</td><td class="hide-sm muted small">v${d.version}</td><td class="hide-sm muted small">${d.share_count ?? 0}</td><td><a class="small" href="/docs/${esc(d.id)}">共有設定</a></td></tr>`,
        )
        .join("")}</table>`
    : `<div class="empty">まだありません。下のフォームか CLI でアップロードしてください。</div>`;
  const sharedRows = shared.length
    ? `<table><tr><th>タイトル</th><th>共有した人</th><th class="hide-sm">更新</th></tr>${shared
        .map(
          (d) =>
            `<tr><td><a href="/d/${esc(d.id)}">${esc(d.title)}</a></td><td class="muted small">${esc(d.owner_email)}</td><td class="hide-sm muted small">${time(d.updated_at)}</td></tr>`,
        )
        .join("")}</table>`
    : `<div class="empty">共有された HTML はまだありません。</div>`;
  const upload = user.can_upload
    ? `<h2>アップロード</h2><div class="card">
<form id="up"><div class="row"><input type="file" id="file" accept=".html,.htm,text/html" required></div>
<div class="row" style="margin-top:10px"><input id="title" type="text" placeholder="タイトル（空なら &lt;title&gt; かファイル名）"><button class="primary">アップロード</button></div></form>
<div id="upmsg"></div>
<p class="small muted">アップロードしたら共有設定の画面に移ります。1 つの HTML ファイルだけ置けます（最大 10MB）。</p></div>
<h2>CLI の始め方</h2><div class="card">
<p class="small">保存するたびに閲覧者の画面を自動で更新したいときは CLI を使います。</p>
<pre>npm link            # html-share リポジトリで 1 回だけ
html-share login --server ${esc(origin)}
html-share watch report.html --to someone@example.com</pre>
<p class="small muted">watch 中は、ファイルを保存すると開いている人の画面が 2 秒ほどで更新されます。</p></div>`
    : `<div class="card small muted">このアカウント（${esc(user.email)}）は閲覧専用です。アップロードできるのは決められたドメインのメールだけです。</div>`;
  const body = `<h1>HTML 一覧</h1>
<h2>自分の HTML</h2><div class="card">${mineRows}</div>
<h2>共有された HTML</h2><div class="card">${sharedRows}</div>
${upload}`;
  const script = `
const up = document.getElementById("up");
if (up) up.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("upmsg"); const btn = up.querySelector("button");
  const f = document.getElementById("file").files[0]; if (!f) return;
  if (f.size > 10 * 1024 * 1024) { showMsg(msg, "10MB を超えるファイルは置けません。", false); return; }
  btn.disabled = true;
  try {
    const html = await f.text();
    let title = document.getElementById("title").value.trim();
    if (!title) { const m = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i); title = (m && m[1].trim()) || f.name.replace(/\\.html?$/i, ""); }
    const r = await api("POST", "/api/docs", { title, html });
    location.href = "/docs/" + r.id;
  } catch (err) { showMsg(msg, err.message, false); btn.disabled = false; }
});`;
  return layout("HTML 一覧", body, user, script);
}

type GroupLite = { id: string; name: string };

export function docSettingsPage(
  user: User,
  doc: DocRow,
  shares: { emails: string[]; groups: GroupLite[] },
  usableGroups: GroupLite[],
  origin: string,
): string {
  const chipsE = shares.emails.length
    ? shares.emails.map((e) => `<span class="chip">${esc(e)}<button title="外す" data-rm-email="${esc(e)}">×</button></span>`).join("")
    : "";
  const chipsG = shares.groups.length
    ? shares.groups.map((g) => `<span class="chip group">${esc(g.name)}<button title="外す" data-rm-group="${esc(g.id)}">×</button></span>`).join("")
    : "";
  const shared = new Set(shares.groups.map((g) => g.id));
  const groupOptions = usableGroups.filter((g) => !shared.has(g.id));
  const viewUrl = `${origin}/d/${doc.id}`;
  const body = `<p class="small"><a href="/">← HTML 一覧</a></p>
<h1>共有設定</h1>
<div class="card">
<div class="row"><input id="title" type="text" value="${esc(doc.title)}"><button id="saveTitle">タイトルを保存</button></div>
<p class="small muted" style="margin:10px 0 0">v${doc.version} ・ 更新 ${time(doc.updated_at)} ・ 閲覧用 URL: <a href="/d/${esc(doc.id)}">${esc(viewUrl)}</a> <button id="copy" class="small" style="padding:2px 8px">コピー</button></p>
<div id="titlemsg"></div>
</div>

<h2>共有先</h2>
<div class="card">
<div class="chips">${chipsE}${chipsG}${chipsE || chipsG ? "" : `<span class="empty">まだ誰にも共有していません（自分だけが見られます）。</span>`}</div>
<div class="row"><input id="emails" type="text" placeholder="メールアドレス（カンマ区切りで複数）"><button id="addEmails" class="primary">追加</button></div>
<div class="row" style="margin-top:10px">
<select id="group"><option value="">グループを選ぶ</option>${groupOptions.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>
<button id="addGroup">グループに共有</button> <a class="small" href="/groups">グループを作る</a></div>
<label class="small" style="display:block;margin-top:12px"><input type="checkbox" id="notify" checked> 新しく加わった人にメールで知らせる</label>
<div id="sharemsg"></div>
</div>

<h2>中身の差し替え</h2>
<div class="card">
<div class="row"><input type="file" id="file" accept=".html,.htm,text/html"><button id="replace">差し替える</button></div>
<p class="small muted">差し替えると、開いている人の画面も自動で更新されます。</p>
<div id="repmsg"></div>
</div>

<h2>削除</h2>
<div class="card"><button id="del" class="danger">この HTML を削除する</button></div>`;
  const script = `
const id = ${json(doc.id)};
const $ = (s) => document.getElementById(s);
$("copy").addEventListener("click", () => navigator.clipboard.writeText(${json(viewUrl)}).then(() => showMsg($("titlemsg"), "URL をコピーしました。", true)));
$("saveTitle").addEventListener("click", async () => {
  try { await api("PATCH", "/api/docs/" + id, { title: $("title").value }); showMsg($("titlemsg"), "保存しました。", true); } catch (e) { showMsg($("titlemsg"), e.message, false); }
});
async function share(body) {
  body.notify = $("notify").checked;
  try { await api("POST", "/api/docs/" + id + "/shares", body); location.reload(); } catch (e) { showMsg($("sharemsg"), e.message, false); }
}
$("addEmails").addEventListener("click", () => { const v = $("emails").value.trim(); if (v) share({ add: { emails: v.split(/[,\\s;]+/).filter(Boolean) } }); });
$("emails").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) $("addEmails").click(); });
$("addGroup").addEventListener("click", () => { const g = $("group").value; if (g) share({ add: { groups: [g] } }); });
document.querySelectorAll("[data-rm-email]").forEach(b => b.addEventListener("click", () => share({ remove: { emails: [b.dataset.rmEmail] } })));
document.querySelectorAll("[data-rm-group]").forEach(b => b.addEventListener("click", () => share({ remove: { groups: [b.dataset.rmGroup] } })));
$("replace").addEventListener("click", async () => {
  const f = $("file").files[0]; if (!f) { showMsg($("repmsg"), "ファイルを選んでください。", false); return; }
  if (f.size > 10 * 1024 * 1024) { showMsg($("repmsg"), "10MB を超えるファイルは置けません。", false); return; }
  try { const r = await api("PUT", "/api/docs/" + id + "/content", { html: await f.text() }); showMsg($("repmsg"), "v" + r.version + " に更新しました。", true); } catch (e) { showMsg($("repmsg"), e.message, false); }
});
$("del").addEventListener("click", async () => {
  if (!confirm("削除すると共有した人も見られなくなります。削除しますか？")) return;
  try { await api("DELETE", "/api/docs/" + id); location.href = "/"; } catch (e) { alert(e.message); }
});`;
  return layout(`共有設定: ${doc.title}`, body, user, script);
}

export function viewerPage(user: User, doc: DocRow): string {
  const isOwner = doc.owner_id === user.id;
  const updated = new Date(doc.updated_at).toISOString();
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(doc.title)}</title>
<style>${CSS}
html,body{height:100%;overflow:hidden}
.bar{display:flex;align-items:center;gap:12px;height:44px;padding:0 14px;border-bottom:1px solid var(--line);background:var(--card);font-size:13px;white-space:nowrap}
.bar .t{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;min-width:0}
.bar .sp{flex:1}
.live{display:inline-flex;align-items:center;gap:5px;color:var(--muted)}
.live i{width:8px;height:8px;border-radius:50%;background:var(--ok);display:inline-block}
.live.off i{background:var(--muted)}.live.err i{background:var(--danger)}
.live.flash i{box-shadow:0 0 0 4px color-mix(in srgb,var(--ok) 35%,transparent)}
.bar button,.bar .btn{padding:3px 10px;font-size:13px}
iframe{display:block;width:100%;height:calc(100% - 44px);border:0;background:#fff}
</style></head><body>
<div class="bar">
<a href="/" title="HTML 一覧">←</a>
<span class="t" id="t">${esc(doc.title)}</span>
<span class="muted hide-sm">${esc(doc.owner_email)}</span>
<span class="muted hide-sm">更新 <time id="u" datetime="${updated}">${updated}</time></span>
<span class="sp"></span>
<span class="live" id="live" title="保存されると自動で読み直します"><i></i><span id="livet">自動更新中</span></span>
${isOwner ? `<a class="btn" href="/docs/${esc(doc.id)}">共有設定</a>` : ""}
<a class="btn" href="/raw/${esc(doc.id)}?v=${doc.version}" target="_blank" rel="noopener" id="newtab">新しいタブで開く</a>
</div>
<iframe id="f" sandbox="${SANDBOX}" src="/raw/${esc(doc.id)}?v=${doc.version}" title="${esc(doc.title)}"></iframe>
<script>
(function () {
  const id = ${json(doc.id)};
  let version = ${doc.version};
  const f = document.getElementById("f");
  const live = document.getElementById("live"), livet = document.getElementById("livet");
  const fmt = (iso) => new Date(iso).toLocaleString("ja-JP", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  document.getElementById("u").textContent = fmt(document.getElementById("u").getAttribute("datetime"));
  let pos = { x: 0, y: 0 };
  // 読み直しの間は、古いページが消えるときや新しいページの読み込み中に届く
  // 「位置 0」の通知で覚えた位置を上書きしないよう、通知を無視する。
  let reloading = false;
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
  let busy = false;
  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const r = await fetch("/api/docs/" + id + "/meta", { cache: "no-store" });
      if (r.status === 401 || r.status === 403 || r.status === 404) { live.className = "live err"; livet.textContent = "見られなくなりました"; clearInterval(timer); return; }
      if (!r.ok) throw new Error();
      const m = await r.json();
      live.className = "live"; livet.textContent = "自動更新中";
      if (m.version !== version) {
        version = m.version;
        reloading = true;
        f.src ="/raw/" + id + "?v=" + version;
        document.getElementById("newtab").href = f.src;
        document.getElementById("t").textContent = m.title; document.title = m.title;
        document.getElementById("u").textContent = fmt(m.updated_at);
        live.classList.add("flash"); setTimeout(() => live.classList.remove("flash"), 800);
      }
    } catch { live.className = "live err"; livet.textContent = "接続を待っています"; }
    finally { busy = false; }
  }
  const timer = setInterval(poll, 2000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { live.className = "live off"; livet.textContent = "一時停止中"; } else poll();
  });
})();
</script></body></html>`;
}

type GroupView = { id: string; name: string; is_owner: boolean; owner_email: string; members: string[] };

export function groupsPage(user: User, groups: GroupView[]): string {
  const rows = groups.length
    ? `<table><tr><th>名前</th><th>メンバー</th><th class="hide-sm">オーナー</th></tr>${groups
        .map(
          (g) =>
            `<tr><td><a href="/groups/${esc(g.id)}">${esc(g.name)}</a></td><td class="muted small">${g.members.length} 人</td><td class="hide-sm muted small">${g.is_owner ? "自分" : esc(g.owner_email)}</td></tr>`,
        )
        .join("")}</table>`
    : `<div class="empty">まだグループはありません。</div>`;
  const body = `<h1>グループ</h1>
<p class="small muted">グループはメールアドレスの集まりです。グループに共有すると、メンバー全員とグループのオーナーが見られます。メンバーなら誰でもそのグループに共有できます。</p>
<div class="card">${rows}</div>
<h2>グループを作る</h2>
<div class="card">
<div class="row"><input id="name" type="text" placeholder="グループ名（例: 開発チーム）"></div>
<div class="row" style="margin-top:10px"><input id="members" type="text" placeholder="メンバーのメール（カンマ区切り）"><button id="create" class="primary">作る</button></div>
<div id="msg"></div>
</div>`;
  const script = `
document.getElementById("create").addEventListener("click", async () => {
  const name = document.getElementById("name").value.trim();
  const members = document.getElementById("members").value.split(/[,\\s;]+/).filter(Boolean);
  try { const g = await api("POST", "/api/groups", { name, members }); location.href = "/groups/" + g.id; } catch (e) { showMsg(document.getElementById("msg"), e.message, false); }
});`;
  return layout("グループ", body, user, script);
}

export function groupPage(user: User, g: GroupView): string {
  const chips = g.members.length
    ? g.members
        .map((m) => `<span class="chip">${esc(m)}${g.is_owner ? `<button title="外す" data-rm="${esc(m)}">×</button>` : ""}</span>`)
        .join("")
    : `<span class="empty">メンバーはいません。</span>`;
  const ownerTools = g.is_owner
    ? `<div class="row" style="margin-top:6px"><input id="add" type="text" placeholder="メールを追加（カンマ区切り）"><button id="addBtn" class="primary">追加</button></div>
<div id="msg"></div></div>
<h2>名前の変更</h2><div class="card"><div class="row"><input id="name" type="text" value="${esc(g.name)}"><button id="rename">保存</button></div><div id="nmsg"></div></div>
<h2>削除</h2><div class="card"><p class="small muted">削除すると、このグループへの共有もすべて消えます。</p><button id="del" class="danger">グループを削除する</button></div>`
    : `<p class="small muted">メンバーの変更はオーナー（${esc(g.owner_email)}）だけができます。</p></div>`;
  const body = `<p class="small"><a href="/groups">← グループ</a></p>
<h1>${esc(g.name)}</h1>
<div class="card"><p class="small muted" style="margin-top:0">オーナー: ${g.is_owner ? "自分" : esc(g.owner_email)}</p>
<div class="chips">${chips}</div>
${ownerTools}`;
  const script = g.is_owner
    ? `
const id = ${json(g.id)}; const $ = (s) => document.getElementById(s);
async function patch(body, msgEl) { try { await api("PATCH", "/api/groups/" + id, body); location.reload(); } catch (e) { showMsg(msgEl, e.message, false); } }
$("addBtn").addEventListener("click", () => patch({ add: $("add").value.split(/[,\\s;]+/).filter(Boolean) }, $("msg")));
$("add").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) $("addBtn").click(); });
document.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => patch({ remove: [b.dataset.rm] }, $("msg"))));
$("rename").addEventListener("click", () => patch({ name: $("name").value }, $("nmsg")));
$("del").addEventListener("click", async () => { if (!confirm("グループを削除しますか？")) return; try { await api("DELETE", "/api/groups/" + id); location.href = "/groups"; } catch (e) { alert(e.message); } });`
    : "";
  return layout(`グループ: ${g.name}`, body, user, script);
}

export function cliApprovePage(user: User, code: string, valid: boolean): string {
  const body = valid
    ? `<h1>CLI のログイン</h1>
<div class="card">
<p>ターミナルに表示されたコードと同じか確かめてから「許可」を押してください。</p>
<div class="code-big">${esc(code)}</div>
<p class="small muted">許可すると、この CLI は ${esc(user.email)} として 1 年間 HTML のアップロード・共有ができます。</p>
<div class="row"><button id="ok" class="primary">許可</button><a class="btn" href="/">やめる</a></div>
<div id="msg"></div></div>`
    : `<h1>CLI のログイン</h1><div class="card"><p>このコードは使えません（期限切れか、すでに使われています）。ターミナルでもう一度 <code>html-share login</code> を実行してください。</p></div>`;
  const script = valid
    ? `
document.getElementById("ok").addEventListener("click", async (e) => {
  e.target.disabled = true;
  try { await api("POST", "/api/cli/approve", { user_code: ${json(code)} }); showMsg(document.getElementById("msg"), "許可しました。ターミナルに戻ってください。このタブは閉じてかまいません。", true); }
  catch (err) { showMsg(document.getElementById("msg"), err.message, false); e.target.disabled = false; }
});`
    : "";
  return layout("CLI のログイン", body, user, script);
}
