import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError, confirmPasswordReset, requestPasswordReset } from "../api";
import { useAuth } from "../auth/AuthContext";
import "./LoginPage.css";

// AG-37 / AU-06: forgot password in two steps.
// 1. Ask for a code. 2. Enter the code and a new password.
// Figma has no frame for this, so it follows PID3 · Admin login · Web.

type Lang = "en" | "ur";
type ErrorKey = "badCode" | "different" | "failed" | "network";

const TEXT = {
  en: {
    title: "Reset password",
    subtitle: "Enter the email of your account. We will send a 6-digit code to it.",
    email: "Email",
    send: "Send code",
    sending: "Sending…",
    title2: "New password",
    subtitle2: "If this account exists, a 6-digit code is on its way. It works for 15 minutes. Check your spam folder too.",
    testCode: "Test server: your code is",
    code: "6-digit code",
    codeHelp: "Enter the 6 digits from the email",
    password: "New password",
    repeat: "Repeat new password",
    atLeast8: "At least 8 characters",
    save: "Save new password",
    saving: "Saving…",
    again: "Send a new code",
    resent: "New code requested. Use the newest code you received.",
    otherEmail: "Use a different email",
    back: "Back to login",
    badCode: "This code is wrong or has expired. Try again or send a new code.",
    different: "The two passwords are not the same.",
    failed: "Something went wrong. Please try again.",
    network: "Cannot reach the server. Check that the backend is running.",
  },
  ur: {
    title: "پاس ورڈ ری سیٹ کریں",
    subtitle: "اپنے اکاؤنٹ کا ای میل درج کریں۔ ہم اس پر 6 ہندسوں کا کوڈ بھیجیں گے۔",
    email: "ای میل",
    send: "کوڈ بھیجیں",
    sending: "بھیجا جا رہا ہے…",
    title2: "نیا پاس ورڈ",
    subtitle2: "اگر یہ اکاؤنٹ موجود ہے تو 6 ہندسوں کا کوڈ بھیج دیا گیا ہے۔ یہ 15 منٹ تک کام کرے گا۔ اسپیم فولڈر بھی دیکھیں۔",
    testCode: "ٹیسٹ سرور: آپ کا کوڈ",
    code: "6 ہندسوں کا کوڈ",
    codeHelp: "ای میل میں موجود 6 ہندسے درج کریں",
    password: "نیا پاس ورڈ",
    repeat: "نیا پاس ورڈ دوبارہ درج کریں",
    atLeast8: "کم از کم 8 حروف",
    save: "نیا پاس ورڈ محفوظ کریں",
    saving: "محفوظ ہو رہا ہے…",
    again: "نیا کوڈ بھیجیں",
    resent: "نئے کوڈ کی درخواست بھیج دی گئی ہے۔ سب سے نیا کوڈ استعمال کریں۔",
    otherEmail: "دوسرا ای میل استعمال کریں",
    back: "لاگ ان پر واپس جائیں",
    badCode: "یہ کوڈ غلط ہے یا اس کا وقت ختم ہو گیا ہے۔ دوبارہ کوشش کریں یا نیا کوڈ بھیجیں۔",
    different: "دونوں پاس ورڈ ایک جیسے نہیں ہیں۔",
    failed: "کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔",
    network: "سرور سے رابطہ نہیں ہو سکا۔",
  },
};

export default function ForgotPasswordPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const start = useLocation().state as { lang?: Lang; email?: string } | null;
  const [lang, setLang] = useState<Lang>(start?.lang ?? "en");
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState(start?.email ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = TEXT[lang];

  if (user) return <Navigate to="/" replace />;

  async function run(action: () => Promise<void>) {
    setError(null);
    setResent(false);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      if (!(err instanceof ApiError)) setError("network");
      else setError(err.status === 400 || err.status === 422 ? "badCode" : "failed");
    } finally {
      setBusy(false);
    }
  }

  const sendCode = (again: boolean) =>
    run(async () => {
      setDevCode((await requestPasswordReset(email.trim())).dev_code);
      setCode("");
      setResent(again);
      setStep("confirm");
    });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (step === "request") {
      void sendCode(false);
    } else if (password !== repeat) {
      setResent(false);
      setError("different");
    } else {
      void run(async () => {
        await confirmPasswordReset(email.trim(), code.trim(), password);
        navigate("/login", { replace: true, state: { lang, email: email.trim(), passwordChanged: true } });
      });
    }
  }

  const confirming = step === "confirm";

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

        <h1 className="login-title">{confirming ? t.title2 : t.title}</h1>
        <p className="login-subtitle">{confirming ? t.subtitle2 : t.subtitle}</p>

        <form className="login-form" onSubmit={handleSubmit}>
          {confirming ? (
            <>
              {devCode && (
                <p className="login-note login-note-top" role="status">
                  {t.testCode} <strong dir="ltr">{devCode}</strong>
                </p>
              )}
              <label className="login-field">
                <span>{t.code}</span>
                <input
                  key="code"
                  type="text"
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\s*[0-9]{6}\s*"
                  title={t.codeHelp}
                  dir="ltr"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <label className="login-field">
                <span>{t.password}</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  dir="ltr"
                  placeholder={t.atLeast8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label className="login-field">
                <span>{t.repeat}</span>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  dir="ltr"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                />
              </label>
            </>
          ) : (
            <label className="login-field">
              <span>{t.email}</span>
              <input
                key="email"
                type="email"
                required
                autoFocus
                autoComplete="username"
                dir="ltr"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}

          {error ? (
            <p className="alert login-message" role="alert">
              {t[error]}
            </p>
          ) : resent ? (
            <p className="login-note login-message" role="status">
              {t.resent}
            </p>
          ) : null}

          <button type="submit" className="login-submit" disabled={busy}>
            {confirming ? (busy ? t.saving : t.save) : busy ? t.sending : t.send}
          </button>
        </form>

        <div className="login-links">
          {confirming && (
            <>
              <button type="button" className="login-forgot" disabled={busy} onClick={() => void sendCode(true)}>
                {t.again}
              </button>
              <button
                type="button"
                className="login-forgot"
                disabled={busy}
                onClick={() => {
                  setStep("request");
                  setError(null);
                  setResent(false);
                }}
              >
                {t.otherEmail}
              </button>
            </>
          )}
          <Link className="login-forgot" to="/login" state={{ lang, email }}>
            {t.back}
          </Link>
        </div>
      </main>
    </div>
  );
}
