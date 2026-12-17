import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import {
  addItem,
  approveLoan,
  confirmReturn,
  createSeedState,
  deleteItem,
  rejectLoan,
  requestReturn,
  submitLoan,
  updateItem,
  type ItemInput,
  type LabState,
  type LoanInput,
  type Result,
} from "./labstock";

export type Role = "client" | "admin";

const STATE_KEY = "labstock:state:v1";
const ROLE_KEY = "labstock:role:v1";

type Store = {
  state: LabState;
  role: Role;
  /** false sampai data tersimpan di perangkat selesai dibaca. */
  ready: boolean;
  /** Tanggal hari ini (YYYY-MM-DD); null sebelum halaman aktif di browser. */
  today: string | null;
  setRole: (role: Role) => void;
  submitLoan: (input: LoanInput) => boolean;
  approveLoan: (id: string) => boolean;
  rejectLoan: (id: string) => boolean;
  requestReturn: (id: string) => boolean;
  confirmReturn: (id: string) => boolean;
  addItem: (input: ItemInput) => boolean;
  updateItem: (id: string, input: ItemInput) => boolean;
  deleteItem: (id: string) => boolean;
  resetData: () => void;
};

const StoreContext = createContext<Store | null>(null);

function isLabState(value: unknown): value is LabState {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v["items"]) &&
    Array.isArray(v["loans"]) &&
    typeof v["nextItemSeq"] === "number" &&
    typeof v["nextLoanSeq"] === "number"
  );
}

function readState(raw: string | null): LabState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isLabState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function LabStockProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LabState>(createSeedState);
  const [role, setRoleState] = useState<Role>("client");
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const saved = readState(window.localStorage.getItem(STATE_KEY));
    if (saved) {
      stateRef.current = saved;
      setState(saved);
    }
    if (window.localStorage.getItem(ROLE_KEY) === "admin") setRoleState("admin");
    setToday(localToday());
    setReady(true);

    // Perubahan dari tab lain langsung terlihat di sini.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STATE_KEY) return;
      const next = readState(e.newValue);
      if (next) {
        stateRef.current = next;
        setState(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: LabState) => {
    stateRef.current = next;
    setState(next);
    window.localStorage.setItem(STATE_KEY, JSON.stringify(next));
  }, []);

  const run = useCallback(
    (result: Result, success: string) => {
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      commit(result.state);
      toast.success(success);
      return true;
    },
    [commit],
  );

  const store = useMemo<Store>(
    () => ({
      state,
      role,
      ready,
      today,
      setRole: (next) => {
        setRoleState(next);
        window.localStorage.setItem(ROLE_KEY, next);
      },
      submitLoan: (input) =>
        run(submitLoan(stateRef.current, input), "Pengajuan terkirim. Menunggu persetujuan admin."),
      approveLoan: (id) => run(approveLoan(stateRef.current, id), "Peminjaman disetujui, stok dikurangi."),
      rejectLoan: (id) => run(rejectLoan(stateRef.current, id), "Permintaan ditolak."),
      requestReturn: (id) =>
        run(requestReturn(stateRef.current, id), "Pengembalian diajukan. Serahkan alat ke admin lab."),
      confirmReturn: (id) =>
        run(confirmReturn(stateRef.current, id), "Pengembalian dikonfirmasi, stok dikembalikan."),
      addItem: (input) => run(addItem(stateRef.current, input), "Alat baru ditambahkan."),
      updateItem: (id, input) => run(updateItem(stateRef.current, id, input), "Data alat diperbarui."),
      deleteItem: (id) => run(deleteItem(stateRef.current, id), "Alat dihapus dari inventaris."),
      resetData: () => {
        commit(createSeedState());
        toast.success("Data contoh dipulihkan.");
      },
    }),
    [state, role, ready, today, run, commit],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useLabStock(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useLabStock harus dipakai di dalam LabStockProvider");
  return store;
}
