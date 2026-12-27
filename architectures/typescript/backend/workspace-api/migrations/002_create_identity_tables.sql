create table app.users (
    id uuid primary key default gen_random_uuid(),
    username varchar(40) not null,
    email varchar(254) not null,
    password_hash text not null,
    role varchar(16) not null default 'client',
    last_login_at timestamptz,
    password_reset_token_hash char(64),
    password_reset_expires_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint chk_users_role check (role in ('admin', 'manager', 'client'))
);

create unique index uq_users_username_ci on app.users (lower(username));
create unique index uq_users_email_ci on app.users (lower(email));

create table app.refresh_tokens (
    id uuid primary key,
    user_id uuid not null,
    family_id uuid not null,
    token_hash char(64) not null unique,
    revoked_at timestamptz,
    replaced_by_token_id uuid references app.refresh_tokens(id),
    expires_at timestamptz not null,
    created_at timestamptz not null default now(),
    
    constraint fk_users_refresh_token foreign key (user_id) references app.users(id) on delete cascade  
);

create index idx_refresh_tokens_active_family
    on app.refresh_tokens (family_id, user_id, expires_at)
    where revoked_at is null;
    
alter table app.workspaces
  add column manager_user_id uuid references app.users(id) on delete set null;

create index idx_workspaces_manager_user_id on app.workspaces (manager_user_id);
