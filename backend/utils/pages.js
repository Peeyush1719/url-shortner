const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const page = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
         background: #1d232a; color: #eef; font-family: system-ui, sans-serif; }
  main { max-width: 32rem; padding: 2rem; text-align: center; overflow-wrap: anywhere; }
  a { color: #8b93ff; }
</style>
</head>
<body><main><h1>${title}</h1>${body}</main></body>
</html>`;

export const messagePage = (title, message) =>
  page(title, `<p>${message}</p>`);

export const previewPage = (shortId, destination) =>
  page(
    "Link preview",
    `<p>This short link goes to:</p>
     <p><strong>${escapeHtml(destination)}</strong></p>
     <p>Open it only if you trust this address.</p>
     <p><a href="/${encodeURIComponent(shortId)}" rel="noreferrer">Continue</a></p>`
  );
