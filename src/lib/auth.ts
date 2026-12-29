import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { v7 as uuidv7 } from "uuid";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";
import { env } from "./env";

const verifyByEmail = env().APP_MODE !== "desktop";

export const auth = betterAuth({
  secret: env().BETTER_AUTH_SECRET,
  baseURL: env().BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: { database: { generateId: () => uuidv7() } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: verifyByEmail,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendEmail(user.email, "Reset your BizPilot password", url),
  },
  emailVerification: {
    sendOnSignUp: verifyByEmail,
    sendOnSignIn: verifyByEmail,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) =>
      sendEmail(user.email, "Verify your BizPilot email", url),
  },
  rateLimit: { enabled: true, storage: "database" },
  plugins: [nextCookies()], // keep last
});
