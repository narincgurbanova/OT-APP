#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-5000}"
APP_URL="https://${REPLIT_DEV_DOMAIN:-}"
PKG="${PWD}/package.json"

say(){ printf "\n\033[1;36m▶ %s\033[0m\n" "$*"; }
ok(){  printf "\033[1;32m✓ %s\033[0m\n" "$*"; }
err(){ printf "\033[1;31m✗ %s\033[0m\n" "$*"; }

ensure_pkg(){ [[ -f "$PKG" ]] || npm init -y >/dev/null; }

killport(){
  say "Freeing port ${PORT}"
  ss -ltnp 2>/dev/null | awk -v p=":${PORT}" '$4 ~ p {print $NF}' \
  | sed -E 's/.*pid=([0-9]+).*/\1/' | xargs -r kill -9 || true
  ok "Port ${PORT} cleared"
}

harden_server(){
  say "Replacing server.js with secure (Helmet+CORS+RateLimit, dev/prod aware)"
  cat > server.js <<'EOF'
// server.js
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";

const app = express();
const isProd = process.env.NODE_ENV === "production";

app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowlist = [
  `https://${process.env.REPLIT_DEV_DOMAIN || ""}`.replace(/\/$/, ""),
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (allowlist.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS"));
  },
  credentials: true
}));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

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
  "script-src": ["'self'"],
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
  frameguard: { action: "deny" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  contentSecurityPolicy: { useDefaults: true, directives: isProd ? prodDirectives : devDirectives }
}));

app.use(express.json());

app.get("/", (_req, res) => res.send(`✅ Secure server running (${isProd ? "production" : "development"})`));
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/status", (_req, res) => res.json({ status: "ok" }));
app.get("/version", (_req, res) => res.json({ version: "1.0.0" }));
app.get("/api", (_req, res) => res.json({ message: "API root OK" }));
app.post("/api/csp-report", (req, res) => { console.warn("CSP Violation:", req.body); res.status(204).end(); });

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server listening on port ${PORT} (${isProd ? "prod" : "dev"})`);
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT",  () => server.close(() => process.exit(0)));
EOF

  ok "server.js written"
  ensure_pkg
  npm pkg set type="module" >/dev/null
  npm pkg set scripts.start="node server.js" >/dev/null
  npm i express helmet cors express-rate-limit >/dev/null
  ok "deps installed"
}

set_start_prod(){ ensure_pkg; npm pkg set scripts.start="NODE_ENV=production node server.js" >/dev/null; ok "start=prod"; }
set_start_dev(){  ensure_pkg; npm pkg set scripts.start="node server.js" >/dev/null; ok "start=dev"; }

migrate_fix(){
  say "Creating idempotent migration (adds jobs.type & evidence.kind)"
  cat > fix_schema.sql <<'SQL'
ALTER TABLE IF EXISTS jobs     ADD COLUMN IF NOT EXISTS type TEXT;
ALTER TABLE IF EXISTS evidence ADD COLUMN IF NOT EXISTS kind TEXT;
UPDATE jobs     SET type = COALESCE(type, 'scheduled') WHERE type IS NULL;
UPDATE evidence SET kind = COALESCE(kind, 'system')    WHERE kind IS NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_type     ON jobs(type);
CREATE INDEX IF NOT EXISTS idx_evidence_kind ON evidence(kind);
SQL

  if command -v psql >/dev/null 2>&1; then :; else
    nix-env -iA nixpkgs.postgresql >/dev/null 2>&1 || true
  fi

  if [[ -n "${DATABASE_URL:-}" ]]; then
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f fix_schema.sql
  elif [[ -n "${PGHOST:-}" && -n "${PGUSER:-}" && -n "${PGDATABASE:-}" ]]; then
    psql -h "${PGHOST}" -p "${PGPORT:-5432}" -U "${PGUSER}" -d "${PGDATABASE}" -v ON_ERROR_STOP=1 -f fix_schema.sql
  elif [[ -f .env ]] && grep -q '^DATABASE_URL=' .env; then
    DBURL="$(grep '^DATABASE_URL=' .env | sed 's/^DATABASE_URL=//')"
    psql "$DBURL" -v ON_ERROR_STOP=1 -f fix_schema.sql
  else
    err "Cannot determine database connection. Export DATABASE_URL and re-run."
    exit 1
  fi
  ok "migration applied"
}

start(){ killport; npm start; }

verify(){
  say "Local"
  curl -s -o /dev/null -w "LOCAL %{http_code} in %{time_total}s\n" "http://127.0.0.1:${PORT}/"
  say "Public"
  echo "$APP_URL"
  curl -s -o /dev/null -w "PUBLIC %{http_code} in %{time_total}s\n" "$APP_URL/"
  say "Health"
  for p in /health /api /status /version; do
    printf "%-9s -> " "$p"; curl -s -o /dev/null -w "%{http_code}\n" "$APP_URL$p"
  done
  say "Headers"
  curl -sI "$APP_URL/" | egrep -i 'content-security-policy|strict-transport-security|x-frame-options|referrer-policy|x-content-type-options|cross-origin-'
}

usage(){
cat <<USAGE
Usage: ./agent.sh <command>

Commands:
  harden         Replace server.js (Helmet,CORS,rate-limit) + install deps
  start          Kill old process on \$PORT and npm start
  verify         Curl local/public and show key security headers
  prod           Set start script to NODE_ENV=production
  dev            Set start script to development
  migrate-fix    Add missing columns: jobs.type, evidence.kind (idempotent)
  killport       Free port \$PORT
USAGE
}

case "${1:-}" in
  harden)        harden_server ;;
  start)         start ;;
  verify)        verify ;;
  prod)          set_start_prod ;;
  dev)           set_start_dev ;;
  migrate-fix)   migrate_fix ;;
  killport)      killport ;;
  *) usage ;;
esac
