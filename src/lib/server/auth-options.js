// Shared Better Auth options (no runtime bindings), so the Worker and the admin
// bootstrap script agree on the model mapping and the password format.
import { username } from "better-auth/plugins";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/;

// Better Auth endpoints the app uses. Everything else (public sign-up,
// update-user, change-email, password reset without e-mail delivery, ...) is
// rejected by src/app/api/auth/[...all]/route.js, so invite codes and the
// admin flag cannot be bypassed.
export const ALLOWED_AUTH_ENDPOINTS = new Set([
  "GET /get-session",
  "POST /sign-in/username",
  "POST /sign-out",
  "POST /change-password",
  "GET /ok",
  "GET /error",
]);

export function authModelOptions() {
  return {
    user: {
      modelName: "users",
      fields: {
        emailVerified: "email_verified",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      additionalFields: {
        isAdmin: { type: "boolean", fieldName: "is_admin", input: false, required: false, defaultValue: false },
      },
      changeEmail: { enabled: false },
      deleteUser: { enabled: false },
    },
    session: {
      modelName: "auth_session",
      expiresIn: SESSION_MAX_AGE_SECONDS,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    account: {
      modelName: "auth_account",
      accountLinking: { enabled: false },
    },
    verification: { modelName: "auth_verification" },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "auth_rate_limit",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/username": { window: 60, max: 10 },
        "/change-password": { window: 60, max: 5 },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      autoSignIn: false,
      requireEmailVerification: false,
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
        schema: { user: { fields: { displayUsername: "display_username" } } },
      }),
    ],
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
  };
}

/** Synthetic, never-shown e-mail Better Auth requires (CHECK in migrations/0001). */
export function syntheticEmail(userId) {
  return `${userId}@users.invalid`;
}
