import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";

const empty = { label: "", line1: "", city: "", state: "", postal_code: "", country: "", phone: "" };

export default function AccountAddresses() {
  const { user, reloadUser } = /** @type {any} */ (useOutletContext());
  const { t } = /** @type {any} */ (useLocalization());
  const defaultLabel = t("Address", "អាសយដ្ឋាន", "account.addresses.default_label");
  // Base44 kept arbitrary data inside user.data; Supabase keeps it directly on the profile row
  const addresses = Array.isArray(user?.addresses) ? user.addresses : [];
  
  const [editing, setEditing] = useState(/** @type {number | "new" | null} */ (null));
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const openNew = () => { setForm(empty); setEditing("new"); };
  const openEdit = (/** @type {number} */ i) => { setForm({ ...empty, ...addresses[i] }); setEditing(i); };
  const close = () => { setEditing(null); setForm(empty); };

  const persist = async (/** @type {any[]} */ next) => {
    if (!user?.id) return;
    setSaving(true);
    
    try {
      await supabase.from('profiles').update({ addresses: next }).eq('id', user.id);
      await reloadUser();
    } catch (err) {
      console.error("Failed to save addresses:", err);
    }
    
    setSaving(false);
    close();
  };

  const save = (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    const clean = { ...form, label: form.label.trim() || defaultLabel };
    if (editing === "new") persist([...addresses, clean]);
    else persist(addresses.map((a, i) => (i === editing ? clean : a)));
  };

  const remove = (/** @type {number} */ i) => {
    if (!window.confirm(t("Delete this address?", "លុបអាសយដ្ឋាននេះ?", "account.addresses.confirm_delete"))) return;
    persist(addresses.filter((_, idx) => idx !== i));
  };

  const field = (/** @type {string} */ label, /** @type {string} */ key) => (
    <label className="block">
      <span className="label-mono text-muted-foreground text-[9px]">{label}</span>
      <input 
        value={/** @type {any} */ (form)[key]} 
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} 
        className="mt-1.5 w-full border hairline px-3 py-2.5 text-sm focus:outline-none focus:border-foreground" 
      />
    </label>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl tracking-[-0.04em]">{t("Saved Addresses", "អាសយដ្ឋានដែលបានរក្សាទុក", "account.addresses.title")}</h2>
        {editing === null && (
          <button onClick={openNew} className="flex items-center gap-2 border hairline px-4 py-2.5 label-mono hover:bg-muted"><Plus size={14} /> {t("Add", "បន្ថែម", "account.addresses.add")}</button>
        )}
      </div>

      {addresses.length === 0 && editing === null ? (
        <div className="border hairline p-10 text-center">
          <p className="text-sm text-muted-foreground">{t("No saved addresses yet.", "មិនទាន់មានអាសយដ្ឋានដែលបានរក្សាទុកនៅឡើយទេ។", "account.addresses.empty")}</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {addresses.map((/** @type {any} */ a, /** @type {number} */ i) => (
            <div key={i} className="border hairline p-5">
              <div className="flex items-start justify-between mb-3">
                <span className="label-mono text-[10px] border hairline px-2 py-1">{a.label || defaultLabel}</span>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(i)} className="p-1.5 hover:bg-muted" aria-label={t("Edit", "កែសម្រួល", "account.addresses.edit")}><Pencil size={13} /></button>
                  <button onClick={() => remove(i)} className="p-1.5 hover:bg-muted text-destructive" aria-label={t("Delete", "លុប", "account.addresses.delete")}><Trash2 size={13} /></button>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {a.line1}<br />
                {a.city}{a.state && `, ${a.state}`} {a.postal_code}<br />
                {a.country}{a.phone && <><br />{a.phone}</>}
              </p>
            </div>
          ))}
        </div>
      )}

      {editing !== null && (
        <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-background border hairline my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b hairline">
              <h3 className="font-display text-lg tracking-[-0.04em]">{editing === "new" ? t("New Address", "អាសយដ្ឋានថ្មី", "account.addresses.new") : t("Edit Address", "កែសម្រួលអាសយដ្ឋាន", "account.addresses.edit_title")}</h3>
              <button onClick={close} className="p-1 hover:bg-muted" aria-label={t("Close", "បិទ", "account.addresses.close")}><X size={18} /></button>
            </div>
            <form onSubmit={save} className="px-6 py-6 space-y-4">
              {field(t("Label", "ស្លាក", "account.addresses.label"), "label")}
              {field(t("Address Line 1", "អាសយដ្ឋាន", "account.addresses.line1"), "line1")}
              <div className="grid grid-cols-2 gap-4">
                {field(t("City", "ក្រុង", "account.addresses.city"), "city")}
                {field(t("State / Region", "ខេត្ត / តំបន់", "account.addresses.state"), "state")}
              </div>
              <div className="grid grid-cols-2 gap-4">
                {field(t("Postal Code", "លេខកូដប្រៃសណីយ៍", "account.addresses.postal_code"), "postal_code")}
                {field(t("Country", "ប្រទេស", "account.addresses.country"), "country")}
              </div>
              {field(t("Phone", "ទូរស័ព្ទ", "account.addresses.phone"), "phone")}
              <div className="flex gap-3 pt-2 border-t hairline">
                <button type="submit" disabled={saving} className="flex-1 bg-foreground text-background py-3 label-mono hover:opacity-85 disabled:opacity-40 flex items-center justify-center gap-2">
                  {saving ? t("Saving…", "កំពុងរក្សាទុក…", "account.addresses.saving") : <><Check size={14} /> {t("Save Address", "រក្សាទុកអាសយដ្ឋាន", "account.addresses.save")}</>}
                </button>
                <button type="button" onClick={close} className="px-6 border hairline py-3 label-mono hover:bg-muted">{t("Cancel", "បោះបង់", "account.addresses.cancel")}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}