# 🔗 URL Shortener with Editable QR Codes

Create a short link and QR code, then change where it goes at any time. The printed QR code stays the same.

**Live demo:** https://url-shortner-tau-three.vercel.app

![App screenshot](docs/screenshot.png)

## Features

- Editable destinations for existing short links and QR codes
- Custom aliases and link expiry (1 day, 7 days or never)
- Click analytics: total, QR scans and a 7-day chart
- Preview page: add `+` to a short link to see where it goes
- Safety: rate limiting, blocked shorteners and optional Google Safe Browsing checks
- Recent links saved in the browser

## Tech stack

React, Vite, Tailwind CSS, DaisyUI, Node.js, Express, MongoDB (Mongoose)

## How it works

- **Short codes:** an atomic MongoDB counter is written in Base62, followed by 4 random characters. The counter avoids repeats and the random part makes codes hard to guess.
- **Ownership without accounts:** each link gets a secret key, stored in your browser. It is needed to view stats or edit the link.
- **Cleanup:** a TTL index deletes links 30 days after they expire.

## Run locally

Needs Node.js 20.19 or newer and MongoDB.

```bash
git clone https://github.com/Peeyush1719/url-shortner.git
cd url-shortner
```

In one terminal, copy `backend/.env.example` to `backend/.env`, fill it in, then:

```bash
cd backend
npm install
npm run dev
```

In a second terminal, copy `frontend/.env.example` to `frontend/.env`, then:

```bash
cd frontend
npm install
npm run dev
```

Run the backend tests with `npm test` inside `backend`.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/shorten` | Create a link: `originalUrl`, optional `alias` and `expiresIn` (`1d`, `7d`, `never`) |
| GET | `/:shortId` | Redirect |
| GET | `/:shortId+` | Preview the destination |
| GET | `/api/stats/:shortId` | Analytics (header `x-stats-key`) |
| PATCH | `/api/links/:shortId` | Change the destination (header `x-stats-key`) |

## Limitations

- Stats and editing work only in the browser that created the link.
- Rate limits are kept in memory, per server.
- Safety checks cannot catch every malicious site. If Google cannot be reached, the link is allowed.

## Author

**Peeyush**: [GitHub](https://github.com/Peeyush1719) · [LinkedIn](https://www.linkedin.com/in/peeyush1719)
