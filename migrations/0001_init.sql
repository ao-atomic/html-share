-- 時刻はすべて UNIX ミリ秒（INTEGER）

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

-- ログインリンクのトークン（sha256 だけ保存）
CREATE TABLE login_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  next TEXT,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- 同じメールへの送信回数の制限に使う
CREATE TABLE login_sends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_login_sends_email ON login_sends (email, created_at);

-- kind: 'web'（Cookie・30 日） / 'cli'（Bearer・1 年）
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'web',
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions (user_id);

-- CLI のデバイスフロー。user_id が入ったら許可済み。受け渡し後に行を消す
CREATE TABLE cli_devices (
  device_code_hash TEXT PRIMARY KEY,
  user_code TEXT NOT NULL UNIQUE,
  user_id TEXT,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE docs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  size INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_docs_owner ON docs (owner_id);

CREATE TABLE user_groups (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (owner_id, name)
);

CREATE TABLE group_members (
  group_id TEXT NOT NULL,
  email TEXT NOT NULL,
  PRIMARY KEY (group_id, email)
);
CREATE INDEX idx_group_members_email ON group_members (email);

CREATE TABLE doc_email_shares (
  doc_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (doc_id, email)
);
CREATE INDEX idx_doc_email_shares_email ON doc_email_shares (email);

CREATE TABLE doc_group_shares (
  doc_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (doc_id, group_id)
);
CREATE INDEX idx_doc_group_shares_group ON doc_group_shares (group_id);
