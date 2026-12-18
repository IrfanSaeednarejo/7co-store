import { model, Schema } from "mongoose";

const adminUserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin"], default: "admin", required: true },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

const adminSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    adminId: { type: Schema.Types.ObjectId, required: true, ref: "AdminUser", index: true },
    expiresAt: { type: Date, required: true },
    idleExpiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
adminSessionSchema.index({ idleExpiresAt: 1 }, { expireAfterSeconds: 0 });

const loginAttemptSchema = new Schema({
  _id: { type: String, required: true },
  attempts: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});
loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminUser = model("AdminUser", adminUserSchema);
export const AdminSession = model("AdminSession", adminSessionSchema);
export const AdminLoginAttempt = model("AdminLoginAttempt", loginAttemptSchema);
