import { createExpensePayloadSchema } from "@anekasnack/contracts";
import type { Expense, ExpenseCategory } from "@anekasnack/types";
import type { ClockPort, FieldDocsCachePort, IdPort, OutboxPort, TripContextPort } from "../ports";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";

/**
 * Catat biaya trip (§12.1) — DIANGKAT ke usecase, dan kriterianya (conventions.md §4.6)
 * terpenuhi ketiganya: menyangkut UANG, TIDAK REVERSIBEL (`POST /expenses` tak punya
 * pembatalan — biaya salah hanya bisa diperbaiki lewat pembukuan), dan mustahil diuji
 * lewat UI dengan biaya wajar karena jalurnya melewati antrean offline.
 *
 * Dua hal terjadi sekaligus dan urutannya penting:
 * 1. entri masuk outbox (dengan `idempotencyKey` yang lahir SEKARANG, bukan saat dikirim);
 * 2. baris optimistic ditulis ke cache supaya sales melihat catatannya SEKETIKA — ia
 *    sedang berdiri di depan bon yang baru dibayarnya, dan layar yang kosong sampai
 *    jaringan kembali akan membuatnya mencatat dua kali.
 */

export interface RecordExpenseDeps {
  outbox: OutboxPort;
  cache: FieldDocsCachePort;
  trip: TripContextPort;
  clock: ClockPort;
  id: IdPort;
}

export interface RecordExpenseInput {
  category: ExpenseCategory;
  /** Integer Rupiah. */
  amount: number;
  notes?: string | null;
  /** UTC ISO. Kosong = sekarang. */
  spentAt?: string | null;
}

/**
 * Ditolak SEBELUM masuk antrean, bukan sesudahnya.
 *
 * Begitu entri tersimpan, satu-satunya yang menemukan cacatnya adalah server — 5×
 * percobaan kemudian, jauh dari layar yang bisa memperbaikinya, dan seringkali saat sales
 * sudah pindah outlet. Menolak di titik pencatatan berarti orang yang tahu jawabannya
 * masih berdiri di depan barangnya.
 */
export class FieldMutationError extends Error {}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  amount: "Nominal biaya",
  category: "Kategori biaya",
  spentAt: "Waktu pengeluaran",
  tripId: "Trip berjalan",
};

export function recordExpense(deps: RecordExpenseDeps, input: RecordExpenseInput): Expense {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — biaya tidak bisa dicatat.");
  }
  // Backend `TripLookup.ensureInProgress` akan menolaknya juga. Menolak lebih awal berarti
  // sales tahu SEKARANG, bukan setelah entrinya gagal berkali-kali di antrean.
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError(
      "Trip belum berangkat; biaya hanya bisa dicatat setelah van dimuat.",
    );
  }

  const now = clock.now();
  const payload = {
    tripId: current.id,
    category: input.category,
    amount: input.amount,
    spentAt: input.spentAt ?? now.toISOString(),
    notes: input.notes ?? null,
    createdTz: clock.timeZone(),
  };

  const parsed = createExpensePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data biaya tidak sah."),
    );
  }

  const entry = enqueueMutation(
    { outbox, clock, id },
    { entity: "EXPENSE", endpoint: "/api/expenses", method: "POST", payload: parsed.data },
  );

  const expense: Expense = {
    /**
     * Id baris optimistic = `clientId` entri outbox, BUKAN uuid lepas.
     *
     * `POST /expenses` tidak menerima id dari klien — server menerbitkannya sendiri —
     * sehingga baris lokal ini tidak akan pernah bisa dicocokkan dengan versi server, dan
     * `upsertMany` akan melahirkan baris KEDUA untuk biaya yang sama. Menautkannya ke
     * entri outbox memberi cara yang benar untuk membuangnya: begitu entrinya tak lagi
     * `pending`, server sudah punya catatannya dan baris lokal ini boleh hilang
     * (lihat `prunePending` di `field-docs.dao.ts`).
     */
    id: entry.clientId,
    docNo: "",
    tripId: current.id,
    category: input.category,
    amount: input.amount,
    photoUrl: null,
    spentAt: payload.spentAt,
    notes: payload.notes,
    createdTz: payload.createdTz,
  };
  cache.insertPendingExpense(expense);
  return expense;
}
