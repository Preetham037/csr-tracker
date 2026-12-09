import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { pool } from "./db";

export type AppRole = "ADMIN" | "PARTNERSHIP" | "OPERATIONS";

export const auth = betterAuth({
  database: pool,
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "nirmaan-hackathon-challenge1-super-secret-key-2026",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3005",
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 6,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "PARTNERSHIP",
        input: true,
      },
      department: {
        type: "string",
        required: false,
        defaultValue: "Partnerships",
        input: true,
      },
      verticalSlug: {
        type: "string",
        required: false,
        defaultValue: "all",
        input: true,
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
