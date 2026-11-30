# HTML Share

作った HTML を、メールアドレスやグループを指定して社内の人に見せる小さなアプリです。Cloudflare Workers の上で動きます。

## できること

- **メールアドレスに共有する**: 共有された人は、そのメールアドレスの Google アカウントでログインし、ブラウザで見ます。
- **グループに共有する**: メールアドレスの集まり（グループ）を作って、まとめて共有できます。
- **あとから直す**: 共有済みの HTML の中身・タイトルを差し替えたり、共有先を足したり外したりできます。
- **保存するとすぐ反映される**: 手元で HTML を保存すると、開いている人の画面が 2 秒ほどで自動で読み直されます（スクロール位置はそのまま）。

見られるのは、オーナー・メールで共有された人・共有されたグループのメンバーとそのグループのオーナーだけです。ログインは誰でもできますが、見えるのは自分に共有されたものだけです。アップロードできるのは、決められたドメイン（既定は `atomic-software.co.jp`）のメールの人だけです。

## メンバーの導入

1. CLI を入れる（Node.js 22 以上が必要）

   ```sh
   npm i -g github:ao-atomic/html-share
   # または、リポジトリを clone して
   cd html-share && npm install && npm link
   ```

2. 初回の設定（ブラウザでログインして、CLI を許可します）

   ```sh
   html-share setup --server https://html-share.<あなたのサブドメイン>.workers.dev
   ```

