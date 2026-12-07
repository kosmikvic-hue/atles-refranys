-- Esquema inicial de l'Atles de refranys (a partir de dades/schema.sql del Curador de Continguts).
-- Canvis respecte a la proposta: coordenades lat/lon en lloc de PostGIS, columnes normalitzades
-- generades amb public.normalitza(), slug de població, estat, font i llicència per fila de població,
-- grups temàtics com a assignació opcional, marques de despectiu i d'exclusió de la publicació,
-- configuració de límits de participació, butlletí amb consentiment separat i autoria a les explicacions.
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create or replace function public.normalitza(p text) returns text
language sql immutable strict parallel safe
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, replace(p, '·', ''))) $$;

create type public.tipus_dita as enum ('principal', 'variant');
create type public.estat_publicacio as enum ('publicada', 'pendent', 'rebutjada', 'retirada');
create type public.origen_dada as enum ('viquidites', 'viccionari', 'usuari', 'moderacio', 'importacio_oficial');
create type public.capa_mapa as enum ('sobre_lloc', 'on_es_diu');
create type public.nivell_confianca as enum ('alta', 'mitjana', 'baixa');
create type public.tipus_poblacio as enum ('territori', 'illa', 'comarca', 'municipi', 'entitat', 'nucli', 'barri', 'area_dialectal', 'altres');
create type public.llengua_alies as enum ('ca', 'es', 'fr', 'it', 'oc', 'an');
create type public.estat_revisio as enum ('esborrany', 'pendent', 'en_revisio', 'aprovada', 'rebutjada', 'duplicada');
create type public.rol_usuari as enum ('usuari', 'confianca', 'moderador', 'admin');
create type public.estat_dada as enum ('provisional', 'verificada');
create type public.nivell_despectiu as enum ('alt', 'moderat', 'baix');

create table public.fonts (
  id smallserial primary key,
  codi text unique not null,
  nom text not null,
  organisme text,
  url text,
  llicencia text not null,
  llicencia_url text not null,
  text_atribucio text not null,
  data_consulta date not null,
  notes text
);

create table public.territoris (
  id smallserial primary key,
  slug text unique not null,
  nom text not null
);

create table public.poblacions (
  id bigserial primary key,
  tipus public.tipus_poblacio not null,
  nom_ca text not null,
  nom_ca_norm text generated always as (public.normalitza(nom_ca)) stored,
  slug text not null constraint poblacions_slug_key unique deferrable initially immediate,
  pare_id bigint references public.poblacions (id),
  territori_id smallint references public.territoris (id),
  comarca text,
  codi_oficial text,
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  coord_font_id smallint references public.fonts (id),
  font_id smallint not null references public.fonts (id),
  id_font text not null,
  estat_dada public.estat_dada not null default 'provisional',
  font_descripcio text,
  url_font text,
  llicencia text,
  notes text,
  unique (font_id, id_font),
  check ((lat is null) = (lon is null)),
  check ((lat is null) = (coord_font_id is null))
);
create index on public.poblacions (pare_id);
create index on public.poblacions (territori_id);
create index on public.poblacions using gin (nom_ca_norm extensions.gin_trgm_ops);

create table public.poblacions_alies (
  id bigserial primary key,
  poblacio_id bigint not null references public.poblacions (id) on delete cascade,
  alies text not null,
  alies_norm text generated always as (public.normalitza(alies)) stored,
  llengua public.llengua_alies not null,
  oficial boolean not null default false,
  font_id smallint not null references public.fonts (id),
  unique (poblacio_id, alies, llengua)
);
create index on public.poblacions_alies using gin (alies_norm extensions.gin_trgm_ops);

create table public.grups_tematics (
  id smallserial primary key,
  slug text unique not null,
  nom text not null
);

create table public.categories (
  id smallserial primary key,
  slug text unique not null,
  nom text not null
);

