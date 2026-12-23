// Storefront content editor — copy this file into the ADMIN PORTAL project
// (e.g. src/pages/ContentEditor.jsx) and add it as a route. See docs/ADMIN_CONTENT.md.
//
// Needs only React, Tailwind and the admin portal's Supabase client.
// Change the import below if the client lives somewhere else in the admin project.
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

const IMAGE_BUCKET = "site-assets"; // same bucket the portal already uses for promo/about images
const TEXT_TYPES = ["text", "textarea", "markdown", "list", "url"];

const isSet = (v) => v !== null && v !== undefined;
const placeholdersIn = (s) => (String(s || "").match(/\{\w+\}/g) || []);

export default function ContentEditor() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({}); // key -> { en, km } (unsaved edits)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [section, setSection] = useState("");
  const [busy, setBusy] = useState({}); // key -> true while saving / uploading
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("site_content")
      .select("*")
      .order("section")
      .order("ordering");
    if (error) setError(error.message);
    else {
      setRows(data || []);
      if (!section && data?.length) setSection(data[0].section);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(""), 3000); };

  const sections = useMemo(() => {
    const counts = {};
    rows.forEach((r) => { counts[r.section] = (counts[r.section] || 0) + 1; });
    return Object.entries(counts);
  }, [rows]);

  const q = search.trim().toLowerCase();
  const visible = rows.filter((r) =>
    q
      ? [r.key, r.label, r.default_en, r.default_km, r.value_en, r.value_km].some((v) => String(v || "").toLowerCase().includes(q))
      : r.section === section
  );

  // Current value shown in the input: unsaved draft → saved value → "" (default shows as placeholder)
  const current = (r, lang) => {
    const d = drafts[r.key];
    if (d && d[lang] !== undefined) return d[lang];
    return r[`value_${lang}`] ?? "";
  };
  const isDirty = (r) => {
    const d = drafts[r.key];
    if (!d) return false;
    return ["en", "km"].some((l) => d[l] !== undefined && (d[l] || null) !== (r[`value_${l}`] ?? null));
  };
  const dirtyRows = rows.filter(isDirty);

  const setDraft = (key, lang, value) =>
    setDrafts((p) => ({ ...p, [key]: { ...p[key], [lang]: value } }));

  const discard = (key) => setDrafts((p) => { const n = { ...p }; delete n[key]; return n; });

  // Writes value_en / value_km. `values` uses null for "use default" and "" for "show nothing".
  const write = async (key, values) => {
    setBusy((b) => ({ ...b, [key]: true }));
    const { data, error } = await supabase.from("site_content").update(values).eq("key", key).select();
    setBusy((b) => ({ ...b, [key]: false }));
    if (error) { flash(`Error: ${error.message}`); return false; }
    if (!data?.length) { flash("Not saved: your account has no permission to edit settings."); return false; }
    setRows((rs) => rs.map((r) => (r.key === key ? data[0] : r)));
    discard(key);
    return true;
  };

  // Empty input = use the default (null). Use "Show nothing" for a deliberately blank value.
  const save = (r) => {
    const v = (lang) => { const s = current(r, lang); return s === "" ? null : s; };
    return write(r.key, { value_en: v("en"), value_km: r.translatable ? v("km") : null });
  };

  const saveAll = async () => {
    let ok = 0;
    for (const r of dirtyRows) if (await save(r)) ok++;
    flash(`Saved ${ok} of ${dirtyRows.length} changes.`);
  };

  const upload = async (r, file) => {
    if (!file) return;
    setBusy((b) => ({ ...b, [r.key]: true }));
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${r.key.replace(/[^a-z0-9]+/gi, "_")}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { upsert: false });
    setBusy((b) => ({ ...b, [r.key]: false }));
    if (error) { flash(`Upload failed: ${error.message}`); return; }
    const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
    setDraft(r.key, "en", data.publicUrl);
  };

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading content…</div>;
  if (error) return <div className="p-8 text-sm text-red-600">Could not load site_content: {error}</div>;

  return (
    <div className="flex flex-col h-full min-h-screen bg-slate-50">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b px-6 py-4 flex flex-wrap items-center gap-4">
        <div className="mr-auto">
          <h1 className="text-xl font-semibold">Storefront content</h1>
          <p className="text-xs text-slate-500">Changes appear on the store within about 5 minutes.</p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search all text…"
          className="border rounded-md px-3 py-2 text-sm w-64"
        />
        <button
          onClick={saveAll}
          disabled={!dirtyRows.length}
          className="bg-slate-900 text-white text-sm px-4 py-2 rounded-md disabled:opacity-40"
        >
          Save all{dirtyRows.length ? ` (${dirtyRows.length})` : ""}
        </button>
      </div>
      {notice && <div className="mx-6 mt-4 rounded-md bg-slate-900 text-white text-sm px-4 py-2">{notice}</div>}

      <div className="flex flex-1 min-h-0">
        {/* Sections */}
        {!q && (
          <nav className="w-60 shrink-0 border-r bg-white overflow-y-auto py-2">
            {sections.map(([name, count]) => (
              <button
                key={name}
                onClick={() => setSection(name)}
                className={`w-full text-left px-5 py-2 text-sm flex justify-between ${name === section ? "bg-slate-100 font-medium" : "text-slate-600 hover:bg-slate-50"}`}
              >
                <span>{name}</span>
                <span className="text-xs text-slate-400">{count}</span>
              </button>
            ))}
          </nav>
        )}

        {/* Fields */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {q && <p className="text-xs text-slate-500">{visible.length} results for “{search}”</p>}
          {visible.map((r) => (
            <Field
              key={r.key}
              row={r}
              showSection={!!q}
              en={current(r, "en")}
              km={current(r, "km")}
              dirty={isDirty(r)}
              busy={!!busy[r.key]}
              onChange={(lang, v) => setDraft(r.key, lang, v)}
              onSave={() => save(r)}
              onDiscard={() => discard(r.key)}
              onReset={() => write(r.key, { value_en: null, value_km: null })}
              onBlank={() => write(r.key, { value_en: "", value_km: r.translatable ? "" : null })}
              onUpload={(file) => upload(r, file)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ row: r, showSection, en, km, dirty, busy, onChange, onSave, onDiscard, onReset, onBlank, onUpload }) {
  const title = r.label || r.default_en || r.key;
  const overridden = isSet(r.value_en) || isSet(r.value_km);
  const multiline = ["textarea", "markdown", "list"].includes(r.type);

  // Warn when an edit drops a {placeholder} the storefront fills in.
  const missing = (value, def) =>
    value ? placeholdersIn(def).filter((p) => !value.includes(p)) : [];
  const warnings = [...missing(en, r.default_en), ...(r.translatable ? missing(km, r.default_km) : [])];

  const input = (lang, value, placeholder) => {
    const cls = "w-full border rounded-md px-3 py-2 text-sm bg-white";
    if (r.type === "boolean") {
      const on = (value === "" ? r.default_en : value) === "true";
      return (
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={on} onChange={(e) => onChange(lang, e.target.checked ? "true" : "false")} />
          {on ? "On" : "Off"}
        </label>
      );
    }
    if (multiline) {
      return (
        <textarea
          rows={r.type === "markdown" ? 12 : r.type === "list" ? 6 : 3}
          className={`${cls} ${r.type === "markdown" ? "font-mono text-xs" : ""}`}
          value={value}
          placeholder={placeholder || ""}
          onChange={(e) => onChange(lang, e.target.value)}
        />
      );
    }
    return (
      <input
        type={r.type === "number" ? "number" : "text"}
        className={cls}
        value={value}
        placeholder={placeholder || ""}
        onChange={(e) => onChange(lang, e.target.value)}
      />
    );
  };

  const imageUrl = r.type === "image" ? (en || r.default_en) : null;

  return (
    <div className={`bg-white border rounded-lg p-4 ${dirty ? "border-amber-400" : ""}`}>
      <div className="flex flex-wrap items-start gap-2 mb-3">
        <div className="mr-auto min-w-0">
          <p className="text-sm font-medium truncate">{title}</p>
          <p className="text-[11px] text-slate-400 font-mono">
            {showSection ? `${r.section} · ` : ""}{r.key}
          </p>
        </div>
        {overridden && !dirty && <span className="text-[10px] uppercase tracking-wide bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">Edited</span>}
        {dirty && <span className="text-[10px] uppercase tracking-wide bg-amber-50 text-amber-700 px-2 py-0.5 rounded">Unsaved</span>}
      </div>

      {r.type === "image" && imageUrl && (
        <img src={imageUrl} alt="" className="h-28 mb-3 rounded border object-contain bg-slate-50" />
      )}

      <div className={`grid gap-3 ${r.translatable && r.type !== "boolean" ? "md:grid-cols-2" : ""}`}>
        <div>
          {r.translatable && r.type !== "boolean" && <p className="text-[11px] text-slate-500 mb-1">English</p>}
          {input("en", en, r.default_en)}
        </div>
        {r.translatable && r.type !== "boolean" && (
          <div>
            <p className="text-[11px] text-slate-500 mb-1">ខ្មែរ (Khmer)</p>
            {input("km", km, r.default_km || r.default_en)}
          </div>
        )}
      </div>

      {r.type === "image" && (
        <label className="inline-block mt-2 text-xs text-slate-600 border rounded-md px-3 py-1.5 cursor-pointer hover:bg-slate-50">
          Upload image…
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
        </label>
      )}

      {r.help && <p className="text-xs text-slate-500 mt-2">{r.help}</p>}
      {warnings.length > 0 && (
        <p className="text-xs text-amber-700 mt-2">Keep {warnings.join(", ")} in the text: the store fills it in automatically.</p>
      )}

      <div className="flex flex-wrap gap-2 mt-3">
        <button onClick={onSave} disabled={!dirty || busy} className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-md disabled:opacity-30">
          {busy ? "Saving…" : "Save"}
        </button>
        {dirty && <button onClick={onDiscard} className="text-xs border px-3 py-1.5 rounded-md">Discard</button>}
        {overridden && (
          <button onClick={onReset} disabled={busy} className="text-xs border px-3 py-1.5 rounded-md">Reset to default</button>
        )}
        {TEXT_TYPES.includes(r.type) && (
          <button onClick={onBlank} disabled={busy} className="text-xs border px-3 py-1.5 rounded-md text-slate-500" title="Save an empty value: optional text such as trust lines is hidden">
            Show nothing
          </button>
        )}
      </div>
    </div>
  );
}
