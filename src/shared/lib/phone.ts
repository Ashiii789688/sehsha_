import { toEnglishDigits } from "./digits";

/**
 * One spelling for every phone number, so "+92 300 1234567" and "0300-1234567" are the same
 * customer. Pakistani mobiles become 03XXXXXXXXX; other countries stay as +number.
 * Returns "" when it is not a usable number. The database function normal_phone repeats this.
 */
export function normalPhone(raw: string): string {
  let text = toEnglishDigits(raw).replace(/[^0-9+]/g, "");
  if (text.startsWith("00")) text = `+${text.slice(2)}`;
  if (text.startsWith("+") && !text.startsWith("+92")) {
    return /^\+[1-9]\d{9,13}$/.test(text) ? text : "";
  }
  const local = text.replace(/\D/g, "").replace(/^92/, "").replace(/^0/, "");
  return /^3\d{9}$/.test(local) ? `0${local}` : "";
}
