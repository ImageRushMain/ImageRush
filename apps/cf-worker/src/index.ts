import { Hono } from "hono";
import { cors } from "hono/cors";
import { templatesRouter } from "./controllers/templates";
import { fontsRouter } from "./controllers/fonts";
import { backgroundsRouter } from "./controllers/backgrounds";
import { billingRouter } from "./controllers/billing";
import { creditsRouter } from "./controllers/credits";
import { presetsRouter } from "./controllers/presets";
import { avatarsRouter } from "./controllers/avatars";

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  JWT_SECRET: string;
  STRIPE_WEBHOOK_SECRET: string;
  ALLOWED_ORIGINS?: string;
}

export interface Variables {
  jwtPayload: any; 
  userId: string;
  tenantId: string;
}

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use(
  "/*",
  cors({
    origin: (origin, c) => {
      const allowedOrigins = (c.env?.ALLOWED_ORIGINS || "https://imagerush.com,http://localhost:3000,http://localhost:3001").split(",");
      if (!origin) return allowedOrigins[0];
      return allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
    },
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
    credentials: true,
  })
);

app.get("/health", (c) => c.json({ status: "healthy", timestamp: Date.now() }));

app.route("/api/v1/templates", templatesRouter);
app.route("/api/v1/fonts", fontsRouter);
app.route("/api/v1/backgrounds", backgroundsRouter);
app.route("/api/v1/billing", billingRouter);
app.route("/api/v1/credits", creditsRouter);
app.route("/api/v1/presets", presetsRouter);
app.route("/api/v1/avatars", avatarsRouter);

// Global 404 handler — ensures all unmatched routes return JSON (not Hono's default HTML)
app.notFound((c) => c.json({ success: false, error: "Route not found" }, 404));

// Global error handler — catches any unhandled exceptions and returns a safe JSON response
app.onError((err, c) => {
  console.error("[worker] Unhandled error:", err.message);
  return c.json({ success: false, error: "Internal server error" }, 500);
});

export default app;
