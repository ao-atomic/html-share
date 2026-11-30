export type Env = {
  DB: D1Database;
  BUCKET: R2Bucket;
  UPLOADER_DOMAINS?: string;
  MAIL_FROM?: string;
  DEV_SHOW_LOGIN_LINK?: string;
  RESEND_API_KEY?: string;
};

export type User = { id: string; email: string; can_upload: boolean };
export type Session = { token_hash: string; kind: string };

export type AppEnv = {
  Bindings: Env;
  Variables: { user: User | null; session: Session | null };
};

export const MINUTE = 60 * 1000;
export const DAY = 24 * 60 * MINUTE;
export const LOGIN_TOKEN_TTL = 15 * MINUTE;
export const WEB_SESSION_TTL = 30 * DAY;
export const CLI_SESSION_TTL = 365 * DAY;
export const CLI_DEVICE_TTL = 10 * MINUTE;
export const LOGIN_RATE_WINDOW = 10 * MINUTE;
export const LOGIN_RATE_MAX = 5;
export const MAX_HTML_BYTES = 10 * 1024 * 1024;
export const SESSION_COOKIE = "hs_session";

export const SANDBOX =
  "allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals allow-downloads";

const enc = new TextEncoder();

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 32): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  let s = "";
  for (const b of a) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export function randomId(len = 12): string {
  return pick(ALNUM, len);
}

// 読み間違えやすい 0/O/1/I を除いた文字で XXXX-XXXX
const USER_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomUserCode(): string {
  return `${pick(USER_CODE_CHARS, 4)}-${pick(USER_CODE_CHARS, 4)}`;
}

function pick(chars: string, len: number): string {
  // 256 は 62・32 で割り切れないものがあるので、偏りが出ないよう棄却する
  const limit = 256 - (256 % chars.length);
  let out = "";
  while (out.length < len) {
    for (const b of crypto.getRandomValues(new Uint8Array(len * 2))) {
      if (b < limit && out.length < len) out += chars[b % chars.length];
    }
  }
  return out;
}

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
export function normEmail(s: string): string | null {
  const e = String(s ?? "").trim().toLowerCase();
  return EMAIL_RE.test(e) && e.length <= 254 ? e : null;
}

/** "a@x, b@y" や配列を受け取り、正規化したメールと不正な値に分ける */
export function parseEmails(input: unknown): { ok: string[]; bad: string[] } {
  const raw: string[] = Array.isArray(input)
    ? input.flatMap((v) => String(v).split(/[,\s;]+/))
    : typeof input === "string"
      ? input.split(/[,\s;]+/)
      : [];
  const ok = new Set<string>();
  const bad: string[] = [];
  for (const r of raw) {
    if (!r.trim()) continue;
    const e = normEmail(r);
    if (e) ok.add(e);
    else bad.push(r);
  }
  return { ok: [...ok], bad };
}

export function canUpload(env: Env, email: string): boolean {
  const list = (env.UPLOADER_DOMAINS ?? "atomic-software.co.jp")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (list.includes("*")) return true;
  const domain = email.split("@")[1] ?? "";
  return list.includes(domain);
}

/** ログイン後の戻り先。自サイト内のパスだけ許す */
export function safeNext(next: unknown): string {
  const s = typeof next === "string" ? next : "";
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\")) return "/";
  return s;
}

export function iso(ms: number): string {
  return new Date(ms).toISOString();
}

export function utf8Bytes(s: string): number {
  return enc.encode(s).byteLength;
}

/** <title> を取り出す（CLI と同じ考え方。サーバーでは未指定時の保険） */
export function titleFromHtml(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const t = m?.[1]?.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, 200) : null;
}

// ---- アクセス判定 ----

export type DocRow = {
  id: string;
  owner_id: string;
  title: string;
  version: number;
  size: number;
  created_at: number;
  updated_at: number;
  owner_email: string;
};

export async function getDoc(db: D1Database, id: string): Promise<DocRow | null> {
  return db
    .prepare(
      "SELECT d.*, u.email AS owner_email FROM docs d JOIN users u ON u.id = d.owner_id WHERE d.id = ?",
    )
    .bind(id)
    .first<DocRow>();
}

/** 閲覧できる条件: オーナー / email 共有の対象 / 共有されたグループのメンバーまたはグループのオーナー */
export const CAN_VIEW_SQL = `(
  d.owner_id = ?1
  OR EXISTS (SELECT 1 FROM doc_email_shares s WHERE s.doc_id = d.id AND s.email = ?2)
  OR EXISTS (
    SELECT 1 FROM doc_group_shares gs JOIN user_groups g ON g.id = gs.group_id
    WHERE gs.doc_id = d.id AND (
      g.owner_id = ?1
      OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.email = ?2)
    )
  )
)`;

export async function canView(db: D1Database, user: User, docId: string): Promise<boolean> {
  const r = await db
    .prepare(`SELECT 1 AS ok FROM docs d WHERE d.id = ?3 AND ${CAN_VIEW_SQL}`)
    .bind(user.id, user.email, docId)
    .first();
  return !!r;
}

/** グループに共有できるのはメンバーかオーナー */
export async function canUseGroup(db: D1Database, user: User, groupId: string): Promise<boolean> {
  const r = await db
    .prepare(
      `SELECT 1 FROM user_groups g WHERE g.id = ?1 AND (g.owner_id = ?2
        OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.email = ?3))`,
    )
    .bind(groupId, user.id, user.email)
    .first();
  return !!r;
}

/** その HTML を見られる人のメール（オーナーを除く）。共有のお知らせの差分計算に使う */
export async function viewerEmails(db: D1Database, docId: string): Promise<Set<string>> {
  const { results } = await db
    .prepare(
      `SELECT email FROM doc_email_shares WHERE doc_id = ?1
       UNION SELECT m.email FROM doc_group_shares gs JOIN group_members m ON m.group_id = gs.group_id WHERE gs.doc_id = ?1
       UNION SELECT u.email FROM doc_group_shares gs JOIN user_groups g ON g.id = gs.group_id JOIN users u ON u.id = g.owner_id WHERE gs.doc_id = ?1`,
    )
    .bind(docId)
    .all<{ email: string }>();
  return new Set(results.map((r) => r.email));
}

export async function getOrCreateUser(db: D1Database, email: string): Promise<{ id: string; email: string }> {
  const found = await db.prepare("SELECT id, email FROM users WHERE email = ?").bind(email).first<{ id: string; email: string }>();
  if (found) return found;
  const id = randomId(16);
  await db
    .prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(id, email, Date.now())
    .run();
  return (await db.prepare("SELECT id, email FROM users WHERE email = ?").bind(email).first<{ id: string; email: string }>())!;
}

export async function createSession(db: D1Database, userId: string, kind: "web" | "cli"): Promise<string> {
  const token = randomToken(32);
  const now = Date.now();
  const ttl = kind === "cli" ? CLI_SESSION_TTL : WEB_SESSION_TTL;
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), userId, kind, now + ttl, now)
    .run();
  return token;
}
