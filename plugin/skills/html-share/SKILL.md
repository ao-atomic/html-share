---
name: html-share
description: 作った HTML を社内の HTML 共有アプリ（html-share CLI）でメールアドレスやグループに共有する。「HTML を共有して」「〇〇さんに見せて」「グループ△△に共有して」「共有先から外して」「共有したページを直して」「共有した HTML の一覧」など、ページを人に見せる・共有範囲を変える頼みのときに使う。Artifact ツールで公開する代わりに使うこと（Artifact で公開してと明示されたときは除く）。
---

# html-share で HTML を共有する

HTML を人に見せるときは **Artifact ツールではなく `html-share` CLI** を使う。閲覧者はブラウザで URL を開き、共有されたメールアドレスの Google アカウントでログインして見る。

## 共有する（新しく）

1. HTML を 1 つのファイルに書く（CSS・JS は中に埋め込む。相対パスの画像などは読めない）。置き場所はユーザーが指定しなければ作業ディレクトリでよい。
2. 共有する:

   ```sh
   html-share push <file> --to a@example.com,b@example.com --group 開発チーム --title "タイトル"
   ```

   - `--to` / `--group` はどちらも省略可（省略すると自分だけが見られる）。グループは名前で指定する。
   - `--title` を省くと `<title>` かファイル名になる。
   - お知らせのメールは届かない。共有したら URL をユーザーに伝え、相手への連絡はユーザーに任せる。
3. 出力の最後の行の URL をユーザーに伝える。

## 共有したページを直す

一度 push したファイルは、Write / Edit で書き換えるとこのプラグインの hook が自動で送り、開いている人の画面も数秒で変わる。**push し直さなくてよい**。

ただし Bash（sed やスクリプト）で書き換えたときは hook が動かないので、直した後に同じ `html-share push <file>` を打つ（同じページが更新される）。

## 共有範囲を変える

```sh
html-share share <file|id> --add a@x,b@y --remove c@z --add-group 名前 --remove-group 名前
html-share share <file|id>          # 今の共有先を見る
```

## グループ

```sh
html-share groups --json
html-share group create <名前> --members a@x,b@y
html-share group add <名前> a@x,b@y
html-share group remove <名前> a@x
html-share group delete <名前>      # そのグループへの共有も消える。実行前にユーザーに確認する
```

## 一覧・削除

```sh
html-share ls --json      # mine（自分の）と shared（共有された）。mine の file は手元のファイル
html-share rm <file|id>   # 削除。実行前にユーザーに確認する
```

## エラーのとき

- 「ログインしていません」「ログインの期限が切れた」→ ユーザーに `! html-share login` と打ってもらう（ブラウザで許可が要るため、自分では打たない）。終わったら同じコマンドをやり直す。
- 「html-share: command not found」→ CLI が入っていない。README の手順（`npm i -g github:ao-atomic/html-share` か `npm link`、そのあと `html-share setup`）をユーザーに案内する。
- 「このメールアドレスではアップロードできません」→ アップロードできるドメインが決まっている。ユーザーに伝えて止める。
- 「グループ「…」が見つかりません」→ `html-share groups --json` で名前を確かめ、ユーザーに確認する。
