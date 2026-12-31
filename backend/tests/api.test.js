import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";
import Url from "../models/Url.js";
import Counter from "../models/Counter.js";

// An in-memory stand-in for MongoDB, so tests need no database
const db = new Map();
let seq = 0;
Counter.findByIdAndUpdate = async () => ({ seq: ++seq });
Url.create = async (data) => {
  if (db.has(data.shortId)) throw { code: 11000 };
  const doc = new Url(data);
  db.set(data.shortId, doc);
  return doc;
};
Url.findOne = async ({ shortId }) => db.get(shortId) ?? null;
Url.exists = Url.findOne;
Url.updateOne = async ({ shortId }, changes) =>
  Object.assign(db.get(shortId), changes);
Url.findOneAndUpdate = async ({ shortId }, { $inc }) => {
  const url = db.get(shortId);
  if (!url || (url.expiresAt && url.expiresAt <= new Date())) return null;
  for (const [field, n] of Object.entries($inc)) {
    if (field.startsWith("daily.")) {
      const day = field.slice(6);
      url.daily.set(day, (url.daily.get(day) ?? 0) + n);
    } else url[field] += n;
  }
  return url;
};

let server, base, key;
before(() => {
  process.env.BASE_URL = "http://short.test";
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const send = (path, body, method = "POST", headers = {}) =>
  fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const open = (path) => fetch(base + path, { redirect: "manual" });
const shorten = (body) => send("/shorten", body);

test("creates a link with an alias only once", async () => {
  const body = { originalUrl: "https://example.com/a", alias: "my-link" };
  const first = await shorten(body);
  assert.equal(first.status, 200);
  key = (await first.json()).statsKey;
  assert.equal((await shorten(body)).status, 409);
});

test("creates a 10 character code without an alias", async () => {
  const res = await shorten({ originalUrl: "https://example.com" });
  assert.equal((await res.json()).shortId.length, 10);
});

test("rejects unwanted URLs", async () => {
  for (const originalUrl of [
    "javascript:alert(1)",
    "http://short.test/abc",
    "https://bit.ly/abc",
    "https://user:pass@example.com",
  ]) {
    assert.equal((await shorten({ originalUrl })).status, 400, originalUrl);
  }
});

test("redirects and counts clicks and QR scans", async () => {
  assert.equal((await open("/my-link")).status, 302);
  await open("/my-link?src=qr");
  const res = await fetch(`${base}/api/stats/my-link`, {
    headers: { "x-stats-key": key },
  });
  const stats = await res.json();
  assert.equal(stats.clicks, 2);
  assert.equal(stats.qrClicks, 1);
});

test("edits the destination only with the right key", async () => {
  const body = { originalUrl: "https://example.org/new" };
  const edit = (k) =>
    send("/api/links/my-link", body, "PATCH", { "x-stats-key": k });
  assert.equal((await edit("wrong")).status, 404);
  assert.equal((await edit(key)).status, 200);
  const res = await open("/my-link");
  assert.equal(res.headers.get("location"), body.originalUrl);
});

test("preview shows the destination without counting a click", async () => {
  const clicks = db.get("my-link").clicks;
  const res = await open("/my-link+");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /example\.org\/new/);
  assert.equal(db.get("my-link").clicks, clicks);
});

test("shows pages for expired and missing links", async () => {
  db.get("my-link").expiresAt = new Date(Date.now() - 1000);
  assert.equal((await open("/my-link")).status, 410);
  assert.equal((await open("/nothing")).status, 404);
});
