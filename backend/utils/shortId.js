import crypto from "crypto";
import Counter from "../models/Counter.js";

const CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function toBase62(num) {
  let result = "";
  do {
    result = CHARS[num % 62] + result;
    num = Math.floor(num / 62);
  } while (num > 0);
  return result;
}

// Random characters make the next code hard to guess
function randomSuffix(length = 4) {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += CHARS[crypto.randomInt(CHARS.length)];
  }
  return result;
}

export async function generateShortId() {
  const counter = await Counter.findByIdAndUpdate(
    "url",
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return toBase62(1_000_000_000 + counter.seq) + randomSuffix();
}
