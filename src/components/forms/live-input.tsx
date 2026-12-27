"use client";

import { useEffect, useRef, useState } from "react";
import type { ZodType } from "zod";
import { FieldError } from "@/components/forms/field-error";
import { Input, type InputProps } from "@/components/ui/input";

type LiveInputProps = Omit<InputProps, "ref" | "value"> & {
  id: string;
  value: string | number;
  schema: ZodType;
  /** Error found by the parent form, for example on submit. Shown first. */
  error?: string;
};

/**
 * Controlled input that validates itself against a Zod schema. The error appears once the user
 * leaves the field (or tries to submit), then updates on every keystroke. The message is also set
 * as the input's custom validity, so the browser blocks submit and focuses the first bad field.
 */
export function LiveInput({ schema, error, onBlur, onInvalid, ...props }: LiveInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  const result = schema.safeParse(props.value);
  const issue = result.success ? "" : (result.error.issues[0]?.message ?? "Check this field");
  const message = error ?? (touched && issue ? issue : undefined);
  const errorId = `${props.id}-error`;

  useEffect(() => {
    ref.current?.setCustomValidity(issue);
  }, [issue]);

  return (
    <>
      <Input
        {...props}
        ref={ref}
        aria-invalid={Boolean(message)}
        aria-describedby={message ? errorId : undefined}
        onBlur={(e) => {
          setTouched(true);
          onBlur?.(e);
        }}
        onInvalid={(e) => {
          setTouched(true);
          onInvalid?.(e);
        }}
      />
      <FieldError id={errorId} message={message} />
    </>
  );
}
