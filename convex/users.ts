import { ALL_PERM_KEYS } from "./lib/permissions";
import { query, mutation, action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId, createAccount, modifyAccountCredentials } from "@convex-dev/auth/server";
import { api, internal } from "./_generated/api";
import { logAudit } from "./lib/audit";
import { isOwnerLike, isNoAreaRole } from "./lib/roles";

const ROLE_V = v.union(
  v.literal("owner"),
  v.literal("supervisor"),
  v.literal("field"),
  v.literal("telemarketing"),
  v.literal("hr"),
  v.literal("akunting"),
);

// ===== ATURAN OPERASIONAL: 1 AREA = 1 SALES LAPANGAN =====
// Kalau satu area dipegang dua sales, jadwal dari sheet jatuh ke orang yang
// salah / menumpuk di satu orang. Jadi penugasan area dicegah di sini, bukan
// cuma diingatkan.
async function assertAreaNotTaken(ctx: any, area: string, exceptUserId?: any) {
  const all = await ctx.db.query("users").collect();
  const other = (all as any[]).find(
    (u) => u.role === "field" && u.area === area && String(u._id) !== String(exceptUserId ?? "")
  );
  if (other) {
    throw new Error(
      `Area ${area} sudah dipegang ${other.name ?? "sales lain"}. ` +
      `Aturannya 1 area = 1 sales lapangan — pilih area lain atau ubah sales lama dulu.`
    );
  }
}

// Dipakai action createUserByAdmin (action tidak boleh baca DB langsung)
export const salesInArea = query({
  args: { area: v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG")) },
  handler: async (ctx, { area }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const me: any = await ctx.db.get(userId);
    if (me?.role !== "supervisor") return [];

    const all = await ctx.db.query("users").collect();
    return (all as any[])
      .filter((u) => u.role === "field" && u.area === area)
      .map((u) => ({ _id: u._id, name: u.name ?? "" }));
  },
});

const SEED_USERS = [
  { username: "bagus",   name: "Bagus",  role: "supervisor",    area: undefined },
  { username: "surya",   name: "Surya",  role: "field",         area: "SOLO" },
  { username: "adelia",  name: "Adelia", role: "telemarketing", area: "SOLO" },
  { username: "wahyu",   name: "Wahyu",  role: "field",         area: "DIY" },
  { username: "april",   name: "April",  role: "telemarketing", area: "DIY" },
  { username: "krisna",  name: "Krisna", role: "field",         area: "SEMARANG" },
  { username: "fitri",   name: "Fitri",  role: "telemarketing", area: "SEMARANG" },
];

export const seedUsers = action({
  handler: async (ctx) => {
    const first = await ctx.runQuery(api.users.firstUser);
    if (first) throw new Error("Seed sudah pernah dijalankan.");
    for (const u of SEED_USERS) {
      const email = u.username + "@pmd.local";
      const profile: any = { name: u.name, email, role: u.role, mustChangePassword: true };
      if (u.area) profile.area = u.area;
      await createAccount(ctx, {
        provider: "password",
        account: { id: email, secret: "pmd123" },
        profile,
      });
    }
  },
});

export const firstUser = query({
  handler: async (ctx) => ctx.db.query("users").first(),
});

export const getUserById = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => ctx.db.get(userId),
});

export const findByEmail = query({
  args: { email: v.string() },
  handler: async (ctx, { email }) =>
    ctx.db.query("users").filter((q) => q.eq(q.field("email"), email)).first(),
});

export const viewer = query({
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    const image = (user as any).image
      ? await ctx.storage.getUrl((user as any).image as any)
      : null;
    return {
      _id: user._id,
      name: user.name ?? "",
      email: user.email ?? "",
      role: (user as any).role ?? "",
      area: (user as any).area ?? "",
      mustChangePassword: (user as any).mustChangePassword ?? false,
      permDenied: (user as any).permDenied ?? [],
      image,
    };
  },
});

