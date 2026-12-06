/**
 * /plans — "Continue where you stopped" on every device, and reading plans (roadmap U9, parts 2 and 3).
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, Pencil, Plus, X } from "lucide-react";
import { Page, PageHeader, SectionTitle } from "@/components/ui";
import { useBooks, useManifest } from "@/lib/data";
import { BOOK_TITLES, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { useSession } from "@/features/me/supabase";
import { dayKey } from "@/features/me/store";
import { forgetDevice, otherDevices, syncContinueNow } from "./account";
import { ContinueElsewhere, ContinueList } from "./Continue";
import { cleanName, derivedName, deviceKind, deviceName, useDevice } from "./device";
import { ago, useAccountPlaces } from "./places";
import { MIN_CHAPTER_WORDS, PlanCard, textTitle } from "./PlanCard";
import { DAYS_TEXT, MAX_PLANS, SCRIPTURES, evenDays, pacesFor, usePlans } from "./plans";

export default function PlansPage() {
  const { user, configured } = useSession();
  const plans = usePlans((s) => s.plans);
  const dirty = usePlans((s) => s.dirty);
  const manifest = useManifest().data;
  const proseTitles = useMemo(() => (manifest ? Object.fromEntries(manifest.proseBooks.map((b) => [`p:${b.code}`, b.title])) : undefined), [manifest]);
  const proseByCode = useMemo(() => (proseTitles ? Object.fromEntries(Object.entries(proseTitles).map(([k, v]) => [k.slice(2), v])) : undefined), [proseTitles]);

  // the other devices' places and the plans, fresh from the account when the page opens
  useEffect(() => { void syncContinueNow({ pull: true }); }, [user?.id]);
  // a change made here goes to the account a moment later
  useEffect(() => {
    if (!dirty || !user) return;
    const t = window.setTimeout(() => void syncContinueNow(), 1200);
    return () => window.clearTimeout(t);
  }, [dirty, plans, user]);

  return (
    <Page>
      <PageHeader crumbs={[{ label: "My Atlas", to: to.me() }, { label: "Reading plans" }]} eyebrow="Your reading" title="Reading plans"
        lede="Pick up where you stopped — on this device or another of yours — and read a book at a pace you choose." />

      {!user && (
        <p className="mb-6 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">
          {configured
            ? <>Kept on this device only. <Link to={to.login()} className="text-accent underline underline-offset-4">Sign in</Link> and your places and plans follow you to every device you sign in on.</>
            : "Kept on this device only: keeping them across devices needs the account sync, which is not switched on for this copy of the site."}
        </p>
      )}

      <section aria-labelledby="continue-h" className="mb-10">
        <SectionTitle id="continue-h" title="Continue where you stopped" lede="The last place in each book, talk, letter and song, with when and on which device." />
        <ContinueElsewhere className="mb-4" />
        <ContinueList />
      </section>

      <section aria-labelledby="plans-h" className="mb-10">
        <SectionTitle id="plans-h" title="Your plans"
          lede="What you have read counts wherever you read it — here or on another device, before or during the plan." />
        {plans.length ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {plans.map((p) => <PlanCard key={p.id} plan={p} proseTitles={proseByCode} />)}
          </div>
        ) : <p className="card p-5 text-sm text-muted">No plan yet. Choose a book and a pace below.</p>}
      </section>

      <section aria-labelledby="start-h" className="mb-10">
        <SectionTitle id="start-h" title="Start a plan" />
        <StartPlan proseTitles={proseTitles} full={plans.length >= MAX_PLANS} />
      </section>

      <section aria-labelledby="devices-h">
        <SectionTitle id="devices-h" title="Your devices" lede="Each device you sign in on keeps its own places; this page shows them all." />
        <Devices signedIn={!!user} />
      </section>
    </Page>
  );
}

/* ------------------------------------------------------------------ start a plan */
function StartPlan({ proseTitles, full }: { proseTitles?: Record<string, string>; full: boolean }) {
  const books = useBooks();
  const [text, setText] = useState<string>("BG");
  const [pace, setPace] = useState<string>("ch");
  const [days, setDays] = useState("60");
  const [start, setStart] = useState(() => dayKey());
  const [made, setMade] = useState<string | null>(null);
  const ids = useId();
  // prose books that read chapter by chapter (three chapters of some length, as the journeys' plans)
  const prose = useMemo(() => (books.data ?? [])
    .filter((b) => !/FRONT_MATTER/.test(b.code) && b.chapters.filter((c) => c.wc >= MIN_CHAPTER_WORDS).length >= 3)
    .map((b) => ({ value: `p:${b.code}`, label: proseTitles?.[`p:${b.code}`] ?? b.title }))
    .sort((a, b) => a.label.localeCompare(b.label)), [books.data, proseTitles]);
  const offered = pacesFor(text);
  const custom = pace === "custom";
  const n = Math.round(Number(days));
  const okCustom = Number.isFinite(n) && n >= 1 && n <= 3660;

  const choose = (t: string) => { setText(t); setPace(pacesFor(t)[0]?.pace ?? "d30"); setMade(null); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (full) return;
    const p = custom ? (okCustom ? `d${n}` : null) : pace;
    if (!p) return;
    const plan = usePlans.getState().add(text, p, /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : dayKey());
    if (plan) setMade(textTitle(text, Object.fromEntries(Object.entries(proseTitles ?? {}).map(([k, v]) => [k.slice(2), v]))));
  };

  return (
    <form onSubmit={submit} className="card grid grid-cols-1 gap-5 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-describedby={full ? `${ids}-full` : undefined}>
      <div>
        <label htmlFor={`${ids}-text`} className="label mb-1.5 block">Text</label>
        <select id={`${ids}-text`} value={text} onChange={(e) => choose(e.target.value)} className="input h-11 w-full">
          <optgroup label="Scriptures, verse by verse">
            {SCRIPTURES.map((b) => <option key={b} value={b}>{BOOK_TITLES[b] ?? b}</option>)}
          </optgroup>
          {prose.length > 0 && (
            <optgroup label="Books, chapter by chapter">
              {prose.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
            </optgroup>
          )}
          <optgroup label="Every day">
            <option value={DAYS_TEXT}>On this day, through a year</option>
          </optgroup>
        </select>
        <p className="mt-2 text-xs text-muted">
          {text === DAYS_TEXT
            ? "Each day, the talks, letters and events of that calendar date. A day counts once you open it from the plan, or mark it."
            : "A verse or a chapter counts as read once you have opened it, on any of your devices."}
        </p>
      </div>
      <fieldset>
        <legend className="label mb-1.5">Pace</legend>
        <div className="flex flex-col gap-1.5">
          {[...offered.map((o) => ({ value: o.pace, label: o.label })), ...(text === DAYS_TEXT ? [] : [{ value: "custom", label: "Another number of days" }])].map((o) => (
            <label key={o.value} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm transition-colors hover:bg-raised", pace === o.value && "bg-accent-soft text-ink")}>
              <input type="radio" name={`${ids}-pace`} value={o.value} checked={pace === o.value} onChange={() => setPace(o.value)} className="accent-[var(--accent)]" />
              <span>{o.label}</span>
            </label>
          ))}
          {custom && (
            <label className="mt-1 flex items-center gap-2 text-sm text-muted">
              <input type="number" inputMode="numeric" min={1} max={3660} value={days} onChange={(e) => setDays(e.target.value)} aria-invalid={!okCustom}
                className="input h-11 w-28 tabular-nums" aria-label="Number of days" />
              days{!okCustom && <span className="text-xs">(1 to 3,660)</span>}
            </label>
          )}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-4 md:col-span-2">
        <label className="flex flex-col gap-1.5">
          <span className="label">First day</span>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="input h-11" />
        </label>
        <button type="submit" className="btn btn-primary h-11" disabled={full || (custom && !okCustom)}>
          <Plus aria-hidden className="size-4" />Start the plan
        </button>
        {made && <p role="status" className="text-sm text-muted"><Check aria-hidden className="mr-1 inline size-4 text-accent" />Started: {made}. It is listed under “Your plans”.</p>}
        {full && <p id={`${ids}-full`} className="text-sm text-muted">You follow {MAX_PLANS} plans, the most this page keeps. Remove one to start another.</p>}
      </div>
      {evenDays(pace) === null && pace === "mo" && <p className="text-xs text-muted md:col-span-2">Each canto (or līlā) is given a calendar month; within it the verses are spread evenly over the days.</p>}
    </form>
  );
}

/* ------------------------------------------------------------------ devices */
function Devices({ signedIn }: { signedIn: boolean }) {
  const dev = useDevice();
  const devices = useAccountPlaces((s) => s.devices);
  const others = otherDevices(devices);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const ids = useId();
  const save = (e: FormEvent) => {
    e.preventDefault();
    dev.rename(name);
    setEditing(false);
    void syncContinueNow();
  };
  return (
    <ul className="card divide-y divide-line">
      <li className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block font-sans text-base font-semibold text-ink">{deviceName(dev)} <span className="text-sm font-normal text-muted">· this {deviceKind()}</span></span>
          <span className="block text-xs text-muted">
            {!dev.kept ? "This browser keeps nothing between visits (a private window?), so its places stay here and are not sent to your account."
              : signedIn ? "Its places go to your account as you read." : "Its places stay on this device."}
          </span>
        </span>
        {editing ? (
          <form onSubmit={save} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label htmlFor={`${ids}-name`} className="sr-only">Name of this device</label>
            <input id={`${ids}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={derivedName()} className="input h-11 min-w-0 flex-1 sm:w-56" autoFocus />
            <button type="submit" className="btn btn-sm h-11">Save</button>
            <button type="button" className="btn btn-sm btn-ghost h-11" onClick={() => setEditing(false)}>Cancel</button>
          </form>
        ) : (
          <button type="button" className="btn btn-sm max-sm:h-11" onClick={() => { setName(cleanName(dev.chosen) || derivedName()); setEditing(true); }}>
            <Pencil aria-hidden className="size-4" />Rename
          </button>
        )}
      </li>
      {others.map(([id, d]) => (
        <li key={id} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block font-sans text-base font-semibold text-ink">{d.name}</span>
            <span className="block text-xs text-muted">Last heard from {ago(d.at)} · {d.places.length ? `${d.places.length} places` : "no places"}</span>
          </span>
          <button type="button" className="btn btn-sm btn-ghost max-sm:h-11" onClick={() => void forgetDevice(id)} aria-label={`Forget ${d.name}`} title="Removes it from this list; it comes back if you read on it again">
            <X aria-hidden className="size-4" />Forget
          </button>
        </li>
      ))}
      {signedIn && !others.length && <li className="px-4 py-3 text-sm text-muted">No other device yet. Sign in on another device and read there: its places appear here.</li>}
    </ul>
  );
}
