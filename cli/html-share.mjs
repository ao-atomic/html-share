#!/usr/bin/env node
// html-share CLI（依存なし・Node 22 以上）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const DEFAULT_SERVER = process.env.HTML_SHARE_SERVER || "http://localhost:8787";
const CONFIG_DIR = path.join(os.homedir(), ".config", "html-share");
const CONFIG_PATH = process.env.HTML_SHARE_CONFIG || path.join(CONFIG_DIR, "config.json");
const HOOK_LOG = path.join(path.dirname(CONFIG_PATH), "hook.log");

class CliError extends Error {}

// ---------- 設定 ----------

function loadConfig() {
  try {
    const c = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    return { server: c.server || DEFAULT_SERVER, token: c.token || null, email: c.email || null, files: c.files || {} };
  } catch {
    return { server: DEFAULT_SERVER, token: null, email: null, files: {} };
  }
}

function saveConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  const tmp = `${CONFIG_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, CONFIG_PATH);
}

// ---------- 引数 ----------

const BOOL_FLAGS = new Set(["no-notify", "json", "no-open", "help"]);

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") opt.help = true;
    else if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      const key = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      if (eq >= 0) opt[key] = a.slice(eq + 1);
      else if (BOOL_FLAGS.has(key)) opt[key] = true;
      else {
        const v = argv[i + 1];
        if (v === undefined || v.startsWith("--")) throw new CliError(`--${key} の値がありません。`);
        opt[key] = v;
        i++;
      }
    } else pos.push(a);
  }
  return { pos, opt };
}

const list = (v) => (v ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : []);

// ---------- HTTP ----------

async function api(cfg, method, p, body, { auth = true } = {}) {
  if (auth && !cfg.token) throw new CliError("ログインしていません。`html-share login` を実行してください。");
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${cfg.token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(cfg.server + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new CliError(`サーバー（${cfg.server}）に接続できません: ${e.cause?.code || e.message}`);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (res.status === 401 && auth) throw new CliError("ログインの期限が切れたか、ログアウトされています。`html-share login` を実行してください。");
  if (!res.ok && res.status !== 202) {
    const e = new CliError(data?.message || `エラーが発生しました（HTTP ${res.status}）`);
    e.status = res.status;
    throw e;
  }
  return { status: res.status, data };
}

function openBrowser(url) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const p = spawn(cmd, args, { stdio: "ignore", detached: true });
    p.on("error", () => {});
    p.unref();
  } catch {}
}

// ---------- ファイル ----------

function absFile(f) {
  if (!f) throw new CliError("ファイルを指定してください。");
  return path.resolve(f);
}

function readHtml(abs) {
  try {
    return fs.readFileSync(abs, "utf8");
  } catch {
    throw new CliError(`ファイルを読めません: ${abs}`);
  }
}

function titleOf(html, abs) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const t = m?.[1]?.replace(/\s+/g, " ").trim();
  return t || path.basename(abs).replace(/\.html?$/i, "");
}

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

/** file か doc id を doc id にする */
function resolveDocId(cfg, ref) {
  if (!ref) throw new CliError("ファイルか ID を指定してください。");
  const abs = path.resolve(ref);
  if (cfg.files[abs]) return { id: cfg.files[abs], abs };
  if (fs.existsSync(abs)) throw new CliError(`${ref} はまだ push していません。先に \`html-share push ${ref}\` を実行してください。`);
  return { id: ref, abs: null };
}

async function groupIdsByName(cfg, names) {
  if (!names.length) return [];
  const { data } = await api(cfg, "GET", "/api/groups");
  return names.map((n) => findGroupByName(data.groups, n).id);
}

function findGroupByName(groups, name) {
  const hits = groups.filter((g) => g.name === name);
  if (!hits.length) throw new CliError(`グループ「${name}」が見つかりません（\`html-share groups\` で一覧を見られます）。`);
  if (hits.length === 1) return hits[0];
  const mine = hits.filter((g) => g.is_owner);
  if (mine.length === 1) return mine[0];
  throw new CliError(`「${name}」という名前のグループが複数あります（オーナー: ${hits.map((g) => g.owner_email).join(", ")}）。`);
}

// ---------- コマンド ----------