create table public.categories_grups (
  categoria_id smallint primary key references public.categories (id) on delete cascade,
  grup_id smallint not null references public.grups_tematics (id) on delete cascade,
  origen text not null default 'proposta_curador'
);
create index on public.categories_grups (grup_id);

create table public.categories_correspondencia (
  categoria_original text primary key,
  categoria_id smallint not null references public.categories (id),
  regla text not null
);

create table public.dites (
  id text primary key,
  text text not null,
  text_norm text not null,
  text_cerca text generated always as (public.normalitza(text)) stored,
  tipus public.tipus_dita not null default 'principal',
  principal_id text references public.dites (id) deferrable initially immediate,
  origen public.origen_dada not null,
  estat public.estat_publicacio not null default 'publicada',
  llicencia text not null default 'CC BY-SA 4.0',
  nota_font text,
  problemes_qualitat text[] not null default '{}',
  prioritat boolean not null default false,
  puntuacio_prioritat numeric(5, 2),
  despectiu boolean not null default false,
  despectiu_nivell public.nivell_despectiu,
  despectiu_tipus text,
  despectiu_motiu text,
  exclosa_motiu text,
  publica boolean generated always as (estat = 'publicada' and exclosa_motiu is null) stored,
  cerca tsvector generated always as (to_tsvector('simple', text)) stored,
  creat_el timestamptz not null default now(),
  actualitzat_el timestamptz not null default now(),
  check ((tipus = 'variant') = (principal_id is not null)),
  check (despectiu or (despectiu_nivell is null and despectiu_tipus is null and despectiu_motiu is null))
);
create index on public.dites (publica);
create unique index on public.dites (text_norm);
create index on public.dites (principal_id);
create index on public.dites using gin (cerca);
create index on public.dites using gin (text_norm extensions.gin_trgm_ops);
create index on public.dites using gin (text_cerca extensions.gin_trgm_ops);

create table public.dites_atribucions (
  id bigserial primary key,
  dita_id text not null references public.dites (id) on delete cascade,
  font_id smallint not null references public.fonts (id),
  pagina text,
  url text not null,
  oldid bigint,
  data_revisio timestamptz,
  autor_usuari uuid,
  unique (dita_id, url)
);

create table public.dites_categories (
  dita_id text not null references public.dites (id) on delete cascade,
  categoria_id smallint not null references public.categories (id),
  primary key (dita_id, categoria_id)
);
create index on public.dites_categories (categoria_id);

create table public.dites_llocs (
  id bigserial primary key,
  dita_id text not null references public.dites (id) on delete cascade,
  poblacio_id bigint not null references public.poblacions (id),
  lloc_text_font text not null,
  capa public.capa_mapa not null,
  confianca public.nivell_confianca not null,
  motiu text not null,
  origen public.origen_dada not null,
  estat public.estat_revisio not null default 'aprovada',
  unique (dita_id, poblacio_id, capa)
);
create index on public.dites_llocs (poblacio_id, capa);

create table public.perfils (
  id uuid primary key references auth.users (id) on delete cascade,
  nom_visible text,
  poble_referencia_id bigint references public.poblacions (id),
  rol public.rol_usuari not null default 'usuari',
  declara_14_anys boolean not null default false,
  creat_el timestamptz not null default now()
);

create table public.aportacions (
  id bigserial primary key,
  tipus text not null check (tipus in ('nova_dita', 'variant', 'lloc', 'explicacio', 'correccio')),
  dita_id text references public.dites (id),
  text_proposat text,
  poblacio_id bigint references public.poblacions (id),
  capa public.capa_mapa,
  autor_id uuid references public.perfils (id),
  dispositiu_hash text,
  turnstile_ok boolean not null default false,
  filtre_ia jsonb,
  estat public.estat_revisio not null default 'pendent',
  motiu_decisio text,
  revisat_per uuid references public.perfils (id),
  revisat_el timestamptz,
  accepta_llicencia boolean not null check (accepta_llicencia),
  creat_el timestamptz not null default now(),
  check (autor_id is not null or dispositiu_hash is not null),
  check (tipus <> 'variant' or dita_id is not null)
);
create index on public.aportacions (estat, creat_el);
create index on public.aportacions (dispositiu_hash, creat_el);

