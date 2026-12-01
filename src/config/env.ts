import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const durationPattern = /^\d+(ms|s|m|h|d|w)$/i;

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    HOST: z.string().trim().min(1).default("http://localhost"),
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters long"),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, "JWT_REFRESH_SECRET must be at least 32 characters long"),
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .regex(durationPattern, "JWT_ACCESS_EXPIRES_IN must be a valid duration (e.g., 15m)")
      .default("15m"),
    JWT_REFRESH_EXPIRES_IN: z
      .string()
      .regex(durationPattern, "JWT_REFRESH_EXPIRES_IN must be a valid duration (e.g., 7d)")
      .default("7d"),
    DATA_FILE_PATH: z.string().trim().min(1).default("data/products.json"),
    CORS_ORIGIN: z.string().trim().min(1).default("http://localhost:3000"),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_REFRESH_SECRET"],
        message: "JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  resolvedDataFilePath: path.resolve(process.cwd(), parsed.data.DATA_FILE_PATH),
} as const;
