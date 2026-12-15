-- Treu la columna heretada public.aportacions.turnstile_ok (esquema inicial, 7-12-2026): la verificació de
-- Turnstile es fa al servidor abans de cridar la base de dades i cap funció, vista, política ni codi no la
-- llegeix ni l'escriu; sempre quedava en false. Comprovat al projecte de proves el 15-12-2026.

alter table public.aportacions drop column turnstile_ok;
