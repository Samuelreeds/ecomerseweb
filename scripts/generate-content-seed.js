/**
 * Builds supabase/sql/site_content_seed.sql: one row per piece of storefront content the
 * admin portal can edit.
 *
 *   - UI text: every t('English', 'Khmer', '<key>') call under src/ (default = the inline text)
 *   - typed settings: src/content/settings-registry.js (images, links, switches, markdown…)
 *
 * The seed only writes key, section, label, type and defaults. It never touches
 * value_en / value_km, so re-running it keeps everything the admin has edited.
 *
 * Usage: npm run content:seed            (writes the SQL file)
 *        node scripts/generate-content-seed.js --check   (exit 1 on duplicate keys with different defaults)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const OUT = path.join(ROOT, "supabase", "sql", "site_content_seed.sql");

/** Section names shown in the admin portal, by key prefix (longest prefix wins). */
export const SECTION_NAMES = {
  layout: "Store layout",
  announcement: "Announcement bar",
  nav: "Navigation",
  footer: "Footer",
  home: "Homepage",
  shop: "Shop page",
  product: "Product page",
  product_card: "Product cards",
  cart: "Cart drawer",
  search: "Search",
  checkout: "Checkout",
  about: "About page",
  contact: "Contact page",
  wholesale: "Wholesale page",
  legal: "Legal pages",
  wishlist: "Wishlist",
  notifications: "Notifications",
  account: "Customer account",
  "account.orders": "Customer account – Orders",
  "account.profile": "Customer account – Profile",
  "account.addresses": "Customer account – Addresses",
  auth: "Sign in & register",
  not_found: "Page not found",
  common: "Shared text",
  store: "Store",
  social: "Social links",
};

export const sectionFor = (key) => {
  const parts = key.split(".");
  for (let i = parts.length - 1; i > 0; i--) {
    const prefix = parts.slice(0, i).join(".");
    if (SECTION_NAMES[prefix]) return SECTION_NAMES[prefix];
  }
  return parts[0];
};

// ---------------------------------------------------------------------------
// A small scanner for t(...) calls: splits top-level arguments, skipping strings,
// template literals and nested brackets.
// ---------------------------------------------------------------------------

const skipString = (src, i) => {
  const q = src[i];
  i++;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\") { i += 2; continue; }
    if (q === "`" && ch === "$" && src[i + 1] === "{") {
      i = skipBalanced(src, i + 1);
      continue;
    }
    if (ch === q) return i + 1;
    i++;
  }
  return i;
};

// src[i] is an opening bracket; returns the index after its matching close.
const skipBalanced = (src, i) => {
  let depth = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === "`") { i = skipString(src, i); continue; }
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
    i++;
  }
  return i;
};

/** @returns {{ start: number, end: number, args: { text: string, start: number, end: number }[] }[]} */
export function findTCalls(src) {
  const calls = [];
  const re = /(^|[^\w$.])t\(/g;
  let m;
  while ((m = re.exec(src))) {
    const open = m.index + m[0].length - 1; // index of "("
    const close = skipBalanced(src, open) - 1; // index of ")"
    const args = [];
    let depth = 0;
    let argStart = open + 1;
    for (let i = open + 1; i < close; ) {
      const ch = src[i];
      if (ch === '"' || ch === "'" || ch === "`") { i = skipString(src, i); continue; }
      if (ch === "(" || ch === "[" || ch === "{") depth++;
      else if (ch === ")" || ch === "]" || ch === "}") depth--;
      else if (ch === "," && depth === 0) {
        args.push({ text: src.slice(argStart, i), start: argStart, end: i });
        argStart = i + 1;
      }
      i++;
    }
    if (src.slice(argStart, close).trim()) args.push({ text: src.slice(argStart, close), start: argStart, end: close });
    calls.push({ start: m.index + m[1].length, end: close, args });
    re.lastIndex = open + 1;
  }
  return calls;
}

const LITERAL = /^\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\$]|\\.|\$(?!\{))*`)\s*$/;
const ANY_LITERAL = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\$]|\\.|\$(?!\{))*`/g;

