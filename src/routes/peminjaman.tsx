import { createFileRoute, Link } from "@tanstack/react-router";
import { Undo2 } from "lucide-react";

import { PageHeader, RoleGate } from "@/components/app-shell";
import { LoanBadge, Pill } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { daysBetween, formatDate, OWNER, type Loan } from "@/lib/labstock";
import { useLabStock } from "@/lib/labstock-store";

const title = "Peminjaman Saya — LabStock";
const description =
  "Pantau status persetujuan, tenggat pengembalian, dan ajukan pengembalian alat lab yang Anda pinjam.";

export const Route = createFileRoute("/peminjaman")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyLoansPage,
});

function MyLoansPage() {
  return (
    <RoleGate allow="client">
      <MyLoans />
    </RoleGate>
  );
}

function MyLoans() {
  const { state } = useLabStock();
  const loans = state.loans.filter((l) => l.accountNim === OWNER.nim);
  const count = (s: Loan["status"]) => loans.filter((l) => l.status === s).length;

  return (
    <>
      <PageHeader
        title="Peminjaman Saya"
        description={`Semua pengajuan atas akun ${OWNER.name} (${OWNER.nim}).`}
        action={
          <Button asChild>
            <Link to="/">Ajukan Pinjam Baru</Link>
          </Button>
        }
      />

      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Menunggu", count("pending")],
            ["Sedang dipinjam", count("approved")],
            ["Dikembalikan", count("returned")],
            ["Ditolak", count("rejected")],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-card p-4 shadow-card">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {loans.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">
          Belum ada peminjaman. Buka katalog untuk mengajukan alat pertama Anda.
        </div>
      ) : (
        <ul className="space-y-3">
          {loans.map((loan) => (
            <LoanCard key={loan.id} loan={loan} />
          ))}
        </ul>
      )}
    </>
  );
}

function LoanCard({ loan }: { loan: Loan }) {
  const { requestReturn, today } = useLabStock();
  const daysLeft = today ? daysBetween(today, loan.returnDate) : null;

  return (
    <li className="rounded-xl border bg-card p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs text-indigo">
            {loan.id} · {loan.itemCode}
          </p>
          <h2 className="mt-1 text-lg font-bold leading-snug">
            {loan.itemName} <span className="font-medium text-muted-foreground">× {loan.qty} unit</span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{loan.purpose}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <LoanBadge status={loan.status} />
          {loan.status === "approved" && loan.returnRequested && <Pill tone="info">Pengembalian diajukan</Pill>}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:flex">
          <div>
            <dt className="text-xs text-muted-foreground">Tanggal pinjam</dt>
            <dd className="font-semibold">{formatDate(loan.borrowDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Tenggat pengembalian</dt>
            <dd className="font-semibold">
              {formatDate(loan.returnDate)}
              {loan.status === "approved" && daysLeft !== null && (
                <span className={daysLeft < 0 ? "ml-2 text-danger" : "ml-2 text-success"}>
                  {daysLeft < 0
                    ? `Terlambat ${-daysLeft} hari`
                    : daysLeft === 0
                      ? "Hari ini"
                      : `${daysLeft} hari lagi`}
                </span>
              )}
            </dd>
          </div>
        </dl>
        {loan.status === "approved" && !loan.returnRequested && (
          <Button variant="outline" onClick={() => requestReturn(loan.id)}>
            <Undo2 aria-hidden /> Ajukan Pengembalian
          </Button>
        )}
        {loan.status === "approved" && loan.returnRequested && (
          <p className="text-sm text-muted-foreground">Menunggu konfirmasi admin lab.</p>
        )}
      </div>
    </li>
  );
}
