import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z
    .string()
    .default("6767")
    .transform((val) => Number(val)),
  DATABASE_URL: z.string().url(),
  // Password of the admin app. The admin routes are off without it.
  ADMIN_KEY: z.string().min(8).optional(),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default("")
    .transform((val) => val.split(",").map((origin) => origin.trim()).filter(Boolean)),
});

export type EnvSchema = z.infer<typeof envSchema>;
