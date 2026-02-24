#!/usr/bin/env node
// setup-admin.mjs — הגדרת פרטי כניסה למערכת הניהול
// הרץ עם: node setup-admin.mjs

import { createInterface } from 'readline';
import { createHash, randomBytes } from 'crypto';
import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const AUTH_FILE = join(__dirname, 'auth.json');

function hashPassword(password, salt) {
  return createHash('sha256').update(salt + password).digest('hex');
}

function prompt(rl, question) {
  return new Promise(resolve => rl.question(question, resolve));
}

function promptSecret(question) {
  return new Promise(resolve => {
    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = !!stdin.isRaw;
    let input = '';

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    function onData(char) {
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(wasRaw);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(input);
      } else if (char === '\u0003') {
        process.stdout.write('\n');
        process.exit(0);
      } else if (char === '\u007f' || char === '\b') {
        if (input.length > 0) {
          input = input.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else {
        input += char;
        process.stdout.write('*');
      }
    }

    stdin.on('data', onData);
  });
}

async function main() {
  console.log('');
  console.log('=== ניהול אתר — הגדרת כניסה ===');
  console.log('');

  try {
    const existing = JSON.parse(await readFile(AUTH_FILE, 'utf-8'));
    console.log(`משתמש נוכחי: ${existing.username}`);
    console.log('');
  } catch {
    console.log('(auth.json לא נמצא — ייוצר חדש)');
    console.log('');
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const username = (await prompt(rl, 'שם משתמש (Enter לברירת מחדל: admin): ')).trim() || 'admin';
  rl.close();

  let password = '';
  for (;;) {
    password = await promptSecret('סיסמה חדשה: ');
    if (password.length < 4) {
      console.log('⚠️  הסיסמה קצרה מדי — נדרשים לפחות 4 תווים.');
      continue;
    }
    const confirmed = await promptSecret('אימות סיסמה:  ');
    if (password !== confirmed) {
      console.log('⚠️  הסיסמאות אינן תואמות. נסו שנית.');
      continue;
    }
    break;
  }

  const salt = randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  await writeFile(AUTH_FILE, JSON.stringify({ username, salt, hash }, null, 2), 'utf-8');

  console.log('');
  console.log(`✅  פרטי הכניסה נשמרו בהצלחה.`);
  console.log(`    משתמש: ${username}`);
  console.log('');
  console.log('הפעל מחדש את השרת (node serve.mjs) לתוקף מיידי.');
  console.log('');
}

main().catch(err => {
  console.error('שגיאה:', err.message);
  process.exit(1);
});