create table public.jo_tambe_ho_dic (
  id bigserial primary key,
  dita_id text not null references public.dites (id) on delete cascade,
  poblacio_id bigint not null references public.poblacions (id),
  usuari_id uuid references public.perfils (id),
  dispositiu_hash text,
  pes numeric(3, 2) not null default 1.0,
  sospitos boolean not null default false,
  estat public.estat_revisio not null default 'aprovada',
  creat_el timestamptz not null default now(),
  check (usuari_id is not null or dispositiu_hash is not null)
);
create unique index on public.jo_tambe_ho_dic (dita_id, poblacio_id, coalesce(usuari_id::text, dispositiu_hash));
create index on public.jo_tambe_ho_dic (dispositiu_hash, creat_el);

create table public.explicacions (
  id bigserial primary key,
  dita_id text not null references public.dites (id) on delete cascade,
  significat text not null,
  exemple_us text,
  origen text not null check (origen in ('ia', 'usuari', 'moderacio')),
  model_ia text,
  fonts_verificacio jsonb not null default '[]',
  autor_id uuid references public.perfils (id),
  dispositiu_hash text,
  estat public.estat_revisio not null default 'esborrany',
  revisat_per uuid references public.perfils (id),
  revisat_el timestamptz,
  llicencia text not null default 'CC BY-SA 4.0',
  versio int not null default 1,
  creat_el timestamptz not null default now(),
  check (estat <> 'aprovada' or (jsonb_array_length(fonts_verificacio) > 0 and revisat_per is not null))
);
create unique index on public.explicacions (dita_id) where estat = 'aprovada';
create index on public.explicacions (dispositiu_hash, creat_el);

create table public.registre_moderacio (
  id bigserial primary key,
  taula text not null,
  fila_id text not null,
  accio text not null,
  usuari_id uuid references public.perfils (id),
  detall jsonb,
  creat_el timestamptz not null default now()
);

create table public.subscripcions_butlleti (
  id bigserial primary key,
  correu text not null,
  correu_norm text generated always as (lower(correu)) stored unique,
  perfil_id uuid references public.perfils (id) on delete set null,
  consentiment boolean not null check (consentiment),
  versio_text_consentiment text not null,
  consentit_el timestamptz not null default now(),
  baixa_el timestamptz
);

create table public.config_participacio (
  clau text primary key check (clau in ('limit_refranys_nous_dia', 'limit_jo_tambe_dia', 'limit_explicacions_dia')),
  valor int not null check (valor >= 0),
  descripcio text not null,
  actualitzat_el timestamptz not null default now(),
  actualitzat_per uuid references public.perfils (id)
);

insert into public.config_participacio (clau, valor, descripcio) values
  ('limit_refranys_nous_dia', 5, 'Refranys nous (i variants) per dispositiu i dia'),
  ('limit_jo_tambe_dia', 10, '«Jo també ho dic» per dispositiu i dia'),
  ('limit_explicacions_dia', 5, 'Explicacions proposades per dispositiu i dia');

create view public.v_mapa_capes with (security_invoker = true) as
select dl.poblacio_id, dl.capa, count(distinct dl.dita_id) as n_dites
from public.dites_llocs dl
join public.dites d on d.id = dl.dita_id
where d.publica and dl.estat = 'aprovada'
group by 1, 2;

create view public.v_poblacions_resum with (security_invoker = true) as
select p.id, p.slug, p.nom_ca, p.tipus, p.comarca, p.lat, p.lon, t.nom as territori,
  coalesce(sum(m.n_dites) filter (where m.capa = 'on_es_diu'), 0)::int as n_on_es_diu,
  coalesce(sum(m.n_dites) filter (where m.capa = 'sobre_lloc'), 0)::int as n_sobre_lloc
