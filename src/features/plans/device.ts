/**
 * This device, as "where you stopped" names it: a random id kept in this browser (it tells the account's rows of one
 * device from another's and means nothing else) and a name — the one the reader gave it, or one derived plainly from
 * the kind of device the browser says it runs on ("Android phone", "Mac", "Windows computer"). Nothing else about the
 * device is read or kept: no screen size, fonts, hardware or other traits that could tell one device from all others.
 */
import { create } from "zustand";
import { writeKey } from "@/features/me/store";

export type DeviceKind = "phone" | "tablet" | "computer";
const KEY = "vani-device";
const MAX_NAME = 40;

const uaOf = () => (typeof navigator === "undefined" ? "" : navigator.userAgent || "");

/** Phone, tablet or computer, from the browser's own description of itself. An iPad presents itself as a Mac and is
 *  told apart by its touch screen. */
export function deviceKind(ua = uaOf()): DeviceKind {
  const touch = typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 1;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return "tablet";
  if (/Android/.test(ua) && !/Mobile/.test(ua)) return "tablet";
  if (/Tablet|PlayBook|Silk|Kindle/.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone/.test(ua)) return "phone";
  return "computer";
}

/** "iPhone", "Android tablet", "Mac", "Windows computer", "Chromebook" … or just "phone", "tablet", "computer". */
export function derivedName(ua = uaOf()): string {
  const kind = deviceKind(ua);
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && kind === "tablet")) return "iPad";
  if (/Android/.test(ua)) return kind === "tablet" ? "Android tablet" : "Android phone";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return kind === "computer" ? "Windows computer" : `Windows ${kind}`;
  if (/Linux|X11/.test(ua)) return "Linux computer";
  return kind;
}

/** A name as the reader typed it: one line, trimmed, at most 40 characters ("" = use the derived name). */
export const cleanName = (s: unknown) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "");

function newId(): string {
  const a = new Uint8Array(8);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return Array.from(a, (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
}

interface Stored { id: string; name: string }
function readStored(): Stored | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<Stored> | null;
    if (v && typeof v.id === "string" && /^[a-z0-9]{6,24}$/.test(v.id)) return { id: v.id, name: cleanName(v.name) };
  } catch { /* storage refused or a value of the wrong shape: made anew */ }
  return null;
}

export interface DeviceState {
  id: string;
  /** the name the reader chose ("" = none: the derived name is used) */
  chosen: string;
  /** false when this browser keeps nothing (private window, storage refused): then the id would change at every visit,
   *  so this device's places are not sent to the account (they would pile up there under ever new ids) */
  kept: boolean;
  rename: (name: string) => void;
}
function initial(): Omit<DeviceState, "rename"> {
  if (typeof window === "undefined") return { id: newId(), chosen: "", kept: false };
  const s = readStored();
  if (s) return { id: s.id, chosen: s.name, kept: true };
  const id = newId();
  return { id, chosen: "", kept: writeKey(KEY, JSON.stringify({ id, name: "" })) && readStored()?.id === id };
}
export const useDevice = create<DeviceState>()((set, get) => ({
  ...initial(),
  rename: (name) => {
    const chosen = cleanName(name) === derivedName() ? "" : cleanName(name);
    set({ chosen });
    writeKey(KEY, JSON.stringify({ id: get().id, name: chosen }));
  },
}));
// another window renamed this device: follow it
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    const s = readStored();
    if (s && s.id === useDevice.getState().id) useDevice.setState({ chosen: s.name });
  });
}

/** The name this device goes by: the reader's, else the derived one. */
export const deviceName = (d: Pick<DeviceState, "chosen"> = useDevice.getState()) => d.chosen || derivedName();

/**
 * How a place names its device: "on this phone" for this one; for another, "on your Mac" (a derived name) or
 * "on Kitchen tablet" (a name the reader gave it).
 */
export function onDevice(device: { id: string; name: string; chosen: boolean } | null): string {
  if (!device || device.id === useDevice.getState().id) return `on this ${deviceKind()}`;
  return device.chosen ? `on ${device.name}` : `on your ${device.name}`;
}
