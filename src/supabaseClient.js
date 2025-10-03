import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_KEY;
const supabaseCallbackUrl = import.meta.env.VITE_SUPABASE_CALLBACK_URL;

console.log("Supabase URL:", supabaseUrl); // Debug log
console.log("Supabase Anon Key:", supabaseAnonKey); // Debug log
console.log("Callback URL:", supabaseCallbackUrl); // Debug log
if (!supabaseUrl || !supabaseAnonKey || !supabaseCallbackUrl) {
  console.error("Missing required Supabase environment variables");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    redirectTo: supabaseCallbackUrl,
  },
});

export default supabase;