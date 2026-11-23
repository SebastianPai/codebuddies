"use client";

import { useId, useState } from "react";
import { AlertCircle, Check, Eye, EyeOff, Lock } from "lucide-react";
import { useTranslation } from "../../src/i18n/useTranslation";
import {
  passwordRules,
  passwordScore,
  type PasswordRule,
} from "../../src/shared/utils/auth-validation";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  error?: string | null;
  hint?: React.ReactNode;
  trailing?: React.ReactNode;
};

// Campo de los formularios de login/registro, con mensaje de error accesible debajo.
export function AuthField({ icon: Icon, label, error, hint, trailing, id, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  return (
    <div className="relative group">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-sm font-semibold text-[rgb(var(--text))]"
      >
        {label}
      </label>
      <div className="relative">
        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[rgb(var(--secondary-text))] group-focus-within:text-[rgb(var(--text))] transition-colors">
          <Icon size={18} />
        </div>
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? messageId : undefined}
          {...props}
          className={`w-full rounded-xl border bg-[rgb(var(--background))] py-3 pl-11 pr-4 ${
            trailing ? "pr-12" : ""
          } text-[rgb(var(--text))] outline-none transition-colors placeholder:text-[rgb(var(--secondary-text)/0.7)] ${
            error
              ? "border-[rgb(var(--error))] focus:border-[rgb(var(--error))]"
              : "border-[rgb(var(--border))] focus:border-[rgb(var(--text)/0.6)]"
          }`}
        />
        {trailing && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</div>
        )}
      </div>
      {(error || hint) && (
        <div id={messageId} className="mt-1.5 ml-1 text-xs">
          {error ? (
            <p className="flex items-start gap-1.5 font-semibold text-[rgb(var(--error-text))]">
              <AlertCircle size={13} className="mt-px shrink-0" />
              {error}
            </p>
          ) : (
            hint
          )}
        </div>
      )}
    </div>
  );
}

// Campo de contraseña con mostrar/ocultar y aviso de Bloq Mayús.
export function PasswordField({
  label,
  error,
  hint,
  ...props
}: Omit<FieldProps, "icon" | "type" | "trailing">) {
  const t = useTranslation();
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const detectCaps = (event: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);
  };

  return (
    <AuthField
      {...props}
      icon={Lock}
      label={label}
      type={visible ? "text" : "password"}
      error={error}
      onKeyUp={detectCaps}
      onKeyDown={(event) => {
        detectCaps(event);
        props.onKeyDown?.(event);
      }}
      hint={
        capsLock && !error ? (
          <p className="font-semibold text-[rgb(var(--warning-text))]">{t("auth.capsLockOn")}</p>
        ) : (
          hint
        )
      }
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("auth.hidePasswordLabel") : t("auth.showPasswordLabel")}
          className="p-1 text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))]"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
    />
  );
}

const RULE_KEYS: Record<PasswordRule, string> = {
  length: "auth.validation.passwordLength",
  lower: "auth.validation.passwordLower",
  upper: "auth.validation.passwordUpper",
  number: "auth.validation.passwordNumber",
  symbol: "auth.validation.passwordSymbol",
};

const SCORE_COLORS = [
  "bg-[rgb(var(--border))]",
  "bg-[rgb(var(--error))]",
  "bg-[rgb(var(--cb-warning))]",
  "bg-[rgb(var(--primary))]",
  "bg-[rgb(var(--success))]",
];

// Medidor + checklist en vivo para el registro.
export function PasswordStrength({
  password,
  context,
  showCommonWarning,
}: {
  password: string;
  context: { username?: string; email?: string };
  showCommonWarning: boolean;
}) {
  const t = useTranslation();
  const rules = passwordRules(password);
  const score = passwordScore(password, context);

  return (
    <div className="mt-2 space-y-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={`h-1.5 rounded-full transition-colors ${
                password && score >= step ? SCORE_COLORS[score] : "bg-[rgb(var(--border))]"
              }`}
            />
          ))}
        </div>
        <span className="w-20 text-right text-xs font-semibold text-[rgb(var(--secondary-text))]">
          {t(`auth.validation.strength${password ? score : 0}`)}
        </span>
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {(Object.keys(RULE_KEYS) as PasswordRule[]).map((rule) => (
          <li
            key={rule}
            className={`flex items-center gap-1.5 text-[11px] font-semibold ${
              rules[rule] ? "text-[rgb(var(--success-text))]" : "text-[rgb(var(--secondary-text))]"
            }`}
          >
            <span
              className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                rules[rule]
                  ? "border-[rgb(var(--success))] bg-[rgb(var(--success))] text-white"
                  : "border-[rgb(var(--border))]"
              }`}
            >
              {rules[rule] && <Check size={9} strokeWidth={4} />}
            </span>
            {t(RULE_KEYS[rule])}
          </li>
        ))}
      </ul>
      {showCommonWarning && (
        <p className="text-[11px] font-semibold text-[rgb(var(--warning-text))]">
          {t("auth.validation.passwordCommon")}
        </p>
      )}
    </div>
  );
}
