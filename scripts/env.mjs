import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

if (existsSync('.env')) process.loadEnvFile('.env');
const { PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
if (!url || !secret) {
  console.error('.env needs PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY');
  process.exit(1);
}
export const admin = createClient(url, secret, { auth: { persistSession: false } });
export const check = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
