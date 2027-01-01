#!/usr/bin/env node
/**
 * Runner de migraciones D1 con control en tabla schema_migrations.
 *
 * Uso:
 *   node scripts/migrate.mjs status --remote
 *   node scripts/migrate.mjs up --remote
 *   node scripts/migrate.mjs mark 0002 0003 0004 --remote
 *
 * --remote aplica en Cloudflare D1; --local usa la copia local de wrangler.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const remote = args.includes("--remote");
const local = args.includes("--local") || !remote;
const positional = args.filter((a) => !a.startsWith("--"));
const command = positional[0] || "status";

function loadDotEnv() {
  const envPath = join(root, ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    const value = m[2].trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}
loadDotEnv();
if (process.env.CF_ACCOUNT_ID && !process.env.CLOUDFLARE_ACCOUNT_ID) {
  process.env.CLOUDFLARE_ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
}
if (process.env.CF_API_TOKEN && !process.env.CLOUDFLARE_API_TOKEN) {
  process.env.CLOUDFLARE_API_TOKEN = process.env.CF_API_TOKEN;
}

const toml = readFileSync(join(root, "wrangler.toml"), "utf8");
const dbName = toml.match(/database_name\s*=\s*"([^"]+)"/)?.[1] || "barberking-db";
const migrationsDir = join(root, "d1", "migrations");
const files = readdirSync(migrationsDir)
  .filter((f) => /^\d{4}_.*\.sql$/i.test(f))
  .sort();

function quoteArg(value) {
  const s = String(value);
  if (/^[A-Za-z0-9_./:=@\\-]+$/.test(s)) return s;
  // cmd.exe no interpreta barras invertidas como escape: basta entrecomillar.
  return `"${s.replace(/"/g, '""')}"`;
}

function runWrangler(extraArgs) {
  const isWin = process.platform === "win32";
  const args = ["npx", "--yes", "wrangler", "d1", "execute", dbName, remote ? "--remote" : "--local", ...extraArgs];
  const res = spawnSync(
    isWin ? args.map(quoteArg).join(" ") : "npx",
    isWin ? { shell: true } : args.slice(1),
    { cwd: root, encoding: "utf8", env: process.env, maxBuffer: 20 * 1024 * 1024 }
  );
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout || "").trim().slice(-1500);
    throw new Error(`wrangler falló (código ${res.status}): ${detail}`);
  }
  return res.stdout || "";
}

function parseJsonOutput(out) {
  const start = out.indexOf("[");
  if (start === -1) return [];
  try {
    return JSON.parse(out.slice(start));
  } catch (_) {
    return [];
  }
}

function query(sql) {
  const out = runWrangler(["--json", "--command", sql]);
  const parsed = parseJsonOutput(out);
  return parsed[0]?.results || [];
}

function ensureTrackTable() {
  runWrangler([
    "--command",
    "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime('now')));"
  ]);
}

function appliedSet() {
  ensureTrackTable();
  return new Set(query("SELECT name FROM schema_migrations").map((r) => r.name));
}

function record(name) {
  const safe = String(name).replace(/'/g, "''");
  runWrangler([
    "--command",
    `INSERT INTO schema_migrations (name, applied_at) VALUES ('${safe}', datetime('now')) ON CONFLICT(name) DO NOTHING;`
  ]);
}

try {
  if (command === "status") {
    const applied = appliedSet();
    console.log(`Migraciones (${remote ? "remoto" : "local"} · ${dbName}):`);
    for (const f of files) console.log(`  ${applied.has(f) ? "[x]" : "[ ]"} ${f}`);
    const pending = files.filter((f) => !applied.has(f));
    console.log(`\n${pending.length} pendiente(s), ${applied.size} aplicada(s).`);
  } else if (command === "up") {
    const applied = appliedSet();
    const pending = files.filter((f) => !applied.has(f));
    if (!pending.length) {
      console.log("Todo al día: no hay migraciones pendientes.");
      process.exit(0);
    }
    for (const f of pending) {
      console.log(`Aplicando ${f}…`);
      runWrangler([`--file=${join(migrationsDir, f)}`]);
      record(f);
      console.log(`  ✓ ${f} aplicada y registrada.`);
    }
    console.log(`Listo: ${pending.length} migración(es) aplicada(s).`);
  } else if (command === "mark") {
    const prefixes = positional.slice(1);
    if (!prefixes.length) {
      console.error("Indica al menos un prefijo o nombre de migración. Ej: mark 0002 0003");
      process.exit(1);
    }
    ensureTrackTable();
    for (const prefix of prefixes) {
      const matches = files.filter((f) => f === prefix || f.startsWith(prefix));
      if (!matches.length) {
        console.error(`No existe migración que coincida con "${prefix}".`);
        process.exit(1);
      }
      for (const f of matches) {
        record(f);
        console.log(`  ✓ marcada como aplicada: ${f}`);
      }
    }
  } else {
    console.error(`Comando desconocido: ${command}. Usa: status | up | mark`);
    process.exit(1);
  }
} catch (err) {
  console.error(err.message || String(err));
  process.exit(1);
}
