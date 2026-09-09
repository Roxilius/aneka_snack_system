#!/usr/bin/env python3
"""
Membangun delapan berkas `aneka-snack-NN-<schema>.dbml` dari `aneka-snack.dbml`
— satu berkas per schema/modul, masing-masing SAH untuk di-paste utuh ke
dbdiagram.io lalu di-Export PNG/PDF untuk ditempel ke dokumen Word.

Tiap berkas memuat HANYA tabel milik schema-nya. Relasi lintas modul tidak
digambar: ia tetap tercatat sebagai catatan kolom (`virtual -> auth.users`),
dan garisnya tetap ada di `aneka-snack.dbml`.

Dua kegagalan yang pernah terjadi dan sekarang dicegah di sini:

1. Berkas yang tidak bisa di-paste utuh adalah JEBAKAN. Versi sebelumnya
   menaruh 8 `Project` dalam satu berkas dan menuntut penyalinan per blok;
   di-paste utuh ia ditolak dbdiagram dengan 52 error. DBML memang tidak bisa
   memuat delapan diagram terpisah dalam satu paste — satu paste selalu satu
   kanvas — jadi delapan diagram berarti delapan berkas.

2. Kolom UUID lintas modul TANPA keterangan tak bisa ditelusuri pembaca, sebab
   di berkas ini garisnya tidak ada. Skrip MEMERIKSA bahwa setiap kolom lintas
   modul menyebut tujuannya di catatannya sendiri, lalu gagal bila ada yang
   tidak.

Jalankan dari direktori ini:

    python build-per-schema.py

`aneka-snack.dbml` tetap SATU-SATUNYA sumber kebenaran. Jangan menyunting hasil
generate — suntingannya hilang pada regenerasi berikutnya.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
SOURCE = HERE / "aneka-snack.dbml"

# Nomor berkas mengikuti urutan migrasi V001..V016, supaya daftar lampiran
# skripsi tidak perlu diurutkan manual.
SCHEMA_ORDER = [
    ("auth", "snack-auth", "Identitas & RBAC"),
    ("platform", "snack-platform", "Infrastruktur lintas domain"),
    ("master", "snack-master", "Master data"),
    ("stock", "snack-stock", "Stok & produksi"),
    ("trip", "snack-trip", "Perjalanan van, cargo, titip, top-up"),
    ("sales", "snack-sales", "Kunjungan & dokumen penjualan"),
    ("notification", "snack-notification", "Notifikasi in-app"),
    ("reporting", "snack-reporting", "Owner tools"),
]


def parse(text: str):
    enums = {}
    for m in re.finditer(r"^Enum (\w+) \{.*?^\}", text, re.M | re.S):
        enums[m.group(1)] = m.group(0)

    tables = {}
    for m in re.finditer(r"^Table ([\w.]+) \{(.*?)^\}", text, re.M | re.S):
        cols = {}
        for line in m.group(2).splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith(("//", "Note:", "indexes", "}", "(")):
                continue
            c = re.match(r'^([a-z_][a-z0-9_]*)\s+("?[\w(),.]+"?)', stripped)
            if c:
                cols[c.group(1)] = {"type": c.group(2).strip('"'), "line": stripped}
        tables[m.group(1)] = {"block": m.group(0), "cols": cols}

    # `\s+`, bukan spasi tunggal: berkas induk merapikan kolom `Ref` dengan
    # spasi berjajar, dan regex berspasi-tunggal diam-diam melewatkannya —
    # hasilnya berkas yang kehilangan relasi tanpa satu pun galat.
    refs = []
    for m in re.finditer(r"^Ref: ([\w.]+)\s+([<>-])\s+([\w.]+)(.*)$", text, re.M):
        left, rel, right, rest = m.groups()
        refs.append({"left": left, "rel": rel, "right": right, "rest": rest.rstrip()})
    return enums, tables, refs


def schema_of(qualified: str) -> str:
    return qualified.split(".")[0]


def table_of(column_path: str) -> str:
    return ".".join(column_path.split(".")[:-1])


def audit_cross_schema(tables, cross) -> list[str]:
    """Setiap kolom lintas modul wajib menyebut tujuannya di catatannya sendiri,
    sebab garisnya tidak digambar di berkas per-schema."""
    problems = []
    for r in cross:
        tbl, col = table_of(r["left"]), r["left"].split(".")[-1]
        line = tables[tbl]["cols"].get(col, {}).get("line", "")
        if table_of(r["right"]) not in line:
            problems.append(f"{r['left']} -> {r['right']} : catatan kolom tak menyebut tujuannya")
    return problems


def build(schema, module, judul, enums, tables, intra, cross, index, total) -> str:
    own = [t for t in tables if schema_of(t) == schema]
    mine = [r for r in intra if schema_of(table_of(r["left"])) == schema]
    keluar = [r for r in cross if schema_of(table_of(r["left"])) == schema]

    used_enums = []
    for t in own:
        for col in tables[t]["cols"].values():
            base = col["type"].split("(")[0]
            if base in enums and base not in used_enums:
                used_enums.append(base)

    out = [
        "// " + "=" * 69,
        f"// aneka-snack-{index:02d}-{schema}.dbml — ERD schema `{schema}` ({judul})",
        f"// Modul Maven: {module}  ·  diagram {index} dari {total}",
        "//",
        "// Salin SELURUH isi berkas ini ke https://dbdiagram.io/d, lalu",
        "// Export -> PNG/PDF untuk ditempel ke dokumen Word.",
        "//",
        f"// Isinya HANYA {len(own)} tabel milik schema `{schema}`.",
    ]
    if keluar:
        tujuan = sorted({table_of(r["right"]) for r in keluar})
        out += [
            f"// {len(keluar)} relasi ke modul lain TIDAK digambar di sini. Kolomnya tetap",
            "// menyebut tujuannya di catatan masing-masing; garisnya ada di",
            "// aneka-snack.dbml. Modul yang ditunjuk: " + ", ".join(tujuan) + ".",
        ]
    else:
        out.append("// Modul ini tidak menunjuk modul mana pun.")
    out += [
        "//",
        "// Relasi yang tergambar semuanya [FK] atau [virtual] DALAM schema ini:",
        "//   [FK]      punya constraint REFERENCES di DDL PostgreSQL.",
        "//   [virtual] tanpa constraint — relasi lintas modul sengaja dilepas (V001)",
        "//             supaya modul bisa dipindah ke database sendiri; integritasnya",
        "//             dijaga service lewat interface *-client.",
        "//",
        "// DI-GENERATE dari aneka-snack.dbml oleh build-per-schema.py — jangan",
        "// disunting langsung; sunting berkas induknya lalu jalankan ulang.",
        "// " + "=" * 69,
        "",
        f"Project aneka_snack_{schema} {{",
        "  database_type: 'PostgreSQL'",
        f"  Note: 'Schema {schema} — {judul} ({module}). {len(own)} tabel, "
        f"{len(mine)} relasi internal. ERD lengkap 56 tabel beserta relasi lintas "
        f"modul ada di aneka-snack.dbml.'",
        "}",
        "",
    ]

    if used_enums:
        out += ["", "// " + "-" * 69, "// ENUM (asalnya CHECK constraint di DDL)", "// " + "-" * 69, ""]
        out += [enums[e] + "\n" for e in used_enums]

    out += ["", "// " + "-" * 69, f"// TABEL — schema {schema}", "// " + "-" * 69, ""]
    out += [tables[t]["block"] + "\n" for t in own]

    if mine:
        out += ["", "// " + "-" * 69, "// RELASI dalam schema ini", "// " + "-" * 69, ""]
        out += [f"Ref: {r['left']} {r['rel']} {r['right']}{r['rest']}" for r in mine]

    out += ["", "", "// " + "-" * 69, "// TABLE GROUP", "// " + "-" * 69, ""]
    out.append(f"TableGroup {schema} [note: 'Modul {module} — {judul}'] {{")
    out += [f"  {t}" for t in own]
    out.append("}")

    return "\n".join(out).rstrip() + "\n"


def main() -> None:
    text = SOURCE.read_text(encoding="utf-8")
    enums, tables, refs = parse(text)

    intra = [r for r in refs if schema_of(table_of(r["left"])) == schema_of(table_of(r["right"]))]
    cross = [r for r in refs if r not in intra]

    problems = audit_cross_schema(tables, cross)
    if problems:
        print("GAGAL — kolom lintas modul tanpa catatan tujuan:", file=sys.stderr)
        for p in problems:
            print("  " + p, file=sys.stderr)
        sys.exit(1)

    total = len(SCHEMA_ORDER)
    for i, (schema, module, judul) in enumerate(SCHEMA_ORDER, start=1):
        target = HERE / f"aneka-snack-{i:02d}-{schema}.dbml"
        target.write_text(
            build(schema, module, judul, enums, tables, intra, cross, i, total),
            encoding="utf-8",
        )
        own = sum(1 for t in tables if schema_of(t) == schema)
        mine = sum(1 for r in intra if schema_of(table_of(r["left"])) == schema)
        keluar = sum(1 for r in cross if schema_of(table_of(r["left"])) == schema)
        print(f"{target.name:<34} {own:>2} tabel  {mine:>2} relasi  ({keluar} keluar, tak digambar)")

    print(f"\ntotal: {len(tables)} tabel · {len(intra)} relasi digambar · {len(cross)} lintas modul")


if __name__ == "__main__":
    main()