from public.poblacions p
left join public.territoris t on t.id = p.territori_id
left join public.v_mapa_capes m on m.poblacio_id = p.id
group by p.id, t.nom;

create view public.v_categories_resum with (security_invoker = true) as
select c.slug, c.nom, g.nom as grup, count(d.id)::int as n_dites
from public.categories c
left join public.categories_grups cg on cg.categoria_id = c.id
left join public.grups_tematics g on g.id = cg.grup_id
left join public.dites_categories dc on dc.categoria_id = c.id
left join public.dites d on d.id = dc.dita_id and d.publica
group by c.id, g.nom;

create or replace function public.cerca_dites(p_q text, p_categoria text default null, p_limit int default 50)
returns table (id text, text text, tipus public.tipus_dita, n_llocs_on_es_diu int)
language sql stable security invoker
set search_path = ''
as $$
  with termes as (
    select array_agg('%' || t || '%') as patrons
    from unnest(regexp_split_to_array(public.normalitza(coalesce(p_q, '')), '[^a-z0-9]+')) as t
    where t <> ''
  )
  select d.id, d.text, d.tipus,
    (select count(*)::int from public.dites_llocs dl where dl.dita_id = d.id and dl.capa = 'on_es_diu' and dl.estat = 'aprovada')
  from public.dites d, termes
  where d.publica
    and (termes.patrons is null or d.text_cerca like all (termes.patrons))
    and (p_categoria is null or exists (
      select 1 from public.dites_categories dc join public.categories c on c.id = dc.categoria_id
      where dc.dita_id = d.id and c.slug = p_categoria))
    and (termes.patrons is not null or p_categoria is not null)
  order by d.prioritat desc, d.puntuacio_prioritat desc nulls last, length(d.text), d.id
  limit least(greatest(p_limit, 1), 200)
$$;

create or replace function public.dita_del_dia(p_data date)
returns table (id text, text text, nota_font text)
language sql stable security invoker
set search_path = ''
as $$
  select d.id, d.text, d.nota_font
  from public.dites d
  where d.publica and d.prioritat
  order by md5(d.id || p_data::text), d.id
  limit 1
$$;

create or replace function public.recompte_jo_tambe(p_dita text)
returns table (poblacio_id bigint, persones int)
language sql stable security definer
set search_path = ''
as $$
  select j.poblacio_id, count(*)::int
  from public.jo_tambe_ho_dic j
  join public.dites d on d.id = j.dita_id and d.publica
  where j.dita_id = p_dita and j.estat = 'aprovada'
  group by j.poblacio_id
$$;

create or replace function public.dins_limit_diari(p_dispositiu text, p_tipus text)
returns boolean
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_inici timestamptz := date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
  v_limit int;
  v_fets int;
begin
  select valor into v_limit from public.config_participacio
  where clau = case p_tipus
    when 'refrany_nou' then 'limit_refranys_nous_dia'
    when 'jo_tambe' then 'limit_jo_tambe_dia'
    when 'explicacio' then 'limit_explicacions_dia'
  end;
  if v_limit is null then
    raise exception 'Tipus de participació desconegut: %', p_tipus;
  end if;
  if p_tipus = 'refrany_nou' then
    select count(*) into v_fets from public.aportacions
    where dispositiu_hash = p_dispositiu and tipus in ('nova_dita', 'variant') and creat_el >= v_inici;
  elsif p_tipus = 'jo_tambe' then
    select count(*) into v_fets from public.jo_tambe_ho_dic
    where dispositiu_hash = p_dispositiu and creat_el >= v_inici;
  else
    select count(*) into v_fets from public.explicacions
    where dispositiu_hash = p_dispositiu and creat_el >= v_inici;
  end if;
  return v_fets < v_limit;
end
$$;
