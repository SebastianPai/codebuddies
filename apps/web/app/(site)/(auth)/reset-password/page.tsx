"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api } from "../../../../utils/api";
import { useTranslation } from "../../../../src/i18n/useTranslation";
import { PasswordField, PasswordStrength } from "../../../../components/auth/AuthFields";
import { AUTH_SUBMIT, AuthError, AuthShell } from "../../../../components/auth/AuthShell";
import {
  isCommonOrPersonalPassword,
  isPasswordValid,
  PASSWORD_MAX,
} from "../../../../src/shared/utils/auth-validation";

export default function ResetPasswordPage() {
  const t = useTranslation();
  // null = todavía no se leyó la URL; "" = no hay token.
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token")?.trim() ?? "");
    // Saca el token de la barra de direcciones y del historial.
    window.history.replaceState(null, "", "/reset-password");
  }, []);

  const valid = isPasswordValid(password);
  const passwordError =
    submitAttempted && !password ? t("auth.validation.passwordRequired") : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !token) return;
    setSubmitAttempted(true);
    setError(null);
    if (!valid) return;
    setSubmitting(true);
    try {
      await api.post("/identity/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("auth.resetMissing"));
      setSubmitting(false);
    }
  };

  if (token === null) return null;

  if (done) {
    return (
      <AuthShell mode="login" title={t("auth.resetDoneTitle")} subtitle={t("auth.resetDone")}>
        <Link href="/login" className={AUTH_SUBMIT}>
          {t("auth.executeLogin")}
        </Link>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell mode="login" title={t("auth.forgotTitle")} subtitle={t("auth.resetMissing")}>
        <Link href="/forgot-password" className={AUTH_SUBMIT}>
          {t("auth.resetNewLink")}
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell mode="login" title={t("auth.resetTitle")} subtitle={t("auth.resetSubtitle")}>
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <div>
          <PasswordField
            label={t("auth.access")}
            name="password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            placeholder={t("auth.passwordPlaceholder")}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            error={passwordError}
          />
          {(password || submitAttempted) && (
            <PasswordStrength
              password={password}
              context={{}}
              showCommonWarning={!!password && isCommonOrPersonalPassword(password, {})}
            />
          )}
        </div>

        {error && (
          <div className="space-y-2">
            <AuthError message={error} />
            <Link
              href="/forgot-password"
              className="block text-sm font-semibold text-[rgb(var(--secondary-text))] underline underline-offset-2 hover:text-[rgb(var(--text))]"
            >
              {t("auth.resetNewLink")}
            </Link>
          </div>
        )}

        <button type="submit" disabled={submitting} className={AUTH_SUBMIT}>
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> {t("auth.submitting")}
            </>
          ) : (
            t("auth.resetSubmit")
          )}
        </button>
      </form>
    </AuthShell>
  );
}
