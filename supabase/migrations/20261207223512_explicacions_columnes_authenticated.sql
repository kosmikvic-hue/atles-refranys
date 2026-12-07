-- Decisió de l'Estrateg (7-12-2026, 23.31): authenticated té el mateix criteri de columnes que anon
-- a public.explicacions. Només pot llegir les 12 columnes públiques; no autor_id, dispositiu_hash ni
-- revisat_per (identificadors de persones). El gestor del panell de la fita 2 hi accedirà per una funció
-- o vista de gestor (vegeu el README, «Requisits de la fita 2»).

revoke select on public.explicacions from authenticated;
grant select (id, dita_id, significat, exemple_us, origen, model_ia, fonts_verificacio, estat,
  revisat_el, llicencia, versio, creat_el) on public.explicacions to authenticated;