async function cmdLogin(opt, { quiet = false } = {}) {
  const cfg = loadConfig();
  const server = (opt.server || cfg.server || DEFAULT_SERVER).replace(/\/+$/, "");
  const start = await api({ server }, "POST", "/api/cli/start", {}, { auth: false });
  const s = start.data;
  console.log(`ブラウザで次のページを開き、コード ${s.user_code} を確かめて「許可」を押してください。`);
  console.log(`  ${s.verify_url}`);
  if (!opt["no-open"]) openBrowser(s.verify_url);
  const deadline = Date.now() + s.expires_in * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, (s.interval || 2) * 1000));
    let r;
    try {
      r = await api({ server }, "POST", "/api/cli/poll", { device_code: s.device_code }, { auth: false });
    } catch (e) {
      if (e.status === 404 || e.status === 410) throw new CliError("コードの期限が切れました。もう一度 `html-share login` を実行してください。");
      throw e;
    }
    if (r.status === 202) continue;
    const fresh = loadConfig();
    const sameServer = fresh.server === server;
    saveConfig({ server, token: r.data.token, email: r.data.email, files: sameServer ? fresh.files : {} });
    if (!quiet) console.log(`ログインしました: ${r.data.email}（${server}）`);
    return;
  }
  throw new CliError("時間内に許可されませんでした。もう一度 `html-share login` を実行してください。");
}

async function cmdLogout() {
  const cfg = loadConfig();
  if (cfg.token) {
    try {
      await api(cfg, "POST", "/api/logout");
    } catch {}
  }
  saveConfig({ ...cfg, token: null, email: null });
  console.log("ログアウトしました。");
}

/** 作成か更新をして、共有も足す。戻り値は doc */
async function pushFile(cfg, abs, opt, { quiet = false } = {}) {
  const html = readHtml(abs);
  const title = opt.title || titleOf(html, abs);
  let doc = null;
  const existing = cfg.files[abs];
  if (existing) {
    try {
      const body = { html };
      if (opt.title) body.title = opt.title;
      doc = (await api(cfg, "PUT", `/api/docs/${existing}/content`, body)).data;
    } catch (e) {
      if (e.status !== 404) throw e;
      if (!quiet) console.log("前に push した HTML が見つからないので、新しく作ります。");
    }
  }
  if (!doc) {
    doc = (await api(cfg, "POST", "/api/docs", { title, html })).data;
    cfg.files[abs] = doc.id;
    saveConfig(cfg);
  }
  const emails = list(opt.to);
  const groups = await groupIdsByName(cfg, list(opt.group));
  if (emails.length || groups.length) {
    const r = await api(cfg, "POST", `/api/docs/${doc.id}/shares`, { add: { emails, groups }, notify: !opt["no-notify"] });
    if (!quiet) printShares(r.data);
  }
  return { doc, hash: sha(html) };
}

function printShares(s) {
  const parts = [...s.emails, ...s.groups.map((g) => `グループ:${g.name}`)];
  console.log(`共有先: ${parts.length ? parts.join(", ") : "（なし・自分だけ）"}`);
  if (s.notified?.length) console.log(`お知らせを送りました: ${s.notified.join(", ")}`);
}

async function cmdPush(pos, opt) {
  const cfg = loadConfig();
  const abs = absFile(pos[0]);
  const { doc } = await pushFile(cfg, abs, opt);
  if (opt.json) return console.log(JSON.stringify(doc));
  console.log(`${doc.version === 1 ? "アップロードしました" : `v${doc.version} に更新しました`}: ${doc.title}`);
  console.log(doc.url);
}

