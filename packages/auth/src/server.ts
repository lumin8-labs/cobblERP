import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { organization, bearer, emailOTP } from 'better-auth/plugins';
import { db, schema } from '@repo/db';
import {
  sendAuthOtpEmail,
  sendOrganizationInvitationEmail,
} from './email';

const isProd = process.env.NODE_ENV === 'production';
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

const betterAuthSecret = process.env.BETTER_AUTH_SECRET;
if (!betterAuthSecret && isProd && !isBuildPhase) {
  throw new Error('BETTER_AUTH_SECRET environment variable must be defined in production.');
}

const trustedOrigins = Array.from(
  new Set(
    [
      process.env.NEXT_PUBLIC_APP_URL,
      process.env.BETTER_AUTH_URL,
      'http://localhost:3000',
      'http://localhost:4000',
    ].filter((origin): origin is string => Boolean(origin))
  )
);

export const auth = betterAuth({
  appName: 'CobblERP',
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  secret:
    betterAuthSecret ||
    'cobblerp-insecure-dev-secret-key-change-in-prod-min-32-chars',
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      ...schema,
    },
  }),
  user: {
    additionalFields: {
      jobTitle: {
        type: 'string',
        required: false,
        input: true,
      },
      phone: {
        type: 'string',
        required: false,
        input: true,
      },
      defaultDepartment: {
        type: 'string',
        required: false,
        defaultValue: 'Production Floor',
        input: true,
      },
      preferredTheme: {
        type: 'string',
        required: false,
        defaultValue: 'g100',
        input: true,
      },
      emailNotifications: {
        type: 'boolean',
        required: false,
        defaultValue: true,
        input: true,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
  },
  plugins: [
    organization({
      allowUserToCreateOrganization: true,
      invitationExpiresIn: 60 * 60 * 24 * 7,
      sendInvitationEmail: async (data) => {
        await sendOrganizationInvitationEmail({
          email: data.email,
          organizationName: data.organization.name,
          inviterName:
            data.inviter.user?.name ||
            data.inviter.user?.email ||
            'A teammate',
          role: data.role,
          invitationId: data.invitation.id,
          expiresAt: data.invitation.expiresAt,
        });
      },
    }),
    bearer(),
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      changeEmail: {
        enabled: true,
      },
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendAuthOtpEmail({ email, otp, type });
      },
    }) as unknown as BetterAuthPlugin,
  ],
  trustedOrigins,
});

export type Auth = typeof auth;
