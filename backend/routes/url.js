import crypto from "crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import Url from "../models/Url.js";
import { generateShortId } from "../utils/shortId.js";
import { checkUrl } from "../utils/checkUrl.js";
import { messagePage, previewPage } from "../utils/pages.js";

const router = express.Router();

const ALIAS_PATTERN = /^[A-Za-z0-9_-]{3,30}$/;
const RESERVED = ["shorten", "api", "admin", "login"];
const EXPIRY_DAYS = { "1d": 1, "7d": 7, never: null };

// Calendar day in India, e.g. "2026-12-31"
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date()
  );

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    message: message ?? { error: "Too many requests. Try again in a minute." },
  });

const isExpired = (url) => url.expiresAt && url.expiresAt <= new Date();

// Stats and editing need the secret key given when the link was created
async function findOwnLink(req) {
  const url = await Url.findOne({ shortId: req.params.shortId });
  return url?.statsKey && req.get("x-stats-key") === url.statsKey ? url : null;
}

const sendNotFound = (res) =>
  res.status(404).send(messagePage("Link not found", "Check the address and try again."));

const sendExpired = (res) =>
  res.status(410).send(messagePage("Link expired", "This short link is no longer active."));

router.post("/shorten", limiter(20), async (req, res) => {
  try {
    const { originalUrl, alias, expiresIn = "never" } = req.body ?? {};

    if (!originalUrl) {
      return res.status(400).json({ error: "URL is required" });
    }
    const problem = await checkUrl(originalUrl);
    if (problem) return res.status(400).json({ error: problem });

    const custom = typeof alias === "string" ? alias.trim() : "";
    if (custom && !ALIAS_PATTERN.test(custom)) {
      return res.status(400).json({
        error: "Alias must be 3-30 letters, numbers, - or _",
      });
    }
    if (RESERVED.includes(custom.toLowerCase())) {
      return res.status(400).json({ error: "This alias is reserved" });
    }

    if (!Object.hasOwn(EXPIRY_DAYS, expiresIn)) {
      return res.status(400).json({ error: "Invalid expiry option" });
    }
    const days = EXPIRY_DAYS[expiresIn];
    const expiresAt = days ? new Date(Date.now() + days * 86_400_000) : null;
    const statsKey = crypto.randomBytes(16).toString("hex");

    let url;
    // The unique index on shortId rejects duplicates (error code 11000)
    for (let attempt = 0; !url && attempt < 3; attempt++) {
      try {
        const shortId = custom || (await generateShortId());
        url = await Url.create({
          shortId,
          originalUrl,
          expiresAt,
          statsKey,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        if (custom) {
          return res.status(409).json({ error: "This alias is already taken" });
        }
      }
    }
    if (!url) throw new Error("Could not generate a unique short ID");

    res.json({
      shortId: url.shortId,
      shortUrl: `${process.env.BASE_URL}/${url.shortId}`,
      expiresAt,
      statsKey,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/api/stats/:shortId", limiter(60), async (req, res) => {
  try {
    const url = await findOwnLink(req);
    // Same reply for a missing link and a wrong key
    if (!url) return res.status(404).json({ error: "Stats not found" });

    res.json({
      originalUrl: url.originalUrl,
      clicks: url.clicks,
      qrClicks: url.qrClicks ?? 0,
      daily: Object.fromEntries(url.daily ?? []),
      expiresAt: url.expiresAt,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/api/links/:shortId", limiter(10), async (req, res) => {
  try {
    const url = await findOwnLink(req);
    if (!url) return res.status(404).json({ error: "Link not found" });
    if (isExpired(url)) {
      return res.status(410).json({ error: "This link has expired" });
    }

    const { originalUrl } = req.body ?? {};
    if (!originalUrl) {
      return res.status(400).json({ error: "URL is required" });
    }
    // A new destination gets the same checks as a new link
    const problem = await checkUrl(originalUrl);
    if (problem) return res.status(400).json({ error: problem });

    await Url.updateOne({ shortId: url.shortId }, { originalUrl });
    res.json({ originalUrl });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Server error" });
  }
});

const tooMany = messagePage("Too many requests", "Try again in a minute.");

router.get("/:shortId", limiter(100, tooMany), async (req, res) => {
  try {
    let { shortId } = req.params;

    // Adding + to a short link shows where it goes without opening it
    if (shortId.endsWith("+")) {
      shortId = shortId.slice(0, -1);
      const url = await Url.findOne({ shortId });
      if (!url) return sendNotFound(res);
      if (isExpired(url)) return sendExpired(res);
      return res.send(previewPage(shortId, url.originalUrl));
    }

    const inc = { clicks: 1, [`daily.${today()}`]: 1 };
    if (req.query.src === "qr") inc.qrClicks = 1;

    // Only count and redirect if the link has not expired
    const url = await Url.findOneAndUpdate(
      {
        shortId,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      },
      { $inc: inc }
    );

    if (!url) {
      return (await Url.exists({ shortId }))
        ? sendExpired(res)
        : sendNotFound(res);
    }

    return res.redirect(url.originalUrl);
  } catch (error) {
    console.log(error);
    res.status(500).send(messagePage("Something went wrong", "Please try again."));
  }
});

export default router;
