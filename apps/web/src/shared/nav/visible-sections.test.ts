import { describe, expect, it } from "vitest";
import { visibleSections } from "./visible-sections";
import type { NavSection } from "./nav-config";

const SECTIONS: NavSection[] = [
  {
    title: "Ringkasan",
    shortTitle: "Ringkasan",
    icon: "dashboard",
    items: [
      {
        label: "Dashboard",
        href: "/owner/dashboard",
        icon: "dashboard",
        permission: "dashboard:view_owner",
      },
    ],
  },
  {
    title: "Master Data",
    shortTitle: "Master",
    icon: "master",
    items: [
      { label: "Produk", href: "/owner/products", icon: "product", permission: "product:read" },
      { label: "Outlet", href: "/owner/outlets", icon: "outlet", permission: "outlet:read" },
      { label: "Bantuan", href: "/owner/help", icon: "settings" }, // tanpa permission
    ],
  },
];

describe("visibleSections", () => {
  it("menyembunyikan item yang permission-nya tidak dimiliki", () => {
    const result = visibleSections(SECTIONS, ["product:read"]);
    const master = result.find((s) => s.title === "Master Data");
    expect(master?.items.map((i) => i.label)).toEqual(["Produk", "Bantuan"]);
  });

  it("item tanpa permission selalu tampil", () => {
    const result = visibleSections(SECTIONS, []);
    expect(result.flatMap((s) => s.items.map((i) => i.label))).toEqual(["Bantuan"]);
  });

  it("membuang section yang seluruh itemnya tersaring — tanpa judul kosong", () => {
    const result = visibleSections(SECTIONS, []);
    expect(result.map((s) => s.title)).toEqual(["Master Data"]);
  });

  it("permission lengkap ⇒ seluruh menu tampil apa adanya", () => {
    const all = ["dashboard:view_owner", "product:read", "outlet:read"];
    expect(visibleSections(SECTIONS, all)).toEqual(SECTIONS);
  });

  it("tanpa permission sama sekali dan tanpa item bebas ⇒ menu kosong", () => {
    const gated: NavSection[] = [
      {
        title: "Rahasia",
        shortTitle: "Rahasia",
        icon: "settings",
        items: [{ label: "X", href: "/x", icon: "settings", permission: "admin:all" }],
      },
    ];
    expect(visibleSections(gated, [])).toEqual([]);
  });

  it("tidak memutasi input", () => {
    const snapshot = JSON.stringify(SECTIONS);
    visibleSections(SECTIONS, ["product:read"]);
    expect(JSON.stringify(SECTIONS)).toBe(snapshot);
  });
});
