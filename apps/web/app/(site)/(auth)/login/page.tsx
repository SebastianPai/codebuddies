"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "../../../../utils/auth";
import { Mail, Loader2 } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "../../../../src/i18n/useTranslation";
import { getGameUrl } from "../../../../src/config/env";
import { trackEvent } from "../../../../components/analytics/events";
import { AuthField, PasswordField } from "../../../../components/auth/AuthFields";
import { AUTH_SUBMIT, AuthError, AuthShell } from "../../../../components/auth/AuthShell";
import {
  checkEmail,
  normalizeEmail,
} from "../../../../src/shared/utils/auth-validation";

export default function LoginPage() {
  const t = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailCheck = checkEmail(email);
  const emailError =
    (submitAttempted || touched.email) && !emailCheck.valid
      ? emailCheck.reason === "empty"
        ? t("auth.validation.emailRequired")
        : t("auth.validation.emailFormat")
      : null;
  const passwordError =
    (submitAttempted || touched.password) && !password
      ? t("auth.validation.passwordRequired")
      : null;
  const router = useRouter();

  const buildGameRedirect = (redirect: string, token: string) => {
    const url = new URL(redirect);
    url.hash = `codebuddies_token=${encodeURIComponent(token)}`;
    return url.toString();
  };

  const isGameRedirect = (redirect: string | null) => {
    if (!redirect) return false;

    try {
      // Compara por origen contra la URL pública real de apps/game
      // (NEXT_PUBLIC_GAME_URL) en vez de un host/puerto de localhost
      // hardcodeado, para que este flujo funcione tanto en desarrollo
      // (http://localhost:3002) como en producción
      // (https://game.codebuddies.tech).
      const redirectUrl = new URL(redirect);
      const gameUrl = new URL(getGameUrl());
      return redirectUrl.origin === gameUrl.origin;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const redirect = new URLSearchParams(window.location.search).get("redirect");
    const token = localStorage.getItem("token")?.trim();
    const userId = localStorage.getItem("userId")?.trim();

    if (isGameRedirect(redirect) && token && userId) {
      window.location.href = buildGameRedirect(redirect!, token);
    }
  }, []);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitAttempted(true);
    setError(null);
    // En login solo se valida el formato: los correos temporales de cuentas
    // ya existentes tienen que poder entrar igual.
    if ((!emailCheck.valid && emailCheck.reason !== "disposable") || !password) return;
    setSubmitting(true);
    try {
      const authResponse = await login(normalizeEmail(email), password);
      trackEvent("login", { method: "email" });
      const redirect = new URLSearchParams(window.location.search).get("redirect");
      if (isGameRedirect(redirect)) {
        window.location.href = buildGameRedirect(
          redirect!,
          authResponse.access_token,
        );
        return;
      }
      // "//otro-sitio" también empieza con "/": solo rutas internas.
      router.push(redirect && /^\/(?![/\\])/.test(redirect) ? redirect : "/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(message || t("auth.loginError"));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell mode="login" title={t("auth.loginTitle")} subtitle={t("auth.loginInit")}>
      <form noValidate onSubmit={handleLogin} className="space-y-5">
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
          onBlur={() => setTouched((c) => ({ ...c, email: true }))}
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

        <PasswordField
          label={t("auth.secret")}
          name="password"
          autoComplete="current-password"
          maxLength={128}
          placeholder={t("auth.passwordPlaceholder")}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          onBlur={() => setTouched((c) => ({ ...c, password: true }))}
          error={passwordError}
        />

        <div className="-mt-2 text-right">
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-[rgb(var(--secondary-text))] underline underline-offset-2 hover:text-[rgb(var(--text))]"
          >
            {t("auth.forgotLink")}
          </Link>
        </div>

        {error && <AuthError message={error} />}

        <button type="submit" disabled={submitting} className={AUTH_SUBMIT}>
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> {t("auth.submitting")}
            </>
          ) : (
            t("auth.executeLogin")
          )}
        </button>

        <p className="text-xs leading-relaxed text-[rgb(var(--secondary-text))]">
          {t("auth.termsIntro")}{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-[rgb(var(--text))]">
            {t("auth.terms")}
          </Link>{" "}
          {t("auth.consent.and")}{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-[rgb(var(--text))]">
            {t("auth.privacy")}
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}
