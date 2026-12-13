import type { QueryStatus } from "@/shared/backend/types";

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The WhatsApp text that tells a customer there is a message waiting on the site. */
export const replyNotice = (queryNo: number) =>
  `Assalam o Alaikum, SEHSHA sent you a message. Read it here: ${window.location.origin}/help?q=${queryNo}`;

export const queryStatusLabel: Record<QueryStatus, string> = {
  open: "Waiting for reply",
  answered: "Answered",
  closed: "Closed",
};
