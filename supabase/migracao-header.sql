alter table public.lojas add column if not exists header_cor text not null default '#111111' check (header_cor ~ '^#[0-9a-fA-F]{6}$');
