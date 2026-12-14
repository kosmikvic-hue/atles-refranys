-- Noms públics de les àrees dialectals amb majúscula inicial, com la resta de llocs del bloc
-- «Llocs amb més dites» (Daniel, 14-12-2026, per a «Baleàric»). Pendent de validació del Curador.
update public.poblacions p
set nom_ca = v.nou
from (values
  ('baleàric', 'Baleàric'),
  ('català occidental', 'Català occidental'),
  ('català oriental', 'Català oriental'),
  ('mallorquí', 'Mallorquí'),
  ('menorquí', 'Menorquí'),
  ('rossellonès', 'Rossellonès')
) as v (antic, nou)
where p.tipus = 'area_dialectal' and p.nom_ca = v.antic;
