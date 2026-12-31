import express from "express";
import cors from "cors";
import urlRoutes from "./routes/url.js";

const app = express();

// Render runs behind a proxy; needed to rate limit each visitor separately
app.set("trust proxy", 1);

app.use(
  cors({
    origin: [
  "http://localhost:5173",
  "https://url-shortner-tau-three.vercel.app",
  "https://url-shortner-mauve-xi.vercel.app",
  "https://url-shortner-xi-brown.vercel.app",
],
    methods: ["GET", "POST", "PATCH"],
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));
app.use("/", urlRoutes);

// Bad JSON and other unexpected errors
app.use((err, req, res, _next) => {
  res.status(err.status || 500).json({ error: "Invalid request" });
});

export default app;
