/** wa.me link. A local Pakistani number (03xx…) is converted to the 92 country code. */
export function whatsappLink(phone: string, message = "") {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "92");
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
