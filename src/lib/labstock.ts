// Aturan inti LabStock: data contoh dan fungsi murni yang mengubah state.

export const OWNER = { name: "Aulan", nim: "105841114824" } as const;
export const CODE_PREFIX = `LS-${OWNER.nim}-`;
export const IDENTITY_LINE = `LabStock • ${OWNER.name} (${OWNER.nim}) • Modul Praktikum & Riset Kampus`;

export const CATEGORIES = [
  "Mikrokontroler & Sensor",
  "Jaringan & Server",
  "Multimedia & Kamera",
  "Alat Ukur",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CONDITIONS = ["Baik", "Perlu Perawatan", "Rusak Ringan"] as const;
export type Condition = (typeof CONDITIONS)[number];

export type Item = {
  id: string;
  code: string;
  name: string;
  category: Category;
  condition: Condition;
  total: number;
  available: number;
  location: string;
  specs: string;
};

export type LoanStatus = "pending" | "approved" | "returned" | "rejected";

export const LOAN_STATUS_LABEL: Record<LoanStatus, string> = {
  pending: "Menunggu Persetujuan",
  approved: "Disetujui",
  returned: "Dikembalikan",
  rejected: "Ditolak",
};

export type Loan = {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  /** NIM akun client yang mengajukan (pemilik di "Peminjaman Saya"). */
  accountNim: string;
  borrowerName: string;
  borrowerNim: string;
  qty: number;
  borrowDate: string;
  returnDate: string;
  purpose: string;
  status: LoanStatus;
  returnRequested: boolean;
};

export type LabState = {
  items: Item[];
  loans: Loan[];
  nextItemSeq: number;
  nextLoanSeq: number;
};

export type Result = { ok: true; state: LabState } | { ok: false; error: string };

export type StockStatus = "Tersedia" | "Stok Terbatas" | "Habis";

/** Habis saat 0 unit; Stok Terbatas saat sisa ≤ 30% dari total. */
export function stockStatus(item: Pick<Item, "total" | "available">): StockStatus {
  if (item.available <= 0) return "Habis";
  if (item.available / item.total <= 0.3) return "Stok Terbatas";
  return "Tersedia";
}

export function itemCode(seq: number): string {
  return `${CODE_PREFIX}${String(seq).padStart(2, "0")}`;
}

function loanId(seq: number): string {
  return `PJM-${String(seq).padStart(4, "0")}`;
}

const fail = (error: string): Result => ({ ok: false, error });

/** Unit yang sedang berada di tangan peminjam (pinjaman disetujui, belum kembali). */
export function borrowedUnits(state: LabState, itemId: string): number {
  return state.loans
    .filter((l) => l.itemId === itemId && l.status === "approved")
    .reduce((sum, l) => sum + l.qty, 0);
}

export type LoanInput = {
  itemId: string;
  accountNim: string;
  borrowerName: string;
  borrowerNim: string;
  qty: number;
  borrowDate: string;
  returnDate: string;
  purpose: string;
};

export function submitLoan(state: LabState, input: LoanInput): Result {
  const item = state.items.find((i) => i.id === input.itemId);
  if (!item) return fail("Alat tidak ditemukan.");
  if (!input.borrowerName.trim() || !input.borrowerNim.trim())
    return fail("Nama dan NIM peminjam wajib diisi.");
  if (!Number.isInteger(input.qty) || input.qty < 1) return fail("Jumlah unit minimal 1.");
  if (input.qty > item.available)
    return fail(`Stok tidak cukup. Tersedia ${item.available} unit.`);
  if (!input.borrowDate || !input.returnDate) return fail("Tanggal pinjam dan pengembalian wajib diisi.");
  if (input.returnDate < input.borrowDate)
    return fail("Rencana pengembalian tidak boleh sebelum tanggal pinjam.");
  if (!input.purpose.trim()) return fail("Keperluan praktikum/proyek wajib diisi.");

  const loan: Loan = {
    id: loanId(state.nextLoanSeq),
    itemId: item.id,
    itemCode: item.code,
    itemName: item.name,
    accountNim: input.accountNim,
    borrowerName: input.borrowerName.trim(),
    borrowerNim: input.borrowerNim.trim(),
    qty: input.qty,
    borrowDate: input.borrowDate,
    returnDate: input.returnDate,
    purpose: input.purpose.trim(),
    status: "pending",
    returnRequested: false,
  };
  return {
    ok: true,
    state: { ...state, loans: [loan, ...state.loans], nextLoanSeq: state.nextLoanSeq + 1 },
  };
}

function patchLoan(state: LabState, id: string, patch: Partial<Loan>): Loan[] {
  return state.loans.map((l) => (l.id === id ? { ...l, ...patch } : l));
}

/** Menyetujui mengurangi stok tersedia sebanyak unit yang dipinjam. */
export function approveLoan(state: LabState, id: string): Result {
  const loan = state.loans.find((l) => l.id === id);
  if (!loan || loan.status !== "pending") return fail("Permintaan ini sudah diproses.");
  const item = state.items.find((i) => i.id === loan.itemId);
  if (!item) return fail("Alat sudah dihapus dari inventaris.");
  if (item.available < loan.qty)
    return fail(`Stok tidak cukup. Tersedia ${item.available} unit, diminta ${loan.qty}.`);
  return {
    ok: true,
    state: {
      ...state,
      items: state.items.map((i) =>
        i.id === item.id ? { ...i, available: i.available - loan.qty } : i,
      ),
      loans: patchLoan(state, id, { status: "approved" }),
    },
  };
}

export function rejectLoan(state: LabState, id: string): Result {
  const loan = state.loans.find((l) => l.id === id);
  if (!loan || loan.status !== "pending") return fail("Permintaan ini sudah diproses.");
  return { ok: true, state: { ...state, loans: patchLoan(state, id, { status: "rejected" }) } };
}

export function requestReturn(state: LabState, id: string): Result {
  const loan = state.loans.find((l) => l.id === id);
  if (!loan || loan.status !== "approved")
    return fail("Hanya peminjaman yang disetujui yang bisa dikembalikan.");
  if (loan.returnRequested) return fail("Pengembalian sudah diajukan.");
  return { ok: true, state: { ...state, loans: patchLoan(state, id, { returnRequested: true }) } };
}

/** Konfirmasi pengembalian otomatis mengembalikan stok alat. */
export function confirmReturn(state: LabState, id: string): Result {
  const loan = state.loans.find((l) => l.id === id);
  if (!loan || loan.status !== "approved")
    return fail("Hanya peminjaman yang disetujui yang bisa dikonfirmasi kembali.");
  return {
    ok: true,
    state: {
      ...state,
      items: state.items.map((i) =>
        i.id === loan.itemId ? { ...i, available: Math.min(i.total, i.available + loan.qty) } : i,
      ),
      loans: patchLoan(state, id, { status: "returned", returnRequested: false }),
    },
  };
}

export type ItemInput = {
  name: string;
  category: Category;
  condition: Condition;
  total: number;
  location: string;
  specs: string;
};

function checkItemInput(input: ItemInput): string | null {
  if (!input.name.trim()) return "Nama alat wajib diisi.";
  if (!input.location.trim()) return "Lokasi rak/lab wajib diisi.";
  if (!Number.isInteger(input.total) || input.total < 1) return "Total stok minimal 1 unit.";
  return null;
}

export function addItem(state: LabState, input: ItemInput): Result {
  const error = checkItemInput(input);
  if (error) return fail(error);
  const code = itemCode(state.nextItemSeq);
  const item: Item = {
    id: code,
    code,
    name: input.name.trim(),
    category: input.category,
    condition: input.condition,
    total: input.total,
    available: input.total,
    location: input.location.trim(),
    specs: input.specs.trim(),
  };
  return {
    ok: true,
    state: { ...state, items: [...state.items, item], nextItemSeq: state.nextItemSeq + 1 },
  };
}

/** Total stok tidak boleh lebih kecil dari unit yang sedang dipinjam. */
export function updateItem(state: LabState, id: string, input: ItemInput): Result {
  const error = checkItemInput(input);
  if (error) return fail(error);
  if (!state.items.some((i) => i.id === id)) return fail("Alat tidak ditemukan.");
  const out = borrowedUnits(state, id);
  if (input.total < out)
    return fail(`Total stok tidak boleh kurang dari ${out} unit yang sedang dipinjam.`);
  return {
    ok: true,
    state: {
      ...state,
      items: state.items.map((i) =>
        i.id === id
          ? {
              ...i,
              name: input.name.trim(),
              category: input.category,
              condition: input.condition,
              total: input.total,
              available: input.total - out,
              location: input.location.trim(),
              specs: input.specs.trim(),
            }
          : i,
      ),
    },
  };
}

/** Alat dengan peminjaman yang masih berjalan tidak boleh dihapus. */
export function deleteItem(state: LabState, id: string): Result {
  const active = state.loans.some(
    (l) => l.itemId === id && (l.status === "pending" || l.status === "approved"),
  );
  if (active) return fail("Alat masih punya peminjaman aktif atau menunggu persetujuan.");
  return { ok: true, state: { ...state, items: state.items.filter((i) => i.id !== id) } };
}

export function metrics(state: LabState) {
  return {
    totalItems: state.items.length,
    availableUnits: state.items.reduce((s, i) => s + i.available, 0),
    activeLoans: state.loans.filter((l) => l.status === "approved").length,
    pending: state.loans.filter((l) => l.status === "pending").length,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  const month = MONTHS[Number(m) - 1];
  if (!y || !d || !month) return iso;
  return `${Number(d)} ${month} ${y}`;
}

/** Selisih hari dari `from` ke `to` (keduanya YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

type SeedItem = Omit<Item, "id" | "code" | "available">;
const SEED_ITEMS: SeedItem[] = [
  { name: "Arduino Uno R3", category: "Mikrokontroler & Sensor", condition: "Baik", total: 12, location: "Lab IoT • Rak A1", specs: "ATmega328P, 14 pin digital, 6 pin analog, USB-B" },
  { name: "ESP32 DevKit V1", category: "Mikrokontroler & Sensor", condition: "Baik", total: 10, location: "Lab IoT • Rak A2", specs: "Dual-core 240 MHz, WiFi + Bluetooth 4.2, 30 pin" },
  { name: "Sensor Suhu & Kelembapan DHT22", category: "Mikrokontroler & Sensor", condition: "Baik", total: 15, location: "Lab IoT • Rak A3", specs: "Rentang -40–80 °C, akurasi ±0,5 °C, 3,3–5 V" },
  { name: "Raspberry Pi 4 Model B 4GB", category: "Mikrokontroler & Sensor", condition: "Baik", total: 5, location: "Lab IoT • Lemari A4", specs: "Quad-core 1,5 GHz, RAM 4 GB, 2× micro-HDMI, Gigabit LAN" },
  { name: "Router MikroTik RB951Ui-2HnD", category: "Jaringan & Server", condition: "Baik", total: 6, location: "Lab Jaringan • Rak B1", specs: "5 port Ethernet, WiFi 2,4 GHz, RouterOS L4, PoE out" },
  { name: "Switch Cisco Catalyst 2960 24-Port", category: "Jaringan & Server", condition: "Perlu Perawatan", total: 4, location: "Lab Jaringan • Rak B2", specs: "24× Fast Ethernet, 2× uplink Gigabit, managed L2" },
  { name: "Crimping Tool RJ45 + LAN Tester", category: "Jaringan & Server", condition: "Baik", total: 8, location: "Lab Jaringan • Laci B3", specs: "Untuk konektor RJ45/RJ11, tester kabel UTP 8 pin" },
  { name: "Kamera Mirrorless Sony A6400", category: "Multimedia & Kamera", condition: "Baik", total: 3, location: "Studio Multimedia • Lemari C1", specs: "24,2 MP APS-C, video 4K, lensa kit 16–50 mm" },
  { name: "Tripod Takara ECO-196A", category: "Multimedia & Kamera", condition: "Rusak Ringan", total: 5, location: "Studio Multimedia • Rak C2", specs: "Tinggi maks. 165 cm, beban 3 kg, kepala pan 3 arah" },
  { name: "Multimeter Digital Sanwa CD800a", category: "Alat Ukur", condition: "Baik", total: 8, location: "Lab Elektronika • Rak D1", specs: "DC/AC 600 V, resistansi 40 MΩ, uji dioda & kontinuitas" },
  { name: "Osiloskop Digital Rigol DS1054Z", category: "Alat Ukur", condition: "Baik", total: 2, location: "Lab Elektronika • Meja D2", specs: "4 kanal, 50 MHz, 1 GSa/s, layar 7 inci" },
];

type SeedLoan = [item: number, name: string, nim: string, qty: number, from: string, to: string, purpose: string, status: LoanStatus, returnRequested?: boolean];
const SEED_LOANS: SeedLoan[] = [
  [5, "Muh. Rizky Ramadhan", "105841108524", 2, "2026-12-18", "2026-12-23", "Praktikum Jaringan Komputer: konfigurasi routing statis", "pending"],
  [10, "Aulan", OWNER.nim, 1, "2026-12-18", "2026-12-22", "Praktikum Elektronika Dasar: pengukuran arus dan tegangan", "pending"],
  [3, "Dewi Sartika", "105841110924", 5, "2026-12-19", "2026-12-26", "Proyek monitoring suhu ruang server", "pending"],
  [2, "Aulan", OWNER.nim, 2, "2026-12-10", "2026-12-20", "Proyek IoT: sistem penyiraman tanaman otomatis", "approved"],
  [11, "Nur Fadillah", "105841103224", 2, "2026-12-12", "2026-12-16", "Riset analisis sinyal PWM", "approved", true],
  [4, "Sitti Aisyah", "105841112024", 4, "2026-12-14", "2026-12-28", "Proyek akhir: klaster mini server web", "approved"],
  [8, "Aulan", OWNER.nim, 1, "2026-12-01", "2026-12-05", "Dokumentasi kegiatan seminar prodi", "returned"],
  [6, "Andi Fajar", "105841106724", 1, "2026-12-08", "2026-12-12", "Uji coba VLAN untuk tugas kelompok", "rejected"],
];

export function createSeedState(): LabState {
  const items: Item[] = SEED_ITEMS.map((s, i) => {
    const code = itemCode(i + 1);
    return { ...s, id: code, code, available: s.total };
  });
  const loans: Loan[] = [];
  SEED_LOANS.forEach(([n, name, nim, qty, from, to, purpose, status, returnRequested], i) => {
    const item = items[n - 1];
    if (!item) return;
    if (status === "approved") item.available -= qty;
    loans.push({
      id: loanId(SEED_LOANS.length - i),
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      accountNim: nim,
      borrowerName: name,
      borrowerNim: nim,
      qty,
      borrowDate: from,
      returnDate: to,
      purpose,
      status,
      returnRequested: returnRequested ?? false,
    });
  });
  return { items, loans, nextItemSeq: items.length + 1, nextLoanSeq: loans.length + 1 };
}
