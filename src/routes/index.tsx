import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";

import { fieldClass, PageHeader, RoleGate } from "@/components/app-shell";
import { ConditionBadge, StockBadge } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { CATEGORIES, OWNER, stockStatus, type Category, type Item } from "@/lib/labstock";
import { useLabStock } from "@/lib/labstock-store";
import { cn } from "@/lib/utils";

const title = "Katalog Alat — LabStock";
const description =
  "Cari alat laboratorium kampus, lihat stok dan spesifikasinya, lalu ajukan peminjaman untuk praktikum atau proyek.";

export const Route = createFileRoute("/")({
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
  component: CatalogPage,
});

function CatalogPage() {
  return (
    <RoleGate allow="client">
      <Catalog />
    </RoleGate>
  );
}

function Catalog() {
  const { state } = useLabStock();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "Semua">("Semua");
  const [selected, setSelected] = useState<Item | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.items.filter(
      (i) =>
        (category === "Semua" || i.category === category) &&
        (!q || `${i.name} ${i.code} ${i.specs} ${i.location}`.toLowerCase().includes(q)),
    );
  }, [state.items, query, category]);

  return (
    <>
      <PageHeader
        title="Katalog Alat Lab"
        description="Pilih alat yang dibutuhkan lalu ajukan peminjaman. Admin lab akan meninjau permintaan Anda."
        action={
          <Button asChild variant="outline">
            <Link to="/peminjaman">Lihat Peminjaman Saya</Link>
          </Button>
        }
      />

      <div className="mb-6 space-y-3 rounded-xl border bg-card p-4 shadow-card">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            aria-label="Cari alat"
            placeholder="Cari nama alat, kode, atau lokasi…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={cn(fieldClass, "h-10 pl-9")}
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori">
          {(["Semua", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                category === c
                  ? "border-indigo bg-indigo text-indigo-foreground"
                  : "bg-card text-muted-foreground hover:border-indigo hover:text-indigo",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">{items.length} alat ditemukan</p>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">
          Tidak ada alat yang cocok. Coba kata kunci atau kategori lain.
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const status = stockStatus(item);
            return (
              <li key={item.id} className="flex flex-col rounded-xl border bg-card p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-xs text-indigo">{item.code}</span>
                  <StockBadge status={status} />
                </div>
                <h2 className="mt-2 text-lg font-bold leading-snug">{item.name}</h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-primary">{item.category}</p>
                <p className="mt-3 text-sm text-muted-foreground">{item.specs}</p>
                <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Stok tersedia</dt>
                    <dd className="font-semibold">
                      {item.available} / {item.total} unit
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Kondisi</dt>
                    <dd>
                      <ConditionBadge condition={item.condition} />
                    </dd>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 truncate">{item.location}</span>
                  </div>
                </dl>
                <Button className="mt-5 w-full" disabled={status === "Habis"} onClick={() => setSelected(item)}>
                  <CalendarClock aria-hidden />
                  {status === "Habis" ? "Stok Habis" : "Ajukan Pinjam"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {selected && <BorrowForm key={selected.id} item={selected} onDone={() => setSelected(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function BorrowForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const { submitLoan, today } = useLabStock();
  const [name, setName] = useState<string>(OWNER.name);
  const [nim, setNim] = useState<string>(OWNER.nim);
  const [qty, setQty] = useState("1");
  const [borrowDate, setBorrowDate] = useState(today ?? "");
  const [returnDate, setReturnDate] = useState("");
  const [purpose, setPurpose] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = submitLoan({
      itemId: item.id,
      accountNim: OWNER.nim,
      borrowerName: name,
      borrowerNim: nim,
      qty: Number(qty),
      borrowDate,
      returnDate,
      purpose,
    });
    if (ok) onDone();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Ajukan Peminjaman</DialogTitle>
        <DialogDescription>
          {item.name} · <span className="font-mono">{item.code}</span> · tersedia {item.available} unit
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="b-name">Nama peminjam</Label>
          <input id="b-name" required value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-nim">NIM</Label>
          <input id="b-nim" required inputMode="numeric" value={nim} onChange={(e) => setNim(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="b-qty">Jumlah unit</Label>
          <input id="b-qty" type="number" required min={1} max={item.available} value={qty} onChange={(e) => setQty(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-from">Tanggal pinjam</Label>
          <input id="b-from" type="date" required value={borrowDate} onChange={(e) => setBorrowDate(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="b-to">Rencana pengembalian</Label>
          <input id="b-to" type="date" required min={borrowDate} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className={fieldClass} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="b-purpose">Keperluan praktikum/proyek</Label>
          <textarea
            id="b-purpose"
            required
            rows={3}
            placeholder="Contoh: Praktikum IoT pertemuan 6"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className={cn(fieldClass, "h-auto py-2")}
          />
        </div>
      </div>

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit">Kirim Pengajuan</Button>
      </DialogFooter>
    </form>
  );
}
