import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { entornPublic } from "./entorn";

let client: SupabaseClient | undefined;

export function supabasePublic(): SupabaseClient {
  if (!client) {
    const { supabaseUrl, supabaseAnonKey } = entornPublic();
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
