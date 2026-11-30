export type AuthOtpType =
  | 'sign-in'
  | 'email-verification'
  | 'forget-password'
  | 'change-email';

interface SendAuthOtpEmailParams {
  email: string;
  otp: string;
  type: AuthOtpType;
}

const OTP_EMAIL_COPY: Record<
  AuthOtpType,
  { subject: string; heading: string; action: string }
> = {
  'sign-in': {
    subject: 'Your CobblERP sign-in verification code',
    heading: 'Sign in to CobblERP',
    action: 'Use the verification code below to sign in to your workspace:',
  },
  'email-verification': {
    subject: 'Verify your CobblERP email address',
    heading: 'Verify your email address',
    action: 'Enter this 6-digit code to verify your CobblERP account:',
  },
  'forget-password': {
    subject: 'Reset your CobblERP password',
    heading: 'Password reset verification',
    action: 'Enter this 6-digit code to reset your CobblERP password:',
  },
  'change-email': {
    subject: 'Confirm your new CobblERP email address',
    heading: 'Confirm email address change',
    action: 'Enter this 6-digit code to confirm updating your account email:',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getResendApiKey(): string | null {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) return null;
  if (resendApiKey.includes('xxxxx')) return null;
  if (resendApiKey.startsWith('re_test_dummy')) return null;
  return resendApiKey;
}

function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
    /\/+$/,
    ''
  );
}

async function deliverEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const resendApiKey = getResendApiKey();
  if (!resendApiKey) return false;

  const fromAddress =
    process.env.AUTH_EMAIL_FROM || 'CobblERP <onboarding@resend.dev>';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });

  if (!response.ok) {
    const errorText = await response
      .text()
      .catch(() => 'Unknown email provider error');
    throw new Error(
      `Failed to send auth email: ${response.status} ${errorText}`
    );
  }

  return true;
}

export interface SendOrganizationInvitationEmailParams {
  email: string;
  organizationName: string;
  inviterName: string;
  role: string;
  invitationId: string;
  expiresAt?: Date | string;
}

export async function sendOrganizationInvitationEmail({
  email,
  organizationName,
  inviterName,
  role,
  invitationId,
  expiresAt,
}: SendOrganizationInvitationEmailParams): Promise<void> {
  const acceptUrl = `${getAppUrl()}/accept-invitation?id=${encodeURIComponent(invitationId)}`;
  const subject = `You're invited to ${organizationName} on CobblERP`;
  const expiry =
    expiresAt instanceof Date
      ? expiresAt.toLocaleDateString()
      : expiresAt
        ? new Date(expiresAt).toLocaleDateString()
        : '7 days';

  const text = `You're invited to ${organizationName} on CobblERP\n\n${inviterName} invited you to join the ${organizationName} factory workspace as ${role}.\n\nAccept the invitation: ${acceptUrl}\n\nThis invitation expires on ${expiry}. If you were not expecting this invitation, you can ignore this message.`;

  const html = `
    <div style="font-family: 'IBM Plex Sans', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #161616; color: #f4f4f4; border: 1px solid #393939;">
      <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #c6c6c6; margin: 0 0 8px;">CobblERP Footwear Manufacturing</p>
      <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px; color: #ffffff;">Join ${escapeHtml(organizationName)}</h1>
      <p style="font-size: 14px; line-height: 1.5; color: #c6c6c6; margin: 0 0 20px;">
        ${escapeHtml(inviterName)} invited you to join the <strong style="color: #ffffff;">${escapeHtml(organizationName)}</strong> factory workspace as <strong style="color: #ffffff;">${escapeHtml(role)}</strong>.
      </p>
      <div style="background: #262626; border-left: 3px solid #0f62fe; padding: 16px; text-align: center; margin-bottom: 20px;">
        <a href="${escapeHtml(acceptUrl)}" style="display: inline-block; background: #0f62fe; color: #ffffff; padding: 12px 20px; text-decoration: none; font-weight: 600;">Accept invitation</a>
      </div>
      <p style="font-size: 12px; line-height: 1.5; color: #8d8d8d; margin: 0 0 8px;">If the button does not work, copy this link: ${escapeHtml(acceptUrl)}</p>
      <p style="font-size: 12px; line-height: 1.5; color: #8d8d8d; margin: 0;">This invitation expires on ${escapeHtml(expiry)}.</p>
    </div>
  `.trim();

  const delivered = await deliverEmail({ to: email, subject, text, html });
  if (delivered) return;

  if (process.env.NODE_ENV !== 'production' || process.env.AUTH_DEV_LOG_OTP === 'true') {
    console.info(
      `[CobblERP Auth][DEV INVITATION] email=${email} organization=${organizationName} role=${role} url=${acceptUrl}`
    );
    return;
  }

  console.warn(
    `[CobblERP Auth] RESEND_API_KEY is not configured; skipped invitation email for ${email}.`
  );
}

export async function sendAuthOtpEmail({
  email,
  otp,
  type,
}: SendAuthOtpEmailParams): Promise<void> {
  const copy = OTP_EMAIL_COPY[type];
  const safeOtp = escapeHtml(otp);

  const text = `${copy.heading}\n\n${copy.action}\n\nCode: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this message.`;
  const html = `
    <div style="font-family: 'IBM Plex Sans', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #161616; color: #f4f4f4; border: 1px solid #393939;">
      <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #c6c6c6; margin: 0 0 8px;">CobblERP Footwear Manufacturing</p>
      <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px; color: #ffffff;">${escapeHtml(copy.heading)}</h1>
      <p style="font-size: 14px; line-height: 1.5; color: #c6c6c6; margin: 0 0 20px;">${escapeHtml(copy.action)}</p>
      <div style="background: #262626; border-left: 3px solid #0f62fe; padding: 16px; font-family: 'IBM Plex Mono', monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.24em; color: #ffffff; text-align: center; margin-bottom: 20px;">
        ${safeOtp}
      </div>
      <p style="font-size: 12px; line-height: 1.5; color: #8d8d8d; margin: 0;">This code expires in 10 minutes. Never share verification codes with anyone else.</p>
    </div>
  `.trim();

  const delivered = await deliverEmail({
    to: email,
    subject: copy.subject,
    text,
    html,
  });
  if (delivered) return;

  if (process.env.NODE_ENV !== 'production' || process.env.AUTH_DEV_LOG_OTP === 'true') {
    console.info(
      `[CobblERP Auth][DEV OTP] type=${type} email=${email} otp=${otp}`
    );
    return;
  }

  console.warn(
    `[CobblERP Auth] RESEND_API_KEY is not configured; skipped email delivery for type=${type}.`
  );
}

