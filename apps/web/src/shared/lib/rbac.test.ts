import { describe, expect, it } from "vitest";
import type { Role, User } from "@anekasnack/types";
import { hasAnyPermission, hasPermission, permissionStrings } from "./rbac";

/** Backend mengirim permission sebagai objek; sebagian mock memakai string polos. */
function role(permissions: Role["permissions"]): Role {
  return { id: "R1", name: "OWNER", permissions } as Role;
}

function user(r: Role | undefined): User {
  return { id: "U1", fullName: "Owner", email: "owner@anekasnack.com", role: r } as User;
}

describe("permissionStrings", () => {
  it("menormalkan bentuk objek jadi `resource:action`", () => {
    const r = role([
      { resource: "product", action: "read" },
      { resource: "outlet", action: "approve" },
    ] as Role["permissions"]);
    expect(permissionStrings(r)).toEqual(["product:read", "outlet:approve"]);
  });

  it("membiarkan bentuk string apa adanya", () => {
    expect(permissionStrings(role(["product:read"] as Role["permissions"]))).toEqual([
      "product:read",
    ]);
  });

  it("role undefined ⇒ array kosong, bukan melempar", () => {
    expect(permissionStrings(undefined)).toEqual([]);
  });
});

describe("hasPermission", () => {
  const u = user(role(["product:read"] as Role["permissions"]));

  it("true bila permission dimiliki", () => {
    expect(hasPermission(u, "product:read")).toBe(true);
  });

  it("false bila tidak dimiliki", () => {
    expect(hasPermission(u, "product:delete")).toBe(false);
  });

  it("user null/undefined ⇒ false (default TERTUTUP)", () => {
    // Penting: ketiadaan user tidak boleh diperlakukan sebagai akses bebas.
    expect(hasPermission(null, "product:read")).toBe(false);
    expect(hasPermission(undefined, "product:read")).toBe(false);
  });

  it("cocok persis — bukan awalan", () => {
    expect(hasPermission(u, "product")).toBe(false);
    expect(hasPermission(u, "product:read_all")).toBe(false);
  });
});

describe("hasAnyPermission", () => {
  const u = user(role(["outlet:read"] as Role["permissions"]));

  it("true bila salah satu dimiliki", () => {
    expect(hasAnyPermission(u, ["product:read", "outlet:read"])).toBe(true);
  });

  it("false bila tak satu pun dimiliki", () => {
    expect(hasAnyPermission(u, ["product:read", "trip:read"])).toBe(false);
  });

  it("daftar kosong ⇒ false (tidak ada izin yang terpenuhi)", () => {
    expect(hasAnyPermission(u, [])).toBe(false);
  });
});
