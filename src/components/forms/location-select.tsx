"use client";

import { ChevronDown } from "lucide-react";
import { type Ref, useState } from "react";
import { LiveInput } from "@/components/forms/live-input";
import { Label } from "@/components/ui/label";
import { CUSTOM_ADDRESS_OPTION } from "@/lib/constants";
import { optionalLocationSchema, requiredLocationSchema } from "@/lib/form-schemas";

export const NEPAL_LOCATION_PRESETS = [
  "Thamel, Kathmandu",
  "Kathmandu City Center",
  "Tribhuvan International Airport (KTM)",
  "Patan / Lalitpur",
  "Bhaktapur",
  "Boudhanath, Kathmandu",
  "Nagarkot",
  "Pokhara Lakeside",
  "Pokhara International Airport (PKR)",
  "Chitwan / Sauraha",
  "Lumbini",
  "Bandipur",
] as const;

export const FLIGHT_AIRPORT_PRESETS = [
  "Sydney (SYD)",
  "Melbourne (MEL)",
  "Brisbane (BNE)",
  "Perth (PER)",
  "Adelaide (ADL)",
  "Kathmandu (KTM)",
  "Pokhara (PKR)",
  "Lukla (LUA)",
  "Bharatpur (BHR)",
  "Bhairahawa (BWA)",
  "Biratnagar (BIR)",
] as const;

type LocationSelectProps = {
  id: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  customOptionLabel?: string;
  customInputLabel?: string;
  allowEmptyLabel?: string;
  className?: string;
  /** Error found by the parent form, shown under the custom address input. */
  error?: string;
  selectRef?: Ref<HTMLSelectElement>;
};

export function resolveLocationSelectState(params: {
  options: readonly string[];
  value: string;
  allowEmptyLabel?: string;
  explicitCustom: boolean;
}): {
  isPreset: boolean;
  isEmptyAllowed: boolean;
  noOptionsAvailable: boolean;
  isCustomActive: boolean;
  selectValue: string;
} {
  const { options, value, allowEmptyLabel, explicitCustom } = params;
  const isPreset = value !== "" && options.includes(value);
  const isEmptyAllowed = Boolean(allowEmptyLabel) && value === "";
  const noOptionsAvailable = options.length === 0;

  // Whenever the value is neither a known preset nor an explicitly allowed empty state,
  // custom entry MUST be active so the text input matches the `<select>` showing "Other".
  const isCustomActive =
    (noOptionsAvailable && !isEmptyAllowed) ||
    (explicitCustom && !isPreset) ||
    (!isPreset && !isEmptyAllowed);

  const selectValue = isCustomActive
    ? CUSTOM_ADDRESS_OPTION
    : isEmptyAllowed
      ? ""
      : value;

  return {
    isPreset,
    isEmptyAllowed,
    noOptionsAvailable,
    isCustomActive,
    selectValue,
  };
}

/**
 * Accessible `<select>` with preset locations plus an explicit
 * "Other — Enter custom address" option that reveals a validated text input.
 * Always passes the resolved string value (never the `__custom__` sentinel) to `onChange`.
 * When `options` is empty, automatically activates custom entry so the user is never blocked.
 */
export function LocationSelect({
  id,
  label,
  options,
  value,
  onChange,
  required = false,
  placeholder = "Enter full street address, hotel name, or landmark",
  customOptionLabel = "Other — Enter custom address",
  customInputLabel = "Custom address",
  allowEmptyLabel,
  className,
  error,
  selectRef,
}: LocationSelectProps) {
  const noOptionsAvailable = options.length === 0;

  // Track whether the user explicitly picked "Other" even while the custom input is empty.
  const [explicitCustom, setExplicitCustom] = useState<boolean>(
    () => noOptionsAvailable || (value !== "" && !options.includes(value)),
  );
  const [customDraft, setCustomDraft] = useState<string>(() =>
    value !== "" && !options.includes(value) ? value : "",
  );

  const { isCustomActive, selectValue } = resolveLocationSelectState({
    options,
    value,
    allowEmptyLabel,
    explicitCustom,
  });

  function handleSelectChange(next: string) {
    if (next === CUSTOM_ADDRESS_OPTION) {
      setExplicitCustom(true);
      onChange(customDraft);
      return;
    }
    setExplicitCustom(false);
    onChange(next);
  }

  function handleCustomInputChange(next: string) {
    setCustomDraft(next);
    setExplicitCustom(true);
    onChange(next);
  }

  return (
    <div className={className ? `space-y-1.5 ${className}` : "space-y-1.5"}>
      <Label htmlFor={id} className="text-[13px] font-medium text-foreground/90">
        {label}
      </Label>
      <div className="relative">
        <select
          ref={selectRef}
          id={id}
          value={selectValue}
          onChange={(e) => handleSelectChange(e.target.value)}
          className="flex h-11 w-full appearance-none rounded-xl border border-input bg-card pl-3.5 pr-9 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {allowEmptyLabel ? <option value="">{allowEmptyLabel}</option> : null}
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
          <option value={CUSTOM_ADDRESS_OPTION}>{customOptionLabel}</option>
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      </div>

      {isCustomActive ? (
        <div className="space-y-1.5 pt-1">
          <Label htmlFor={`${id}-custom`} className="sr-only">
            {customInputLabel}
          </Label>
          <LiveInput
            id={`${id}-custom`}
            schema={required ? requiredLocationSchema : optionalLocationSchema}
            error={error}
            type="text"
            required={required}
            minLength={2}
            maxLength={200}
            placeholder={placeholder}
            value={isCustomActive ? value : customDraft}
            onChange={(e) => handleCustomInputChange(e.target.value)}
            aria-label={customInputLabel}
            className="h-11 rounded-xl"
          />
        </div>
      ) : null}
    </div>
  );
}
