"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import LoginForm from "@/components/LoginForm";
import AppLoadingScreen from "@/components/AppLoadingScreen";

export default function SignupPage() {
  const router = useRouter();
  const { authState, login, register, authError, setAuthError } = useAuth();
  const [inviteToken, setInviteToken] = useState<string | undefined>(undefined);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("invite_token")?.trim();
    if (token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInviteToken(token);
      params.delete("invite_token");
      const query = params.toString();
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    } else {
      router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    if (authState === "authenticated") router.replace("/app");
  }, [authState, router]);

  if (authState === "loading") return <AppLoadingScreen />;
  if (authState === "authenticated") return null;
  if (!inviteToken) return null;

  return (
    <LoginForm
      onLogin={login}
      onRegister={register}
      error={authError}
      onClearError={() => setAuthError(null)}
      defaultMode="register"
      inviteToken={inviteToken}
    />
  );
}
