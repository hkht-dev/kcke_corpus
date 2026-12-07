import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
// The two faces the first screen of every page paints with (Inter latin, Fraunces latin): fetched right after the HTML
// instead of after the stylesheet and the first layout (design-css A9c-03, A9c-19). The `?url` names the same emitted
// file as fontsource's own @font-face, so with `crossorigin` the preload is used, not fetched twice. Fonts say nothing
// about what is inside, so the sign-in page may carry them too.
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import frauncesLatin from "@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url";
const fontPreload = (href: string) => ({ rel: "preload", as: "font", type: "font/woff2", href, crossOrigin: "anonymous" as const });
import { reportLovableError } from "../lib/lovable-error-reporting";
import { pageHeadMeta } from "../vani/public-head";

// Runs before the stylesheet paints (mirrors the inline script in kcke_corpus/index.html):
//  1. puts the reader's saved theme on <html> so a light / sepia reader never sees a dark flash on a hard load, and
//     keeps <meta name="theme-color"> in step with it;
//  2. makes the canvas transparent inside embed frames (/embed/<kind>/…).
const THEME_BOOT = `(function(){var d=document,r=d.documentElement,c=r.classList;try{var t=(JSON.parse(localStorage.getItem("vani-prefs")||"{}").state||{}).theme;if(t==="light"||t==="sepia"||t==="dark"){c.remove("light","sepia","dark");c.add(t)}}catch(e){}var m=d.querySelector('meta[name="theme-color"]'),k=m&&m.content;function p(){if(m)m.content=c.contains("light")?"#fbf8f1":c.contains("sepia")?"#f3e9d2":k}p();if(window.MutationObserver)new MutationObserver(p).observe(r,{attributes:true,attributeFilter:["class"]});if(/^\\/embed\\/./.test(location.pathname)){var s=d.createElement("style");s.textContent="html,body{background:transparent!important;color-scheme:light!important}";d.head.appendChild(s)}})();`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Sent with every page the server renders. The library is private: X-Robots-Tag keeps its pages out of search
  // indexes even for crawlers that do not read the robots <meta> tag below. frame-ancestors: no other site may show
  // these pages inside a frame (a hidden frame over /admin/access could make an administrator approve someone with
  // one click); the site itself and the Lovable editor's preview may. Permissions-Policy: the site uses none of these
  // (copying and sharing stay allowed). A full Content-Security-Policy is a later step (audit A8b-25): it must allow
  // the inline theme script below and the import of the search library, and be tried as Report-Only first.
  headers: () => ({
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  }),
  head: () => ({
    // Site-wide head for Vāṇī Atlas (mirrors kcke_corpus/index.html). Plain on purpose: anyone can read a page's
    // head without signing in, and link previews show it — members paste deep links (/verse/BG_2_13), not only the
    // home page. By the owner's decision (6 Dec 2026) it says nothing about what is inside the library. The title,
    // the description and the link-preview tags come from ../vani/public-head.ts for EVERY page, the preview picture
    // included (the app icon, at an absolute address): a page without og:image gets the hosting's own picture
    // injected (audit O-03). A route that sets its own head() must use the same tags (index.tsx does).
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "dark light" },
      // The library is private (sign-in + approval): keep search engines away from the door as well.
      { name: "robots", content: "noindex, nofollow" },
      // src/components/shell/theme.ts keeps this in step with the reader's theme
      { name: "theme-color", content: "#0a0b14" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Vāṇī Atlas" },
      ...pageHeadMeta(),
    ],
    links: [
      fontPreload(interLatin),
      fontPreload(frauncesLatin),
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
