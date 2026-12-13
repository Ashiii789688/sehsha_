import type { InputHTMLAttributes } from "react";
import { toEnglishDigits } from "@/shared/lib/digits";
import { inputClass } from "./form";

interface Props extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type" | "inputMode"
> {
  value: string;
  onChange: (value: string) => void;
  /** Allows one decimal point, for measurements. */
  decimal?: boolean;
}

/**
 * A box for numbers only, without up/down arrows, that scrolling the page cannot change.
 * (A browser's own number box has both.)
 */
export function NumberInput({ value, onChange, decimal = false, className, ...props }: Props) {
  const clean = (typed: string) => {
    const text = toEnglishDigits(typed);
    return decimal
      ? text.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1")
      : text.replace(/\D/g, "");
  };
  return (
    <input
      {...props}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      value={value}
      onChange={(e) => onChange(clean(e.target.value))}
      className={className ?? inputClass}
    />
  );
}
