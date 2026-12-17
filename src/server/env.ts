/** A setting from .env.local (or the hosting service). */
export function env(name: "DATABASE_URL" | "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY") {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Add it to .env.local (see docs/SETUP.md).`);
  return value;
}
