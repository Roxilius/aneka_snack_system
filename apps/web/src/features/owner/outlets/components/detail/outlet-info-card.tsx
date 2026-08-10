import { ExternalLink } from "lucide-react";
import type { Outlet } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mapsHref } from "../../form";

/**
 * Identitas outlet: alamat, kontak, titik lokasi, catatan persetujuan.
 *
 * Barisnya memakai `<dl>` — pasangan istilah/nilai, bukan tabel: ini bukan data yang
 * dibandingkan antar baris, dan tabel dua kolom di 390px memaksa nilai terpotong.
 */
export function OutletInfoCard({ outlet }: { outlet: Outlet }) {
  const maps = mapsHref(outlet.latitude, outlet.longitude);
  const kontak = [outlet.contactPerson?.trim(), outlet.contactPhone?.trim()]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informasi Outlet</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-border">
          <Row label="Alamat">
            {outlet.address}
            {outlet.city ? `, ${outlet.city}` : ""}
            {outlet.provinceName ? `, ${outlet.provinceName}` : ""}
          </Row>

          <Row label="Kontak">
            {kontak || <span className="text-muted-foreground">Belum ada kontak</span>}
          </Row>

          <Row label="Titik lokasi">
            {maps ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="tabular">
                  {outlet.latitude}, {outlet.longitude}
                </span>
                <a
                  href={maps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary-strong underline underline-offset-4"
                >
                  Lihat peta
                  <ExternalLink aria-hidden className="size-3" />
                </a>
              </span>
            ) : (
              /* Koordinat dipakai sales untuk check-in kunjungan; kosong itu sah. */
              <span className="text-muted-foreground">Belum dicatat</span>
            )}
          </Row>

          {/*
            Persetujuan hanya ditampilkan bila memang pernah terjadi. Outlet yang
            dibuat owner langsung ACTIVE tanpa melewati antrean — memajang baris
            kosong di sana menyiratkan ada yang hilang.
          */}
          {outlet.approvedAt ? (
            <Row label="Disetujui">
              <span className="tabular">{formatDateTime(outlet.approvedAt)}</span>
              {outlet.approvalNotes?.trim() ? (
                <p className="mt-1 text-xs italic text-muted-foreground">
                  &ldquo;{outlet.approvalNotes}&rdquo;
                </p>
              ) : null}
            </Row>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-sm text-muted-foreground sm:w-28">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </div>
  );
}
