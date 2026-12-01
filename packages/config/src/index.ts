import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_NAME: z.string().default("EducationOS"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Colombo"),
  DEFAULT_CURRENCY: z.string().default("LKR"),
  DEFAULT_LOCALE: z.enum(["en", "ta", "si"]).default("en"),

  APP_URL: z.string().url().default("http://localhost:3100"),
  API_URL: z.string().url().default("http://localhost:4100"),
  EXTERNAL_API_URL: z.string().optional().default(""),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4100),
  WEB_PORT: z.coerce.number().int().min(1).max(65535).default(3100),

  SUPER_ADMIN_EMAIL: z.string().default("laxsan732@gmail.com"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),

  DATABASE_URL: z
    .string()
    .min(1)
    .default(
      "postgresql://education_os_app:education_os_dev_password@127.0.0.1:5439/education_os_dev",
    ),
  DATABASE_ADMIN_URL: z.string().optional(),

  AUTH_SECRET: z
    .string()
    .min(32, "AUTH_SECRET must be at least 32 characters")
    .default("dev-only-change-me-education-os-auth-secret-minimum-32-chars"),
  INTERNAL_API_SECRET: z
    .string()
    .min(32, "INTERNAL_API_SECRET must be at least 32 characters")
    .default("dev-only-change-me-internal-api-secret-minimum-32-chars"),

  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(500).default(5000),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),

  STORAGE_PROVIDER: z.enum(["mock", "s3"]).default("mock"),
  STORAGE_ENDPOINT: z.string().optional().default(""),
  STORAGE_BUCKET: z.string().default("education-os-private"),
  STORAGE_ACCESS_KEY: z.string().optional().default(""),
  STORAGE_SECRET_KEY: z.string().optional().default(""),

  WEB_PUSH_PUBLIC_KEY: z.string().optional().default(""),
  WEB_PUSH_PRIVATE_KEY: z.string().optional().default(""),
  WEB_PUSH_SUBJECT: z.string().optional().default("mailto:alerts@educationos.local"),

  SMS_PROVIDER: z.enum(["mock", "twilio", "notify_lk"]).default("mock"),
  SMS_API_KEY: z.string().optional().default(""),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional().default(""),
  EMAIL_PROVIDER: z.enum(["mock", "resend", "smtp"]).default("mock"),
  EMAIL_PROVIDER_API_KEY: z.string().optional().default(""),
  PAYMENT_PROVIDER: z.enum(["mock", "payhere", "stripe"]).default("mock"),
  PAYMENT_PROVIDER_API_KEY: z.string().optional().default(""),

  AI_VOICE_API_URL: z.string().optional().default(""),
  AI_VOICE_API_KEY: z.string().optional().default(""),
  SIP_GATEWAY_URL: z.string().optional().default(""),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  if (source === process.env && cachedEnv) {
    return cachedEnv;
  }
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.AUTH_SECRET.startsWith("dev-only-")
  ) {
    throw new Error("AUTH_SECRET must not use the default development value in production");
  }
  if (source === process.env) {
    cachedEnv = parsed.data;
  }
  return parsed.data;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
