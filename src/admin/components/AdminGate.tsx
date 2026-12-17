"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AdminHeader } from "@/admin/components/AdminHeader";
import { CenteredMessage } from "@/admin/components/CenteredMessage";
import { LoginForm } from "@/admin/components/LoginForm";
import { useSession } from "@/admin/hooks/use-session";
import { outlineButton } from "@/shared/components/form";
import { api } from "@/shared/api";

export function AdminGate({ children }: { children: ReactNode }) {
  const user = useSession();
  const queryClient = useQueryClient();
  const signOut = async () => {
    await api.signOut();
    queryClient.clear();
  };

  if (user === undefined) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!user) return <LoginForm />;
  // Controls what is shown; the server checks every admin request itself.
  if (!user.admin)
    return (
      <CenteredMessage>
        <h1 className="font-display text-3xl">No admin access</h1>
        <p className="mt-3 text-sm text-muted-foreground">{user.email} is not an admin.</p>
        <button onClick={signOut} className={`mt-6 ${outlineButton}`}>
          Sign out
        </button>
      </CenteredMessage>
    );

  return (
    <div className="min-h-screen bg-background font-body text-foreground">
      <AdminHeader onSignOut={signOut} />
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
