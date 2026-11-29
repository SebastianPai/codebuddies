"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { register } from "../../../../utils/auth";
import { User, Mail, ShieldCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "../../../../src/i18n/useTranslation";
import { trackEvent } from "../../../../components/analytics/events";
import { getCampaign, safeInternalPath, signupOrigin } from "../../../../utils/campaign";
import { AuthField, PasswordField, PasswordStrength } from "../../../../components/auth/AuthFields";
import { AUTH_SUBMIT, AuthError, AuthShell } from "../../../../components/auth/AuthShell";
import {
  checkEmail,
  isCommonOrPersonalPassword,
  isPasswordValid,
  normalizeEmail,
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_REGEX,
} from "../../../../src/shared/utils/auth-validation";

export default function RegisterPage() {
  const t = useTranslation();
  const [formData, setFormData] = useState({
    email: "",
    username: "",
    password: "",
    referralCode: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Casilla obligatoria (nunca pre-marcada) y marketing aparte, opcional.
  const [acceptLegal, setAcceptLegal] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Validación en vivo: cada campo muestra su error recién cuando el
  // usuario sale de él (o al intentar enviar), no mientras escribe.
  const show = (field: string) => submitAttempted || touched[field];
  const usernameValid = USERNAME_REGEX.test(formData.username.trim());
  const emailCheck = checkEmail(formData.email);
  const passwordContext = { username: formData.username, email: formData.email };
  const passwordOk = isPasswordValid(formData.password, passwordContext);
  const passwordIsCommon =
    formData.password.length >= PASSWORD_MIN &&
    isCommonOrPersonalPassword(formData.password, passwordContext);
  // Sin "repetir contraseña": el campo tiene el ojo para verla y era un paso
  // más en el celular (la auditoría con usuarios lo marcó como fricción).
  // El código de invitación queda detrás de un enlace salvo que llegue por ?ref=.
  const [showReferral, setShowReferral] = useState(false);

  const usernameError =
    show("username") && !usernameValid ? t("auth.validation.usernameRule") : null;
  const emailError =
    show("email") && !emailCheck.valid
      ? emailCheck.reason === "empty"
        ? t("auth.validation.emailRequired")
        : emailCheck.reason === "disposable"
          ? t("auth.validation.emailDisposable")
          : t("auth.validation.emailFormat")
      : null;
  const passwordError =
    submitAttempted && !passwordOk ? t("auth.validation.passwordWeakSubmit") : null;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref) {
        setFormData((current) => ({ ...current, referralCode: ref }));
        setShowReferral(true);
      }
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((current) => ({ ...current, [e.target.name]: e.target.value }));
    if (error) setError(null);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setTouched((current) => ({ ...current, [e.target.name]: true }));
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitAttempted(true);
    setError(null);
    if (!usernameValid || !emailCheck.valid || !passwordOk) {
      setError(t("auth.validation.fixErrors"));
      return;
    }
    if (!acceptLegal) {
      setError(t("auth.consent.required"));
      return;
    }
    setSubmitting(true);
    try {
      await register(
        formData.username.trim(),
        normalizeEmail(formData.email),
        formData.password,
        formData.referralCode.trim() || undefined,
        { acceptLegal, marketingOptIn },
        // Campaña o sitio de llegada; si no hay, desde qué parte del sitio.
        getCampaign() ??
          signupOrigin(new URLSearchParams(window.location.search).get("redirect")),
      );
      trackEvent("sign_up", {
        method: "email",
        referred: Boolean(formData.referralCode.trim()),
      });
      // Si venía de una lección (visitante sin cuenta), vuelve al ejercicio
      // para tocar Comprobar y cobrar la recompensa; si no, al panel.
      const back = safeInternalPath(new URLSearchParams(window.location.search).get("redirect"));
      router.push(back ?? "/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(message || t("auth.registerError"));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell mode="register" title={t("auth.registerTitle")} subtitle={t("auth.registerInit")}>
      <form noValidate onSubmit={handleRegister} className="space-y-5">
        <AuthField
          label={t("auth.username")}
          icon={User}
          name="username"
          autoComplete="username"
          maxLength={20}
          placeholder={t("auth.usernamePlaceholder")}
          value={formData.username}
          onChange={handleChange}
          onBlur={handleBlur}
          error={usernameError}
        />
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
          placeholder={t("auth.networkEmailPlaceholder")}
          value={formData.email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={emailError}
          hint={
            emailCheck.suggestion ? (
              <button
                type="button"
                onClick={() =>
                  setFormData((current) => ({
                    ...current,
                    email: emailCheck.suggestion!,
                  }))
                }
                className="font-semibold text-[rgb(var(--warning-text))] underline underline-offset-2"
              >
                {t("auth.validation.emailSuggestion", {
                  email: emailCheck.suggestion,
                })}
              </button>
            ) : null
          }
        />
        <div>
          <PasswordField
            label={t("auth.access")}
            name="password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            placeholder={t("auth.passwordPlaceholder")}
            value={formData.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={passwordError}
          />
          {(formData.password || submitAttempted) && (
            <PasswordStrength
              password={formData.password}
              context={passwordContext}
              showCommonWarning={passwordIsCommon}
            />
          )}
        </div>
        {showReferral ? (
          <AuthField
            label={t("auth.referral")}
            icon={ShieldCheck}
            name="referralCode"
            maxLength={64}
            autoCapitalize="none"
            placeholder={t("auth.optional")}
            value={formData.referralCode}
            onChange={handleChange}
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowReferral(true)}
            className="text-sm font-semibold text-[rgb(var(--secondary-text))] underline underline-offset-2 hover:text-[rgb(var(--text))]"
          >
            {t("auth.referralToggle")}
          </button>
        )}

        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[rgb(var(--secondary-text))]">
            <input
              type="checkbox"
              checked={acceptLegal}
              onChange={(e) => {
                setAcceptLegal(e.target.checked);
                if (error) setError(null);
              }}
              aria-invalid={submitAttempted && !acceptLegal}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--primary))]"
            />
            <span>
              {t("auth.consent.legalPrefix")}{" "}
              <Link href="/terms" target="_blank" className="font-semibold text-[rgb(var(--text))] underline underline-offset-2">
                {t("auth.consent.terms")}
              </Link>{" "}
              {t("auth.consent.and")}{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-[rgb(var(--text))] underline underline-offset-2">
                {t("auth.consent.privacy")}
              </Link>
              {t("auth.consent.legalSuffix")}
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[rgb(var(--secondary-text))]">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--primary))]"
            />
            <span>{t("auth.consent.marketing")}</span>
          </label>
        </div>

        {error && <AuthError message={error} />}

        <button type="submit" disabled={submitting} className={AUTH_SUBMIT}>
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> {t("auth.submitting")}
            </>
          ) : (
            t("auth.createAccount")
          )}
        </button>
      </form>
    </AuthShell>
  );
}
