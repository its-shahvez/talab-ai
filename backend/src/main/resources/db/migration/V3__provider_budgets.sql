alter table demo_sessions add column calls integer not null default 0 check (calls >= 0);
create table provider_budget (
  day date primary key,
  calls integer not null default 0,
  demos integer not null default 0,
  check (calls >= demos and demos >= 0)
);
create table assisted_drafts (
  tenant uuid references restaurants on delete cascade,
  actor uuid not null,
  request uuid not null,
  expires timestamptz not null default now()+interval '2 hours',
  primary key (tenant,actor,request)
);
