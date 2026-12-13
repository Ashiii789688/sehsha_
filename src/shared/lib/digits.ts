/** Urdu and Arabic keyboards type their own digits (۰۱۲ and ٠١٢): turn them into 012. */
export const toEnglishDigits = (text: string) =>
  text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
