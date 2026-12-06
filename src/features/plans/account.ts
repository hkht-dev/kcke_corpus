/**
 * "Continue where you stopped" and the reading plans in the account (roadmap U9, parts 2 and 3). No database change:
 * the rows live in the account's `saved_items` table under a kind of their own (./kind.ts):
 *
 *   device:<id>   one row per device — its name (title), its newest place (href) and its places (note, JSON)
 *   plans         the reading plans (note, JSON)
 *
 * Run by the account sync (features/me/sync.ts syncNow, as its last step, with the same guard against a change of
 * account), and by the plans page after a change. A device whose browser keeps nothing (private window) sends no row:
 * its id would change at every visit. When the tab is hidden, a keepalive request sends this device's places once more
 * — the moment a reader leaves one device for another.
 */
import { getSession, supabase, supabaseRest } from "@/features/me/supabase";
import { useTime } from "@/features/me/store";
import { ACCOUNT_KIND, DEVICE_ROW_PREFIX, PLANS_ROW } from "./kind";
import { cleanName, deviceName, useDevice } from "./device";
import { cleanPlaces, localPlaces, toRow, useAccountPlaces, type OtherDevice, type Place } from "./places";
import { docSig, usePlans, type PlansDoc } from "./plans";

/** `note` of saved_items takes at most 20,000 characters (supabase/migrations, its check): a device's row stays below */
const NOTE_MAX = 19_000;
/** a device not heard from for this long is no longer shown (its row stays until the reader removes it) */
export const DEVICE_STALE = 183 * 86_400_000;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const parse = (s: string | null): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

/* ------------------------------------------------------------------ this device's row */
interface DeviceRow { user_id: string; kind: string; item_id: string; title: string; href: string; note: string; saved_at: string }
/** This device's places as the account stores them, the newest first, cut to what the row may hold. */
function deviceRow(uid: string): { row: DeviceRow; sig: string } | null {
  // nothing read here yet (or the record was just deleted): no row, until there is a place to tell
  const d = useDevice.getState();
  if (!d.kept) return null;
  const places = localPlaces(useTime.getState().items);
  if (!places.length && useAccountPlaces.getState().sentSig === null) return null;
  let rows = places.map(toRow);
  let note = JSON.stringify({ v: 1, chosen: !!d.chosen, places: rows });
  while (note.length > NOTE_MAX && rows.length) { rows = rows.slice(0, Math.max(0, Math.floor(rows.length * 0.8))); note = JSON.stringify({ v: 1, chosen: !!d.chosen, places: rows }); }
  const name = deviceName(d);
  const sig = `${uid}|${name}|${note}`;
  return { row: { user_id: uid, kind: ACCOUNT_KIND, item_id: `${DEVICE_ROW_PREFIX}${d.id}`, title: name, href: places[0]?.href ?? "/plans", note, saved_at: new Date().toISOString() }, sig };
}

/** Another device's row, read back: anything of the wrong shape is left out. */
export function readDeviceRow(r: { item_id: string; title: string | null; note: string | null; saved_at: string }): [string, OtherDevice] | null {
  const id = r.item_id.slice(DEVICE_ROW_PREFIX.length);
  if (!/^[a-z0-9]{6,24}$/.test(id)) return null;
  const body = parse(r.note);
  const name = cleanName(r.title) || "device";
  const chosen = isObj(body) && body.chosen === true;
  const dev = { id, name, chosen };
  return [id, { name, chosen, at: Date.parse(r.saved_at) || 0, places: isObj(body) ? cleanPlaces(body.places, dev) : [] }];
}

/* ------------------------------------------------------------------ one sync */
interface Row { item_id: string; title: string | null; note: string | null; saved_at: string }
async function readRows(uid: string, only?: string): Promise<Row[]> {
  let q = supabase!.from("saved_items").select("item_id,title,note,saved_at").eq("user_id", uid).eq("kind", ACCOUNT_KIND);
  if (only) q = q.eq("item_id", only);
  const { data, error } = await q.limit(200);
  if (error) throw error;
  return (data ?? []) as Row[];
}
const readDoc = (r: Row | undefined): PlansDoc | null => {
  const b = parse(r?.note ?? null);
  return isObj(b) ? { plans: (Array.isArray(b.plans) ? b.plans : []) as PlansDoc["plans"], gone: (isObj(b.gone) ? b.gone : {}) as PlansDoc["gone"] } : null;
};

let running: Promise<void> | null = null;
let again: { pull: boolean } | null = null;
/** when the account's rows were last read in this window */
let lastRead = 0;

/**
 * Read the other devices' places and the plans (when `pull`, or never yet in this window), take in the plans, and send
 * what changed here: this device's places and the plans. `check` throws when the account changed meanwhile (then
 * nothing that came back is applied).
 */
