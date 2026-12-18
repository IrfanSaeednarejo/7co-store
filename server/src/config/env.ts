import "dotenv/config";
import { z } from "zod";

const optionalMongoUri = z
  .string()
  .refine((value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"), {
    message: "MONGODB_URI must use mongodb:// or mongodb+srv://",
  })
  .optional();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z.string().url().default("http://localhost:3000"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    MONGODB_URI: optionalMongoUri,
    ADMIN_SESSION_SECRET: z.string().min(32).optional(),
    ADMIN_SESSION_HOURS: z.coerce.number().int().min(1).max(24).default(8),
    ADMIN_IDLE_MINUTES: z.coerce.number().int().min(5).max(60).default(30),
    CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
    CLOUDINARY_API_KEY: z.string().min(1).optional(),
    CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  })
  .superRefine((value, context) => {
    const cloudinaryValues = [
      value.CLOUDINARY_CLOUD_NAME,
      value.CLOUDINARY_API_KEY,
      value.CLOUDINARY_API_SECRET,
    ];
    const configuredCount = cloudinaryValues.filter(Boolean).length;

    if (configuredCount > 0 && configuredCount < cloudinaryValues.length) {
      context.addIssue({
        code: "custom",
        path: ["CLOUDINARY_CLOUD_NAME"],
        message: "Set all three Cloudinary variables together.",
      });
    }
  });

export type ServerEnv = z.infer<typeof envSchema>;

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const fields = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Invalid server environment:\n${fields.join("\n")}`);
}

export const env: ServerEnv = result.data;
