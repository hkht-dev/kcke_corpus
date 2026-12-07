/* Audit build, package design-css — the global styles (src/index.css): where a new page starts, where Back and an
 * in-app link to an anchor land; and two guards: the selected option's ring (R7) and the diacritic cut faces (no
 * latin-ext font file on a verse page). The suite runs with "reduce motion" on; the scroll flows switch it off again, because the
 * faults showed only with the default setting (the window's scroll-behavior was smooth, so the router's own scrolls were
 * animated and lost against the long lists). Ids come from the index (t.need), never from this file. */
import { FlowError, SkipFlow, heading, sleep, until } from "./lib.mjs";

const CSS = "src/index.css", LAYOUT = "src/components/Layout.tsx";

/** The default motion setting of a reader who has not asked for less motion. */
const defaultMotion = (page) => page.emulateMedia({ reducedMotion: "no-preference" });
const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));
/** Scroll the window at once (not animated) and give a long list time to draw. */
async function scrollWindow(page, y) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
  await sleep(500);
  return scrollY(page);
}
/** Window offsets sampled every frame from now until `stop()`; each sample also says whether `drawn` holds. */
async function sampleFrames(page, drawn) {
  await page.evaluate((drawn) => {
    const test = new Function(`return (${drawn})`);
    window.__frames = []; window.__sampling = true;
    const tick = () => { window.__frames.push([Math.round(window.scrollY), !!test()]); if (window.__sampling) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, drawn);
  return async () => page.evaluate(() => { window.__sampling = false; return window.__frames; });
}
/** The new page must stay at its top for a while (a list that measures its rows must not carry it down). */
async function staysAtTop(t, what, file = CSS) {
  const ys = [];
  for (let i = 0; i < 12; i++) { ys.push(await scrollY(t.page)); await sleep(120); }
  const top = await t.page.evaluate(() => { const h = document.querySelector("main h1"); return h ? Math.round(h.getBoundingClientRect().top) : null; });
  t.expect(ys.every((y) => y === 0), `${what}: the window at the top (scrollY 0) during 1.5 s`, ys.join(" "), file);
  t.expect(top != null && top >= 0 && top < 400, `${what}: the page title on screen`, top, file);
}

export default [
  {
    id: "11.3-new-page-top", rows: ["11.3"], title: "A new page starts at its top when the reader comes from far down a long chapter (Talks from the tab bar or the menu; Letters from the footer)",
    async run(t) {
      const { page } = t; const c = t.need("chapter");
      await defaultMotion(page);
      await t.go(`/read/${c.book}/${c.key}`, { wait: "main h1" });
      await page.locator(`#v-${c.verses[Math.floor(c.verses.length / 2)]}`).waitFor({ state: "attached" });
      t.step("scroll 4,000 px down the chapter");
      const from = await scrollWindow(page, 4000);
      if (from < 3000) throw new SkipFlow(`the chapter ${c.key} is too short to scroll 4,000 px (${from})`);
      if (t.mobile) {
        // on a phone the header and the tab bar make way while a reading page is scrolled down (shell/away.ts) and come
        // back on a scroll up, as a reader brings them back
        t.step("scroll up a little (the tab bar comes back), tap Talks in the tab bar");
        await page.evaluate(() => window.scrollBy({ top: -240, behavior: "instant" }));
        await sleep(500);
        await page.locator('nav[data-shell="tabbar"] a[href="/lectures"]').click();
      } else {
        t.step("header menu Talks & Letters → Talks");
        await page.locator("header").getByRole("button", { name: /^Talks( & Letters)?\b/ }).first().click();
        await page.locator('header a[href="/lectures"]').first().click();
      }
      await heading(page, /^Talks$/, "the Talks page");
      await staysAtTop(t, "Talks");
      t.step("scroll to the foot of the Talks page, footer link Letters");
      const H = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      await scrollWindow(page, H);
      // the footer has columns from sm and folded groups on a phone (the first match may be the hidden one)
      let link = page.locator('footer a[href="/letters"]:visible').first();
      if (!(await link.count())) {
        const fold = page.locator('footer details:has(a[href="/letters"]) > summary').first();
        if (await fold.count()) { await fold.click(); link = page.locator('footer a[href="/letters"]:visible').first(); }
      }
      if (!(await link.count())) throw new SkipFlow("the footer shows no Letters link on this screen");
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await heading(page, /^Letters$/, "the Letters page");
      await staysAtTop(t, "Letters");
    },
  },
  {
    id: "11.3-verse-from-chapter", rows: ["11.3", "1.4"], title: "From a verse deep in a chapter to the verse page: the verse page is never drawn scrolled down (no glide from the old offset)",
    async run(t) {
      const { page } = t; const c = t.need("chapter");
      const id = c.verses[Math.floor(c.verses.length * 0.6)];
      await defaultMotion(page);
      await t.go(`/read/${c.book}/${c.key}`, { wait: "main h1" });
      const row = page.locator(`#v-${id}`);
      await row.waitFor({ state: "attached" });
      t.step(`scroll to ${id} in the chapter`);
      await row.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
      await sleep(500);
      const from = await scrollY(page);
      if (from < 1500) throw new SkipFlow(`${id} is only ${from} px down the chapter`);
      const stop = await sampleFrames(page, `!document.getElementById(${JSON.stringify(`v-${id}`)}) && !!document.querySelector("main h1")`);
      t.step(`open the verse page from its label (${from} px down)`);
      await page.locator(`#v-${id} a[href="/verse/${id}"]`).first().click();
      await page.waitForURL(`**/verse/${id}`);
      // the router keeps the chapter on screen until the verse page is ready (a lazy route in a transition; 2 s or more
      // on a slow machine), and the chapter has its own <article>s: wait for the chapter row to be gone (shell-features)
      await page.waitForFunction((id) => !document.getElementById(`v-${id}`) && !!document.querySelector("main h1"), id, { timeout: 20_000 });
      await sleep(800);
      const frames = (await stop()).filter(([, drawn]) => drawn);
      const bad = frames.filter(([y]) => y !== 0);
      t.metric("frames", frames.length);
      t.expect(frames.length > 0 && bad.length === 0, "every frame of the verse page drawn at the top (scrollY 0)", `${bad.length} of ${frames.length} frames scrolled down (first: ${bad[0]?.[0]})`, CSS);
    },
  },
  {
    id: "1.4-read-in-chapter-lands", rows: ["1.4"], title: "'Read in chapter' opens the chapter with the verse at the top of the reading area, as its address does when typed",
    async run(t) {
      const { page } = t; const c = t.need("chapter");
      await defaultMotion(page);
      for (const id of [t.need("verse").id, c.verses[Math.floor(c.verses.length * 0.75)]]) {
        await t.go(`/verse/${id}`, { wait: "main article" });
        t.step(`${id}: Read in chapter`);
        const link = page.locator("main a", { hasText: /^\s*Read in chapter\s*$/ }).first();
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await page.waitForURL(new RegExp(`/read/.+#v-${id}$`));
        const sel = `#v-${id}`;
        await page.locator(sel).waitFor({ state: "attached" });
        let got = null;
        try {
          await until(async () => {
            got = await page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; return { top: Math.round(el.getBoundingClientRect().top), want: Math.round(parseFloat(getComputedStyle(el).scrollMarginTop) || 0) }; }, sel);
            return got && Math.abs(got.top - got.want) <= 12;
          }, `${id} at the top of the reading area`, { timeout: 6000 });
          await sleep(600);
          got = await page.evaluate((s) => { const el = document.querySelector(s); return { top: Math.round(el.getBoundingClientRect().top), want: Math.round(parseFloat(getComputedStyle(el).scrollMarginTop) || 0) }; }, sel);
        } catch { /* reported below */ }
        t.expect(got && Math.abs(got.top - got.want) <= 12, `${id} ${got?.want ?? "?"} px below the window top (±12), and staying there`, got ? `${got.top} px` : "not on the page", CSS);
      }
    },
  },
  {
    id: "11.5-back-to-list-place", rows: ["11.5"], title: "Back from a talk opened far down the Talks list returns to that place in the list, not near the top",
    async run(t) {
      const { page } = t;
      await defaultMotion(page);
      await t.go("/lectures", { wait: "main h1" });
      await page.locator('main a[href^="/lectures/"]').first().waitFor();
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      if (H < 100_000) throw new SkipFlow(`the Talks list is only ${H} px long`);
      t.step("scroll 60,000 px down the list");
      await scrollWindow(page, 60_000);
      await sleep(600);
      const left = await page.evaluate(() => {
        const a = [...document.querySelectorAll('main a[href^="/lectures/"]')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.top > 200 && r.top < innerHeight - 200 && !x.closest(".sticky"); });
        if (!a) return null; a.setAttribute("data-flow-pick", "1");
        return { y: Math.round(scrollY), href: a.getAttribute("href"), top: Math.round(a.getBoundingClientRect().top) };
      });
      if (!left) throw new FlowError("no talk on screen 60,000 px down the list");
      t.step(`open ${left.href}`);
      await page.locator('a[data-flow-pick="1"]').click();
      await page.waitForURL(`**${left.href}`);
      await page.locator("main h1").first().waitFor();
      await sleep(1500);
      t.step("Back");
      await page.goBack();
      await page.waitForURL("**/lectures");
      await sleep(2500);
      const back = await page.evaluate(({ href, at }) => {
        // the copy of the link nearest to where the one followed stood (a list may link one talk twice)
        const near = (x) => Math.abs(x.getBoundingClientRect().top + scrollY - at);
        const a = [...document.querySelectorAll(`main a[href="${href}"]`)].filter((x) => !x.closest(".sticky") && x.getBoundingClientRect().height > 0).sort((p, q) => near(p) - near(q))[0];
        return { y: Math.round(scrollY), top: a ? Math.round(a.getBoundingClientRect().top) : null, vh: innerHeight };
      }, { href: left.href, at: left.y + left.top });
      t.metric("rowShift", back.top == null ? "gone" : back.top - left.top);
      t.expect(Math.abs(back.y - left.y) < back.vh, `the window within one screen of ${left.y} px`, `${back.y} px`, LAYOUT);
      // the shell puts the link that was followed back where it stood (src/components/shell/place.ts, A9a-01)
      t.expect(back.top != null && Math.abs(back.top - left.top) <= 8, `the talk left (${left.href}) at ${left.top} px again (±8)`, back.top == null ? "not drawn" : `${back.top} px`, LAYOUT);
    },
  },
  {
    id: "11.5-verse-to-talk-segment", rows: ["11.5"], title: "From a verse's list of talks to a talk segment: the footer is never on screen while the talk loads, then the segment is at the top",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await defaultMotion(page);
      await t.go(`/verse/${v.id}`, { wait: "main article" });
      const chip = page.locator('main a[href^="/lectures/"][href*="#S"]').first();
      await chip.waitFor({ state: "attached", timeout: 20_000 });
      await chip.scrollIntoViewIfNeeded();
      await sleep(400);
      const href = await chip.getAttribute("href");
      const from = await scrollY(page);
      const seg = href.split("#")[1];
      const stop = await sampleFrames(page, `location.pathname.startsWith("/lectures/") && !document.getElementById(${JSON.stringify(seg)}) && (() => { const f = document.querySelector('footer[data-shell="footer"]'); if (!f) return false; const r = f.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()`);
      t.step(`open ${href} (${from} px down the verse page)`);
      await chip.click();
      await page.waitForURL(`**${href.split("#")[0]}*`);
      await page.locator(`#${seg}`).waitFor({ state: "attached", timeout: 20_000 });
      await sleep(1500);
      const inFooter = (await stop()).filter(([, f]) => f).length;
      t.expect(inFooter === 0, "no frame with the footer on screen while the talk loads", `${inFooter} frames`, CSS);
      const top = await page.evaluate((s) => Math.round(document.getElementById(s).getBoundingClientRect().top), seg);
      const vh = await page.evaluate(() => innerHeight);
      t.expect(top >= 0 && top <= vh / 2, `${seg} in the upper half of the screen`, `${top} px`, "src/features/lectures/LecturePage.tsx");
    },
  },
  {
    id: "10.3-selected-not-by-colour", rows: ["10.3"], title: "The selected option of a tab group carries a ring besides its colour (R7; audit A9b-28)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: "main article" });
      const group = page.locator('main [role="radiogroup"]').filter({ has: page.locator('[role="radio"][aria-checked="true"]') }).first();
      await group.waitFor({ timeout: 20_000 });
      const r = await group.evaluate((g) => {
        const on = g.querySelector('[role="radio"][aria-checked="true"]'), off = g.querySelector('[role="radio"][aria-checked="false"]');
        const ring = (e) => { const pill = e?.querySelector(":scope > .bg-accent-soft"); const bs = getComputedStyle(pill || e).boxShadow; return /inset/.test(bs) ? bs : null; };
        return { label: g.getAttribute("aria-label"), on: ring(on), off: off ? ring(off) : "none" };
      });
      t.expect(!!r.on && !r.off, `${r.label}: a ring on the selected option, none on its neighbour`, JSON.stringify(r), CSS);
    },
  },
  {
    id: "10.2-iast-without-latin-ext", rows: ["10.2"], title: "A verse page draws its diacritics from the small cut faces: no Latin-Extended font file is fetched (audit A9c-03)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const fonts = [];
      page.on("request", (q) => { if (/\.woff2(\?|$)/.test(q.url())) fonts.push(q.url().split("/").pop()); });
      await t.go(`/verse/${v.id}`, { wait: "main article" });
      await page.evaluate(() => document.fonts.ready);
      await sleep(1500);
      const ext = fonts.filter((f) => /latin-ext/.test(f));
      t.metric("fonts", fonts.length);
      if (!fonts.some((f) => /vani-diacritics/.test(f))) t.warn(`no cut face fetched (cached? ${fonts.length} font requests)`);
      t.expect(ext.length === 0, "no latin-ext font file fetched", ext.join(", ") || "none", "src/index.css");
    },
  },
  {
    id: "10.3-reduced-motion-still", rows: ["10.3"], title: "With 'reduce motion' a change of style is in place at once (no 0.01 ms transition still reporting the old value), and an animation still ends in its end state",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await t.go(`/verse/${v.id}`, { wait: "main article" });
      const r = await page.evaluate(async () => {
        // a real element of the page that declares a transition (Tailwind transition-* classes)
        const real = [...document.querySelectorAll('[class*="transition"]')].find((e) => e.getBoundingClientRect().width > 0);
        const realCs = real ? getComputedStyle(real) : null;
        // a probe with its own long transition and delay, changed and read in the same moment
        const d = document.createElement("div"); d.style.cssText = "opacity:1;transition:opacity 300ms ease 50ms"; document.body.append(d);
        getComputedStyle(d).opacity; d.style.opacity = "0.2"; const now = getComputedStyle(d).opacity;
        // an animation that holds its end state (fill forwards) must still reach it
        const st = document.createElement("style"); st.textContent = "@keyframes flow-rm{to{opacity:.25}} .flow-rm{animation:flow-rm 1s ease 200ms forwards}"; document.head.append(st);
        const a = document.createElement("div"); a.className = "flow-rm"; document.body.append(a);
        await new Promise((res) => setTimeout(res, 50));
        const end = getComputedStyle(a).opacity;
        d.remove(); a.remove(); st.remove();
        return { real: real ? `${real.tagName.toLowerCase()} ${realCs.transitionDuration} / ${realCs.transitionDelay}` : null, realZero: realCs ? realCs.transitionDuration.split(",").every((x) => parseFloat(x) === 0) && realCs.transitionDelay.split(",").every((x) => parseFloat(x) === 0) : null, now, end };
      });
      if (r.real == null) t.warn("no element with a transition class on the page");
      else t.expect(r.realZero, "an element of the page with a transition class: duration and delay 0 s", r.real, CSS);
      t.expect(r.now === "0.2", "a style change read right after it is made gives the new value", r.now, CSS);
      t.expect(r.end === "0.25", "an animation with an end state (fill forwards) shows that end state", r.end, CSS);
    },
  },
  {
    id: "11.3-phone-text-floor", rows: ["11.3"], title: "Phone (375 px): no visible text in a page's content is smaller than 12 px (R12; svg chart text aside) — count badges of the tabs, year labels, date stamps",
    async run(t) {
      if (!t.mobile) throw new SkipFlow("a phone rule: run with --mobile");
      const { page } = t; const v = t.need("verse");
      for (const route of [`/verse/${v.id}`, "/today", "/explore", "/read/SB"]) {
        t.step(route);
        await t.go(route, { wait: "main h1" });
        await sleep(1200);
        const small = await page.evaluate(() => {
          const out = []; const w = document.createTreeWalker(document.getElementById("content") ?? document.body, NodeFilter.SHOW_TEXT);
          for (let n; (n = w.nextNode());) {
            const el = n.parentElement; if (!n.textContent.trim() || !el || el.closest("svg, .sr-only")) continue;
            const cs = getComputedStyle(el); if (parseFloat(cs.fontSize) >= 11.95) continue;
            const r = el.getBoundingClientRect(); if (!r.width || !r.height || cs.visibility === "hidden") continue;
            let o = el, shown = true; for (; o; o = o.parentElement) { const s = getComputedStyle(o); if (s.display === "none" || s.opacity === "0") { shown = false; break; } }
            if (shown) out.push(`${cs.fontSize} «${n.textContent.trim().slice(0, 24)}»`);
          }
          return out;
        });
        t.expect(small.length === 0, `${route}: no text under 12 px`, small.slice(0, 4).join(" · ") || "none", CSS);
      }
    },
  },
];
