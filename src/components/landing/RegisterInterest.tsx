"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BASE_URL } from "@/lib/api";

const EVENT = "wl:register-interest";
export const openRegisterInterest = () =>
  window.dispatchEvent(new Event(EVENT));

const EMPTY = {
  name: "",
  email: "",
  company: "",
  role_title: "",
  message: "",
  website: "",
};

/** The pop-up form. Mounted once; any button opens it with openRegisterInterest(). */
export default function RegisterInterest() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState(EMPTY);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const open = () => {
      setError("");
      setStatus((s) => (s === "sent" ? "idle" : s));
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, []);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  const close = () => dialog.current?.close();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (status === "sending") return;
    if (!values.name.trim() || !values.email.trim())
      return setError("Please enter your name and email.");
    setStatus("sending");
    setError("");
    try {
      const res = await fetch(`${BASE_URL}/api/interest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, captcha_token: null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          res.status === 429
            ? "Too many attempts. Please try again later."
            : res.status === 422
              ? "Please check your details, including the email address."
              : String(
                  body.message ??
                    "We could not send your details. Please try again.",
                ),
        );
      }
      setValues(EMPTY);
      setStatus("sent");
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "We could not reach the server. Please try again."
          : (err as Error).message,
      );
      setStatus("idle");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="interest-title"
      onClick={(e) => e.target === e.currentTarget && close()}
      className="ri-dialog"
    >
      <div className="ri-body">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="ri-close"
        >
          ×
        </button>
        <h2 id="interest-title" className="ri-title">
          Register your interest
        </h2>
        {status === "sent" ? (
          <div role="status">
            <p className="ri-lead">
              Thank you. We have your details and will be in touch.
            </p>
            <button
              type="button"
              className="landing-btn-primary ri-submit"
              onClick={close}
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p className="ri-lead">
              Shape the platform with us. Tell us about your company and
              we&apos;ll be in touch.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="ri-label">
                Name *
                <input
                  autoFocus
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={values.name}
                  onChange={set("name")}
                  className="ri-field"
                />
              </label>
              <label className="ri-label">
                Work email *
                <input
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  value={values.email}
                  onChange={set("email")}
                  className="ri-field"
                />
              </label>
              <label className="ri-label">
                Company{" "}
                <input
                  maxLength={150}
                  autoComplete="organization"
                  value={values.company}
                  onChange={set("company")}
                  className="ri-field"
                />
              </label>
              <label className="ri-label">
                Role / title
                <input
                  maxLength={100}
                  autoComplete="organization-title"
                  value={values.role_title}
                  onChange={set("role_title")}
                  className="ri-field"
                />
              </label>
            </div>
            <label className="ri-label" style={{ marginTop: 14 }}>
              How do you plan to use Nexesis? (optional)
              <textarea
                rows={3}
                maxLength={2000}
                value={values.message}
                onChange={set("message")}
                className="ri-field"
                style={{ resize: "vertical" }}
              />
            </label>
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              name="website"
              value={values.website}
              onChange={set("website")}
              style={{ position: "absolute", left: -9999, width: 1, height: 1 }}
            />
            {error && (
              <p role="alert" className="ri-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={status === "sending"}
              className="landing-btn-primary ri-submit"
            >
              {status === "sending" ? "Sending…" : "Submit"}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
