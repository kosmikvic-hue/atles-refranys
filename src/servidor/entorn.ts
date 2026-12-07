import "server-only";

export interface EntornPublic {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export function entornPublic(): EntornPublic {
  const supabaseUrl = process.env["SUPABASE_URL"] ?? "";
  const supabaseAnonKey = process.env["SUPABASE_ANON_KEY"] ?? "";
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Falten SUPABASE_URL o SUPABASE_ANON_KEY. En local, executeu `pnpm local:entorn` (vegeu el README).",
    );
  }
  return { supabaseUrl, supabaseAnonKey };
}