// ===== FOTO PROFIL SENDIRI (semua role) =====
// Kirim storageId untuk memasang foto, atau {} untuk menghapus (kembali ke inisial).
export const saveMyPhoto = mutation({
  args: { storageId: v.optional(v.id("_storage")) },
  handler: async (ctx, { storageId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const me: any = await ctx.db.get(userId);
    const old = me?.image;
    await ctx.db.patch(userId, { image: storageId ?? undefined } as any);
    // Hapus file lama supaya File Storage tidak menumpuk
    if (old && old !== storageId) {
      try { await ctx.storage.delete(old as any); } catch {}
    }
    return { ok: true };
  },
});

export const clearMustChangePassword = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await ctx.db.patch(userId, { mustChangePassword: false });
  },
});

export const setMustChangePassword = mutation({
  args: { userId: v.id("users"), value: v.boolean() },
  handler: async (ctx, { userId, value }) => {
    await ctx.db.patch(userId, { mustChangePassword: value });
  },
});

export const changeMyPassword = action({
  args: { newPassword: v.string() },
  handler: async (ctx, { newPassword }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const user = await ctx.runQuery(api.users.getUserById, { userId });
    if (!user || !user.email) throw new Error("User tidak ditemukan.");
    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: user.email, secret: newPassword },
    });
    await ctx.runMutation(api.users.clearMustChangePassword, { userId });
    await ctx.runMutation(internal.audit.writeEvent, {
      actorId: userId, action: "user.change_password", entityType: "user", entityId: String(userId),
      summary: "Mengganti password sendiri",
    });
  },
});

export const adminResetPassword = action({
  args: { username: v.string(), newPassword: v.string() },
  handler: async (ctx, { username, newPassword }) => {
    const callerId = await getAuthUserId(ctx);
    if (callerId === null) throw new Error("Belum login.");
    const caller = await ctx.runQuery(api.users.getUserById, { userId: callerId });
    if ((caller as any)?.role !== "supervisor")
      throw new Error("Hanya supervisor yang boleh reset password.");
    const email = username.trim().toLowerCase() + "@pmd.local";
    const target = await ctx.runQuery(api.users.findByEmail, { email });
    if (!target) throw new Error("User tidak ditemukan.");
    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: email, secret: newPassword },
    });
    await ctx.runMutation(api.users.setMustChangePassword, { userId: target._id, value: true });
    await ctx.runMutation(internal.audit.writeEvent, {
      actorId: callerId, action: "user.reset_password", entityType: "user", entityId: String(target._id),
      summary: `Reset password akun ${(target as any).name ?? username}`,
    });
  },
});

// ===== KELOLA AKUN (khusus SUPERVISOR — akun tertinggi all-access) =====
export const listUsersManage = query({
  args: {
    role: v.optional(ROLE_V),
    q: v.optional(v.string()),
  },
  handler: async (ctx, { role, q }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const me = await ctx.db.get(userId);
    if ((me as any)?.role !== "supervisor") return [];

    const keyword = (q ?? "").trim().toLowerCase();
    const all = await ctx.db.query("users").collect();
    const out = all
      .filter((u: any) => u.role)
      .filter((u: any) => (role ? u.role === role : true))
      .filter((u: any) => {
        if (!keyword) return true;
        return (u.name || "").toLowerCase().includes(keyword)
          || (u.email || "").toLowerCase().includes(keyword);
      })
      .sort((a: any, b: any) => {
        const order: any = { owner: -1, hr: -0.5, akunting: -0.4, supervisor: 0, field: 2, telemarketing: 3 };
        return (order[a.role] ?? 9) - (order[b.role] ?? 9) || (a.name || "").localeCompare(b.name || "");
      });
    return out.map((u: any) => ({
      _id: u._id,
      name: u.name ?? "",
      email: u.email ?? "",
      role: u.role ?? "",
      area: u.area ?? null,
      mustChangePassword: u.mustChangePassword ?? false,
      permDenied: u.permDenied ?? [],
    }));
  },
});

