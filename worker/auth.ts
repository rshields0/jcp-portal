import { betterAuth } from "better-auth";

declare global {
  interface Env {
    BETTER_AUTH_SECRET: string;
    RESEND_API_KEY: string;
    COMPLIANCE_DOCUMENTS: R2Bucket;
  }
}

type AuthEnv = Env;

const SENDER = "JCP Soccer League <portal@mail.jcpsoccer.org>";

async function sendEmail(
  env: AuthEnv,
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: SENDER,
      to: [to],
      subject,
      text,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Resend email delivery failed:", response.status, error);
    throw new Error("Unable to send authentication email.");
  }
}

export function createAuth(env: AuthEnv, request: Request) {
  const baseURL = new URL(request.url).origin;

  return betterAuth({
    appName: "JCP Soccer League",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,

    database: env.jcp_portal_db,

    // Create a JCP approval record whenever a new login is registered.
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await env.jcp_portal_db
              .prepare(`
                INSERT INTO account_approvals (
                  auth_user_id,
                  registration_name,
                  registration_email
                )
                VALUES (?, ?, ?)
                ON CONFLICT(auth_user_id) DO NOTHING
              `)
              .bind(user.id, user.name, user.email)
              .run();
          },
        },
      },
    },

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,

      sendResetPassword: async ({ user, url }) => {
        await sendEmail(
          env,
          user.email,
          "Reset your JCP Portal password",
          `Hello ${user.name},\n\nUse the following link to reset your password:\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
        );
      },
    },

    emailVerification: {
      sendOnSignUp: true,

      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail(
          env,
          user.email,
          "Verify your JCP Portal email",
          `Hello ${user.name},\n\nPlease verify your email address by visiting:\n\n${url}\n\nIf you did not create this account, you can ignore this email.`,
        );
      },
    },
  });
}
