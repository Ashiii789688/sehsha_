const USER_ERROR = "P0001"; // marks a message that is meant for the person

/** An error whose message is meant to be shown to the visitor. */
export const userError = (message: string) =>
  Object.assign(new Error(message), { code: USER_ERROR });

export function errorText(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === USER_ERROR && e.message) return e.message;
  return "Something went wrong. Please check your connection and try again.";
}
