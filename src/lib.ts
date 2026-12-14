import { createClient } from "@supabase/supabase-js";
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const hasSupabase = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase = hasSupabase ? createClient(supabaseUrl!, supabaseAnonKey!) : null;

export async function callBeautyAI(action: string, payload: Record<string, unknown>) {
  if (!supabase) throw new Error("尚未設定 Supabase，請先完成 .env.local 設定。");
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  const { data, error } = await supabase.functions.invoke("beauty-ai", {
    body: { action, ...payload },
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
  });
  if (error) throw new Error(error.message);
  return data;
}