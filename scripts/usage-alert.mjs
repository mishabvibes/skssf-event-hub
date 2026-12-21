// Checks how full the free plan is and warns on Telegram. GitHub runs it every day.
// npm run usage-alert                 sends only at 70% or more, or when the database does not answer
// npm run usage-alert -- --report     always sends the numbers (use it to test)
// npm run usage-alert -- --chat-id    shows your chat id, after you send the bot any message
import { existsSync } from 'node:fs';
import { usageMessage } from '../src/lib/usage.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env;
const url = env.SUPABASE_URL || env.PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_KEY || env.PUBLIC_SUPABASE_KEY;
const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = env;

async function telegram(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const reply = await res.json();
  if (!reply.ok) throw new Error(`Telegram: ${reply.description}`);
  return reply.result;
}

async function readUsage() {
  const res = await fetch(`${url}/rest/v1/rpc/usage`, {
    method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: '{}',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

if (process.argv.includes('--chat-id')) {
  if (!token) throw new Error('Set TELEGRAM_BOT_TOKEN in .env first');
  const chats = new Map((await telegram('getUpdates', {})).flatMap((u) => (u.message ? [[u.message.chat.id, u.message.chat]] : [])));
  for (const c of chats.values()) console.log(`TELEGRAM_CHAT_ID=${c.id}   (${c.title ?? c.first_name})`);
  if (!chats.size) console.log('No messages yet. Open your bot in Telegram, send it "hi", then run this again.');
} else {
  if (!url || !key) throw new Error('Set the Supabase URL and publishable key');
  let result;
  try {
    result = usageMessage(await readUsage());
  } catch (err) {
    result = { alert: true, text: `🔴 Event Hub: the database is not answering (${err.message}). It may be paused or over a limit. Check supabase.com/dashboard` };
    process.exitCode = 1;
  }
  console.log(result.text);
  if (result.alert || process.argv.includes('--report')) {
    if (token && chat) await telegram('sendMessage', { chat_id: chat, text: result.text });
    else console.log('Telegram is not set up: add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID');
  }
}
