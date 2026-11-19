#!/usr/bin/env node
// Sets login passwords from a CSV file. Stores only bcrypt hashes in the database.
//
// Usage (from the project root):
//   node --env-file=.env scripts/set-passwords.mjs credentials.csv
//       Reads username,password[,account] rows and sets each account's password.
//
//   node --env-file=.env scripts/set-passwords.mjs --generate credentials-new.csv
//       Creates a new random password for EVERY active account, writes them to
//       credentials-new.csv (gitignored) and sets them. Use this to replace the
//       pilot pincode passwords before rollout.
//
// Every account that gets a new password is logged out of all devices.
// Passwords are never printed. Delete the CSV (or store it offline) when done.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";

const WORDS = [
  "lotus", "river", "mango", "temple", "garden", "lamp", "peace", "light", "flower", "tiger",
  "moon", "star", "rain", "cloud", "hill", "lake", "bell", "rose", "jasmine", "neem",
  "banyan", "coconut", "parrot", "peacock", "elephant", "sunrise", "ocean", "valley", "silver", "golden",
  "harvest", "candle", "conch", "kolam", "veena", "flute", "drum", "honey", "ginger", "pepper",
];

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = [];
    let cur = "", quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { cells.push(cur); cur = ""; }
      else cur += ch;
    }
    cells.push(cur);
    rows.push(cells.map((c) => c.trim()));
  }
  const [header, ...data] = rows;
  const ui = header.indexOf("username"), pi = header.indexOf("password");
  if (ui < 0 || pi < 0) throw new Error("CSV needs 'username' and 'password' columns.");
  return data.map((r) => ({ username: r[ui], password: r[pi] }));
}

const csvCell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function makePassword(role) {
  const pick = () => WORDS[randomInt(WORDS.length)];
  const digits = String(randomInt(10000)).padStart(4, "0");
  return role === "convenor" ? `${pick()}-${digits}-${pick()}` : `${pick()}-${pick()}-${pick()}-${digits}`;
}

async function main() {
  const args = process.argv.slice(2);
  const generate = args[0] === "--generate";
  const file = generate ? args[1] : args[0];
  if (!file) {
    console.error("Usage: node --env-file=.env scripts/set-passwords.mjs [--generate] <file.csv>");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Run with: node --env-file=.env ...");
    process.exit(1);
  }

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    let entries;
    if (generate) {
      if (existsSync(file)) {
        console.error(`${file} already exists. Choose a new file name so old passwords are not overwritten.`);
        process.exit(1);
      }
      const { rows } = await client.query(
        `SELECT u.username, u.role, COALESCE(s.name, u.name) AS account
           FROM users u LEFT JOIN samithis s ON s.id = u.samithi_id
          WHERE u.is_active = TRUE
          ORDER BY (u.role <> 'convenor'), account`
      );
      entries = rows.map((r) => ({ username: r.username, password: makePassword(r.role), account: r.account }));
      writeFileSync(
        file,
        "username,password,account\n" + entries.map((e) => [e.username, e.password, e.account].map(csvCell).join(",")).join("\n") + "\n"
      );
      console.log(`Wrote ${entries.length} new passwords to ${file}`);
    } else {
      entries = parseCsv(readFileSync(file, "utf8"));
    }

    const empty = entries.filter((e) => !e.password);
    if (empty.length) throw new Error(`Empty password for: ${empty.map((e) => e.username).join(", ")}`);

    await client.query("BEGIN");
    const missing = [];
    let updated = 0;
    for (const e of entries) {
      const hash = await bcrypt.hash(e.password, 10);
      const res = await client.query(
        `UPDATE users SET password_hash = $1, token_version = token_version + 1
          WHERE username = $2 AND is_active = TRUE`,
        [hash, e.username]
      );
      if (res.rowCount === 0) missing.push(e.username);
      else updated++;
    }
    if (missing.length) {
      await client.query("ROLLBACK");
      console.error(`No active account for: ${missing.join(", ")}. Nothing was changed.`);
      process.exit(1);
    }
    await client.query("COMMIT");
    console.log(`Set passwords for ${updated} accounts. Old logins on those accounts are signed out.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Failed:", err.message);
  process.exit(1);
});
