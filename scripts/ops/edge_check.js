// What only the real host can show about the data answers: compression at the edge, a 304 for a repeated request,
// the edge cache and the data pin (review A15-17; docs/RELEASING.md §5, step 5).
// Use: on https://vani-atlas.lovable.app, signed in as an approved reader, open the browser's console, paste this whole
// file and press Enter. It only reads (GET requests with the reader's own pass cookie, as the app makes them) and
// prints one row per data file; copy the table into the release notes.
//   encoding     content-encoding of the answer (want br or gzip for JSON)
//   etag         the validator the host sends (none = a repeated request downloads the file again)
//   repeat       the status of the same request with If-None-Match (want 304)
//   cache 1 / 2  X-Data-Cache of a first and a second request (want HIT on the second)
//   ref          X-Data-Ref: the first characters of the pinned data commit (want the pin of the release)
(async () => {
  const files = ['/index/letters.json', '/corpus/stage3/verses/BG/BG_2_13.json', '/pagefind/pagefind-entry.json'];
  const rows = [];
  for (const path of files) {
    const row = { path };
    try {
      const a = await fetch(path, { cache: 'no-store' });
      const etag = a.headers.get('etag');
      Object.assign(row, {
        status: a.status,
        encoding: a.headers.get('content-encoding') || '(none)',
        etag: etag || '(none)',
        'cache 1': a.headers.get('x-data-cache') || '(none)',
        ref: a.headers.get('x-data-ref') || '(none)',
        'cache-control': a.headers.get('cache-control') || '(none)',
      });
      await a.arrayBuffer();
      const b = await fetch(path, { cache: 'no-store' });
      row['cache 2'] = b.headers.get('x-data-cache') || '(none)';
      await b.arrayBuffer();
      if (etag) {
        const c = await fetch(path, { cache: 'no-store', headers: { 'If-None-Match': etag } });
        row.repeat = c.status;
      } else row.repeat = '(no etag)';
    } catch (e) {
      row.error = String(e);
    }
    rows.push(row);
  }
  console.table(rows);
  console.log(JSON.stringify({ at: new Date().toISOString(), host: location.host, rows }, null, 1));
})();
