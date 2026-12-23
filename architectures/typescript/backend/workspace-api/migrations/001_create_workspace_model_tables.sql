create table if not exists app.workspaces (
    id bigint generated always as identity primary key,
    name text not null,
    address text not null,
    city text not null,
    status varchar(32) not null default 'active',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint chk_status check (status in ('active', 'inactive')),
    constraint uq_workspace_location unique (name, address, city)

);

create table if not exists app.rooms (
    id bigint generated always as identity primary key,
    workspace_id bigint not null,
    name text not null,
    capacity integer not null,
    equipment text[] not null default array[]::text[],
    reservation_policy text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint chk_capacity_positif check (capacity >0),
    constraint fk_rooms_workspace foreign key (workspace_id)
        references app.workspaces (id)
        on delete cascade
        on update cascade,
    constraint uq_rooms_name unique (workspace_id,name)
);

create index if not exists idx_rooms_workspace_id on app.rooms (workspace_id);
