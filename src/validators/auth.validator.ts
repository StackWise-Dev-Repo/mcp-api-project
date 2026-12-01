import { z } from "zod";

export const loginSchema = z
  .object({
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    password: z.string().min(1, "Password is required"),
  })
  .strict();

export const refreshBodySchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .optional();

export type LoginInput = z.infer<typeof loginSchema>;
