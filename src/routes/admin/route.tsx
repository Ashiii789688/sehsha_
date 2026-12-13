import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminHeader } from "@/admin/components/AdminHeader";
import { CenteredMessage } from "@/admin/components/CenteredMessage";
import { LoginForm } from "@/admin/components/LoginForm";
import { useSession } from "@/admin/hooks/use-session";
import { outlineButton } from "@/shared/components/form";
import { backend } from "@/shared/backend";

export const Route = createFileRoute("/admin")({
  // Browser only: the login session lives in the browser.
  ssr: false,
  head: () => ({ meta: [{ title: "Admin — SEHSHA" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const user = useSession();
  const queryClient = useQueryClient();
  const userId = user?.email;

  // Controls what is shown; the database rules are what actually protect the data.
  const admin = useQuery({
    queryKey: ["is-admin", userId],
    enabled: !!userId,
    queryFn: () => backend.isAdmin(),
  });

  const signOut = async () => {
    await backend.signOut();
    queryClient.clear();
  };

  if (user === undefined || (user && admin.isPending))
    return <CenteredMessage>Loading…</CenteredMessage>;
  if (!user) return <LoginForm />;
  if (!admin.data)
    return (
      <CenteredMessage>
        <h1 className="font-display text-3xl">
          {admin.error ? "Could not check access" : "No admin access"}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {admin.error ? "Please try again." : `${user.email} is not an admin.`}
        </p>
        <button onClick={signOut} className={`mt-6 ${outlineButton}`}>
          Sign out
        </button>
      </CenteredMessage>
    );

  return (
    <div className="min-h-screen bg-background font-body text-foreground">
      <AdminHeader onSignOut={signOut} />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
