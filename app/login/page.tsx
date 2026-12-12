"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Mode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);

    const { data, error } =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    if (!data.session) {
      // Sign-up succeeded but Supabase still wants the email confirmed.
      setError(
        "Account created, but Supabase is asking for email confirmation. Turn off \"Confirm email\" in Supabase (Authentication → Sign In / Providers → Email), then log in.",
      );
      setMode("login");
      return;
    }
    router.push("/");
  }

  const isLogin = mode === "login";

  return (
    <main className="page narrow">
      <header className="masthead">
        <div>
          <h1>{isLogin ? "Log in" : "Create an account"}</h1>
          <p>
            {isLogin
              ? "Log in to plan events and track family contributions."
              : "Sign up with an email and password. No confirmation email needed."}
          </p>
        </div>
      </header>

      {!supabaseConfigured && (
        <p className="alert" role="alert">
          Supabase isn&apos;t set up yet. Add your project URL and key to{" "}
          <code>.env.local</code> (see <code>.env.example</code>), then restart
          the dev server.
        </p>
      )}

      <form className="card inputs" onSubmit={submit}>
        <label className="field">
          <span className="label">Email</span>
          <input
            className="text-input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="label">Password</span>
          <input
            className="text-input"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {!isLogin && <span className="hint">At least 6 characters.</span>}
        </label>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Please wait…" : isLogin ? "Log in" : "Sign up"}
        </button>

        <p className="switch-mode">
          {isLogin ? "No account yet?" : "Already have an account?"}{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setMode(isLogin ? "signup" : "login");
              setError("");
            }}
          >
            {isLogin ? "Sign up" : "Log in"}
          </button>
        </p>
      </form>
    </main>
  );
}
