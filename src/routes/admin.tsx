import { createFileRoute } from "@tanstack/react-router";
import { Boxes, Check, ClipboardCheck, Hourglass, PackageCheck, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { fieldClass, PageHeader, RoleGate } from "@/components/app-shell";
import { ConditionBadge, LoanBadge, Pill, StockBadge } from "@/components/status-badges";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CATEGORIES,
  CONDITIONS,
  formatDate,
  itemCode,
  LOAN_STATUS_LABEL,
  metrics,
  stockStatus,
  type Category,
  type Condition,
  type Item,
  type LoanStatus,
} from "@/lib/labstock";
import { useLabStock } from "@/lib/labstock-store";
import { cn } from "@/lib/utils";

const title = "Dashboard Admin — LabStock";
const description =
  "Kelola inventaris alat lab, setujui atau tolak permintaan peminjaman, dan konfirmasi pengembalian.";

export const Route = createFileRoute("/admin")({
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
  component: AdminPage,
});

function AdminPage() {
  return (
    <RoleGate allow="admin">
      <Dashboard />
    </RoleGate>
  );
}

type Editing = { mode: "add" } | { mode: "edit"; item: Item } | null;

function Dashboard() {
  const { state, resetData } = useLabStock();
  const m = metrics(state);
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <>
      <PageHeader
        title="Dashboard Inventaris & Persetujuan"
        description="Kelola stok alat dan proses permintaan peminjaman mahasiswa."
        action={
          <Button variant="outline" onClick={resetData}>
            <RotateCcw aria-hidden /> Pulihkan Data Contoh
          </Button>
        }
      />

      <dl className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Total Alat" value={m.totalItems} icon={<Boxes className="size-5" aria-hidden />} tone="bg-info-soft text-info" />
        <Metric label="Unit Tersedia" value={m.availableUnits} icon={<PackageCheck className="size-5" aria-hidden />} tone="bg-success-soft text-success" />
        <Metric label="Peminjaman Aktif" value={m.activeLoans} icon={<ClipboardCheck className="size-5" aria-hidden />} tone="bg-accent text-accent-foreground" />
        <Metric label="Menunggu Persetujuan" value={m.pending} icon={<Hourglass className="size-5" aria-hidden />} tone="bg-warning-soft text-warning" />
      </dl>

      <LoanTable />

      <section aria-labelledby="inv-title" className="mt-8 rounded-xl border bg-card shadow-card">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 id="inv-title" className="text-lg font-bold">Inventaris Alat</h2>
            <p className="text-sm text-muted-foreground">Tambah alat baru, ubah stok dan kondisi, atau hapus alat.</p>
          </div>
          <Button onClick={() => setEditing({ mode: "add" })}>
            <Plus aria-hidden /> Tambah Alat
          </Button>
        </div>
        <InventoryTable onEdit={(item) => setEditing({ mode: "edit", item })} />
      </section>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {editing && (
            <ItemForm
              key={editing.mode === "edit" ? editing.item.id : "add"}
              item={editing.mode === "edit" ? editing.item : null}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Metric({ label, value, icon, tone }: { label: string; value: number; icon: ReactNode; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-card">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg", tone)}>{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
        <dd className="text-2xl font-bold leading-tight">{value}</dd>
      </div>
    </div>
  );
}

const LOAN_FILTERS: (LoanStatus | "all")[] = ["all", "pending", "approved", "returned", "rejected"];

function LoanTable() {
  const { state, approveLoan, rejectLoan, confirmReturn } = useLabStock();
  const [filter, setFilter] = useState<LoanStatus | "all">("all");
  const loans = state.loans.filter((l) => filter === "all" || l.status === filter);

  return (
    <section aria-labelledby="loan-title" className="rounded-xl border bg-card shadow-card">
      <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 id="loan-title" className="text-lg font-bold">Manajemen Peminjaman</h2>
          <p className="text-sm text-muted-foreground">Setujui atau tolak permintaan, lalu konfirmasi saat alat kembali.</p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="loan-filter" className="shrink-0 text-sm">Status</Label>
          <select
            id="loan-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as LoanStatus | "all")}
            className={cn(fieldClass, "w-auto")}
          >
            {LOAN_FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === "all" ? "Semua status" : LOAN_STATUS_LABEL[f]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table className="min-w-[860px]">
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Peminjam</TableHead>
              <TableHead>Alat</TableHead>
              <TableHead>Periode</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Tidak ada peminjaman dengan status ini.
                </TableCell>
              </TableRow>
            )}
            {loans.map((loan) => (
              <TableRow key={loan.id}>
                <TableCell className="font-mono text-xs">{loan.id}</TableCell>
                <TableCell>
                  <div className="font-semibold">{loan.borrowerName}</div>
                  <div className="font-mono text-xs text-muted-foreground">{loan.borrowerNim}</div>
                </TableCell>
                <TableCell>
                  <div className="font-semibold">
                    {loan.itemName} × {loan.qty}
                  </div>
                  <div className="max-w-64 truncate text-xs text-muted-foreground" title={loan.purpose}>
                    {loan.purpose}
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {formatDate(loan.borrowDate)} – {formatDate(loan.returnDate)}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <LoanBadge status={loan.status} />
                    {loan.status === "approved" && loan.returnRequested && (
                      <Pill tone="info">Pengembalian diajukan</Pill>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    {loan.status === "pending" && (
                      <>
                        <Button size="sm" aria-label={`Setujui ${loan.id}`} onClick={() => approveLoan(loan.id)}>
                          <Check aria-hidden /> Setujui
                        </Button>
                        <Button size="sm" variant="outline" aria-label={`Tolak ${loan.id}`} onClick={() => rejectLoan(loan.id)}>
                          <X aria-hidden /> Tolak
                        </Button>
                      </>
                    )}
                    {loan.status === "approved" && (
                      <Button size="sm" variant="secondary" aria-label={`Konfirmasi pengembalian ${loan.id}`} onClick={() => confirmReturn(loan.id)}>
                        <RotateCcw aria-hidden /> Konfirmasi Pengembalian
                      </Button>
                    )}
                    {(loan.status === "returned" || loan.status === "rejected") && (
                      <span className="text-xs text-muted-foreground">Selesai</span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

function InventoryTable({ onEdit }: { onEdit: (item: Item) => void }) {
  const { state, deleteItem } = useLabStock();
  const [toDelete, setToDelete] = useState<Item | null>(null);

  return (
    <>
      <div className="overflow-x-auto">
        <Table className="min-w-[900px]">
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Nama Alat</TableHead>
              <TableHead>Kondisi</TableHead>
              <TableHead>Stok</TableHead>
              <TableHead>Lokasi</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs text-indigo">{item.code}</TableCell>
                <TableCell>
                  <div className="font-semibold">{item.name}</div>
                  <div className="text-xs text-muted-foreground">{item.category}</div>
                </TableCell>
                <TableCell>
                  <ConditionBadge condition={item.condition} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="whitespace-nowrap font-semibold">
                      {item.available} / {item.total}
                    </span>
                    <StockBadge status={stockStatus(item)} />
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{item.location}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}>
                      <Pencil aria-hidden /> Edit
                    </Button>
                    <Button size="sm" variant="outline" className="text-danger" aria-label={`Hapus ${item.name}`} onClick={() => setToDelete(item)}>
                      <Trash2 aria-hidden /> Hapus
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus alat ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.name} ({toDelete?.code}) akan dihapus dari inventaris.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) deleteItem(toDelete.id);
              }}
            >
              Ya, hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ItemForm({ item, onDone }: { item: Item | null; onDone: () => void }) {
  const { state, addItem, updateItem } = useLabStock();
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState<Category>(item?.category ?? CATEGORIES[0]);
  const [condition, setCondition] = useState<Condition>(item?.condition ?? CONDITIONS[0]);
  const [total, setTotal] = useState(String(item?.total ?? 1));
  const [location, setLocation] = useState(item?.location ?? "");
  const [specs, setSpecs] = useState(item?.specs ?? "");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const input = { name, category, condition, total: Number(total), location, specs };
    const ok = item ? updateItem(item.id, input) : addItem(input);
    if (ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{item ? "Edit Alat" : "Tambah Alat Baru"}</DialogTitle>
        <DialogDescription>
          Kode alat: <span className="font-mono">{item?.code ?? itemCode(state.nextItemSeq)}</span>
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="i-name">Nama alat</Label>
          <input id="i-name" required value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="i-cat">Kategori</Label>
          <select id="i-cat" value={category} onChange={(e) => setCategory(e.target.value as Category)} className={fieldClass}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="i-cond">Kondisi</Label>
          <select id="i-cond" value={condition} onChange={(e) => setCondition(e.target.value as Condition)} className={fieldClass}>
            {CONDITIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="i-total">Total stok (unit)</Label>
          <input id="i-total" type="number" required min={1} value={total} onChange={(e) => setTotal(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="i-loc">Lokasi rak/lab</Label>
          <input id="i-loc" required placeholder="Lab IoT • Rak A1" value={location} onChange={(e) => setLocation(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="i-specs">Spesifikasi singkat</Label>
          <textarea id="i-specs" rows={2} value={specs} onChange={(e) => setSpecs(e.target.value)} className={cn(fieldClass, "h-auto py-2")} />
        </div>
      </div>

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit">{item ? "Simpan Perubahan" : "Tambah Alat"}</Button>
      </DialogFooter>
    </form>
  );
}
