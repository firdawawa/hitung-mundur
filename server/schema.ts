export const SCHEMA = [
  `create table if not exists users (
    id bigint generated always as identity primary key,
    username text not null unique,
    password text not null,
    data jsonb not null default '{"targets":[],"rules":[]}',
    version integer not null default 1,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists sessions (
    token_hash text primary key,
    user_id bigint not null references users on delete cascade,
    expires_at timestamptz not null
  )`,
  `create index if not exists sessions_user on sessions (user_id)`,
  `create table if not exists attempts (key text not null, at timestamptz not null default now())`,
  `create index if not exists attempts_key on attempts (key, at)`,
]
