"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { api } from "../../../../utils/api";
import { useTranslation } from "../../../../src/i18n/useTranslation";
import { AuthField } from "../../../../components/auth/AuthFields";
import { AUTH_SUBMIT, AuthError, AuthShell } from "../../../../components/auth/AuthShell";
import { checkEmail, normalizeEmail } from "../../../../src/shared/utils/auth-validation";

export default function ForgotPasswordPage() {
  const t = useTranslation();
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const emailCheck = checkEmail(email);
  // Una cuenta vieja con correo temporal también tiene que poder recuperarse.
  const emailOk = emailCheck.valid || emailCheck.reason === "disposable";
  const emailError =
    touched && !emailOk
      ? emailCheck.reason === "empty"
        ? t("auth.validation.emailRequired")
        : t("auth.validation.emailFormat")
      : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setTouched(true);
    setError(null);
    if (!emailOk) return;
    setSubmitting(true);
    const normalized = normalizeEmail(email);
    try {
      await api.post("/identity/forgot-password", { email: normalized });
      setSentTo(normalized);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("auth.loginError"));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell mode="login" title={t("auth.forgotSentTitle")} subtitle={t("auth.forgotSent", { email: sentTo })}>
        <div className="flex flex-col gap-4">
          <Link href="/login" className={AUTH_SUBMIT}>
            {t("auth.backToLogin")}
          </Link>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="text-sm font-semibold text-[rgb(var(--secondary-text))] underline underline-offset-2 hover:text-[rgb(var(--text))]"
          >
            {t("auth.forgotRetry")}
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell mode="login" title={t("auth.forgotTitle")} subtitle={t("auth.forgotSubtitle")}>
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <AuthField
          label={t("auth.email")}
          icon={Mail}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          placeholder={t("auth.emailPlaceholder")}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          onBlur={() => setTouched(true)}
          error={emailError}
          hint={
            emailCheck.suggestion ? (
              <button
                type="button"
                onClick={() => setEmail(emailCheck.suggestion!)}
                className="font-semibold text-[rgb(var(--warning-text))] underline underline-offset-2"
              >
                {t("auth.validation.emailSuggestion", { email: emailCheck.suggestion })}
              </button>
            ) : null
          }
        />

        {error && <AuthError message={error} />}

        <button type="submit" disabled={submitting} className={AUTH_SUBMIT}>
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> {t("auth.submitting")}
            </>
          ) : (
            t("auth.forgotSubmit")
          )}
        </button>

        <Link
          href="/login"
          className="block text-center text-sm font-semibold text-[rgb(var(--secondary-text))] underline underline-offset-2 hover:text-[rgb(var(--text))]"
        >
          {t("auth.backToLogin")}
        </Link>
      </form>
    </AuthShell>
  );
}
