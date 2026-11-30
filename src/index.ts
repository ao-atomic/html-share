import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  type AppEnv,
  type DocRow,
  type User,
  CAN_VIEW_SQL,
  CLI_DEVICE_TTL,
  LOGIN_RATE_MAX,
  LOGIN_RATE_WINDOW,
  LOGIN_TOKEN_TTL,
  MAX_HTML_BYTES,
  SANDBOX,
  SESSION_COOKIE,
  WEB_SESSION_TTL,
  canUpload,
  canUseGroup,
  canView,
  createSession,
  getDoc,
  getOrCreateUser,
  iso,
  normEmail,
  parseEmails,
  randomId,
  randomToken,
  randomUserCode,
  safeNext,
  sha256Hex,
  titleFromHtml,
  utf8Bytes,
  viewerEmails,
} from "./lib";
import { loginMail, sendMail, shareMail } from "./mail";
import {
  type ShareSummary,
  cliApprovePage,
  groupPage,
  groupsPage,
  helpPage,
  homePage,
  loginPage,
  messagePage,
  verifyPage,
  viewerPage,
} from "./views";

const app = new Hono<AppEnv>();
type C = Context<AppEnv>;

// ---- 共通: CSRF（Origin 確認）と認証 ----

// Cookie を使わない（device_code で受け渡す）CLI の入口だけは Origin 確認の対象外
const ORIGIN_EXEMPT = new Set(["/api/cli/start", "/api/cli/poll"]);

