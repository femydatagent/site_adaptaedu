-- Reservas de demonstração feitas pelo agendador do site.
-- Acesso só pelo servidor (service_role). RLS ligado e sem policies para anon/authenticated.

create table if not exists public.demo_bookings (
  id           uuid primary key default gen_random_uuid(),
  slot_start   timestamptz not null,
  slot_end     timestamptz not null,
  name         text not null check (char_length(name) between 2 and 120),
  email        text not null check (char_length(email) <= 160),
  whatsapp     text not null check (char_length(whatsapp) <= 40),
  school_name  text not null check (char_length(school_name) between 2 and 160),
  notes        text check (notes is null or char_length(notes) <= 1000),
  locale       text not null default 'pt' check (locale in ('pt', 'en', 'es')),
  status       text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at   timestamptz not null default now(),
  constraint demo_bookings_slot_order check (slot_end > slot_start)
);

-- Impede duas reservas confirmadas no mesmo horário (a API traduz o erro 23505 em 409).
create unique index if not exists demo_bookings_confirmed_slot_uniq
  on public.demo_bookings (slot_start)
  where status = 'confirmed';

alter table public.demo_bookings enable row level security;

comment on table public.demo_bookings is
  'Demonstrações agendadas pelo site. Leitura/escrita apenas via service_role nas rotas /api/agendamento.';
