"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputBase = cn(
  "w-full rounded-md border border-border-input bg-surface px-3.5 text-base text-foreground placeholder:text-muted",
  "transition-[border-color,box-shadow] duration-150",
  "focus-visible:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25",
  "disabled:cursor-not-allowed disabled:opacity-60",
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20",
);

type FieldShellProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  className?: string;
  children: React.ReactNode;
};

/** Label + control + hint/error, wired with aria-describedby. */
export function FieldShell({ id, label, hint, error, optionalLabel, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-small font-medium text-foreground">
        {label}
        {optionalLabel ? <span className="ml-1 font-normal text-muted">({optionalLabel})</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-small text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

type TextFieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  id?: string;
};

export function TextField({ label, hint, error, optionalLabel, id, className, ...props }: TextFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      <input
        id={fid}
        className={cn(inputBase, "h-12")}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, hint, error)}
        {...props}
      />
    </FieldShell>
  );
}

type SecretFieldProps = TextFieldProps & { showLabel: string; hideLabel: string };

/** Password / PIN field with visibility toggle (board 01 #4). */
export function SecretField({
  label,
  hint,
  error,
  optionalLabel,
  id,
  className,
  showLabel,
  hideLabel,
  ...props
}: SecretFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      <div className="relative">
        <input
          id={fid}
          type={visible ? "text" : "password"}
          className={cn(inputBase, "h-12 pr-12")}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-foreground hover:bg-surface-muted"
        >
          {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
    </FieldShell>
  );
}

type TextAreaFieldProps = Omit<React.ComponentProps<"textarea">, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  id?: string;
  /** Show „12/200“ counter; requires maxLength. */
  counter?: boolean;
  /** Handwriting look for workbook answers (board 05 #4). Can be disabled in accessibility settings. */
  handwriting?: boolean;
  /** Visually hide the label (still read by screen readers). */
  hideLabel?: boolean;
};

export function TextAreaField({
  label,
  hint,
  error,
  optionalLabel,
  id,
  className,
  counter,
  handwriting,
  hideLabel,
  maxLength,
  value,
  defaultValue,
  onChange,
  ...props
}: TextAreaFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const [len, setLen] = useState(String(value ?? defaultValue ?? "").length);
  const current = value !== undefined ? String(value).length : len;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={fid} className={cn("text-small font-medium text-foreground", hideLabel && "sr-only")}>
        {label}
        {optionalLabel ? <span className="ml-1 font-normal text-muted">({optionalLabel})</span> : null}
      </label>
      <div className="relative">
        <textarea
          id={fid}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          onChange={(e) => {
            setLen(e.target.value.length);
            onChange?.(e);
          }}
          className={cn(
            inputBase,
            "min-h-28 resize-y py-3",
            counter && "pb-7",
            handwriting &&
              "bg-[linear-gradient(transparent_calc(2rem-1px),var(--border)_calc(2rem-1px))] bg-size-[100%_2rem] font-hand text-[1.35rem] leading-8",
          )}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          {...props}
        />
        {counter && maxLength ? (
          <span
            aria-hidden="true"
            className="tabular pointer-events-none absolute right-3 bottom-2 text-caption text-muted"
          >
            {current}/{maxLength}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={`${fid}-error`} className="text-small text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
