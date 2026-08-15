import {
  apiCreated,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { expenseSummaryOf, insertExpense, listExpenses } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { EXPENSE_CATEGORIES, PERMISSIONS } from "@anekasnack/constants";
import type { ExpenseCategory } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §12.2: `GET /expenses?tripId&category&dateFrom&dateTo`
 * (`expense:read`).
 *
 * Amplopnya `{ content, summary }`, BUKAN `PageResponse` polos: rekap kategori harus
 * menyertai daftarnya, dan rekap itu dihitung atas SELURUH hasil filter — bukan atas
 * halaman yang sedang tampil. Menaruhnya di permintaan terpisah membuat layar bisa
 * menampilkan halaman dan rekap dari dua keadaan yang berbeda.
 *
 * `expense:read`, bukan `expense:create` (V003 §9.11): yang MENCATAT adalah sales di
 * lapangan, yang MEMBACA rekapnya adalah owner di layar detail trip.
 *
 * `POST` (`expense:create`) dibuat 13 Agu 2026 bersama layar biaya di mobile — pemakainya
 * bukan layar web mana pun melainkan outbox mobile yang diarahkan ke server ini
 * (docs/FE-MOCK-CHECKLIST.md, "Mode ROUTE MOCK WEB").
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.EXPENSE_READ)) {
    return apiForbidden("Tidak punya izin melihat biaya trip", req);
  }

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const rows = listExpenses({
    tripId: url.searchParams.get("tripId") || undefined,
    category: (url.searchParams.get("category") as ExpenseCategory) || undefined,
    dateFrom: url.searchParams.get("dateFrom") || undefined,
    dateTo: url.searchParams.get("dateTo") || undefined,
  });

  const start = page * size;
  return apiSuccess(
    {
      content: pageOf(rows.slice(start, start + size), page, size, rows.length),
      // Dihitung dari `rows` (seluruh hasil filter), bukan dari potongan halaman.
      summary: expenseSummaryOf(rows),
    },
    req,
  );
}

/**
 * `POST /expenses` (§12.1, `expense:create`).
 *
 * **JSON saja, dan tak ada `photoUrl`.** Backend nyata pun begitu: infrastruktur
 * penyimpanan berkas belum ada sama sekali (utang bersama foto activity/FOC/swap), jadi
 * varian multipart yang disebut §12.1 belum bisa dilayani siapa pun. Mock yang menerima
 * foto di sini akan membuat layar mobile menumbuhkan tombol kamera yang pasti gagal
 * begitu env diarahkan ke Spring Boot.
 */
export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.EXPENSE_CREATE)) {
    return apiForbidden("Tidak punya izin mencatat biaya trip", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const tripId = typeof body.tripId === "string" ? body.tripId : "";
  const category = String(body.category ?? "") as ExpenseCategory;
  const amount = Number(body.amount);
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";

  if (!tripId) errors.tripId = "Trip wajib disebutkan.";
  if (!EXPENSE_CATEGORIES.includes(category)) errors.category = "Kategori biaya tidak dikenal.";
  // `@Positive` di backend: biaya bernilai nol bukan pengeluaran.
  if (!Number.isInteger(amount) || amount <= 0) {
    errors.amount = "Nominal wajib bilangan bulat lebih dari nol.";
  }
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali data biaya", errors, req);
  }

  const hasil = insertExpense({
    tripId,
    category,
    amount,
    spentAt: typeof body.spentAt === "string" ? body.spentAt : null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    createdTz,
  });

  if ("error" in hasil) {
    return hasil.error === "NOT_FOUND"
      ? apiNotFound(hasil.message, req)
      : // Kode error yang SAMA dengan backend, supaya layar memetakan pesannya lewat
        // jalur yang sama di kedua mode.
        apiUnprocessable(hasil.message, "TRIP_NOT_ACTIVE", req);
  }
  return apiCreated(hasil.expense, req);
}
