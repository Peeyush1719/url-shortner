import { useCallback, useEffect, useState } from "react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;

// The last 7 days as "YYYY-MM-DD", matching the backend
function lastSevenDays() {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
  return Array.from({ length: 7 }, (_, i) =>
    format.format(new Date(Date.now() - (6 - i) * 86_400_000))
  );
}

function Stats({ data }) {
  const days = lastSevenDays();
  const max = Math.max(1, ...days.map((day) => data.daily[day] ?? 0));

  return (
    <div className="mt-3">
      <div className="grid grid-cols-3 text-center">
        {[
          ["Total clicks", data.clicks],
          ["QR scans", data.qrClicks],
          ["Link clicks", data.clicks - data.qrClicks],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm opacity-70">{label}</p>
          </div>
        ))}
      </div>

      <p className="text-sm opacity-70 mt-4 mb-1">Last 7 days</p>
      <div className="flex gap-2">
        {days.map((day) => {
          const count = data.daily[day] ?? 0;
          return (
            <div key={day} className="flex-1 text-center text-xs">
              <div className="h-28 flex flex-col justify-end items-center">
                <span>{count}</span>
                <div
                  className="w-full max-w-10 rounded-t bg-primary"
                  style={{ height: `${(count / max) * 80}%` }}
                />
              </div>
              <span className="opacity-70">
                {day.slice(8)}/{day.slice(5, 7)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RecentLink({ link, onUpdate, onRemove }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null); // null = not editing
  const [saving, setSaving] = useState(false);

  const statsUrl = `${API_BASE_URL}/api/stats/${link.shortId}`;

  const loadStats = useCallback(
    () =>
      axios
        .get(statsUrl, { headers: { "x-stats-key": link.statsKey } })
        .then((res) => {
          setStats(res.data);
          setError("");
        })
        .catch((err) =>
          setError(err.response?.data?.error || "Could not load stats")
        ),
    [statsUrl, link.statsKey]
  );

  // Load the count now, and again when you come back to this tab
  useEffect(() => {
    loadStats();
    window.addEventListener("focus", loadStats);
    return () => window.removeEventListener("focus", loadStats);
  }, [loadStats]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/api/links/${link.shortId}`,
        { originalUrl: draft },
        { headers: { "x-stats-key": link.statsKey } }
      );
      onUpdate({ ...link, originalUrl: res.data.originalUrl });
      setDraft(null);
    } catch (err) {
      setError(err.response?.data?.error || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const expired = link.expiresAt && new Date(link.expiresAt) <= new Date();
  let expiry = "Never expires";
  if (link.expiresAt) {
    const date = new Date(link.expiresAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    expiry = `${expired ? "Expired" : "Expires"} ${date}`;
  }

  return (
    <li className="border border-base-content/20 rounded-lg p-4">
      <a
        className="link link-primary break-all"
        target="_blank"
        href={link.shortUrl}
      >
        {link.shortUrl}
      </a>
      <p className="text-sm truncate">{link.originalUrl}</p>
      <p className={`text-xs ${expired ? "text-error" : "opacity-70"}`}>
        {expiry}
      </p>

      <div className="flex flex-wrap items-center gap-2 mt-3">
        {stats && (
          <span className="badge badge-primary">
            {stats.clicks} {stats.clicks === 1 ? "click" : "clicks"}
          </span>
        )}
        <span className="grow" />
        <button
          className="btn btn-sm"
          onClick={() => {
            setOpen(!open);
            loadStats();
          }}
        >
          {open ? "Hide stats" : "Stats"}
        </button>
        <button
          className="btn btn-sm"
          disabled={expired}
          onClick={() => setDraft(draft === null ? link.originalUrl : null)}
        >
          {draft === null ? "Edit" : "Cancel"}
        </button>
        <a
          className="btn btn-sm"
          target="_blank"
          href={`${link.shortUrl}+`}
        >
          Preview
        </a>
        <button className="btn btn-sm btn-ghost" onClick={onRemove}>
          Remove
        </button>
      </div>

      {draft !== null && (
        <form onSubmit={save} className="flex gap-2 mt-3">
          <input
            aria-label="New destination"
            className="input input-sm w-full"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="btn btn-sm btn-primary" disabled={saving}>
            Save
          </button>
        </form>
      )}
      {error && <p className="text-error text-sm mt-2">{error}</p>}
      {open && stats && <Stats data={stats} />}
    </li>
  );
}

export default function RecentLinks({ links, onChange }) {
  if (links.length === 0) return null;

  return (
    <section className="w-full max-w-3xl">
      <h2 className="text-xl font-semibold mb-3">Recent links</h2>
      <ul className="flex flex-col gap-3">
        {links.map((link) => (
          <RecentLink
            key={link.shortId}
            link={link}
            onUpdate={(changed) =>
              onChange(
                links.map((l) => (l.shortId === changed.shortId ? changed : l))
              )
            }
            onRemove={() =>
              onChange(links.filter((l) => l.shortId !== link.shortId))
            }
          />
        ))}
      </ul>
    </section>
  );
}
