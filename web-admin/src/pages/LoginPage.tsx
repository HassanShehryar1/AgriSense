import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ApiError } from "../api";
import { useAuth } from "../auth/AuthContext";
import { NotAllowedOnWeb } from "../auth/errors";
import "./LoginPage.css";

// AU-01: Admin & owner login (Figma PID3 · Admin login · Web)

type Lang = "en" | "ur";
type ErrorKey = "wrong" | "notAllowed" | "network";

const TEXT = {
  en: {
    title: "Admin & owner login",
    subtitle: "Manage farms, users, reports and expert reviews.",
    email: "Email",
    emailPlaceholder: "name@example.com",
    password: "Password",
    passwordPlaceholder: "Enter password",
    forgot: "Forgot password?",
    passwordChanged: "Password changed. Log in with your new password.",
    login: "Log in",
    loggingIn: "Logging in…",
    wrong: "Wrong email or password.",
    notAllowed: "This dashboard is only for admins and farm owners. Please use the mobile app.",
    expired: "Your session has expired. Please log in again.",
    network: "Cannot reach the server. Check that the backend is running.",
  },
  ur: {
    title: "ایڈمن اور مالک لاگ ان",
    subtitle: "فارم، صارفین، رپورٹس اور ماہرین کے جائزے سنبھالیں۔",
    email: "ای میل",
    emailPlaceholder: "name@example.com",
    password: "پاس ورڈ",
    passwordPlaceholder: "پاس ورڈ درج کریں",
    forgot: "پاس ورڈ بھول گئے؟",
    passwordChanged: "پاس ورڈ تبدیل ہو گیا۔ نئے پاس ورڈ سے لاگ ان کریں۔",
    login: "لاگ ان",
    loggingIn: "لاگ ان ہو رہا ہے…",
    wrong: "ای میل یا پاس ورڈ غلط ہے۔",
    notAllowed: "یہ ڈیش بورڈ صرف ایڈمن اور فارم مالکان کے لیے ہے۔ براہ کرم موبائل ایپ استعمال کریں۔",
    expired: "آپ کا سیشن ختم ہو گیا ہے۔ دوبارہ لاگ ان کریں۔",
    network: "سرور سے رابطہ نہیں ہو سکا۔",
  },
};

// What the forgot-password page (AG-37) and RequireAuth pass along
type LoginState = { from?: string; lang?: Lang; email?: string; passwordChanged?: boolean } | null;

export default function LoginPage() {
  const { user, login, sessionExpired } = useAuth();
  const state = useLocation().state as LoginState;
  const [lang, setLang] = useState<Lang>(state?.lang ?? "en");
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ErrorKey | null>(null);
  const [saving, setSaving] = useState(false);
  const t = TEXT[lang];

  if (user) {
    return <Navigate to={state?.from ?? "/users"} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof NotAllowedOnWeb) setError("notAllowed");
      else if (err instanceof ApiError && (err.status === 401 || err.status === 422)) setError("wrong");
      else setError("network");
      setSaving(false);
    }
  }

  return (
    <div className="login-screen">
      <main className="login-card" lang={lang} dir={lang === "ur" ? "rtl" : "ltr"}>
        <div className="login-top">
          <div className="login-brand" dir="ltr">
            AgriSense
          </div>
          <button
            type="button"
            className="lang-toggle"
            dir="ltr"
            onClick={() => setLang(lang === "en" ? "ur" : "en")}
            aria-label={lang === "en" ? "اردو میں دیکھیں" : "Switch to English"}
          >
            <span>EN</span>
            <span aria-hidden="true">|</span>
            <span className="lang-ur">اردو</span>
          </button>
        </div>

        <h1 className="login-title">{t.title}</h1>
        <p className="login-subtitle">{t.subtitle}</p>

        <form className="login-form" onSubmit={handleSubmit} noValidate={false}>
          <label className="login-field">
            <span>{t.email}</span>
            <input
              type="email"
              required
              autoFocus
              autoComplete="username"
              dir="ltr"
              placeholder={t.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="login-field">
            <span>{t.password}</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              dir="ltr"
              placeholder={t.passwordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <Link className="login-forgot" to="/forgot-password" state={{ lang, email }}>
            {t.forgot}
          </Link>

          {error ? (
            <p className="alert" role="alert">
              {t[error]}
            </p>
          ) : state?.passwordChanged ? (
            <p className="login-note" role="status">
              {t.passwordChanged}
            </p>
          ) : sessionExpired ? (
            <p className="login-note" role="status">
              {t.expired}
            </p>
          ) : null}

          <button type="submit" className="login-submit" disabled={saving}>
            {saving ? t.loggingIn : t.login}
          </button>
        </form>
      </main>
    </div>
  );
}
