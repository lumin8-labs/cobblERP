'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Button,
  Form,
  InlineLoading,
  InlineNotification,
  Link as CarbonLink,
  PasswordInput,
  Stack,
  Tag,
  TextInput,
  Tile,
} from '@carbon/react';
import { ArrowRight, CheckmarkFilled, Renew } from '@carbon/icons-react';
import { AuthShell } from '@/components/AuthShell';
import { authClient } from '@/lib/auth-client';
import {
  acceptWorkspaceInvitation,
  createWorkspace,
  loadPendingInvitations,
  registerAccount,
  verifySignupEmail,
  type OrganizationInvitation,
} from '@/lib/flows/signup';
import {
  validateEmail,
  validateFullName,
  validateOtp,
  validatePassword,
} from '@/lib/validation';

type SignUpStep = 'register' | 'verify' | 'onboarding' | 'create';

export default function SignUpPage() {
  const router = useRouter();

  const [step, setStep] = useState<SignUpStep>('register');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);

  // Registration fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [nameTouched, setNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [registerSubmitted, setRegisterSubmitted] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // Verification OTP fields
  const [otp, setOtp] = useState('');
  const [otpTouched, setOtpTouched] = useState(false);
  const [otpSubmitted, setOtpSubmitted] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Onboarding
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [loadingInvitations, setLoadingInvitations] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceTouched, setWorkspaceTouched] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const nameError =
    nameTouched || registerSubmitted ? validateFullName(name) : null;
  const emailError =
    emailTouched || registerSubmitted ? validateEmail(email) : null;
  const passwordError =
    passwordTouched || registerSubmitted ? validatePassword(password) : null;
  const otpError = otpTouched || otpSubmitted ? validateOtp(otp) : null;
  const workspaceError =
    workspaceTouched && workspaceName.trim().length < 2
      ? 'Enter a workspace name of at least 2 characters.'
      : null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterSubmitted(true);
    setBannerError(null);
    setBannerInfo(null);

    if (
      validateFullName(name) ||
      validateEmail(email) ||
      validatePassword(password)
    ) {
      return;
    }

    setIsRegistering(true);
    try {
      const result = await registerAccount(authClient, {
        name,
        email,
        password,
      });
      if (!result.ok) {
        setBannerError(result.message);
        return;
      }

      setStep('verify');
      setResendCooldown(60);
      setBannerInfo(
        `Account created. Enter the 6-digit verification code sent to ${email.trim()}.`
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const loadInvitations = async () => {
    setLoadingInvitations(true);
    try {
      const result = await loadPendingInvitations(authClient);
      if (result.ok) {
        setInvitations(result.data);
      }
    } finally {
      setLoadingInvitations(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpSubmitted(true);
    setBannerError(null);
    setBannerInfo(null);

    if (validateOtp(otp)) {
      return;
    }

    setIsVerifying(true);
    try {
      const result = await verifySignupEmail(authClient, {
        email,
        otp,
      });
      if (!result.ok) {
        setBannerError(result.message);
        return;
      }

      await loadInvitations();
      setStep('onboarding');
      setBannerInfo(null);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || isVerifying) return;
    setBannerError(null);
    setIsVerifying(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'email-verification',
      });
      if (result.error) {
        setBannerError(
          result.error.message || 'Could not resend verification code.'
        );
        return;
      }
      setResendCooldown(60);
      setBannerInfo(
        `A new 6-digit verification code was sent to ${email.trim()}.`
      );
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? err.message
          : 'Could not resend verification code.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleJoinInvitation = async (invitation: OrganizationInvitation) => {
    setBannerError(null);
    setBannerInfo(null);
    setOnboardingBusy(true);
    try {
      const result = await acceptWorkspaceInvitation(authClient, invitation.id);
      if (!result.ok) {
        setBannerError(result.message);
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkspaceTouched(true);
    setBannerError(null);
    setBannerInfo(null);

    if (workspaceName.trim().length < 2) {
      return;
    }

    setOnboardingBusy(true);
    try {
      const result = await createWorkspace(authClient, {
        name: workspaceName,
      });
      if (!result.ok) {
        setBannerError(result.message);
        return;
      }
      router.push('/settings');
      router.refresh();
    } finally {
      setOnboardingBusy(false);
    }
  };

  const title =
    step === 'register'
      ? 'Create your CobblERP account'
      : step === 'verify'
        ? 'Verify your work email'
        : step === 'create'
          ? 'Create a factory workspace'
          : 'Join or create a workspace';

  const subtitle =
    step === 'register'
      ? 'Register an operator or factory supervisor account with email OTP verification.'
      : step === 'verify'
        ? 'Confirm your email address using the 6-digit code sent to your inbox.'
        : step === 'create'
          ? 'Set up a free factory workspace. You can upgrade to a paid plan later.'
          : 'You can join a factory that invited you, create your own workspace, or decide later.';

  return (
    <AuthShell
      eyebrow="Factory Onboarding"
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <span className="cobbl-body-muted">
            Already registered?{' '}
            <CarbonLink as={Link} href="/sign-in">
              Sign in
            </CarbonLink>
          </span>
          <CarbonLink as={Link} href="/forgot-password">
            Reset password
          </CarbonLink>
        </>
      }
    >
      {bannerError ? (
        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="error"
            role="alert"
            title="Action failed"
            subtitle={bannerError}
            onCloseButtonClick={() => setBannerError(null)}
          />
        </div>
      ) : null}

      {bannerInfo ? (
        <div className="cobbl-notification-wrap">
          <InlineNotification
            kind="info"
            role="status"
            title="Verification code sent"
            subtitle={bannerInfo}
            onCloseButtonClick={() => setBannerInfo(null)}
          />
        </div>
      ) : null}

      {step === 'register' ? (
        <Form onSubmit={handleRegister} noValidate>
          <Stack gap={6}>
            <TextInput
              id="signup-name"
              name="name"
              type="text"
              labelText="Full name"
              placeholder="Amina Patel"
              autoComplete="name"
              enterKeyHint="next"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              invalid={Boolean(nameError)}
              invalidText={nameError || undefined}
            />

            <TextInput
              id="signup-email"
              name="email"
              type="email"
              labelText="Work email"
              placeholder="amina@footwearco.com"
              autoComplete="username"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              enterKeyHint="next"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              invalid={Boolean(emailError)}
              invalidText={emailError || undefined}
            />

            <PasswordInput
              id="signup-password"
              name="password"
              labelText="Password"
              helperText="Use at least 8 characters including uppercase, lowercase, and a number."
              placeholder="Create a strong password"
              autoComplete="new-password"
              enterKeyHint="done"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setPasswordTouched(true)}
              invalid={Boolean(passwordError)}
              invalidText={passwordError || undefined}
            />

            <div className="cobbl-form-actions">
              <Button
                type="submit"
                kind="primary"
                renderIcon={isRegistering ? undefined : ArrowRight}
                disabled={isRegistering}
              >
                {isRegistering ? (
                  <InlineLoading description="Creating account..." />
                ) : (
                  'Create account'
                )}
              </Button>
            </div>
          </Stack>
        </Form>
      ) : null}

      {step === 'verify' ? (
        <Form onSubmit={handleVerifyEmail} noValidate>
          <Stack gap={6}>
            <TextInput
              id="signup-verify-otp"
              name="otp"
              className="cobbl-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              enterKeyHint="done"
              labelText="6-digit verification code"
              helperText={`Sent to ${email.trim()}. Expires in 10 minutes.`}
              placeholder="123456"
              required
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              onBlur={() => setOtpTouched(true)}
              invalid={Boolean(otpError)}
              invalidText={otpError || undefined}
            />

            <div className="cobbl-form-actions">
              <Button
                type="submit"
                kind="primary"
                renderIcon={isVerifying ? undefined : CheckmarkFilled}
                disabled={isVerifying}
              >
                {isVerifying ? (
                  <InlineLoading description="Verifying..." />
                ) : (
                  'Verify email'
                )}
              </Button>

              <Button
                type="button"
                kind="secondary"
                renderIcon={Renew}
                disabled={resendCooldown > 0 || isVerifying}
                onClick={handleResendVerification}
              >
                {resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend code'}
              </Button>
            </div>
          </Stack>
        </Form>
      ) : null}

      {step === 'onboarding' ? (
        <Stack gap={6}>
          {loadingInvitations ? (
            <InlineLoading description="Checking for invitations..." />
          ) : null}

          {invitations.length > 0 ? (
            <Stack gap={4}>
              <p className="cobbl-body-muted">
                Your email has pending invitations to existing factory
                workspaces.
              </p>
              {invitations.map((invitation) => (
                <Tile key={invitation.id}>
                  <div className="cobbl-inline-row">
                    <div>
                      <div className="cobbl-stat-label">Invitation</div>
                      <p className="cobbl-subsection-heading">
                        {invitation.organizationName ||
                          invitation.organizationId}
                      </p>
                      <Tag type="outline">
                        Role: {invitation.role || 'member'}
                      </Tag>
                    </div>
                    <Button
                      kind="primary"
                      size="sm"
                      disabled={onboardingBusy}
                      onClick={() => void handleJoinInvitation(invitation)}
                    >
                      Join workspace
                    </Button>
                  </div>
                </Tile>
              ))}
            </Stack>
          ) : null}

          <div className="cobbl-form-actions">
            <Button
              type="button"
              kind={invitations.length > 0 ? 'secondary' : 'primary'}
              renderIcon={ArrowRight}
              disabled={onboardingBusy}
              onClick={() => {
                setBannerError(null);
                setStep('create');
              }}
            >
              Create a new workspace
            </Button>
            <Button
              type="button"
              kind="ghost"
              disabled={onboardingBusy}
              onClick={() => {
                router.push('/');
                router.refresh();
              }}
            >
              Skip for now
            </Button>
          </div>
        </Stack>
      ) : null}

      {step === 'create' ? (
        <Form onSubmit={handleCreateWorkspace} noValidate>
          <Stack gap={6}>
            <TextInput
              id="signup-workspace-name"
              name="workspaceName"
              type="text"
              labelText="Factory or organization name"
              helperText="You can rename this later and invite teammates from Settings."
              placeholder="Northampton Goodyear Works"
              autoComplete="organization"
              enterKeyHint="done"
              required
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              onBlur={() => setWorkspaceTouched(true)}
              invalid={Boolean(workspaceError)}
              invalidText={workspaceError || undefined}
            />

            <div className="cobbl-form-actions">
              <Button
                type="submit"
                kind="primary"
                renderIcon={onboardingBusy ? undefined : CheckmarkFilled}
                disabled={onboardingBusy}
              >
                {onboardingBusy ? (
                  <InlineLoading description="Creating workspace..." />
                ) : (
                  'Create workspace'
                )}
              </Button>
              <Button
                type="button"
                kind="ghost"
                disabled={onboardingBusy}
                onClick={() => {
                  setBannerError(null);
                  setStep('onboarding');
                }}
              >
                Back
              </Button>
            </div>
          </Stack>
        </Form>
      ) : null}
    </AuthShell>
  );
}
