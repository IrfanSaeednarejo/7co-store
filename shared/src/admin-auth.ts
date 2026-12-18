import { z } from "zod";

export const AdminEmailSchema = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((email) => email.toLowerCase());
export const AdminLoginSchema = z.strictObject({
  email: AdminEmailSchema,
  password: z.string().min(1).max(256),
});
export const AdminSessionResponseSchema = z.object({
  data: z.object({
    admin: z.object({ id: z.string(), email: AdminEmailSchema, displayName: z.string() }),
    csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    expiresAt: z.iso.datetime(),
    expiresInMs: z.number().int().nonnegative(),
  }),
});
export const adminSessionCookies = ["__Host-sevenco-admin", "sevenco-admin"] as const;
export type AdminSessionView = z.infer<typeof AdminSessionResponseSchema>["data"];
