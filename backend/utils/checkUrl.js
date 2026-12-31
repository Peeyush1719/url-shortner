const SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "is.gd",
  "ow.ly",
  "rebrand.ly",
  "cutt.ly",
];

// Ask Google Safe Browsing (non-commercial use only) about a URL
async function isUnsafe(url) {
  const key = process.env.SAFE_BROWSING_API_KEY;
  if (!key) return false;

  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          client: { clientId: "url-shortener", clientVersion: "1.0.0" },
          threatInfo: {
            threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: [{ url }],
          },
        }),
      }
    );
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    return Boolean(data.matches?.length);
  } catch (error) {
    // If Google cannot be reached, allow the link instead of breaking the app
    console.warn("Safe Browsing check failed:", error.message);
    return false;
  }
}

// Returns an error message, or null if the URL is acceptable
export async function checkUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "Enter a valid http or https URL";
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return "Enter a valid http or https URL";
  }
  if (value.length > 2048) return "This URL is too long";
  if (url.username || url.password) {
    return "URLs containing a username or password are not allowed";
  }

  const host = url.hostname.replace(/\.$/, "").replace(/^www\./, "");
  const own = process.env.BASE_URL && new URL(process.env.BASE_URL).host;
  if (url.host === own) return "You cannot shorten a link from this site";
  if (SHORTENERS.includes(host)) {
    return "Links from other URL shorteners are not allowed";
  }
  if (await isUnsafe(url.href)) return "This URL is reported as unsafe";

  return null;
}
