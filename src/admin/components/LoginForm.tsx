import { Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { FormError, inputClass, primaryButton } from "@/shared/components/form";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import { isMock } from "@/shared/backend";
import { MOCK_LOGIN } from "@/shared/backend/mock";

const label = "mb-1.5 block text-xs uppercase tracking-widest text-muted-foreground";
const icon = "pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gold";

export function LoginForm() {
  const [email, setEmail] = useState(isMock ? MOCK_LOGIN.email : "");
  const [password, setPassword] = useState(isMock ? MOCK_LOGIN.password : "");
  const [visible, setVisible] = useState(false);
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
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-background font-body text-foreground lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      {/* The picture side: a banner on phones, half the screen on a computer. */}
      <div className="relative h-56 overflow-hidden bg-espresso lg:h-auto">
        <img
          src="/site/hero-abaya.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/50 to-espresso/10" />
        <div className="absolute inset-x-0 bottom-0 px-6 pb-10 text-center text-ivory lg:px-12 lg:pb-16 lg:text-left">
          <p className="font-display text-4xl tracking-[0.35em] lg:text-6xl">SEHSHA</p>
          <p className="mt-2 font-display text-lg italic text-gold-light lg:text-2xl">
            Grace in Every Thread
          </p>
          <p className="mt-4 hidden max-w-sm text-sm text-ivory/80 lg:block">
            Orders, custom stitching, customer questions and your whole collection in one place.
          </p>
        </div>
      </div>

      <main className="relative -mt-5 flex flex-col items-center rounded-t-3xl bg-background px-5 py-10 lg:mt-0 lg:justify-center lg:rounded-none">
        <div className="w-full max-w-sm">
          <div className="rounded-3xl bg-card p-7 shadow-soft md:p-9">
            <p className="text-xs uppercase tracking-[0.25em] text-gold">Admin Login</p>
            <h1 className="mt-2 font-display text-4xl">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sign in to manage your shop.</p>
            {isMock && (
              <p className="mt-4 rounded-xl bg-sand px-4 py-3 text-sm">
                Practice mode with sample data. The demo login is filled in for you.
              </p>
            )}
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block">
                <span className={label}>Email</span>
                <span className="relative block">
                  <Mail className={icon} />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputClass} pl-11`}
                  />
                </span>
              </label>
              {/* The eye button stays outside the label, so a tap on the label reaches the box. */}
              <div>
                <label htmlFor="password" className={label}>
                  Password
                </label>
                <div className="relative">
                  <Lock className={icon} />
                  <input
                    id="password"
                    type={visible ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputClass} pl-11 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                    className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-sand hover:text-espresso"
                  >
                    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <FormError message={error} />
              <button disabled={busy} className={`w-full ${primaryButton}`}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-center">
            <a href="/guide/index.html" className="text-sm underline">
              New here? Read the guide
            </a>
            <Link to="/" className="inline-flex items-center gap-2 text-sm underline">
              <ArrowLeft className="h-4 w-4" /> Back to the shop
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