export async function syncContinue(uid: string, pull: boolean, check: () => void): Promise<void> {
  if (!supabase) return;
  const read = pull || !lastRead;
  const plans = usePlans.getState();
  let rows: Row[] | null = null;
  if (read) rows = await readRows(uid);
  else if (plans.dirty) rows = await readRows(uid, PLANS_ROW);   // the account's plans first, to send their union
  check();
  if (rows) {
    if (read) {
      lastRead = Date.now();
      const me = useDevice.getState().id;
      const devices: Record<string, OtherDevice> = {};
      for (const r of rows) {
        if (!r.item_id.startsWith(DEVICE_ROW_PREFIX)) continue;
        const d = readDeviceRow(r);
        if (d && d[0] !== me) devices[d[0]] = d[1];
      }
      useAccountPlaces.setState({ devices });
    }
    const doc = readDoc(rows.find((r) => r.item_id === PLANS_ROW));
    const p = usePlans.getState();
    if (doc) p.takeRemote(doc);
    // the account held the plans and holds them no more: deleted there ("Delete my data" on another device), unless
    // they were changed here since — then they are sent again, as new
    else if (p.held && !p.dirty) p.reset();
    else if (p.plans.length || Object.keys(p.gone).length) usePlans.setState({ dirty: true, held: false });
  }
  // this device's places
  const mine = deviceRow(uid);
  if (mine && mine.sig !== useAccountPlaces.getState().sentSig) {
    const { error } = await supabase.from("saved_items").upsert(mine.row, { onConflict: "user_id,kind,item_id" });
    if (error) throw error;
    check();
    useAccountPlaces.setState({ sentSig: mine.sig });
  }
  // the plans
  const now = usePlans.getState();
  if (now.dirty) {
    const doc: PlansDoc = { plans: now.plans, gone: now.gone };
    const sig = docSig(doc);
    const { error } = await supabase.from("saved_items").upsert({
      user_id: uid, kind: ACCOUNT_KIND, item_id: PLANS_ROW, title: "Reading plans", href: "/plans",
      note: JSON.stringify({ v: 1, ...doc }), saved_at: new Date().toISOString(),
    }, { onConflict: "user_id,kind,item_id" });
    if (error) throw error;
    check();
    usePlans.getState().markSent(sig);
  }
}

/** The account in use, if this device's record belongs to it (features/me/sync.ts claimDevice). */
function accountInUse(): string | null {
  const uid = getSession()?.user.id ?? null;
  return uid && useTime.getState().owner === uid ? uid : null;
}
/**
 * A sync of these rows alone, for the plans page (on opening it, and after a change): one at a time; a call while one
 * is out runs once more after it. Does nothing without an account.
 */
export function syncContinueNow(opts: { pull?: boolean } = {}): Promise<void> {
  if (!supabase || !accountInUse()) return Promise.resolve();
  if (running) { again = { pull: !!opts.pull || !!again?.pull }; return running; }
  const run = async (pull: boolean): Promise<void> => {
    const uid = accountInUse();
    if (!uid || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    await syncContinue(uid, pull, () => { if (accountInUse() !== uid) throw new Error("the account changed"); });
  };
  running = (async () => {
    try { await run(!!opts.pull); } catch { /* sent again at the next sync */ }
    while (again) { const a = again; again = null; try { await run(a.pull); } catch { /* as above */ } }
  })().finally(() => { running = null; });
  return running;
}

/** Remove another device's row from the account ("Forget this device"). */
export async function forgetDevice(id: string): Promise<boolean> {
  const uid = accountInUse();
  const devices = { ...useAccountPlaces.getState().devices };
  delete devices[id];
  useAccountPlaces.setState({ devices });
  if (!supabase || !uid) return true;
  const { error } = await supabase.from("saved_items").delete().eq("user_id", uid).eq("kind", ACCOUNT_KIND).eq("item_id", `${DEVICE_ROW_PREFIX}${id}`);
  return !error;
}

/**
 * The record on this device changed hands or was deleted (features/me/sync.ts forgetTraces: another account signed in
 * here, "Delete my data" here or on another device): the other devices' places and the plans leave this device too.
 */
export function forgetContinue(): void {
  useAccountPlaces.setState({ devices: {}, sentSig: null });
  usePlans.getState().reset();
  lastRead = 0;
}

/* ------------------------------------------------------------------ leaving the device */
/** When the tab is hidden: this device's places once more, in a request that outlives the page. */
function flushPlaces(): void {
  const session = getSession();
  const uid = accountInUse();
  if (!supabaseRest || !session || !uid) return;
  const mine = deviceRow(uid);
  if (!mine || mine.sig === useAccountPlaces.getState().sentSig) return;
  try {
    void fetch(`${supabaseRest.url}/rest/v1/saved_items?on_conflict=user_id,kind,item_id`, {
      method: "POST", keepalive: true,
      headers: { apikey: supabaseRest.key, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(mine.row),
    }).then((r) => { if (r.ok && accountInUse() === uid) useAccountPlaces.setState({ sentSig: mine.sig }); }, () => undefined);
  } catch { /* sent at the next sync */ }
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushPlaces(); });
}

/** The places of the other devices, for a list (devices not heard from for half a year left out). */
export function otherDevices(devices: Record<string, OtherDevice>, now = Date.now()): [string, OtherDevice][] {
  const me = useDevice.getState().id;
  return Object.entries(devices).filter(([id, d]) => id !== me && now - d.at < DEVICE_STALE).sort((a, b) => b[1].at - a[1].at);
}
export type { Place };
