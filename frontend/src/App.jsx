import { useState } from "react";
import axios from "axios";
import QRCode from "react-qr-code";
import QRCodeGenerator from "qrcode";
import RecentLinks from "./RecentLinks.jsx";
import { loadLinks, saveLinks } from "./storage.js";

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;

function App() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [error, setError] = useState("");
  const [expiresIn, setExpiresIn] = useState("never");
  const [links, setLinks] = useState(loadLinks);
  const [slow, setSlow] = useState(false);

  const updateLinks = (next) => {
    setLinks(next);
    saveLinks(next);
  };
  const [shortUrl, setShortUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [qrImage, setQrImage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleShorten = async (e) => {
    e.preventDefault();
    if (!url || loading) return;
    setLoading(true);
    setError("");
    setShortUrl("");
    setQrImage("");
    // A free server can take a while to wake up
    const timer = setTimeout(() => setSlow(true), 4000);

    try {
      const res = await axios.post(`${API_BASE_URL}/shorten`, {
        originalUrl: url,
        alias,
        expiresIn,
      });

      const newShortUrl = res.data.shortUrl;
      setShortUrl(newShortUrl);
      setCopied(false);

      const { shortId, statsKey, expiresAt } = res.data;
      const entry = { shortId, shortUrl: newShortUrl, statsKey, expiresAt, originalUrl: url };
      const next = [entry, ...links].slice(0, 5);
      updateLinks(next);

      const qr = await QRCodeGenerator.toDataURL(`${newShortUrl}?src=qr`);
      setQrImage(qr);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      clearTimeout(timer);
      setSlow(false);
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-6">
      <header className="text-center">
        <h1 className="text-4xl font-bold">URL SHORTENER</h1>
        <p className="mt-2 opacity-70">
          Short links and QR codes you can edit anytime
        </p>
      </header>
      <form
        onSubmit={handleShorten}
        className="flex flex-col gap-3 w-full max-w-3xl"
      >
        <input
          type="text"
          className="input input-success w-full"
          placeholder="Enter long URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <input
          type="text"
          className="input w-full"
          placeholder="Custom alias (optional), e.g. my-resume"
          maxLength={30}
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
        />
        <label className="flex items-center gap-3">
          <span className="shrink-0">Link expires</span>
          <select
            className="select w-full"
            value={expiresIn}
            onChange={(e) => setExpiresIn(e.target.value)}
          >
            <option value="never">Never</option>
            <option value="1d">After 1 day</option>
            <option value="7d">After 7 days</option>
          </select>
        </label>
        {error && (
          <p role="alert" className="text-error text-sm">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="btn btn-primary w-full sm:auto"
          disabled={loading}
        >
          {loading ? "Shortening..." : "Shorten"}
        </button>
        {slow && (
          <p className="text-center text-sm opacity-70">
            Waking up the server. This can take a minute.
          </p>
        )}
      </form>
      {shortUrl && (
        <div className="flex flex-col items-center max-w-3xl w-full">
          <p className="font-medium mb-2">Your short link:</p>
          <a
            className="link link-primary break-all"
            target="_blank"
            href={shortUrl}
          >
            {shortUrl}
          </a>
          <button
            onClick={handleCopy}
            className={`btn mt-2 w-full ${
              copied ? "btn-success" : "btn-secondary"
            }`}
          >
            {copied ? "Copied!" : "Copy"}
          </button>

          <div className="bg-white p-4 rounded-lg shadow mt-6">
            <p className="mb-2 text-center font-semibold text-gray-800">
              Scan QR Code:
            </p>
            <QRCode value={`${shortUrl}?src=qr`} size={180} />
          </div>
          {qrImage && (
            <a
              className="btn btn-accent mt-3 w-full"
              download="qr-code.png"
              href={qrImage}
            >
              Download QR Code
            </a>
          )}
        </div>
      )}
      <RecentLinks links={links} onChange={updateLinks} />
    </div>
  );
}

export default App;
