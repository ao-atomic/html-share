-- 社内の名簿（共有の候補に出す）。Slack の名簿から写す。中身はリポジトリに入れない
CREATE TABLE directory (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
