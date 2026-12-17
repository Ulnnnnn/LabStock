import { describe, expect, it } from "vitest";

import {
  addItem,
  approveLoan,
  confirmReturn,
  createSeedState,
  deleteItem,
  rejectLoan,
  stockStatus,
  submitLoan,
  updateItem,
  type LabState,
} from "@/lib/labstock";

const ARDUINO = "LS-105841114824-01";

function request(state: LabState, qty: number): LabState {
  const r = submitLoan(state, {
    itemId: ARDUINO,
    accountNim: "105841114824",
    borrowerName: "Aulan",
    borrowerNim: "105841114824",
    qty,
    borrowDate: "2026-12-18",
    returnDate: "2026-12-20",
    purpose: "Praktikum",
  });
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

const available = (s: LabState) => s.items.find((i) => i.id === ARDUINO)?.available;

describe("LabStock", () => {
  it("memberi label stok Tersedia / Stok Terbatas / Habis", () => {
    expect(stockStatus({ total: 10, available: 10 })).toBe("Tersedia");
    expect(stockStatus({ total: 10, available: 3 })).toBe("Stok Terbatas");
    expect(stockStatus({ total: 10, available: 0 })).toBe("Habis");
  });

  it("memakai skema kode LS-105841114824-XX untuk alat baru", () => {
    const seed = createSeedState();
    const r = addItem(seed, { name: "Logic Analyzer", category: "Alat Ukur", condition: "Baik", total: 2, location: "Rak D3", specs: "" });
    expect(r.ok && r.state.items.at(-1)?.code).toBe("LS-105841114824-12");
  });

  it("pengajuan menunggu persetujuan dan tidak mengurangi stok", () => {
    const s = request(createSeedState(), 3);
    expect(s.loans[0]?.status).toBe("pending");
    expect(available(s)).toBe(12);
  });

  it("menolak pengajuan yang melebihi stok tersedia", () => {
    const r = submitLoan(createSeedState(), {
      itemId: ARDUINO, accountNim: "x", borrowerName: "A", borrowerNim: "1", qty: 13,
      borrowDate: "2026-12-18", returnDate: "2026-12-20", purpose: "p",
    });
    expect(r.ok).toBe(false);
  });

  it("menyetujui mengurangi stok, konfirmasi pengembalian mengembalikannya", () => {
    const pending = request(createSeedState(), 3);
    const id = pending.loans[0]?.id ?? "";
    const approved = approveLoan(pending, id);
    if (!approved.ok) throw new Error(approved.error);
    expect(available(approved.state)).toBe(9);
    const returned = confirmReturn(approved.state, id);
    if (!returned.ok) throw new Error(returned.error);
    expect(available(returned.state)).toBe(12);
    expect(returned.state.loans[0]?.status).toBe("returned");
  });

  it("menolak permintaan tidak mengubah stok", () => {
    const pending = request(createSeedState(), 3);
    const r = rejectLoan(pending, pending.loans[0]?.id ?? "");
    expect(r.ok && r.state.loans[0]?.status).toBe("rejected");
    expect(r.ok && available(r.state)).toBe(12);
  });

  it("tidak menghapus alat yang masih dipinjam dan tidak menurunkan total di bawah unit dipinjam", () => {
    const pending = request(createSeedState(), 3);
    const approved = approveLoan(pending, pending.loans[0]?.id ?? "");
    if (!approved.ok) throw new Error(approved.error);
    expect(deleteItem(approved.state, ARDUINO).ok).toBe(false);
    const base = { name: "Arduino Uno R3", category: "Mikrokontroler & Sensor", condition: "Baik", location: "A1", specs: "" } as const;
    expect(updateItem(approved.state, ARDUINO, { ...base, total: 2 }).ok).toBe(false);
    const ok = updateItem(approved.state, ARDUINO, { ...base, total: 5 });
    expect(ok.ok && available(ok.state)).toBe(2);
  });
});
