import { describe, expect, it } from "vitest";
import type { Route } from "@anekasnack/types";
import { emptyRouteForm, routeToForm, toSubmitValues } from "./form";

const route: Route = {
  id: "50000000-0000-4000-8000-000000000001",
  name: "Rute Aceh",
  description: "Sumbar - Sumut - Aceh",
  outletCount: 5,
  tripCount: 1,
  outlets: [],
};

describe("routeToForm", () => {
  it("deskripsi null jadi string kosong — input DOM tak menerima null", () => {
    expect(routeToForm({ ...route, description: null })).toEqual({
      name: "Rute Aceh",
      description: "",
    });
  });

  it("form tambah kosong sepenuhnya", () => {
    expect(emptyRouteForm()).toEqual({ name: "", description: "" });
  });
});

describe("toSubmitValues", () => {
  /**
   * Di-trim karena partial unique index V005 memakai `lower(name)`: "Rute Aceh " dan
   * "Rute Aceh" akan tampil sebagai dua baris berbeda yang sebenarnya bentrok.
   */
  it("memangkas spasi di ujung nama", () => {
    expect(toSubmitValues({ name: "  Rute Aceh  ", description: "" }).name).toBe("Rute Aceh");
  });

  /** Kosong dikirim sebagai field yang HILANG, bukan string kosong. */
  it("deskripsi kosong tidak ikut dikirim", () => {
    expect(toSubmitValues({ name: "Rute Aceh", description: "   " })).toEqual({
      name: "Rute Aceh",
    });
  });

  it("deskripsi terisi ikut dikirim setelah dipangkas", () => {
    expect(toSubmitValues({ name: "Rute Aceh", description: " lewat Medan " })).toEqual({
      name: "Rute Aceh",
      description: "lewat Medan",
    });
  });
});
