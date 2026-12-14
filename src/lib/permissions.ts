// ===== HAK AKSES — sisi aplikasi =====
// Katalog & aturan ada di convex/lib/permissions.ts (dipakai juga oleh backend).
// File ini: menyusun daftar izin untuk layar Kelola Akun, hook `usePerms`, dan
// pencocok rute → menu (dipakai penjaga rute di _layout).
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MENUS, MENU_SECTIONS } from "./menuCatalog";
import {
  DENIABLE_MENU_KEYS, LOCKED_MENU_KEYS, FUNCTIONS, FN_GROUPS, roleAllowsFn,
} from "../../convex/lib/permissions";

export { FUNCTIONS, FN_GROUPS, DENIABLE_MENU_KEYS };

export type PermItem = {
  permKey: string;        // "menu:<key>" / "fn:<key>"
  label: string;
  desc: string;
  group: string;
  /** Peran akun ini memang berhak atas item ini (sebelum pembatasan)? */
  roleAllows: boolean;
  /** Tidak bisa diatur (terkunci) — alasan ada di `lockedNote`. */
  locked: boolean;
  lockedNote?: string;
};

export type PermGroup = { title: string; items: PermItem[] };

const ROLE_NAME: Record<string, string> = {
  owner: "Owner", supervisor: "Supervisor", field: "Sales Lapangan", telemarketing: "Telemarketing",
  ppic: "PPIC", hr: "HR", akunting: "Akunting",
};

/** Daftar izin MENU untuk peran tertentu, dikelompokkan per bagian menu. */
export function buildMenuGroups(role: string): PermGroup[] {
  const roleName = ROLE_NAME[role] ?? role;
  const items: PermItem[] = MENUS.map((m) => {
    const roleAllows = m.roles.includes(role as any);
    const lockedBySystem = LOCKED_SET.has(m.key);
    const deniable = DENIABLE_SET.has(m.key);
    let lockedNote: string | undefined;
    if (lockedBySystem) lockedNote = m.key === "kelola-akun" ? "Khusus supervisor" : "Selalu tersedia";
    else if (!roleAllows) lockedNote = `Tidak tersedia untuk ${roleName}`;
    else if (!deniable) lockedNote = "Tidak bisa dicabut";
    return {
      permKey: "menu:" + m.key,
      label: m.label,
      desc: m.desc,
      group: m.section,
      roleAllows,
      locked: lockedBySystem || !roleAllows || !deniable,
      lockedNote,
    };
  });
  return MENU_SECTIONS.map((title) => ({ title, items: items.filter((i) => i.group === title) }))
    .filter((g) => g.items.length > 0);
}

/** Daftar izin FUNGSI untuk peran tertentu, dikelompokkan. */
export function buildFnGroups(role: string): PermGroup[] {
  const roleName = ROLE_NAME[role] ?? role;
  const items: PermItem[] = FUNCTIONS.map((f) => {
    const roleAllows = roleAllowsFn(role, f.key);
    return {
      permKey: "fn:" + f.key,
      label: f.label,
      desc: f.desc,
      group: f.group,
      roleAllows,
      locked: !roleAllows || f.key === "akun-kelola",
      lockedNote: f.key === "akun-kelola" ? "Khusus supervisor" : !roleAllows ? `Tidak tersedia untuk ${roleName}` : undefined,
    };
  });
  return (FN_GROUPS as readonly string[]).map((title) => ({ title, items: items.filter((i) => i.group === title) }))
    .filter((g) => g.items.length > 0);
}

const DENIABLE_SET = new Set(DENIABLE_MENU_KEYS);
const LOCKED_SET = new Set(LOCKED_MENU_KEYS);

/** Item yang BENAR-BENAR bisa dicabut/diizinkan (tidak terkunci). */
export function toggleable(groups: PermGroup[]): PermItem[] {
  return groups.flatMap((g) => g.items).filter((i) => !i.locked);
}

// ---------- pencocok rute → menu ----------
const ROUTE_MENUS = MENUS
  .filter((m) => DENIABLE_SET.has(m.key))
  .map((m) => ({ key: m.key, href: m.href.split("?")[0] }))
  .sort((a, b) => b.href.length - a.href.length);