async function cmdWatch(pos, opt) {
  const cfg = loadConfig();
  const abs = absFile(pos[0]);
  let { doc, hash } = await pushFile(cfg, abs, opt);
  console.log(`v${doc.version}: ${doc.url}`);
  console.log("保存を監視しています（Ctrl+C で終了）。");
  const dir = path.dirname(abs);
  const base = path.basename(abs);
  let timer = null;
  let sending = false;
  let again = false;
  const send = async () => {
    if (sending) {
      again = true;
      return;
    }
    sending = true;
    try {
      let html;
      try {
        html = fs.readFileSync(abs, "utf8");
      } catch {
        return; // 保存途中で一瞬消えることがある
      }
      const h = sha(html);
      if (h === hash || !html.length) return;
      const r = await api(cfg, "PUT", `/api/docs/${doc.id}/content`, { html });
      hash = h;
      doc = r.data;
      console.log(`${new Date().toLocaleTimeString("ja-JP")} v${doc.version} に更新しました`);
    } catch (e) {
      console.error(`送れませんでした: ${e.message}`);
    } finally {
      sending = false;
      if (again) {
        again = false;
        schedule();
      }
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(send, 300);
  };
  // エディタは別名で書いてから置き換えることがあるので、ディレクトリを見る
  fs.watch(dir, (_ev, name) => {
    if (!name || name === base) schedule();
  });
  await new Promise(() => {});
}

async function cmdShare(pos, opt) {
  const cfg = loadConfig();
  const { id } = resolveDocId(cfg, pos[0]);
  const add = { emails: list(opt.add), groups: await groupIdsByName(cfg, list(opt["add-group"])) };
  let rmGroups = [];
  if (opt["remove-group"]) {
    // 外すときは今の共有先の名前から探す（自分がメンバーでないグループも外せるように）
    const cur = (await api(cfg, "GET", `/api/docs/${id}/shares`)).data;
    rmGroups = list(opt["remove-group"]).map((n) => {
      const g = cur.groups.find((x) => x.name === n);
      if (!g) throw new CliError(`グループ「${n}」には共有していません。`);
      return g.id;
    });
  }
  const remove = { emails: list(opt.remove), groups: rmGroups };
  const nothing = !add.emails.length && !add.groups.length && !remove.emails.length && !remove.groups.length;
  const r = nothing
    ? await api(cfg, "GET", `/api/docs/${id}/shares`)
    : await api(cfg, "POST", `/api/docs/${id}/shares`, { add, remove, notify: !opt["no-notify"] });
  if (opt.json) return console.log(JSON.stringify(r.data));
  printShares(r.data);
}

async function cmdLs(opt) {
  const cfg = loadConfig();
  const { data } = await api(cfg, "GET", "/api/docs");
  const byId = Object.fromEntries(Object.entries(cfg.files).map(([f, id]) => [id, f]));
  if (opt.json) {
    const add = (d) => ({ ...d, file: byId[d.id] || null });
    return console.log(JSON.stringify({ mine: data.mine.map(add), shared: data.shared }, null, 2));
  }
  const t = (iso) => new Date(iso).toLocaleString("ja-JP");
  console.log("自分の HTML:");
  if (!data.mine.length) console.log("  （なし）");
  for (const d of data.mine) {
    console.log(`  ${d.id}  v${d.version}  ${d.title}  共有先 ${d.share_count}  ${t(d.updated_at)}`);
    console.log(`      ${d.url}${byId[d.id] ? `  ← ${byId[d.id]}` : ""}`);
  }
  console.log("共有された HTML:");
  if (!data.shared.length) console.log("  （なし）");
  for (const d of data.shared) console.log(`  ${d.id}  ${d.title}  ${d.owner_email}  ${d.url}`);
}

async function cmdOpen(pos) {
  const cfg = loadConfig();
  const { id } = resolveDocId(cfg, pos[0]);
  const url = `${cfg.server}/d/${id}`;
  console.log(url);
  openBrowser(url);
}

async function cmdRm(pos) {
  const cfg = loadConfig();
  const { id } = resolveDocId(cfg, pos[0]);
  await api(cfg, "DELETE", `/api/docs/${id}`);
  for (const [f, v] of Object.entries(cfg.files)) if (v === id) delete cfg.files[f];
  saveConfig(cfg);
  console.log(`削除しました: ${id}`);
}

async function cmdGroups(opt) {
  const cfg = loadConfig();
  const { data } = await api(cfg, "GET", "/api/groups");
  if (opt.json) return console.log(JSON.stringify(data, null, 2));
  if (!data.groups.length) return console.log("グループはありません。");
  for (const g of data.groups) {
    console.log(`${g.name}（${g.is_owner ? "自分がオーナー" : `オーナー ${g.owner_email}`}・${g.members.length} 人）`);
    if (g.members.length) console.log(`  ${g.members.join(", ")}`);
  }
}

async function cmdGroup(pos, opt) {
  const cfg = loadConfig();
  const [sub, name, members] = pos;
  if (!sub || !name) throw new CliError("使い方: html-share group create|add|remove|delete <名前> ...");
  if (sub === "create") {
    const { data } = await api(cfg, "POST", "/api/groups", { name, members: list(opt.members || members) });
    return console.log(`グループ「${data.name}」を作りました（${data.members.length} 人）。`);
  }
  const { data } = await api(cfg, "GET", "/api/groups");
  const g = findGroupByName(data.groups, name);
  if (sub === "add" || sub === "remove") {
    const emails = list(members || opt.members);
    if (!emails.length) throw new CliError(`使い方: html-share group ${sub} <名前> a@x,b@y`);
    const r = await api(cfg, "PATCH", `/api/groups/${g.id}`, { [sub]: emails });
    return console.log(`「${r.data.name}」のメンバー: ${r.data.members.join(", ") || "（なし）"}`);
  }
  if (sub === "delete") {
    await api(cfg, "DELETE", `/api/groups/${g.id}`);
    return console.log(`グループ「${g.name}」を削除しました（このグループへの共有も消えました）。`);
  }
  throw new CliError(`知らないサブコマンドです: group ${sub}`);
}

// ---- hook: エディタ・エージェントの「ファイルを書いた」通知から呼ばれる ----
// 例: Claude Code プラグインの PostToolUse hook（plugin/hooks/hooks.json）
// stdin の JSON の tool_input.file_path が push 済みのファイルなら送る。何があっても exit 0。

function hookLog(msg) {
  try {
    fs.mkdirSync(path.dirname(HOOK_LOG), { recursive: true });
    fs.appendFileSync(HOOK_LOG, `${new Date().toISOString()} ${msg}\n`);
  } catch {}
}

async function cmdHook() {
  try {
    let raw = "";
    for await (const chunk of process.stdin) raw += chunk;
    let input;
    try {
      input = JSON.parse(raw || "{}");
    } catch {
      return;
    }
    const fp = input?.tool_input?.file_path || input?.tool_input?.path;
    if (!fp || typeof fp !== "string") return;
    const abs = path.resolve(typeof input.cwd === "string" ? input.cwd : process.cwd(), fp);
    const cfg = loadConfig();
    const id = cfg.files[abs];
    if (!id) return; // push していないファイルは触らない
    if (!cfg.token) return hookLog(`${abs}: ログインしていないので送りませんでした`);
    const html = fs.readFileSync(abs, "utf8");
    const { data } = await api(cfg, "PUT", `/api/docs/${id}/content`, { html });
    hookLog(`${abs}: v${data.version} に更新しました`);
  } catch (e) {
    hookLog(`失敗: ${e.message}`);
  }
}

// ---- setup ----
// ログインだけをする。エディタ・エージェントの設定には触らない。

async function cmdSetup(opt) {
  const cfg = loadConfig();
  const server = (opt.server || cfg.server || DEFAULT_SERVER).replace(/\/+$/, "");
  let loggedIn = false;
  if (cfg.token && cfg.server === server) {
    try {
      const { data } = await api(cfg, "GET", "/api/me");
      console.log(`ログイン済みです: ${data.email}（${server}）`);
      loggedIn = true;
    } catch {}
  }
  if (!loggedIn) await cmdLogin({ ...opt, server });
  console.log("");
  console.log("セットアップが終わりました。次のように共有できます:");
  console.log("  html-share push report.html --to someone@example.com");
  console.log("  html-share watch report.html      # 保存するたびに閲覧者の画面を更新");
  console.log("");
  console.log("Claude Code を使う場合は、Claude Code の中で次を実行するとプラグイン（共有用のスキルと自動送信の hook）が入ります:");
  console.log("  /plugin marketplace add ao-atomic/html-share");
  console.log("  /plugin install html-share@html-share");
}

// ---------- main ----------

const HELP = `html-share — HTML をメールアドレス・グループに共有する

使い方:
  html-share setup [--server URL]          初回の設定（ログイン）
  html-share login [--server URL] [--no-open]
  html-share push <file> [--to a@x,b@y] [--group 名前,...] [--title t] [--no-notify] [--json]
  html-share watch <file> [push と同じオプション]   保存するたびに送る
  html-share share <file|id> [--add a@x] [--remove a@x] [--add-group 名前] [--remove-group 名前] [--no-notify]
  html-share ls [--json]
  html-share open <file|id>
  html-share rm <file|id>
  html-share groups [--json]
  html-share group create <名前> --members a@x,b@y
  html-share group add|remove <名前> a@x,b@y
  html-share group delete <名前>
  html-share hook        （エディタ・エージェントの hook から呼ぶ。stdin に {"tool_input":{"file_path":...}}）
  html-share logout

設定: ${CONFIG_PATH}`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "hook") return cmdHook();
  const { pos, opt } = parseArgs(rest);
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h" || opt.help) return console.log(HELP);
  switch (cmd) {
    case "setup": return cmdSetup(opt);
    case "login": return cmdLogin(opt);
    case "logout": return cmdLogout();
    case "push": return cmdPush(pos, opt);
    case "watch": return cmdWatch(pos, opt);
    case "share": return cmdShare(pos, opt);
    case "ls": return cmdLs(opt);
    case "open": return cmdOpen(pos);
    case "rm": return cmdRm(pos);
    case "groups": return cmdGroups(opt);
    case "group": return cmdGroup(pos, opt);
    default: throw new CliError(`知らないコマンドです: ${cmd}（html-share help で一覧）`);
  }
}

main().catch((e) => {
  if (e instanceof CliError) console.error(`エラー: ${e.message}`);
  else console.error(e);
  process.exit(1);
});
