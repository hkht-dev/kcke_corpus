/**
 * The data snapshot this release reads.
 *
 * kcke_corpus/lovable/apply_overlay.sh replaces `null` below with a commit of the data repository: the newest PUSHED
 * commit that changed a data folder (public/index, public/corpus, public/kg, public/pagefind, data/stage4) at the
 * moment the app was synced. A release therefore always reads the data it was built and tested with, and a data
 * update reaches readers together with the app that understands it — not up to a day earlier or later, as it would
 * with a moving branch behind a 24-hour edge cache. Releases that change only the app keep the same commit, so the
 * edge cache stays warm.
 *
 * `null` (a hand-made copy, or git was not available during the sync) means "follow the branch": see DEFAULT_BRANCH
 * in ./server/data-proxy.ts. The DATA_REF setting overrides both.
 */
export const BUILD_DATA_REF: string | null = null;