const KEY_FORMAT = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;

export const isLiteral = (text) => LITERAL.test(text);
export const evalLiteral = (lit) => new Function(`return ${lit.trim()};`)();

/** The literal itself, or the last literal inside an expression like `settings?.x || "Default"`. */
const defaultFrom = (text) => {
  if (text == null) return null;
  if (isLiteral(text)) return evalLiteral(text);
  const all = text.match(ANY_LITERAL);
  return all ? evalLiteral(all[all.length - 1]) : null;
};

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "ui" ? [] : walk(p);
  return /\.(jsx?|tsx?)$/.test(d.name) ? [p] : [];
});

export function collectTextKeys() {
  const rows = new Map();
  const problems = [];
  for (const file of walk(SRC)) {
    const src = fs.readFileSync(file, "utf8");
    for (const call of findTCalls(src)) {
      if (call.args.length < 3 || !isLiteral(call.args[2].text)) continue;
      const key = evalLiteral(call.args[2].text);
      // Keys look like "home.hero.title"; anything else (e.g. examples in comments) is skipped.
      if (!KEY_FORMAT.test(key)) continue;
      const en = defaultFrom(call.args[0].text);
      const km = call.args[1].text.trim() === "undefined" ? null : defaultFrom(call.args[1].text);
      const where = `${path.relative(ROOT, file)}:${src.slice(0, call.start).split("\n").length}`;
      if (en == null) problems.push(`${where}: no default text found for "${key}"`);
      const prev = rows.get(key);
      if (prev && (prev.en !== en || prev.km !== km)) {
        problems.push(`${where}: "${key}" is also used in ${prev.where} with different text`);
        continue;
      }
      if (!prev) rows.set(key, { key, en, km, where });
    }
  }
  return { rows: [...rows.values()], problems };
}

const sql = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

async function main() {
  const { CONTENT_SETTINGS } = await import(pathToFileURL(path.join(SRC, "content", "settings-registry.js")).href);
  const { rows: textRows, problems } = collectTextKeys();

  for (const key of Object.keys(CONTENT_SETTINGS)) {
    if (textRows.some((r) => r.key === key)) problems.push(`"${key}" is both a t() key and a registry setting`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    if (process.argv.includes("--check")) process.exit(1);
  }

  const all = [
    ...textRows.map((r) => ({
      key: r.key,
      section: sectionFor(r.key),
      label: null,
      type: /\n/.test(r.en || "") || (r.en || "").length > 90 ? "textarea" : "text",
      translatable: true,
      en: r.en,
      km: r.km,
      help: null,
    })),
    ...Object.entries(CONTENT_SETTINGS).map(([key, d]) => ({
      key,
      section: d.section,
      label: d.label,
      type: d.type,
      translatable: !!d.translatable,
      en: d.en === undefined || d.en === "" ? null : d.en,
      km: d.km === undefined || d.km === "" ? null : d.km,
      help: d.help || null,
    })),
  ].sort((a, b) => a.section.localeCompare(b.section) || a.key.localeCompare(b.key));

  if (process.argv.includes("--check")) {
    console.log(`${all.length} content keys, no conflicts.`);
    return;
  }

  const values = all.map((r, i) =>
    `  (${[sql(r.key), sql(r.section), sql(r.label), sql(r.type), r.translatable, sql(r.en), sql(r.km), sql(r.help), i + 1].join(", ")})`
  );

  const out = `-- GENERATED by scripts/generate-content-seed.js — do not edit by hand.
-- Re-run \`npm run content:seed\` after adding text or settings, then run this file.
-- Safe to run repeatedly: it never overwrites value_en / value_km (the admin's edits).
-- ${all.length} keys.

insert into public.site_content (key, section, label, type, translatable, default_en, default_km, help, ordering)
values
${values.join(",\n")}
on conflict (key) do update set
  section = excluded.section,
  label = excluded.label,
  type = excluded.type,
  translatable = excluded.translatable,
  default_en = excluded.default_en,
  default_km = excluded.default_km,
  help = excluded.help,
  ordering = excluded.ordering;
`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, out);
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${all.length} keys).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
