"use client";

import * as React from "react";
import { Eye, EyeSlash, TickCircle } from "@education-os/ui";

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordStrengthResult {
  level: PasswordStrengthLevel;
  label: "" | "Low" | "Fair" | "Good" | "Strong";
  checks: {
    minLength: boolean;
    hasUpperAndLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      level: 0,
      label: "",
      checks: {
        minLength: false,
        hasUpperAndLower: false,
        hasNumber: false,
        hasSymbol: false,
      },
    };
  }

  const minLength = password.length >= 8;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasUpperAndLower = hasLower && hasUpper;
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);

  const classesCount =
    (hasLower ? 1 : 0) + (hasUpper ? 1 : 0) + (hasNumber ? 1 : 0) + (hasSymbol ? 1 : 0);

  let level: PasswordStrengthLevel = 1;
  if (!minLength) {
    level = password.length >= 6 && classesCount >= 3 ? 2 : 1;
  } else if (classesCount >= 4 || (password.length >= 12 && classesCount >= 3)) {
    level = 4;
  } else if (classesCount === 3) {
    level = 3;
  } else if (classesCount === 2) {
    level = 2;
  } else {
    level = 1;
  }

  const labels: Record<PasswordStrengthLevel, PasswordStrengthResult["label"]> = {
    0: "",
    1: "Low",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return {
    level,
    label: labels[level],
    checks: {
      minLength,
      hasUpperAndLower,
      hasNumber,
      hasSymbol,
    },
  };
}

const LEVEL_BAR_COLORS: Record<PasswordStrengthLevel, string> = {
  0: "",
  1: "bg-rose-500",
  2: "bg-amber-500",
  3: "bg-[#0071E3]",
  4: "bg-emerald-500",
};

const LEVEL_TEXT_COLORS: Record<PasswordStrengthLevel, string> = {
  0: "ink-muted",
  1: "apple-text-danger",
  2: "apple-text-amber",
  3: "brand-text",
  4: "apple-text-emerald",
};

export function PasswordStrengthMeter({
  password,
  compact = false,
}: {
  password: string;
  compact?: boolean;
}) {
  const result = React.useMemo(() => evaluatePasswordStrength(password), [password]);

  if (!password) {
    return null;
  }

  const activeColor = LEVEL_BAR_COLORS[result.level];
  const labelColor = LEVEL_TEXT_COLORS[result.level];

  return (
    <div className="mt-2 space-y-1.5" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1.5" role="meter" aria-valuemin={0} aria-valuemax={4} aria-valuenow={result.level} aria-label="Password strength">
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                segment <= result.level ? activeColor : "surface-chip"
              }`}
            />
          ))}
        </div>
        <span className={`text-[11px] font-bold tracking-tight ${labelColor}`}>
          {result.label} ({result.level}/4)
        </span>
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
          <RuleItem met={result.checks.minLength} label="8+ chars" />
          <RuleItem met={result.checks.hasUpperAndLower} label="A-z" />
          <RuleItem met={result.checks.hasNumber} label="0-9" />
          <RuleItem met={result.checks.hasSymbol} label="Symbol (@ _ !)" />
        </div>
      )}
    </div>
  );
}

function RuleItem({ met, label }: { met: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${met ? "apple-text-emerald font-medium" : "ink-muted"}`}>
      {met ? (
        <TickCircle size={12} color="currentColor" variant="Bulk" />
      ) : (
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-current opacity-50" />
      )}
      <span>{label}</span>
    </span>
  );
}

export interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  showStrength?: boolean;
  compactStrength?: boolean;
  watchedValue?: string;
}

export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(
    { className = "", showStrength = true, compactStrength = false, watchedValue, value, onChange, ...rest },
    ref,
  ) {
    const [visible, setVisible] = React.useState(false);
    const [localVal, setLocalVal] = React.useState("");

    const currentPassword =
      typeof watchedValue === "string"
        ? watchedValue
        : typeof value === "string"
          ? value
          : localVal;

    return (
      <div>
        <div className="relative mt-1">
          <input
            ref={ref}
            type={visible ? "text" : "password"}
            value={value}
            onChange={(e) => {
              setLocalVal(e.target.value);
              onChange?.(e);
            }}
            {...rest}
            className={`apple-input touch-target w-full rounded-2xl pl-3.5 pr-11 text-sm ${className}`}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? "Hide password" : "Show password"}
            title={visible ? "Hide password" : "Show password"}
            className="ink-muted hover:ink-primary absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl transition-colors"
          >
            {visible ? (
              <EyeSlash size={18} color="currentColor" variant="Linear" />
            ) : (
              <Eye size={18} color="currentColor" variant="Linear" />
            )}
          </button>
        </div>
        {showStrength && (
          <PasswordStrengthMeter password={currentPassword} compact={compactStrength} />
        )}
      </div>
    );
  },
);
