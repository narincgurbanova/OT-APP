// server.js (full replacement)
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";

const app = express();
const isProd = process.env.NODE_ENV === "production";

// Trust proxy + hide fingerprint
app.set("trust proxy", 1);
app.disable("x-powered-by");

// CORS allowlist (add more origins if you need)
const allowlist = [
  `https://${process.env.REPLIT_DEV_DOMAIN || ""}`.replace(/\/$/, ""),
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);                 // same-origin/curl
    if (allowlist.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS"));
  },
  credentials: true
}));

// Rate limit
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

// CSP (dev allows inline/eval; prod is strict)
const devDirectives = {
  "default-src": ["'self'"],
  "connect-src": ["'self'", "ws:", "wss:"],
  "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
  "style-src": ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
  "font-src": ["'self'", "fonts.gstatic.com"],
  "img-src": ["'self'", "data:", "blob:"],
  "worker-src": ["'self'", "blob:"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "report-uri": ["/api/csp-report"]
};

const prodDirectives = {
  "default-src": ["'self'"],
  "connect-src": ["'self'"],
  "script-src": ["'self'"], // no inline/eval in production
  "style-src": ["'self'", "fonts.googleapis.com"],
  "font-src": ["'self'", "fonts.gstatic.com"],
  "img-src": ["'self'"],
  "worker-src": ["'self'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "report-uri": ["/api/csp-report"]
};

app.use(helmet({
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "same-origin" },
  frameguard: { action: "deny" }, // X-Frame-Options: DENY
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  contentSecurityPolicy: { useDefaults: true, directives: isProd ? prodDirectives : devDirectives }
}));

app.use(express.json());

// Routes
app.get("/", (_req, res) =>
  res.send(`✅ Secure server running (${isProd ? "production" : "development"})`)
);
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/status", (_req, res) => res.json({ status: "ok" }));
app.get("/version", (_req, res) => res.json({ version: "1.0.0" }));
app.get("/api", (_req, res) => res.json({ message: "API root OK" }));
app.post("/api/csp-report", (req, res) => { console.warn("CSP Violation:", req.body); res.status(204).end(); });

// Start
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server listening on port ${PORT} (${isProd ? "prod" : "dev"})`);
});

// Graceful shutdown
process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT",  () => server.close(() => process.exit(0)));
