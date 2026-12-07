-- Dades v3 del Curador (README de dades, §10 i §11):
-- variants de la revisió (variant_de) i registre de relacions entre dites.

alter table public.dites
  add column variant_de_id text references public.dites (id) deferrable initially immediate,
  add constraint dites_variant_de_no_ella_mateixa check (variant_de_id is null or variant_de_id <> id);
create index on public.dites (variant_de_id);

create type public.tipus_relacio_dites as enum ('variant', 'mantenir_separades', 'dubtos', 'redundant');

create table public.dites_relacions (
  id bigserial primary key,
  dita_a_id text not null references public.dites (id) on delete cascade,
  dita_b_id text not null references public.dites (id) on delete cascade,
  tipus public.tipus_relacio_dites not null,
  original_id text references public.dites (id) on delete set null,
  decisio_origen text,
  decisio_v3 text,
  confianca text,
  motiu text,
  font text,
  estat text not null,
  unique (dita_a_id, dita_b_id, tipus)
);

alter table public.dites_relacions enable row level security;
revoke all on public.dites_relacions from anon, authenticated;
grant select on public.dites_relacions to authenticated;
create policy gestio on public.dites_relacions for select to authenticated
  using ((select public.es_gestor()));

alter table public.poblacions_alies
  add column font_descripcio text,
  add column llicencia text;
