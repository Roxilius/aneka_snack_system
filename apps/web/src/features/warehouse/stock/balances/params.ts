/**
 * State URL layar Saldo Stok (§5.3) — MURNI.
 *
 * Ketiga filter PERSIS yang dilayani `StockBalanceController.list` (`locationId`,
 * `productId`, `condition`). Tidak ada filter buatan: Spring mengabaikan query param
 * yang tak terdaftar **tanpa error**, jadi filter yang tak dilayani backend akan tampak
 * bekerja lalu diam-diam mengembalikan seluruh data.
 */
import type { StockCondition } from "@anekasnack/types";
import { STOCK_CONDITIONS } from "@anekasnack/constants";

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const BALANCES_PAGE_SIZE = 20;

export interface BalanceQuery {
  locationId: string;
  condition: StockCondition | "";
  page: number;
}

export const EMPTY_BALANCE_QUERY: BalanceQuery = {
  locationId: "",
  condition: "",
  page: 0,
};

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parseBalanceQuery(sp: Record<string, RawParam>): BalanceQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const condition = firstOf(sp.condition) as StockCondition;

  return {
    locationId: firstOf(sp.locationId),
    // Nilai tak dikenal DIBUANG, bukan diteruskan: Spring membalas 400 untuk enum yang
    // tak cocok, sehingga satu huruf salah di URL menjatuhkan seluruh layar.
    condition: STOCK_CONDITIONS.includes(condition) ? condition : "",
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

export function buildBalancesHref(
  current: BalanceQuery,
  patch: Partial<BalanceQuery> = {},
): string {
  const next: BalanceQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.locationId) qs.set("locationId", next.locationId);
  if (next.condition) qs.set("condition", next.condition);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `/warehouse/stock/balances?${query}` : "/warehouse/stock/balances";
}

export const hasActiveFilter = (q: BalanceQuery): boolean =>
  Boolean(q.locationId || q.condition);
