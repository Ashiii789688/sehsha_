/** A refusal whose message is meant to be shown to the person, with the HTTP status to send. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export const fail = (message: string): never => {
  throw new AppError(message);
};

/** PostgreSQL's own error code, for example 23505 (already exists). */
export const dbCode = (error: unknown) => (error as { code?: string } | null)?.code;
