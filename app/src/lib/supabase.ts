import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";

// Both values are public by design (the publishable key only allows what row-level security allows).
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://ifwrjwgdxyhzhhufwuqx.supabase.co";
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? "sb_publishable_aIypiWJY-Tw8099HHtcptw_-SGfvA-M";

// No user accounts in the MVP, so no session storage is needed.
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
