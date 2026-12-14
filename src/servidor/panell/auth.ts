import "server-only";
import { createClient } from "@supabase/supabase-js";
import { entornPublic } from "../entorn";
import { descriuError, registra } from "../registre";

const CLAU = "atles-panell";
const CLAU_VERIFICADOR = `${CLAU}-code-verifier`;

export interface SessioAuth {
  acces: string;
  refresc: string;
  caducaEnSegons: number;
}

function clientPkce(memoria: Map<string, string>) {
  const { supabaseUrl, supabaseAnonKey } = entornPublic();
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: CLAU,
      storage: {
        getItem: (k) => memoria.get(k) ?? null,
        setItem: (k, v) => {
          memoria.set(k, v);
        },
        removeItem: (k) => {
          memoria.delete(k);
        },
      },
    },
  });
}

export function clientAmbSessio(acces: string) {
  const { supabaseUrl, supabaseAnonKey } = entornPublic();
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${acces}` } },
  });
}

/** El registre és tancat: només rep l'enllaç qui ja té usuari. La resposta és sempre la mateixa. */
export async function demanaEnllac(correu: string, tornada: string): Promise<string | null> {
  const memoria = new Map<string, string>();
  const { error } = await clientPkce(memoria).auth.signInWithOtp({
    email: correu,
    options: { shouldCreateUser: false, emailRedirectTo: tornada },
  });
  if (error) registra("avis", { esdeveniment: "panell-enllac", codi: error.code ?? error.name });
  return memoria.get(CLAU_VERIFICADOR) ?? null;
}

export async function intercanviaCodi(codi: string, verificador: string): Promise<SessioAuth | null> {
  const { data, error } = await clientPkce(
    new Map([[CLAU_VERIFICADOR, verificador]]),
  ).auth.exchangeCodeForSession(codi);
  if (error) {
    registra("avis", { esdeveniment: "panell-codi", codi: error.code ?? error.name });
    return null;
  }
  return {
    acces: data.session.access_token,
    refresc: data.session.refresh_token,
    caducaEnSegons: data.session.expires_in,
  };
}

export interface Moderador {
  id: string;
  correu: string | null;
}

export async function moderadorDeLaSessio(acces: string): Promise<Moderador | null> {
  try {
    const client = clientAmbSessio(acces);
    const { data, error } = await client.auth.getUser(acces);
    if (error) return null;
    const gestor = await client.rpc("es_gestor");
    if (gestor.error || gestor.data !== true) return null;
    return { id: data.user.id, correu: data.user.email ?? null };
  } catch (e) {
    registra("error", { esdeveniment: "panell-sessio", error: descriuError(e) });
    return null;
  }
}

export async function tancaSessioAuth(acces: string): Promise<void> {
  const { supabaseUrl, supabaseAnonKey } = entornPublic();
  const resposta = await fetch(new URL("/auth/v1/logout?scope=local", supabaseUrl), {
    method: "POST",
    headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${acces}` },
    signal: AbortSignal.timeout(5000),
  }).catch((e: unknown) => {
    registra("avis", { esdeveniment: "panell-sortida", error: descriuError(e) });
    return null;
  });
  if (resposta && !resposta.ok) registra("avis", { esdeveniment: "panell-sortida", codi: resposta.status });
}
