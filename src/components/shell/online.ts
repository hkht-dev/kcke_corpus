import { useSyncExternalStore } from "react";

/** Whether the device says it is online (`navigator.onLine`), kept current by the browser's `online` / `offline` events.
 *  (False only when there is surely no connection; true may still mean a connection that does not reach the site.) */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

function subscribe(changed: () => void) {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}