export const updateUserRoleArea = mutation({
  args: {
    userId: v.id("users"),
    role: ROLE_V,
    area: v.optional(v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG"))),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const me = await ctx.db.get(userId);
    if ((me as any)?.role !== "supervisor") throw new Error("Khusus supervisor.");

    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User tidak ditemukan.");

    if (args.userId === userId && args.role !== "supervisor") {
      throw new Error("Kamu tidak bisa mengubah peranmu sendiri dari Supervisor.");
    }
    if ((args.role === "field" || args.role === "telemarketing") && !args.area) {
      throw new Error("Sales lapangan / telemarketing wajib punya area.");
    }
    // ← satu area hanya boleh dipegang satu sales lapangan
    if (args.role === "field" && args.area) {
      await assertAreaNotTaken(ctx, args.area, args.userId);
    }

    await ctx.db.patch(args.userId, {
      role: args.role,
     area: isNoAreaRole(args.role) ? undefined : args.area,
    });
    await logAudit(ctx, {
      actorId: userId, action: "user.update_role", entityType: "user", entityId: String(args.userId),
      summary: `Mengubah peran/area akun ${(target as any).name ?? ""}`,
      before: { role: (target as any).role, area: (target as any).area },
      after: { role: args.role, area: args.area },
    });
    return { ok: true };
  },
});

// ===== KELOLA AKUN: HAK AKSES =====
export const setUserPermissions = mutation({
  args: { userId: v.id("users"), denied: v.array(v.string()) },
  handler: async (ctx, { userId: targetId, denied }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Belum login.");
    const me = await ctx.db.get(userId);
    if ((me as any)?.role !== "supervisor") throw new Error("Khusus supervisor.");

    const target: any = await ctx.db.get(targetId);
    if (!target) throw new Error("User tidak ditemukan.");
    if (target.role === "supervisor") throw new Error("Akun supervisor tidak bisa dibatasi.");

    // Hanya kunci yang dikenal katalog; duplikat dibuang.
    const permDenied = [...new Set(denied)].filter((k) => ALL_PERM_KEYS.includes(k)).sort();
    await ctx.db.patch(targetId, { permDenied });
    await logAudit(ctx, {
      actorId: userId, action: "user.permissions", entityType: "user", entityId: String(targetId),
      summary: `Mengubah hak akses akun ${target.name ?? ""}`,
      before: { permDenied: target.permDenied ?? [] },
      after: { permDenied },
    });
    return { ok: true };
  },
});

// ===== KELOLA AKUN: TAMBAH AKUN =====
export const createUserByAdmin = action({
  args: {
    username: v.string(),
    name: v.string(),
    role: ROLE_V,
    area: v.optional(v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG"))),
  },
  handler: async (ctx, { username, name, role, area }) => {
    const callerId = await getAuthUserId(ctx);
    if (callerId === null) throw new Error("Belum login.");
    const caller = await ctx.runQuery(api.users.getUserById, { userId: callerId });
    if ((caller as any)?.role !== "supervisor")
      throw new Error("Hanya supervisor yang boleh menambah akun.");

    const uname = username.trim().toLowerCase();
    const cleanName = name.trim();
    if (!/^[a-z0-9._-]{3,20}$/.test(uname))
      throw new Error("ID login 3–20 karakter (huruf kecil, angka, titik, strip).");
    if (!cleanName) throw new Error("Nama wajib diisi.");
    if ((role === "field" || role === "telemarketing") && !area)
      throw new Error("Sales Lapangan / Telemarketing wajib pilih area.");

    // ← satu area hanya boleh dipegang satu sales lapangan
    if (role === "field") {
      const taken: any[] = await ctx.runQuery(api.users.salesInArea, { area: area as any });
      if (taken.length) {
        throw new Error(
          `Area ${area} sudah dipegang ${taken[0].name ?? "sales lain"}. ` +
          `Aturannya 1 area = 1 sales lapangan.`
        );
      }
    }

    const email = uname + "@pmd.local";
    const existing = await ctx.runQuery(api.users.findByEmail, { email });
    if (existing) throw new Error("ID '" + uname + "' sudah terdaftar.");

    const profile: any = { name: cleanName, email, role, mustChangePassword: true };
    if (!isNoAreaRole(role)) profile.area = area;

    await createAccount(ctx, {
      provider: "password",
      account: { id: email, secret: "pmd123" },
      profile,
    });
    await ctx.runMutation(internal.audit.writeEvent, {
      actorId: callerId, action: "user.create", entityType: "user", entityId: uname,
      summary: `Membuat akun ${cleanName} (${role}${area ? " • " + area : ""})`,
    });
    return { ok: true };
  },
});

// ===== KELOLA AKUN: HAPUS PERMANEN =====
export const deleteUserByAdmin = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const callerId = await getAuthUserId(ctx);
    if (callerId === null) throw new Error("Belum login.");
    const caller = await ctx.db.get(callerId);
    if ((caller as any)?.role !== "supervisor") throw new Error("Khusus supervisor.");
    if (callerId === userId) throw new Error("Tidak bisa menghapus akun sendiri.");

    const target = await ctx.db.get(userId);
    if (!target) throw new Error("Akun tidak ditemukan.");

    const delBy = async (table: string, field: string, value: any) => {
      try {
        const rows: any[] = await (ctx.db as any)
          .query(table)
          .filter((q: any) => q.eq(q.field(field), value))
          .collect();
        for (const r of rows) await (ctx.db as any).delete(r._id);
      } catch (e) { /* tabel mungkin tak tersedia — abaikan */ }
    };

    await delBy("authAccounts", "userId", userId);

    let sessions: any[] = [];
    try {
      sessions = await (ctx.db as any)
        .query("authSessions")
        .filter((q: any) => q.eq(q.field("userId"), userId))
        .collect();
    } catch (e) { sessions = []; }

    for (const s of sessions) {
      await delBy("authRefreshTokens", "sessionId", s._id);
      try { await (ctx.db as any).delete(s._id); } catch (e) {}
    }

    await delBy("authVerificationCodes", "userId", userId);

    await ctx.db.delete(userId);
    await logAudit(ctx, {
      actorId: callerId, action: "user.delete", entityType: "user", entityId: String(userId),
      summary: `Menghapus akun ${(target as any).name ?? ""}`,
      before: { name: (target as any).name, role: (target as any).role },
    });
    return { ok: true };
  },
});
// ===== DAFTAR SALES LAPANGAN + SUPERVISOR (untuk filter riwayat / detail per sales) =====
export const listFieldSales = query({
  args: { area: v.optional(v.union(v.literal("SOLO"), v.literal("DIY"), v.literal("SEMARANG"))) },
  handler: async (ctx, { area }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const me = await ctx.db.get(userId);
    const role = (me as any)?.role;
    if (role !== "supervisor" && !isOwnerLike(role) && role !== "telemarketing") return [];

    // Kunjungan supervisor hanya untuk akun supervisor.
    const canSeeSupervisor = role === "supervisor";

    const all = await ctx.db.query("users").collect();
    const RANK: any = { field: 0, supervisor: 1 };
    return all
      .filter((u: any) =>
        (u.role === "field" || (canSeeSupervisor && u.role === "supervisor")) &&
        (!area || u.area === area)
      )
      .sort((a: any, b: any) =>
        (RANK[a.role] ?? 9) - (RANK[b.role] ?? 9) ||
        (a.area || "").localeCompare(b.area || "") ||
        (a.name || "").localeCompare(b.name || ""))
      .map((u: any) => ({ _id: u._id, name: u.name ?? "", area: u.area ?? "", role: u.role }));
  },
});

