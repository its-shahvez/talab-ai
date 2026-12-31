-- Existing translations may have lost ingredient exclusions. Refresh them on next use.
alter table translations add column revision smallint not null default 1;
