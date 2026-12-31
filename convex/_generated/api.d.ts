/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activeStoreSync from "../activeStoreSync.js";
import type * as activeStores from "../activeStores.js";
import type * as activity from "../activity.js";
import type * as audit from "../audit.js";
import type * as auth from "../auth.js";
import type * as backfillInpg from "../backfillInpg.js";
import type * as backfillWorkflow from "../backfillWorkflow.js";
import type * as bersihkanOpen from "../bersihkanOpen.js";
import type * as brandAi from "../brandAi.js";
import type * as chat from "../chat.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as diagOrder from "../diagOrder.js";
import type * as files from "../files.js";
import type * as fuDap from "../fuDap.js";
import type * as http from "../http.js";
import type * as jadwal from "../jadwal.js";
import type * as jadwalEdit from "../jadwalEdit.js";
import type * as jadwalRequests from "../jadwalRequests.js";
import type * as jadwalSync from "../jadwalSync.js";
import type * as jadwalUlang from "../jadwalUlang.js";
import type * as laporan from "../laporan.js";
import type * as leaves from "../leaves.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_faktur from "../lib/faktur.js";
import type * as lib_fuTokoAct from "../lib/fuTokoAct.js";
import type * as lib_jadwalAR from "../lib/jadwalAR.js";
import type * as lib_jadwalOps from "../lib/jadwalOps.js";
import type * as lib_jadwalRules from "../lib/jadwalRules.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_orderEngine from "../lib/orderEngine.js";
import type * as lib_orderSupply from "../lib/orderSupply.js";
import type * as lib_permissions from "../lib/permissions.js";
import type * as lib_ringkasAktivitas from "../lib/ringkasAktivitas.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_saranBarang from "../lib/saranBarang.js";
import type * as lib_tgl from "../lib/tgl.js";
import type * as locationRequests from "../locationRequests.js";
import type * as notifications from "../notifications.js";
import type * as offline from "../offline.js";
import type * as orderCrm from "../orderCrm.js";
import type * as orderFollowups from "../orderFollowups.js";
import type * as penilaian from "../penilaian.js";
import type * as peta from "../peta.js";
import type * as piutang from "../piutang.js";
import type * as piutangAll from "../piutangAll.js";
import type * as piutangHarian from "../piutangHarian.js";
import type * as piutangSync from "../piutangSync.js";
import type * as produk from "../produk.js";
import type * as produkSync from "../produkSync.js";
import type * as reminderData from "../reminderData.js";
import type * as reminders from "../reminders.js";
import type * as sinkron from "../sinkron.js";
import type * as sinkronLog from "../sinkronLog.js";
import type * as stores from "../stores.js";
import type * as users from "../users.js";
import type * as visitEvents from "../visitEvents.js";
import type * as visits from "../visits.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activeStoreSync: typeof activeStoreSync;
  activeStores: typeof activeStores;
  activity: typeof activity;
  audit: typeof audit;
  auth: typeof auth;
  backfillInpg: typeof backfillInpg;
  backfillWorkflow: typeof backfillWorkflow;
  bersihkanOpen: typeof bersihkanOpen;
  brandAi: typeof brandAi;
  chat: typeof chat;
  crons: typeof crons;
  dashboard: typeof dashboard;
  diagOrder: typeof diagOrder;
  files: typeof files;
  fuDap: typeof fuDap;
  http: typeof http;
  jadwal: typeof jadwal;
  jadwalEdit: typeof jadwalEdit;
  jadwalRequests: typeof jadwalRequests;
  jadwalSync: typeof jadwalSync;
  jadwalUlang: typeof jadwalUlang;
  laporan: typeof laporan;
  leaves: typeof leaves;
  "lib/audit": typeof lib_audit;
  "lib/faktur": typeof lib_faktur;
  "lib/fuTokoAct": typeof lib_fuTokoAct;
  "lib/jadwalAR": typeof lib_jadwalAR;
  "lib/jadwalOps": typeof lib_jadwalOps;
  "lib/jadwalRules": typeof lib_jadwalRules;
  "lib/money": typeof lib_money;
  "lib/orderEngine": typeof lib_orderEngine;
  "lib/orderSupply": typeof lib_orderSupply;
  "lib/permissions": typeof lib_permissions;
  "lib/ringkasAktivitas": typeof lib_ringkasAktivitas;
  "lib/roles": typeof lib_roles;
  "lib/saranBarang": typeof lib_saranBarang;
  "lib/tgl": typeof lib_tgl;
  locationRequests: typeof locationRequests;
  notifications: typeof notifications;
  offline: typeof offline;
  orderCrm: typeof orderCrm;
  orderFollowups: typeof orderFollowups;
  penilaian: typeof penilaian;
  peta: typeof peta;
  piutang: typeof piutang;
  piutangAll: typeof piutangAll;
  piutangHarian: typeof piutangHarian;
  piutangSync: typeof piutangSync;
  produk: typeof produk;
  produkSync: typeof produkSync;
  reminderData: typeof reminderData;
  reminders: typeof reminders;
  sinkron: typeof sinkron;
  sinkronLog: typeof sinkronLog;
  stores: typeof stores;
  users: typeof users;
  visitEvents: typeof visitEvents;
  visits: typeof visits;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
