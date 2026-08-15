import { describe, expect, it } from "vitest";
import {
  EMPTY_FORECAST_QUERY,
  FORECAST_PERIODS,
  buildForecastHref,
  parseForecastQuery,
} from "./params";

describe("parseForecastQuery", () => {
  it("URL kosong → periode 30 hari, tanpa filter urgency", () => {
    expect(parseForecastQuery({})).toEqual(EMPTY_FORECAST_QUERY);
    expect(EMPTY_FORECAST_QUERY.period).toBe(30);
  });

  it("membaca periode yang didukung apa adanya", () => {
    for (const period of FORECAST_PERIODS) {
      expect(parseForecastQuery({ period: String(period) }).period).toBe(period);
    }
  });

  /**
   * Penjaga utama modul ini. `ForecastController` MENJATUHKAN periode tak dikenal ke 30
   * alih-alih membalas 400 — layar wajib sepakat, sebab kalau ia menolak sendiri,
   * `?period=45` akan jadi halaman gagal padahal endpoint-nya membalas 200 berisi data.
   */
  it("periode tak didukung dijatuhkan ke 30, BUKAN ditolak", () => {
    expect(parseForecastQuery({ period: "45" }).period).toBe(30);
    expect(parseForecastQuery({ period: "0" }).period).toBe(30);
    expect(parseForecastQuery({ period: "-60" }).period).toBe(30);
    expect(parseForecastQuery({ period: "sebulan" }).period).toBe(30);
    expect(parseForecastQuery({ period: "" }).period).toBe(30);
  });

  it("filter urgency dibaca, nilai asing jatuh ke semua", () => {
    expect(parseForecastQuery({ urgency: "HIGH" }).urgency).toBe("HIGH");
    expect(parseForecastQuery({ urgency: "none" }).urgency).toBe("none");
    expect(parseForecastQuery({ urgency: "URGENT" }).urgency).toBe("all");
  });

  /** Kunci yang muncul dua kali di URL sampai sebagai array — ambil yang pertama. */
  it("parameter berulang diambil elemen pertamanya", () => {
    expect(parseForecastQuery({ period: ["60", "90"], urgency: ["LOW", "HIGH"] })).toEqual({
      period: 60,
      urgency: "LOW",
    });
  });
});

describe("buildForecastHref", () => {
  it("nilai baku TIDAK ditulis ke URL", () => {
    expect(buildForecastHref(EMPTY_FORECAST_QUERY, {})).toBe("/owner/forecast");
    expect(buildForecastHref(EMPTY_FORECAST_QUERY, { period: 30, urgency: "all" })).toBe(
      "/owner/forecast",
    );
  });

  it("mengganti periode mempertahankan filter urgency yang sedang aktif", () => {
    expect(buildForecastHref({ period: 30, urgency: "HIGH" }, { period: 90 })).toBe(
      "/owner/forecast?period=90&urgency=HIGH",
    );
  });

  it("mengganti filter mempertahankan periode", () => {
    expect(buildForecastHref({ period: 60, urgency: "all" }, { urgency: "none" })).toBe(
      "/owner/forecast?period=60&urgency=none",
    );
  });

  /** Bolak-balik: apa yang dirakit harus terbaca kembali menjadi query yang sama. */
  it("href yang dirakit terbaca kembali utuh", () => {
    const query = { period: 90, urgency: "MEDIUM" } as const;
    const href = buildForecastHref(EMPTY_FORECAST_QUERY, query);
    const sp = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseForecastQuery(sp)).toEqual(query);
  });
});
