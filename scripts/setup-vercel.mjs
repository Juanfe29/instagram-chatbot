#!/usr/bin/env node

import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'fs';
import { createInterface } from 'readline';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// --- Helpers ---

function run(cmd, args = [], opts = {}) {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: 'inherit',
    cwd: ROOT,
    shell: true,
    ...opts,
  });
}

function runCapture(cmd, args = []) {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    cwd: ROOT,
    stdio: 'pipe',
    shell: true,
  }).trim();
}

function prompt(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function findAuthToken() {
  const candidates = [
    process.env.APPDATA &&
      join(process.env.APPDATA, 'com.vercel.cli', 'Data', 'auth.json'),
    process.env.APPDATA &&
      join(process.env.APPDATA, 'com.vercel.cli', 'auth.json'),
    process.env.LOCALAPPDATA &&
      join(process.env.LOCALAPPDATA, 'com.vercel.cli', 'Data', 'auth.json'),
    process.env.LOCALAPPDATA &&
      join(process.env.LOCALAPPDATA, 'com.vercel.cli', 'auth.json'),
    process.env.HOME &&
      join(process.env.HOME, '.local', 'share', 'com.vercel.cli', 'auth.json'),
    process.env.HOME &&
      join(process.env.HOME, '.config', 'com.vercel.cli', 'auth.json'),
  ].filter(Boolean);

  for (const p of candidates) {
    if (existsSync(p)) {
      const auth = JSON.parse(readFileSync(p, 'utf8'));
      return auth.token;
    }
  }
  return null;
}

async function vercelApi(method, path, token, body, teamId) {
  const sep = path.includes('?') ? '&' : '?';
  const url = `https://api.vercel.com${path}${teamId ? `${sep}teamId=${teamId}` : ''}`;
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

// --- Main ---

async function main() {
  console.log('');
  console.log('  LoveCookies Chatbot — Vercel Setup');
  console.log('  ====================================');
  console.log('');

  // ── Step 1: Vercel CLI ──────────────────────────────────
  try {
    const ver = runCapture('vercel', ['--version']);
    console.log(`  [OK] Vercel CLI ${ver}`);
  } catch {
    console.log('  Installing Vercel CLI...');
    run('npm', ['i', '-g', 'vercel']);
  }

  // ── Step 2: Login ───────────────────────────────────────
  console.log('');
  console.log('  Step 1: Vercel Authentication');
  console.log('  ----------------------------');
  console.log('  A browser window will open. Log in to your Vercel account.');
  console.log('');
  run('vercel', ['login']);

  const token = findAuthToken();
  if (!token) {
    console.error('  [ERROR] Could not find Vercel auth token after login.');
    console.error('  Please try again.');
    process.exit(1);
  }
  console.log('  [OK] Authenticated');

  // ── Step 3: Link Project ────────────────────────────────
  console.log('');
  console.log('  Step 2: Linking Project');
  console.log('  ----------------------');

  // Detect available scopes/teams
  try {
    runCapture('vercel', ['link', '--yes']);
  } catch (e) {
    const errorMsg = e.stdout || e.stderr || e.message || '';
    const scopeMatch = errorMsg.match(
      /"command":\s*"vercel link --yes --scope ([^"]+)"/
    );
    if (scopeMatch) {
      const scope = scopeMatch[1];
      console.log(`  Using team scope: ${scope}`);
      run('vercel', ['link', '--yes', '--scope', scope]);
    } else {
      throw e;
    }
  }

  const projectJson = JSON.parse(
    readFileSync(join(ROOT, '.vercel', 'project.json'), 'utf8')
  );
  const { projectId, orgId } = projectJson;
  console.log(`  [OK] Project linked (ID: ${projectId})`);

  // ── Step 4: Create Postgres Database ────────────────────
  console.log('');
  console.log('  Step 3: Creating Postgres Database');
  console.log('  ----------------------------------');

  let dbCreated = false;

  // Try multiple API endpoints for creating Postgres store
  const apiPaths = [
    '/v1/storage/stores',
    '/v1/stores',
    '/v6/stores',
  ];

  for (const apiPath of apiPaths) {
    if (dbCreated) break;
    const storeRes = await vercelApi(
      'POST',
      apiPath,
      token,
      { name: 'lovecookies-db', type: 'postgres', projectId },
      orgId
    );

    if (storeRes.ok) {
      const storeId = storeRes.data?.id || storeRes.data?.storeId;
      console.log(
        `  [OK] Database created (store: ${storeId || 'lovecookies-db'})`
      );
      dbCreated = true;

      // Try to connect store to project
      if (storeId) {
        await vercelApi(
          'POST',
          `/v1/storage/stores/${storeId}/connections`,
          token,
          { projectId, envVarsTarget: ['production', 'preview', 'development'] },
          orgId
        );
      }
    }
  }

  if (!dbCreated) {
    console.log('  [INFO] Automatic DB creation not available via API.');
    console.log('');
    console.log('  Please create the Postgres database manually:');
    console.log('  1. Go to Vercel Dashboard > Storage > Create > Postgres');
    console.log('  2. Name it "lovecookies-db"');
    console.log('  3. Link it to this project');
    console.log('');
    await prompt('  Press Enter when done...');
  }

  // ── Step 5: Environment Variables ───────────────────────
  console.log('');
  console.log('  Step 4: Environment Variables');
  console.log('  ----------------------------');

  const geminiKey = (await prompt('  GEMINI_API_KEY: ')).trim();
  const manychatKey = (await prompt('  MANYCHAT_API_KEY: ')).trim();
  const authPassword = (await prompt('  AUTH_PASSWORD: ')).trim();

  const envVars = [
    { key: 'GEMINI_API_KEY', value: geminiKey },
    { key: 'MANYCHAT_API_KEY', value: manychatKey },
    { key: 'AUTH_PASSWORD', value: authPassword },
  ];

  for (const { key, value } of envVars) {
    if (!value) {
      console.log(`  [SKIP] ${key} (empty)`);
      continue;
    }

    const res = await vercelApi(
      'POST',
      `/v10/projects/${projectId}/env`,
      token,
      {
        key,
        value,
        type: 'encrypted',
        target: ['production', 'preview', 'development'],
      },
      orgId
    );

    if (res.ok) {
      console.log(`  [OK] ${key} set`);
    } else if (res.status === 409) {
      // Already exists — update
      const listRes = await vercelApi(
        'GET',
        `/v10/projects/${projectId}/env`,
        token,
        null,
        orgId
      );
      if (listRes.ok) {
        const existing = listRes.data?.envs?.find((e) => e.key === key);
        if (existing) {
          const patchRes = await vercelApi(
            'PATCH',
            `/v10/projects/${projectId}/env/${existing.id}`,
            token,
            {
              value,
              type: 'encrypted',
              target: ['production', 'preview', 'development'],
            },
            orgId
          );
          console.log(
            patchRes.ok
              ? `  [OK] ${key} updated`
              : `  [WARN] ${key}: could not update`
          );
        }
      }
    } else {
      console.log(`  [WARN] ${key}: ${JSON.stringify(res.data)}`);
    }
  }

  // ── Step 6: Pull env + Run Schema ──────────────────────
  console.log('');
  console.log('  Step 5: Database Schema');
  console.log('  ----------------------');

  try {
    run('vercel', ['env', 'pull', '.env.local', '--yes'], { stdio: 'pipe' });
    console.log('  [OK] Environment pulled to .env.local');
  } catch {
    console.log('  [WARN] Could not pull env vars. Retrying in 3s...');
    await new Promise((r) => setTimeout(r, 3000));
    try {
      run('vercel', ['env', 'pull', '.env.local', '--yes'], { stdio: 'pipe' });
      console.log('  [OK] Environment pulled to .env.local (retry succeeded)');
    } catch {
      console.log('  [ERROR] Could not pull env vars.');
      console.log('  Run manually: vercel env pull .env.local');
    }
  }

  // Find POSTGRES_URL
  let postgresUrl;
  if (existsSync(join(ROOT, '.env.local'))) {
    const envContent = readFileSync(join(ROOT, '.env.local'), 'utf8');
    for (const varName of [
      'POSTGRES_URL',
      'POSTGRES_URL_NON_POOLING',
      'DATABASE_URL',
    ]) {
      const match = envContent.match(
        new RegExp(`^${varName}="?([^"\\n]+)"?`, 'm')
      );
      if (match) {
        postgresUrl = match[1];
        break;
      }
    }
  }

  if (postgresUrl) {
    console.log('  [OK] Database connection found');
    console.log('  Running schema.sql...');

    try {
      run('npm', ['install', '--no-save', 'pg'], { stdio: 'pipe' });

      const tempScript = join(ROOT, '_run-schema.cjs');
      writeFileSync(
        tempScript,
        `
const { Client } = require('pg');
const fs = require('fs');

async function runSchema() {
  const client = new Client({
    connectionString: process.env.PG_URL,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();

  const sql = fs.readFileSync(process.env.SCHEMA_PATH, 'utf8');
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    try {
      await client.query(stmt);
    } catch (e) {
      if (!e.message.includes('already exists')) {
        console.error('  [WARN] Statement failed:', e.message);
      }
    }
  }

  await client.end();
  console.log('  [OK] Schema applied successfully');
}

runSchema().catch(e => {
  console.error('  [ERROR] Schema failed:', e.message);
  process.exit(1);
});
`
      );

      run('node', ['_run-schema.cjs'], {
        env: {
          ...process.env,
          PG_URL: postgresUrl,
          SCHEMA_PATH: join(ROOT, 'lib', 'schema.sql'),
        },
      });

      try {
        unlinkSync(tempScript);
      } catch {}
    } catch (e) {
      console.log(`  [WARN] Schema execution failed: ${e.message}`);
      console.log(
        '  Run schema manually: Vercel Dashboard > Storage > Query tab > paste lib/schema.sql'
      );
    }
  } else {
    console.log('  [WARN] POSTGRES_URL not found in pulled env vars.');
    console.log(
      '  Make sure the Postgres DB is linked to the project, then run:'
    );
    console.log('    vercel env pull .env.local');
    console.log(
      '  And paste lib/schema.sql in Vercel Dashboard > Storage > Query tab'
    );
    console.log('');
    await prompt('  Press Enter to continue to deployment...');
  }

  // ── Step 7: Deploy ─────────────────────────────────────
  console.log('');
  console.log('  Step 6: Deploying to Production');
  console.log('  -------------------------------');
  run('vercel', ['deploy', '--prod']);

  // ── Done ───────────────────────────────────────────────
  console.log('');
  console.log('  ====================================');
  console.log('  Setup complete!');
  console.log('  ====================================');
  console.log('');
  console.log('  Your app is live on Vercel!');
  console.log('');
  console.log('  ManyChat webhook URL:');
  console.log(
    '  https://<your-project>.vercel.app/api/webhooks/manychat/inbound'
  );
  console.log('');
  console.log('  Check your exact URL in the Vercel dashboard.');
  console.log('');
}

main().catch((e) => {
  console.error('\n  [FATAL]', e.message);
  process.exit(1);
});
