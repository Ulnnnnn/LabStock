import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardList, FlaskConical, LayoutDashboard, PackageSearch, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CODE_PREFIX, IDENTITY_LINE, OWNER } from "@/lib/labstock";
import { useLabStock, type Role } from "@/lib/labstock-store";
import { cn } from "@/lib/utils";

const navLink =
  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-header-muted transition-colors hover:text-header-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

export function AppShell({ children }: { children: ReactNode }) {
  const { role, setRole, state } = useLabStock();
  const navigate = useNavigate();
  const pending = state.loans.filter((l) => l.status === "pending").length;

  const switchRole = (next: Role) => {
    setRole(next);
    void navigate({ to: next === "admin" ? "/admin" : "/" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 bg-header text-header-foreground shadow-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 lg:flex lg:gap-8">
            <Link to="/" className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <FlaskConical className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-lg font-bold leading-tight tracking-tight">LabStock</span>
                <span className="block truncate text-xs text-header-muted">
                  Inventaris & Peminjaman Alat Lab/Kampus
                </span>
              </span>
            </Link>

            <div
              role="group"
              aria-label="Masuk sebagai"
              className="flex shrink-0 rounded-lg bg-header-foreground/10 p-1 lg:order-last"
            >
              <RoleButton active={role === "client"} onClick={() => switchRole("client")}>
                <UserRound className="size-4" aria-hidden /> Client
              </RoleButton>
              <RoleButton active={role === "admin"} onClick={() => switchRole("admin")}>
                <ShieldCheck className="size-4" aria-hidden /> Admin
              </RoleButton>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1">
            {role === "client" ? (
              <>
                <Link to="/" className={navLink} activeOptions={{ exact: true }}>
                  <PackageSearch className="size-4" aria-hidden /> Katalog Alat
                </Link>
                <Link to="/peminjaman" className={navLink}>
                  <ClipboardList className="size-4" aria-hidden /> Peminjaman Saya
                </Link>
              </>
            ) : (
              <Link to="/admin" className={navLink}>
                <LayoutDashboard className="size-4" aria-hidden /> Dashboard Admin
                {pending > 0 && (
                  <span className="rounded-full bg-warning-soft px-1.5 text-xs font-bold text-warning">
                    {pending}
                  </span>
                )}
              </Link>
            )}
            <span className="ml-auto hidden text-xs text-header-muted md:block lg:ml-4">
              {role === "client" ? (
                <>
                  Masuk sebagai <strong className="text-header-foreground">{OWNER.name}</strong> ({OWNER.nim})
                </>
              ) : (
                <>
                  Masuk sebagai <strong className="text-header-foreground">Admin Laboratorium</strong>
                </>
              )}
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-center text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left">
          <p className="font-semibold text-foreground">{IDENTITY_LINE}</p>
          <p>
            Skema kode inventaris: <span className="font-mono text-indigo">{CODE_PREFIX}XX</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

function RoleButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
        active ? "bg-header-foreground text-header" : "text-header-muted hover:text-header-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Menahan halaman untuk role lain dan menawarkan tombol beralih. */
export function RoleGate({ allow, children }: { allow: Role; children: ReactNode }) {
  const { role, ready, setRole } = useLabStock();
  if (!ready) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden />;
  if (role === allow) return <>{children}</>;
  const label = allow === "admin" ? "Admin" : "Client (Mahasiswa)";
  return (
    <div className="mx-auto max-w-md rounded-xl border bg-card p-8 text-center shadow-card">
      <ShieldCheck className="mx-auto size-10 text-primary" aria-hidden />
      <h1 className="mt-4 text-xl font-bold">Halaman khusus {label}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Anda sedang masuk dengan role lain. Beralih role untuk membuka halaman ini.
      </p>
      <Button className="mt-6" onClick={() => setRole(allow)}>
        Masuk sebagai {label}
      </Button>
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export const fieldClass =
  "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