app.use("*", async (c, next) => {
  const method = c.req.method;
  const auth = c.req.header("Authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && !bearer && !ORIGIN_EXEMPT.has(c.req.path)) {
    const origin = c.req.header("Origin");
    if (!origin || origin !== new URL(c.req.url).origin) {
      return c.json({ error: "bad_origin", message: "別のサイトからのリクエストは受け付けません。" }, 403);
    }
  }
  const token = bearer || getCookie(c, SESSION_COOKIE) || "";
  c.set("user", null);
  c.set("session", null);
  if (token) {
    const row = await c.env.DB.prepare(
      `SELECT s.token_hash, s.kind, u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
      .bind(await sha256Hex(token), Date.now())
      .first<{ token_hash: string; kind: string; id: string; email: string }>();
    if (row) {
      c.set("user", { id: row.id, email: row.email, can_upload: canUpload(c.env, row.email) });
      c.set("session", { token_hash: row.token_hash, kind: row.kind });
    }
  }
  await next();
});

function err(c: C, status: 400 | 401 | 403 | 404 | 409 | 410 | 413 | 429 | 500, error: string, message: string) {
  return c.json({ error, message }, status);
}

function requireUser(c: C): User | Response {
  const u = c.get("user");
  if (!u) return err(c, 401, "unauthorized", "ログインしてください。");
  return u;
}

async function readJson<T = Record<string, unknown>>(c: C): Promise<T | null> {
  try {
    const v = await c.req.json();
    return v && typeof v === "object" ? (v as T) : null;
  } catch {
    return null;
  }
}

function tooLarge(c: C): boolean {
  const len = Number(c.req.header("Content-Length") ?? 0);
  // JSON にするとエスケープで膨らむので、本文そのものの上限より緩めに見る
  return len > MAX_HTML_BYTES * 3;
}

function origin(c: C): string {
  return new URL(c.req.url).origin;
}

function loginRedirect(c: C): Response {
  const u = new URL(c.req.url);
  return c.redirect(`/?next=${encodeURIComponent(u.pathname + u.search)}`);
}

// ---- ログイン（メールのリンク） ----

app.post("/api/login", async (c) => {
  const body = await readJson<{ email?: string; next?: string }>(c);
  const email = normEmail(body?.email ?? "");
  if (!email) return err(c, 400, "bad_email", "メールアドレスの形が正しくありません。");
  const now = Date.now();
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM login_tokens WHERE expires_at < ?").bind(now),
    db.prepare("DELETE FROM login_sends WHERE created_at < ?").bind(now - LOGIN_RATE_WINDOW),
  ]);
  const sent = await db
    .prepare("SELECT COUNT(*) AS n FROM login_sends WHERE email = ? AND created_at > ?")
    .bind(email, now - LOGIN_RATE_WINDOW)
    .first<{ n: number }>();
  if ((sent?.n ?? 0) >= LOGIN_RATE_MAX) {
    return err(c, 429, "rate_limited", "短い時間に送りすぎています。10 分ほど待ってからもう一度試してください。");
  }
  const token = randomToken(32);
  await db.batch([
    db
      .prepare("INSERT INTO login_tokens (token_hash, email, next, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(await sha256Hex(token), email, safeNext(body?.next), now + LOGIN_TOKEN_TTL, now),
    db.prepare("INSERT INTO login_sends (email, created_at) VALUES (?, ?)").bind(email, now),
  ]);
  const link = `${origin(c)}/login/verify?token=${encodeURIComponent(token)}`;
  if (!c.env.RESEND_API_KEY) console.log(`[login] ${email} のログインリンク: ${link}`);
  try {
    await sendMail(c.env, loginMail(email, link));
  } catch {
    return err(c, 500, "mail_failed", "メールを送れませんでした。時間をおいてもう一度試してください。");
  }
  const res: Record<string, unknown> = { ok: true };
  if (c.env.DEV_SHOW_LOGIN_LINK === "true") res.dev_link = link;
  return c.json(res);
});

// メールのリンク先。リンクスキャナが開いても消費されないよう、ボタンだけのページを返す
app.get("/login/verify", async (c) => {
  const token = c.req.query("token") ?? "";
  // 読むだけ（消費しない）。どのアドレスでログインするかを画面に出すため
  const row = await c.env.DB.prepare("SELECT email, expires_at FROM login_tokens WHERE token_hash = ?")
    .bind(await sha256Hex(token))
    .first<{ email: string; expires_at: number }>();
  if (!row || row.expires_at < Date.now()) {
    return c.html(messagePage("ログインできませんでした", "リンクの期限が切れたか、すでに使われています。もう一度ログインのメールを送ってください。", null), 400);
  }
  return c.html(verifyPage(token, row.email));
});

app.post("/login/verify", async (c) => {
  const form = await c.req.parseBody();
  const token = typeof form.token === "string" ? form.token : "";
  const db = c.env.DB;
  const hash = await sha256Hex(token);
  // 取り出しと削除を 1 文で（同じトークンの二重使用を防ぐ）
  const row = await db
    .prepare("DELETE FROM login_tokens WHERE token_hash = ? RETURNING email, next, expires_at")
    .bind(hash)
    .first<{ email: string; next: string | null; expires_at: number }>();
  if (!row || row.expires_at < Date.now()) {
    return c.html(messagePage("ログインできませんでした", "リンクの期限が切れたか、すでに使われています。もう一度ログインのメールを送ってください。", null), 400);
  }
  const user = await getOrCreateUser(db, row.email);
  const session = await createSession(db, user.id, "web");
  setCookie(c, SESSION_COOKIE, session, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: Math.floor(WEB_SESSION_TTL / 1000),
  });
  return c.redirect(safeNext(row.next), 303);
});

app.post("/api/logout", async (c) => {
  const s = c.get("session");
  if (s) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(s.token_hash).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true });
  return c.json({ ok: true });
});

app.get("/api/me", (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  return c.json({ email: u.email, can_upload: u.can_upload });
});

// ---- CLI のデバイスフロー ----

app.post("/api/cli/start", async (c) => {
  const db = c.env.DB;
  const now = Date.now();
  await db.prepare("DELETE FROM cli_devices WHERE expires_at < ?").bind(now).run();
  const deviceCode = randomToken(32);
  let userCode = "";
  for (let i = 0; i < 5; i++) {
    userCode = randomUserCode();
    const r = await db
      .prepare(
        "INSERT INTO cli_devices (device_code_hash, user_code, expires_at, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_code) DO NOTHING",
      )
      .bind(await sha256Hex(deviceCode), userCode, now + CLI_DEVICE_TTL, now)
      .run();
    if (r.meta.changes) break;
    userCode = "";
  }
  if (!userCode) return err(c, 500, "retry", "もう一度試してください。");
  return c.json({
    device_code: deviceCode,
    user_code: userCode,
    verify_url: `${origin(c)}/cli?code=${userCode}`,
    interval: 2,
    expires_in: Math.floor(CLI_DEVICE_TTL / 1000),
  });
});

app.post("/api/cli/poll", async (c) => {
  const body = await readJson<{ device_code?: string }>(c);
  const db = c.env.DB;
  const hash = await sha256Hex(String(body?.device_code ?? ""));
  const row = await db
    .prepare("SELECT user_id, expires_at FROM cli_devices WHERE device_code_hash = ?")
    .bind(hash)
    .first<{ user_id: string | null; expires_at: number }>();
  if (!row) return err(c, 404, "expired_token", "コードが見つかりません。もう一度 login してください。");
  if (row.expires_at < Date.now()) {
    await db.prepare("DELETE FROM cli_devices WHERE device_code_hash = ?").bind(hash).run();
    return err(c, 410, "expired_token", "期限が切れました。もう一度 login してください。");
  }
  if (!row.user_id) return c.json({ status: "pending" }, 202);
  // 受け渡しは 1 回だけ。消せた側だけがトークンを受け取る
  const del = await db.prepare("DELETE FROM cli_devices WHERE device_code_hash = ? AND user_id IS NOT NULL").bind(hash).run();
  if (!del.meta.changes) return err(c, 404, "expired_token", "コードが見つかりません。");
  const token = await createSession(db, row.user_id, "cli");
  const user = await db.prepare("SELECT email FROM users WHERE id = ?").bind(row.user_id).first<{ email: string }>();
  return c.json({ status: "ok", token, email: user?.email });
});

app.get("/cli", async (c) => {
  const user = c.get("user");
  if (!user) return loginRedirect(c);
  const code = (c.req.query("code") ?? "").toUpperCase();
  const row = await c.env.DB.prepare("SELECT user_id FROM cli_devices WHERE user_code = ? AND expires_at > ?")
    .bind(code, Date.now())
    .first<{ user_id: string | null }>();
  return c.html(cliApprovePage(user, code, !!row && !row.user_id));
});

app.post("/api/cli/approve", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  if (c.get("session")?.kind !== "web") return err(c, 403, "forbidden", "ブラウザでログインして許可してください。");
  const body = await readJson<{ user_code?: string }>(c);
  const code = String(body?.user_code ?? "").toUpperCase();
  const r = await c.env.DB.prepare(
    "UPDATE cli_devices SET user_id = ? WHERE user_code = ? AND user_id IS NULL AND expires_at > ?",
  )
    .bind(u.id, code, Date.now())
    .run();
  if (!r.meta.changes) return err(c, 404, "not_found", "このコードは使えません（期限切れか、すでに使われています）。");
  return c.json({ ok: true });
});

// ---- HTML（docs） ----

function docJson(d: DocRow, base: string, extra: Record<string, unknown> = {}) {
  return {
    id: d.id,
    title: d.title,
    version: d.version,
    size: d.size,
    owner_email: d.owner_email,
    created_at: iso(d.created_at),
    updated_at: iso(d.updated_at),
    url: `${base}/d/${d.id}`,
    ...extra,
  };
}

async function listDocs(c: C, u: User) {
  const db = c.env.DB;
  const mine = await db
    .prepare(
      `SELECT d.*, u.email AS owner_email,
        (SELECT COUNT(*) FROM doc_email_shares s WHERE s.doc_id = d.id) + (SELECT COUNT(*) FROM doc_group_shares g WHERE g.doc_id = d.id) AS share_count
       FROM docs d JOIN users u ON u.id = d.owner_id WHERE d.owner_id = ? ORDER BY d.updated_at DESC`,
    )
    .bind(u.id)
    .all<DocRow & { share_count: number }>();
  const shared = await db
    .prepare(
      `SELECT d.*, u.email AS owner_email FROM docs d JOIN users u ON u.id = d.owner_id
       WHERE d.owner_id != ?1 AND ${CAN_VIEW_SQL} ORDER BY d.updated_at DESC`,
    )
    .bind(u.id, u.email)
    .all<DocRow>();
  return { mine: mine.results, shared: shared.results };
}

app.get("/api/docs", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const { mine, shared } = await listDocs(c, u);
  const base = origin(c);
  return c.json({
    mine: mine.map((d) => docJson(d, base, { share_count: d.share_count })),
    shared: shared.map((d) => docJson(d, base)),
  });
});

function validateHtml(c: C, html: unknown): string | Response {
  if (typeof html !== "string" || !html.length) return err(c, 400, "bad_html", "HTML が空です。");
  if (utf8Bytes(html) > MAX_HTML_BYTES) return err(c, 413, "too_large", "10MB を超える HTML は置けません。");
  return html;
}

function cleanTitle(t: unknown): string | null {
  if (typeof t !== "string") return null;
  const s = t.replace(/\s+/g, " ").trim().slice(0, 200);
  return s || null;
}

app.post("/api/docs", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  if (!u.can_upload) return err(c, 403, "upload_forbidden", "このメールアドレスではアップロードできません。");
  if (tooLarge(c)) return err(c, 413, "too_large", "10MB を超える HTML は置けません。");
  const body = await readJson<{ title?: string; html?: string }>(c);
  const html = validateHtml(c, body?.html);
  if (html instanceof Response) return html;
  const title = cleanTitle(body?.title) ?? titleFromHtml(html) ?? "無題";
  const id = randomId(12);
  const now = Date.now();
  await c.env.BUCKET.put(`docs/${id}.html`, html, { httpMetadata: { contentType: "text/html; charset=utf-8" } });
  await c.env.DB.prepare(
    "INSERT INTO docs (id, owner_id, title, version, size, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)",
  )
    .bind(id, u.id, title, utf8Bytes(html), now, now)
    .run();
  const d = (await getDoc(c.env.DB, id))!;
  return c.json(docJson(d, origin(c)), 201);
});

async function ownedDoc(c: C, u: User): Promise<DocRow | Response> {
  const d = await getDoc(c.env.DB, c.req.param("id") ?? "");
  // 見えない人には存在も明かさない
  if (!d || (d.owner_id !== u.id && !(await canView(c.env.DB, u, d.id)))) return err(c, 404, "not_found", "見つかりません。");
  if (d.owner_id !== u.id) return err(c, 403, "forbidden", "変更できるのはオーナーだけです。");
  return d;
}

app.put("/api/docs/:id/content", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const d = await ownedDoc(c, u);
  if (d instanceof Response) return d;
  if (tooLarge(c)) return err(c, 413, "too_large", "10MB を超える HTML は置けません。");
  const body = await readJson<{ title?: string; html?: string }>(c);
  const html = validateHtml(c, body?.html);
  if (html instanceof Response) return html;
  const title = cleanTitle(body?.title) ?? d.title;
  await c.env.BUCKET.put(`docs/${d.id}.html`, html, { httpMetadata: { contentType: "text/html; charset=utf-8" } });
  await c.env.DB.prepare("UPDATE docs SET version = version + 1, title = ?, size = ?, updated_at = ? WHERE id = ?")
    .bind(title, utf8Bytes(html), Date.now(), d.id)
    .run();
  return c.json(docJson((await getDoc(c.env.DB, d.id))!, origin(c)));
});

app.patch("/api/docs/:id", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const d = await ownedDoc(c, u);
  if (d instanceof Response) return d;
  const body = await readJson<{ title?: string }>(c);
  const title = cleanTitle(body?.title);
  if (!title) return err(c, 400, "bad_title", "タイトルを入れてください。");
  await c.env.DB.prepare("UPDATE docs SET title = ? WHERE id = ?").bind(title, d.id).run();
  return c.json(docJson((await getDoc(c.env.DB, d.id))!, origin(c)));
});

app.delete("/api/docs/:id", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const d = await ownedDoc(c, u);
  if (d instanceof Response) return d;
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM doc_email_shares WHERE doc_id = ?").bind(d.id),
    db.prepare("DELETE FROM doc_group_shares WHERE doc_id = ?").bind(d.id),
    db.prepare("DELETE FROM docs WHERE id = ?").bind(d.id),
  ]);
  await c.env.BUCKET.delete(`docs/${d.id}.html`);
  return c.json({ ok: true });
});

app.get("/api/docs/:id/meta", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const id = c.req.param("id");
  const d = await getDoc(c.env.DB, id);
  if (!d || !(await canView(c.env.DB, u, id))) return err(c, 404, "not_found", "見つからないか、見る権限がありません。");
  c.header("Cache-Control", "no-store");
  return c.json({ id: d.id, version: d.version, title: d.title, updated_at: iso(d.updated_at) });
});

// groups の member_count は画面の表示用に足したもの（既存の id・name はそのまま）
async function sharesOf(c: C, docId: string): Promise<ShareSummary> {
  const emails = await c.env.DB.prepare("SELECT email FROM doc_email_shares WHERE doc_id = ? ORDER BY created_at")
    .bind(docId)
    .all<{ email: string }>();
  const groups = await c.env.DB.prepare(
    `SELECT g.id, g.name, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS member_count
     FROM doc_group_shares s JOIN user_groups g ON g.id = s.group_id WHERE s.doc_id = ? ORDER BY s.created_at`,
  )
    .bind(docId)
    .all<{ id: string; name: string; member_count: number }>();
  return { emails: emails.results.map((r) => r.email), groups: groups.results };
}

/** 一覧のカードに出す、自分の HTML ごとの共有先 */
async function sharesByDoc(c: C, ownerId: string): Promise<Map<string, ShareSummary>> {
  const db = c.env.DB;
  const emails = await db
    .prepare(
      `SELECT s.doc_id, s.email FROM doc_email_shares s JOIN docs d ON d.id = s.doc_id
       WHERE d.owner_id = ? ORDER BY s.created_at`,
    )
    .bind(ownerId)
    .all<{ doc_id: string; email: string }>();
  const groups = await db
    .prepare(
      `SELECT s.doc_id, g.id, g.name, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS member_count
       FROM doc_group_shares s JOIN user_groups g ON g.id = s.group_id JOIN docs d ON d.id = s.doc_id
       WHERE d.owner_id = ? ORDER BY s.created_at`,
    )
    .bind(ownerId)
    .all<{ doc_id: string; id: string; name: string; member_count: number }>();
  const map = new Map<string, ShareSummary>();
  const get = (id: string) => {
    let v = map.get(id);
    if (!v) map.set(id, (v = { emails: [], groups: [] }));
    return v;
  };
  for (const r of emails.results) get(r.doc_id).emails.push(r.email);
  for (const r of groups.results) get(r.doc_id).groups.push({ id: r.id, name: r.name, member_count: r.member_count });
  return map;
}

app.get("/api/docs/:id/shares", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const d = await ownedDoc(c, u);
  if (d instanceof Response) return d;
  return c.json(await sharesOf(c, d.id));
});

type ShareBody = {
  add?: { emails?: unknown; groups?: unknown };
  remove?: { emails?: unknown; groups?: unknown };
  notify?: boolean;
};

function strList(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.map((x) => String(x).trim()).filter(Boolean))] : [];
}

app.post("/api/docs/:id/shares", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const d = await ownedDoc(c, u);
  if (d instanceof Response) return d;
  const body = (await readJson<ShareBody>(c)) ?? {};
  const addE = parseEmails(body.add?.emails ?? []);
  const rmE = parseEmails(body.remove?.emails ?? []);
  const bad = [...addE.bad, ...rmE.bad];
  if (bad.length) return err(c, 400, "bad_email", `メールアドレスの形が正しくありません: ${bad.join(", ")}`);
  const addG = strList(body.add?.groups);
  const rmG = strList(body.remove?.groups);
  for (const g of addG) {
    if (!(await canUseGroup(c.env.DB, u, g))) {
      return err(c, 403, "group_forbidden", "共有できるのは、自分がメンバーかオーナーのグループだけです。");
    }
  }
  const db = c.env.DB;
  const before = await viewerEmails(db, d.id);
  const now = Date.now();
  const stmts: D1PreparedStatement[] = [];
  for (const e of rmE.ok) stmts.push(db.prepare("DELETE FROM doc_email_shares WHERE doc_id = ? AND email = ?").bind(d.id, e));
  for (const g of rmG) stmts.push(db.prepare("DELETE FROM doc_group_shares WHERE doc_id = ? AND group_id = ?").bind(d.id, g));
  for (const e of addE.ok) {
    if (e === u.email) continue;
    stmts.push(
      db.prepare("INSERT INTO doc_email_shares (doc_id, email, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(d.id, e, now),
    );
  }
  for (const g of addG) {
    stmts.push(
      db.prepare("INSERT INTO doc_group_shares (doc_id, group_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(d.id, g, now),
    );
  }
  if (stmts.length) await db.batch(stmts);
  const after = await viewerEmails(db, d.id);
  const added = [...after].filter((e) => !before.has(e) && e !== u.email);
  if (body.notify !== false && added.length) {
    const link = `${origin(c)}/d/${d.id}`;
    c.executionCtx.waitUntil(
      Promise.allSettled(added.map((to) => sendMail(c.env, shareMail(to, u.email, d.title, link)))).then(() => undefined),
    );
  }
  return c.json({ ...(await sharesOf(c, d.id)), notified: body.notify !== false ? added : [] });
});

// ---- 共有 HTML 本体 ----

// スクロール位置を親（ビューア）に伝え、読み直し後に戻してもらう
const INJECT = `<script>(function(){var P=window.parent;if(!P||P===window)return;var t;function s(){P.postMessage({__hs:'scroll',x:window.scrollX,y:window.scrollY},'*')}addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(s,80)},{passive:true});addEventListener('message',function(e){if(e.source!==P)return;var d=e.data;if(!d||d.__hs!=='restore')return;var f=function(){scrollTo(+d.x||0,+d.y||0)};f();setTimeout(f,100);setTimeout(f,500)});function r(){P.postMessage({__hs:'ready'},'*')}if(document.readyState==='complete')r();else addEventListener('load',r)})();</script>`;

function inject(html: string): string {
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? html.slice(0, i) + INJECT + html.slice(i) : html + INJECT;
}

app.get("/raw/:id", async (c) => {
  const u = c.get("user");
  const id = c.req.param("id");
  const base = {
    "Content-Security-Policy": `sandbox ${SANDBOX}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
  if (!u || !(await canView(c.env.DB, u, id))) {
    return new Response(u ? "見つからないか、見る権限がありません。" : "ログインしてください。", {
      status: u ? 404 : 401,
      headers: { ...base, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const obj = await c.env.BUCKET.get(`docs/${id}.html`);
  if (!obj) return new Response("見つかりません。", { status: 404, headers: { ...base, "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(inject(await obj.text()), {
    headers: { ...base, "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer" },
  });
});

// ---- グループ ----

type GroupRow = { id: string; name: string; owner_id: string; owner_email: string };

async function groupView(c: C, u: User, g: GroupRow) {
  const m = await c.env.DB.prepare("SELECT email FROM group_members WHERE group_id = ? ORDER BY email")
    .bind(g.id)
    .all<{ email: string }>();
  return { id: g.id, name: g.name, owner_email: g.owner_email, is_owner: g.owner_id === u.id, members: m.results.map((r) => r.email) };
}

async function visibleGroups(c: C, u: User) {
  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.name, g.owner_id, u.email AS owner_email FROM user_groups g JOIN users u ON u.id = g.owner_id
     WHERE g.owner_id = ?1 OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.email = ?2)
     ORDER BY g.name`,
  )
    .bind(u.id, u.email)
    .all<GroupRow>();
  return Promise.all(results.map((g) => groupView(c, u, g)));
}

async function findGroup(c: C, u: User, id: string): Promise<GroupRow | null> {
  const g = await c.env.DB.prepare(
    "SELECT g.id, g.name, g.owner_id, u.email AS owner_email FROM user_groups g JOIN users u ON u.id = g.owner_id WHERE g.id = ?",
  )
    .bind(id)
    .first<GroupRow>();
  if (!g) return null;
  if (g.owner_id === u.id || (await canUseGroup(c.env.DB, u, g.id))) return g;
  return null;
}

// 共有ダイアログの候補: 自分が前に共有したメールアドレス（新しい順・最大 50）と、自分が見えるグループ
app.get("/api/contacts", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const { results } = await c.env.DB.prepare(
    `SELECT s.email, MAX(s.created_at) AS last_at FROM doc_email_shares s JOIN docs d ON d.id = s.doc_id
     WHERE d.owner_id = ? GROUP BY s.email ORDER BY last_at DESC LIMIT 50`,
  )
    .bind(u.id)
    .all<{ email: string; last_at: number }>();
  const groups = await visibleGroups(c, u);
  return c.json({
    emails: results.map((r) => r.email),
    groups: groups.map((g) => ({ id: g.id, name: g.name, is_owner: g.is_owner, owner_email: g.owner_email, member_count: g.members.length })),
  });
});

app.get("/api/groups", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  return c.json({ groups: await visibleGroups(c, u) });
});

app.post("/api/groups", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const body = await readJson<{ name?: string; members?: unknown }>(c);
  const name = cleanTitle(body?.name);
  if (!name) return err(c, 400, "bad_name", "グループ名を入れてください。");
  const members = parseEmails(body?.members ?? []);
  if (members.bad.length) return err(c, 400, "bad_email", `メールアドレスの形が正しくありません: ${members.bad.join(", ")}`);
  const db = c.env.DB;
  const exists = await db.prepare("SELECT 1 FROM user_groups WHERE owner_id = ? AND name = ?").bind(u.id, name).first();
  if (exists) return err(c, 409, "duplicate", `「${name}」という名前のグループはすでにあります。`);
  const id = randomId(12);
  await db.batch([
    db.prepare("INSERT INTO user_groups (id, owner_id, name, created_at) VALUES (?, ?, ?, ?)").bind(id, u.id, name, Date.now()),
    ...members.ok.map((e) => db.prepare("INSERT INTO group_members (group_id, email) VALUES (?, ?) ON CONFLICT DO NOTHING").bind(id, e)),
  ]);
  return c.json(await groupView(c, u, { id, name, owner_id: u.id, owner_email: u.email }), 201);
});

app.patch("/api/groups/:id", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const g = await findGroup(c, u, c.req.param("id"));
  if (!g) return err(c, 404, "not_found", "グループが見つかりません。");
  if (g.owner_id !== u.id) return err(c, 403, "forbidden", "変更できるのはグループのオーナーだけです。");
  const body = (await readJson<{ name?: string; add?: unknown; remove?: unknown }>(c)) ?? {};
  const db = c.env.DB;
  const stmts: D1PreparedStatement[] = [];
  if (body.name !== undefined) {
    const name = cleanTitle(body.name);
    if (!name) return err(c, 400, "bad_name", "グループ名を入れてください。");
    const dup = await db.prepare("SELECT 1 FROM user_groups WHERE owner_id = ? AND name = ? AND id != ?").bind(u.id, name, g.id).first();
    if (dup) return err(c, 409, "duplicate", `「${name}」という名前のグループはすでにあります。`);
    stmts.push(db.prepare("UPDATE user_groups SET name = ? WHERE id = ?").bind(name, g.id));
  }
  const add = parseEmails(body.add ?? []);
  const rm = parseEmails(body.remove ?? []);
  if (add.bad.length || rm.bad.length) {
    return err(c, 400, "bad_email", `メールアドレスの形が正しくありません: ${[...add.bad, ...rm.bad].join(", ")}`);
  }
  for (const e of add.ok) stmts.push(db.prepare("INSERT INTO group_members (group_id, email) VALUES (?, ?) ON CONFLICT DO NOTHING").bind(g.id, e));
  for (const e of rm.ok) stmts.push(db.prepare("DELETE FROM group_members WHERE group_id = ? AND email = ?").bind(g.id, e));
  if (stmts.length) await db.batch(stmts);
  const fresh = (await findGroup(c, u, g.id))!;
  return c.json(await groupView(c, u, fresh));
});

app.delete("/api/groups/:id", async (c) => {
  const u = requireUser(c);
  if (u instanceof Response) return u;
  const g = await findGroup(c, u, c.req.param("id"));
  if (!g) return err(c, 404, "not_found", "グループが見つかりません。");
  if (g.owner_id !== u.id) return err(c, 403, "forbidden", "削除できるのはグループのオーナーだけです。");
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM doc_group_shares WHERE group_id = ?").bind(g.id),
    db.prepare("DELETE FROM group_members WHERE group_id = ?").bind(g.id),
    db.prepare("DELETE FROM user_groups WHERE id = ?").bind(g.id),
  ]);
  return c.json({ ok: true });
});

// ---- Web 画面 ----

app.get("/", async (c) => {
  const u = c.get("user");
  if (!u) return c.html(loginPage(safeNext(c.req.query("next"))));
  const next = c.req.query("next");
  if (next && safeNext(next) !== "/") return c.redirect(safeNext(next));
  const { mine, shared } = await listDocs(c, u);
  return c.html(homePage(u, mine, shared, await sharesByDoc(c, u.id)));
});

app.get("/help", (c) => c.html(helpPage(c.get("user"), origin(c))));

app.get("/d/:id", async (c) => {
  const u = c.get("user");
  if (!u) return loginRedirect(c);
  const id = c.req.param("id");
  const d = await getDoc(c.env.DB, id);
  if (!d || !(await canView(c.env.DB, u, id))) {
    return c.html(messagePage("見つかりません", "この HTML は見つからないか、見る権限がありません。共有した人に確認してください。", u), 404);
  }
  return c.html(viewerPage(u, d));
});

// 旧・共有設定ページ。共有は閲覧ページのダイアログに移した
app.get("/docs/:id", (c) => c.redirect(`/d/${encodeURIComponent(c.req.param("id"))}`, 301));

app.get("/groups", async (c) => {
  const u = c.get("user");
  if (!u) return loginRedirect(c);
  return c.html(groupsPage(u, await visibleGroups(c, u)));
});

app.get("/groups/:id", async (c) => {
  const u = c.get("user");
  if (!u) return loginRedirect(c);
  const g = await findGroup(c, u, c.req.param("id"));
  if (!g) return c.html(messagePage("見つかりません", "グループが見つからないか、見る権限がありません。", u), 404);
  return c.html(groupPage(u, await groupView(c, u, g)));
});

app.notFound((c) =>
  c.req.path.startsWith("/api/") ? err(c, 404, "not_found", "見つかりません。") : c.html(messagePage("見つかりません", "ページが見つかりません。", c.get("user")), 404),
);

app.onError((e, c) => {
  console.error(e);
  return c.req.path.startsWith("/api/")
    ? err(c, 500, "internal", "サーバーでエラーが起きました。")
    : c.html(messagePage("エラー", "サーバーでエラーが起きました。", c.get("user") ?? null), 500);
});

export default app;