/** Key menu yang memiliki rute ini (mis. "/jadwal/susun" → "jadwal"), atau null. */
export function menuKeyForPath(pathname?: string | null): string | null {
  if (!pathname) return null;
  const p = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  for (const m of ROUTE_MENUS) {
    if (p === m.href || p.startsWith(m.href + "/")) return m.key;
  }
  return null;
}

export function isHrefDenied(href: string, denied?: string[] | null): boolean {
  if (!denied || denied.length === 0) return false;
  const k = menuKeyForPath(href);
  return !!k && denied.includes("menu:" + k);
}

/** Label menu (untuk pesan "menu dinonaktifkan"). */
export function menuLabel(key: string | null): string {
  return MENUS.find((m) => m.key === key)?.label ?? "Menu ini";
}

// ---------- hook ----------
/** Izin akun yang sedang login. `ready` false selama data akun belum dimuat. */
export function usePerms() {
  const viewer = useQuery(api.users.viewer) as any;
  const denied: string[] = Array.isArray(viewer?.permDenied) ? viewer.permDenied : [];
  const isSupervisor = viewer?.role === "supervisor";
  return {
    ready: viewer !== undefined,
    viewer,
    denied,
    canMenu: (key: string) => isSupervisor || !denied.includes("menu:" + key),
    canFn: (key: string) => isSupervisor || !denied.includes("fn:" + key),
  };
}

// ---------- draf pengeditan di layar Kelola Akun ----------
const joinKeys = (a: string[]) => [...a].sort().join("|");

/**
 * Draf hak akses untuk satu akun.
 * - `role`  : peran yang sedang dipilih di layar (bisa belum disimpan) → menentukan izin yang tersedia
 * - `saved` : izin dicabut yang tersimpan di server
 * Saklar ON = diizinkan, OFF = dicabut. Hanya yang tidak terkunci yang ikut tersimpan.
 */
export function usePermDraft(role: string, saved: string[]) {
  const [denied, setDenied] = useState<string[]>(saved);
  const [baseline, setBaseline] = useState<string[]>(saved);
  const touched = useRef(false);
  const savedKey = joinKeys(saved);

  // Data akun datang belakangan / berubah dari server → ikuti, kecuali sedang diedit
  useEffect(() => {
    if (touched.current) return;
    setDenied(saved);
    setBaseline(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const menuGroups = useMemo(() => buildMenuGroups(role), [role]);
  const fnGroups = useMemo(() => buildFnGroups(role), [role]);
  const editable = useMemo(
    () => new Set(toggleable([...menuGroups, ...fnGroups]).map((i) => i.permKey)),
    [menuGroups, fnGroups],
  );
  const deniedSet = useMemo(() => new Set(denied), [denied]);

  /** Saklar menyala? (peran berhak DAN tidak dicabut) */
  const isOn = (item: PermItem) => item.roleAllows && !deniedSet.has(item.permKey);

  const setMany = (items: PermItem[], allow: boolean) => {
    touched.current = true;
    setDenied((prev) => {
      const next = new Set(prev);
      for (const it of items) {
        if (it.locked) continue;
        if (allow) next.delete(it.permKey); else next.add(it.permKey);
      }
      return Array.from(next);
    });
  };
  const toggle = (item: PermItem) => setMany([item], !isOn(item));

  const count = (groups: PermGroup[]) => {
    let on = 0, total = 0;
    for (const g of groups) for (const i of g.items) {
      if (!i.roleAllows) continue;
      total++;
      if (!deniedSet.has(i.permKey)) on++;
    }
    return { on, total };
  };

  const payload = useMemo(() => denied.filter((k) => editable.has(k)).sort(), [denied, editable]);
  const baseFiltered = useMemo(() => baseline.filter((k) => editable.has(k)), [baseline, editable]);
  const dirty = joinKeys(payload) !== joinKeys(baseFiltered);

  return {
    menuGroups, fnGroups, isOn, toggle, setMany,
    menuCount: count(menuGroups), fnCount: count(fnGroups),
    payload, dirty,
    /** Panggil setelah berhasil disimpan ke server. */
    markSaved: () => { touched.current = false; setBaseline(payload); setDenied(payload); },
    /** Buang semua perubahan yang belum disimpan. */
    reset: () => { touched.current = false; setDenied(baseline); },
  };
}

export type PermDraft = ReturnType<typeof usePermDraft>;
