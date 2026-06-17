// Add a family member (closed system — no public signup).
//
// Usage:
//   node scripts/add-member.mjs "email@example.com" "TempPassw0rd!" "Full Name"
//
// Reads SUPABASE creds from .env.local (or the shell environment).
// The member can sign in immediately and change their password later.

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

// --- tiny .env.local loader (no dependency) ---
try {
  const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  // no .env.local — rely on shell env
}

const [email, password, fullName] = process.argv.slice(2);

if (!email || !password) {
  console.error('Usage: node scripts/add-member.mjs "email" "password" "Full Name"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true, // skip the confirmation email; they can sign in right away
  user_metadata: { full_name: fullName ?? "" },
});

if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}

console.log(`Added ${email} (${data.user.id}). They can sign in now.`);
