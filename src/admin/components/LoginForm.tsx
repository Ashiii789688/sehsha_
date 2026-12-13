import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field, FormError, inputClass, primaryButton } from "@/shared/components/form";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { isMock } from "@/shared/backend";
import { MOCK_LOGIN } from "@/shared/backend/mock";
import { CenteredMessage } from "./CenteredMessage";

export function LoginForm() {
  const [email, setEmail] = useState(isMock ? MOCK_LOGIN.email : "");
  const [password, setPassword] = useState(isMock ? MOCK_LOGIN.password : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await backend.signIn(email.trim(), password);
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  return (
    <CenteredMessage>
      <h1 className="font-display text-4xl">Admin Login</h1>
      {isMock && (
        <p className="mt-3 rounded-xl bg-sand px-4 py-3 text-sm">
          Practice mode with sample data. The demo login is filled in for you.
        </p>
      )}
      <form onSubmit={submit} className="mt-6 space-y-4 text-left">
        <Field label="Email">
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>
        <FormError message={error} />
        <button disabled={busy} className={`w-full ${primaryButton}`}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <Link to="/" className="mt-6 inline-block text-sm underline">
        Back to the shop
      </Link>
    </CenteredMessage>
  );
}