3. Claude Code を使う人は、Claude Code の中でプラグインを入れる（任意）

   ```text
   /plugin marketplace add ao-atomic/html-share
   /plugin install html-share@html-share
   ```

   詳しくは「[AI エージェントから使う](#ai-エージェントから使う)」を見てください。

## 基本の使い方

### CLI

```sh
# 共有する（2 回目からは同じページを更新する）
html-share push report.html --to a@example.com,b@example.com --group 開発チーム

# 保存するたびに送る（手でエディタで直すとき）
html-share watch report.html

# 共有先を変える
html-share share report.html --add c@example.com --remove a@example.com
html-share share report.html --add-group 開発チーム --remove-group 営業
html-share share report.html          # 今の共有先を見る

# 一覧・開く・削除
html-share ls            # --json で機械向け
html-share open report.html
html-share rm report.html

# グループ
html-share groups
html-share group create 開発チーム --members a@example.com,b@example.com
html-share group add 開発チーム c@example.com
html-share group remove 開発チーム a@example.com
html-share group delete 開発チーム   # このグループへの共有も消えます

html-share logout
```

- タイトルを省くと、HTML の `<title>`、なければファイル名になります（`--title` で指定もできます）。
- 共有してもお知らせのメールは送りません。リンクは自分で伝えます（`--no-notify` は前の版との互換のために受け付けるだけで、何もしません）。
- 設定は `~/.config/html-share/config.json` に入ります（サーバー・トークン・「ファイルの絶対パス → HTML の ID」の対応）。別の場所にしたいときは環境変数 `HTML_SHARE_CONFIG` で指定します。
- CLI のトークンは 1 年間有効です。

### Web 画面

サーバーの URL をブラウザで開くと使えます。

- `/` … 「自分の HTML」「共有された HTML」をタブで切り替えるカード一覧（中身の縮小プレビューつき）。右上の「アップロード」か、画面へのドラッグ＆ドロップで置ける。カードの「⋯」から共有・名前の変更・削除
- `/d/:id` … 閲覧ページ。上のバーにタイトル（オーナーはクリックで名前を変更）・オーナー・更新時刻・「自動更新」の印と「?」の説明（オーナーだけに出る）・（オーナーなら）「共有」ボタンと「⋯」（新しいタブで開く・中身を差し替え・削除）。更新を受けると「更新されました」と出る
- 共有ダイアログ … 一覧と閲覧ページから開く。メールでもグループ名でも 1 つの欄に入れられ、前に共有した人と自分のグループを候補に出す。アクセスできる人の一覧から外せる。`/docs/:id`（旧・共有設定）は `/d/:id` に転送
- `/help` … 使い方（Web・Claude Code・CLI）
- `/groups`、`/groups/:id` … グループの作成・メンバーの編集・削除

## AI エージェントから使う

人がコマンドを覚えなくても、AI に「この HTML を〇〇さんに共有して」と頼めば済むようにできます。本体（サーバーと CLI）は AI ツールに依存しないので、どれを使っていても上の「メンバーの導入」の 1・2 は同じです。

### Claude Code

このリポジトリは Claude Code のプラグインのマーケットプレイスを兼ねています（`.claude-plugin/marketplace.json` と `plugin/`）。

```text
/plugin marketplace add ao-atomic/html-share
/plugin install html-share@html-share
```

入るもの:

- **スキル `html-share`**: 「HTML を共有して」「〇〇さんに見せて」「グループに共有して」「共有先から外して」などと頼むと、Artifact ではなく html-share CLI で共有し、URL を返します。
- **hook**: 一度 push したファイルを Claude が Write / Edit で直すと、自動で送ります（watch を動かさなくても閲覧者の画面が変わります）。push していないファイルでは何もしません。CLI が入っていない・ログインしていない・通信に失敗したときも Claude の作業は止めず、失敗は `~/.config/html-share/hook.log` に残します。

プラグインを入れずに試すときは `claude --plugin-dir ./plugin` で読み込めます。

### Codex・Cursor など

`AGENTS.md`（Codex）や `.cursor/rules`（Cursor）などに、次を貼ってください。

```markdown
## HTML の共有

HTML を人に見せるときは `html-share` CLI を使う。

- 共有する: HTML を 1 つのファイルに書き、`html-share push <file> --to a@x,b@y --group グループ名` を実行して、出力された URL をユーザーに伝える。
- 直す: ファイルを書き換えたら、もう一度 `html-share push <file>` を実行する（同じ URL のページが更新され、開いている人の画面も自動で変わる）。
- 共有先を変える: `html-share share <file> --add a@x --remove b@y --add-group 名前 --remove-group 名前`
- 一覧: `html-share ls --json`、グループ: `html-share groups --json`
- 「ログインしていません」と出たら、ユーザーに `html-share login` を実行してもらう。
- 人が手で編集し続けるときは `html-share watch <file>` を勧める。
```

エディタ側に「ファイルを書いたあとにコマンドを動かす」仕組みがあれば、`html-share hook` に `{"tool_input":{"file_path":"<絶対パス>"}}` の形の JSON を標準入力で渡すと、push 済みのファイルだけ送ります。

## Cloudflare での初期設定（管理者が 1 回だけ）

前提: Cloudflare のアカウントと、Google Cloud のプロジェクト（ログイン用の OAuth クライアントを作るため）。

```sh
npm install
npx wrangler login

# D1（ユーザー・セッション・グループ・共有設定）
npx wrangler d1 create html-share
#   → 表示された database_id を wrangler.toml の [[d1_databases]] に書く

# R2（HTML 本体。docs/{id}.html に入る）
npx wrangler r2 bucket create html-share

# テーブルを作る
npx wrangler d1 migrations apply DB --remote

# Google ログイン（下の「Google ログインの設定」で作った値）
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

```toml
[vars]
UPLOADER_DOMAINS = "atomic-software.co.jp"   # アップロードできるドメイン。カンマ区切り、"*" で全員
```

### Google ログインの設定

1. [Google Cloud コンソール](https://console.cloud.google.com/) の「API とサービス」→「OAuth 同意画面」で、アプリ名を入れて作る（スコープは `openid` と `email` だけ）。社外の Gmail の人にも見せるなら、対象は「外部」にして公開状態を「本番」にする。
2. 「認証情報」→「認証情報を作成」→「OAuth クライアント ID」。種類は「ウェブ アプリケーション」。
3. 「承認済みのリダイレクト URI」に `https://html-share.<サブドメイン>.workers.dev/auth/google/callback` を足す（ローカルで試すなら `http://localhost:8787/auth/google/callback` も）。
4. 表示されたクライアント ID とシークレットを、上の `wrangler secret put` で入れる。

最後に公開します。

```sh
npx wrangler deploy
```

表示された URL（`https://html-share.<サブドメイン>.workers.dev`）をメンバーに伝えます。独自ドメインにする場合は Cloudflare の管理画面で Workers のルートかカスタムドメインを設定してください。

## ローカル開発

```sh
npm install
cp .dev.vars.example .dev.vars     # UPLOADER_DOMAINS=*・GOOGLE_CLIENT_ID・GOOGLE_CLIENT_SECRET
npx wrangler d1 migrations apply DB --local
npx wrangler dev                   # http://localhost:8787
npx tsc --noEmit                   # 型チェック
```

ローカルでもログインは Google です。OAuth クライアントのリダイレクト URI に `http://localhost:8787/auth/google/callback` を足しておきます。

CLI はローカルのサーバーに向けて試せます。

```sh
node cli/html-share.mjs login --server http://localhost:8787
```

## しくみ

- **構成**: Cloudflare Workers（TypeScript・Hono）、R2（HTML 本体）、D1（そのほか）。
- **ログイン**: Google のみ（OpenID Connect の認可コードフロー・state と PKCE つき）。ID トークンはトークンエンドポイントから直接受け取り、`iss`・`aud`・`exp`・`email_verified` を確かめて、そのメールアドレスのユーザーとしてログインします。セッションは 30 日。DB にはトークンの sha256 だけを保存します。Cookie は HttpOnly・Secure・SameSite=Lax。
- **CLI のログイン**: デバイスフロー。`html-share login` が出したコードをブラウザで確かめて「許可」すると、CLI 用のトークン（1 年）が発行されます。
- **CSRF 対策**: Bearer トークンでない GET 以外のリクエストは、Origin ヘッダーが自分のサイトと一致しなければ 403。
- **共有 HTML の隔離**: 共有 HTML は `/raw/:id` から `Content-Security-Policy: sandbox ...`（`allow-same-origin` なし）付きで返し、ビューアの iframe にも同じ sandbox を付けています。共有 HTML の JavaScript は閲覧者の Cookie でこのアプリの API を叩けません。
- **自動更新**: 閲覧ページはタブが見えている間 2 秒ごとに `/api/docs/:id/meta` を見て、version が変わったら iframe を読み直します。スクロール位置は、`/raw` で差し込む小さなスクリプトが postMessage で親に伝え、読み直し後に戻します。

## API（Cookie か `Authorization: Bearer`）

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/me` | ログイン中のユーザー |
| GET | `/api/docs` | `mine`（自分の）と `shared`（共有された） |
| POST | `/api/docs` | `{title, html}` で作成 |
| PUT | `/api/docs/:id/content` | `{html, title?}` で中身を差し替え（version が上がる） |
| PATCH | `/api/docs/:id` | `{title}` |
| DELETE | `/api/docs/:id` | 削除 |
| GET | `/api/docs/:id/meta` | `version`・`title`・`updated_at` |
| GET | `/api/contacts` | 共有の候補。`emails`（自分が前に共有したメール・新しい順・最大 50）と `groups`（自分が見えるグループ・`member_count` つき） |
| GET | `/api/docs/:id/shares` | 共有先 |
| POST | `/api/docs/:id/shares` | `{add:{emails,groups}, remove:{emails,groups}}`（`notify` は受け付けるが無視する。`notified` はいつも空） |
| GET / POST | `/api/groups` | 一覧 / `{name, members}` で作成 |
| PATCH | `/api/groups/:id` | `{name?, add?, remove?}` |
| DELETE | `/api/groups/:id` | 削除（このグループへの共有も消える） |
| POST | `/api/logout` | ログアウト |

## 制限

- **1 つの HTML ファイルだけ**を置けます（最大 10MB）。CSS・JavaScript・画像はファイルの中に埋め込んでください。相対パスの画像や別ファイルの CSS は読めません。外部 CDN からの読み込みはできます。
- 共有 HTML は sandbox の中で動くので、**localStorage・sessionStorage・Cookie は使えません**（使うとエラーになるページがあります）。
- 自動更新は 2 秒ごとの確認なので、反映まで最大 2 秒ほどかかります。読み直しのたびに一瞬画面が白くなることがあります。
- グループは名前で指定します。同じ名前のグループが複数見えるときは、自分がオーナーのものが選ばれます。
