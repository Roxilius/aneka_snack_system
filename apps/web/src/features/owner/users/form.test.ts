import { describe, expect, it } from "vitest";
import type { User } from "@anekasnack/types";
import {
  emailChanged,
  emptyUserForm,
  roleLabel,
  toCreateValues,
  toUpdateValues,
  userToForm,
} from "./form";

const user: User = {
  id: "u-1",
  email: "uda@anekasnack.com",
  fullName: "Uda Joni",
  phone: null,
  role: { id: "r-1", name: "SALES_STAFF", permissions: ["outlet:create"] },
  isActive: true,
  lastLoginAt: null,
  createdAt: "2026-08-01T08:00:00",
};

describe("userToForm", () => {
  it("phone null jadi string kosong, bukan \"null\" di dalam isian", () => {
    expect(userToForm(user).phone).toBe("");
  });

  /** `UserResponse` tak pernah memuat password — mengisinya berbohong soal isi akun. */
  it("password SELALU kosong", () => {
    expect(userToForm({ ...user }).password).toBe("");
  });

  it("roleId diambil dari role.id", () => {
    expect(userToForm(user).roleId).toBe("r-1");
  });

  /** Respons lama tanpa `isActive` tidak boleh jatuh ke "nonaktif". */
  it("isActive yang absen dianggap aktif", () => {
    const { isActive: _isActive, ...tanpaStatus } = user;
    expect(userToForm(tanpaStatus).isActive).toBe(true);
  });
});

describe("toCreateValues (POST /users)", () => {
  const form = {
    ...emptyUserForm(),
    email: "  Baru@AnekaSnack.com ",
    password: "password123",
    fullName: "  Uni Sari  ",
    roleId: "r-1",
  };

  /** Indeks uniknya `lower(email)` — dua ejaan berbeda adalah akun yang SAMA bagi DB. */
  it("email dinormalkan jadi huruf kecil dan di-trim", () => {
    expect(toCreateValues(form).email).toBe("baru@anekasnack.com");
  });

  it("nama di-trim", () => {
    expect(toCreateValues(form).fullName).toBe("Uni Sari");
  });

  /** Spasi adalah karakter sah di dalam password; memangkasnya mengubah kredensial. */
  it("password TIDAK di-trim", () => {
    expect(toCreateValues({ ...form, password: " rahasia " }).password).toBe(" rahasia ");
  });

  it("phone kosong dikirim sebagai field yang HILANG, bukan string kosong", () => {
    expect("phone" in toCreateValues(form)).toBe(false);
    expect(toCreateValues({ ...form, phone: " +62812 " }).phone).toBe("+62812");
  });

  /** User baru lahir aktif — `CreateUserRequest` memang tak punya `isActive`. */
  it("tidak pernah mengirim isActive", () => {
    expect("isActive" in toCreateValues({ ...form, isActive: false })).toBe(false);
  });
});

describe("toUpdateValues (PUT /users/{id})", () => {
  const form = {
    ...emptyUserForm(),
    email: "uda@anekasnack.com",
    password: "diketik-tapi-diabaikan",
    fullName: "Uda Joni",
    roleId: "r-2",
    isActive: false,
  };

  /**
   * Password punya jalurnya sendiri (§4.1) karena konsekuensinya berbeda: sesi user
   * diputus. Isian yang menerima ketikan lalu tidak mengirim apa pun sama-sama
   * berbohong dengan yang diam-diam memutus sesi orang.
   */
  it("TIDAK PERNAH mengirim password meski formnya terisi", () => {
    expect("password" in toUpdateValues(form)).toBe(false);
  });

  it("email ikut dikirim (pelunasan utang identitas akun)", () => {
    expect(toUpdateValues(form).email).toBe("uda@anekasnack.com");
  });

  /** `@NotNull Boolean` — field yang hilang ditolak backend, bukan dianggap false. */
  it("isActive selalu dikirim, termasuk saat false", () => {
    expect(toUpdateValues(form).isActive).toBe(false);
    expect(toUpdateValues({ ...form, isActive: true }).isActive).toBe(true);
  });
});

describe("emailChanged", () => {
  it("beda huruf besar/kecil BUKAN perubahan", () => {
    expect(emailChanged("uda@anekasnack.com", "Uda@AnekaSnack.com")).toBe(false);
  });

  it("spasi di ujung bukan perubahan", () => {
    expect(emailChanged("uda@anekasnack.com", " uda@anekasnack.com ")).toBe(false);
  });

  it("alamat berbeda adalah perubahan", () => {
    expect(emailChanged("uda@anekasnack.com", "joni@anekasnack.com")).toBe(true);
  });
});

describe("roleLabel", () => {
  it("tiga peran seed punya label Indonesia", () => {
    expect(roleLabel("OWNER")).toBe("Owner");
    expect(roleLabel("WAREHOUSE_STAFF")).toBe("Staf Gudang");
    expect(roleLabel("SALES_STAFF")).toBe("Sales");
  });

  /** Peran yang didelegasikan lewat data tetap terbaca, bukan jadi kosong. */
  it("peran tak dikenal ditampilkan apa adanya", () => {
    expect(roleLabel("FINANCE_STAFF")).toBe("FINANCE_STAFF");
  });
});
