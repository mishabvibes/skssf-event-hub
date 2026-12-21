// Usage: ADMIN_PASSWORD='...' npm run add-admin -- you@example.com
import { admin, check } from './env.mjs';

const email = process.argv[2];
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 10) {
  console.error("Usage: ADMIN_PASSWORD='at least 10 characters' npm run add-admin -- email");
  process.exit(1);
}
const { user } = check(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
check(await admin.from('admins').insert({ user_id: user.id }));
console.log(`Admin created: ${email}`);
