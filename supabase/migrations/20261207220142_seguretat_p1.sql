-- Correccions de la revisió de seguretat P1 (Director de Seguretat, 7-12-2026).

-- B1. La participació no està activa fins a la fita 2: cap usuari registrat pot escriure a les
-- taules de participació. A la fita 2, els vots nous entraran com a «pendent» (o només per una
-- funció del servidor), mai directament com a «aprovada».
revoke insert, update, delete on public.perfils, public.jo_tambe_ho_dic, public.aportacions,
  public.explicacions from authenticated;
revoke usage on sequence public.jo_tambe_ho_dic_id_seq, public.aportacions_id_seq,
  public.explicacions_id_seq from authenticated;

-- A1. anon no pot llegir els identificadors de persones de les explicacions; només les columnes públiques.
revoke select on public.explicacions from anon;
grant select (id, dita_id, significat, exemple_us, origen, model_ia, fonts_verificacio, estat,
  revisat_el, llicencia, versio, creat_el) on public.explicacions to anon;

-- A1. Una explicació aprovada només és pública si la dita també ho és.
drop policy lectura_aprovades on public.explicacions;
create policy lectura_aprovades on public.explicacions for select to anon, authenticated
  using (
    estat = 'aprovada'
    and exists (select 1 from public.dites d where d.id = explicacions.dita_id and d.publica)
  );

-- A2. «publica» exclou també les dites despectives, encara que les dades no portin motiu d'exclusió.
alter table public.dites alter column publica
  set expression as (estat = 'publicada' and exclosa_motiu is null and not despectiu);
