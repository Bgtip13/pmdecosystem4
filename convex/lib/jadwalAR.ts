// Jadwal & aturan AR Follow-Up (dipakai server dan layar).
export const USIA_MIN = 8;
const LOST: Record<string, number[]> = { SOLO: [1, 4], DIY: [2, 5], SEMARANG: [3, 6] }; // 1 = Senin
export const hariWIB = (now = Date.now()) => new Date(now + 7 * 3600000).getUTCDay();
export const jadwalLostOrder = (area: string, hari = hariWIB()) => !!LOST[area]?.includes(hari);
export const iso = (s?: string) => { const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s ?? ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : (s ?? "").slice(0, 10); };
