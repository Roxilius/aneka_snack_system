import { useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { syncMetaDao } from "@/src/db/dao";
import { langkah } from "@/src/shared/lib/visit-flow";
import { formatDateTime } from "@anekasnack/format";
import type { Activity, Outlet } from "@anekasnack/types";
import { cn } from "@/src/shared/lib/cn";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { useOutlet, useOutletActivities } from "../hooks";

/**
 * Layar KUNJUNGAN — satu outlet, satu trip. Sejak 23 Agu 2026 ia HUB, bukan lagi form.
 *
 * <b>Apa yang berubah dan kenapa</b> (keputusan pemilik proyek). Sebelumnya layar ini memikul
 * tiga peran sekaligus: form check-in, layar keadaan kunjungan berjalan, dan pintu masuk
 * rantai. Peran pertama menelan dua sisanya — begitu kunjungan sebelumnya selesai, isinya
 * langsung berganti jadi form kunjungan BERIKUTNYA, sehingga riwayat outlet itu tertutup oleh
 * isian yang belum tentu ingin diisi sales. Check-in kini punya layarnya sendiri
 * (`features/check-in`), dan yang tersisa di sini adalah dua hal yang memang menjawab
 * pertanyaan "ada apa di outlet ini": detail outletnya, dan kunjungan pada trip ini.
 *
 * Tiga aturan yang membentuknya:
 *
 * 1. **Ia MELEMPAR, bukan menawarkan.** Alurnya rantai, bukan papan menu (22 Agu 2026): outlet
 *    yang belum pernah didatangi langsung membuka Check-in, dan kunjungan yang tertinggal di
 *    tengah rantai langsung membuka langkah tempat sales berhenti. Sales tidak pernah memilih
 *    pekerjaan berikutnya, sebab urutannya memang sudah pasti.
 * 2. **Lemparannya `push`, dan hanya SEKALI** (lihat `sudahMelempar`). Hub wajib tertinggal di
 *    tumpukan — itu yang membuat tombol kembali dari langkah mana pun mendarat di sini alih-alih
 *    di Rencana kunjungan. Konsekuensinya layar ini tetap terpasang saat sales menekan kembali,
 *    jadi tanpa penjaga ia akan melempar sales maju lagi begitu `useLiveQuery` menyala.
 * 3. **Langkah yang layarnya belum ada tidak dilempar ke mana pun.** Penunjuk yang berutas
 *    `route: null` berarti modulnya belum dibangun; layar ini memajang keadaan alih-alih
 *    mengantar ke jalan buntu. Sejak 24 Agu 2026 penyaring itu tinggal melayani SATU langkah —
 *    swap (Tahap 6). Checkout keluar dari kelompok itu: layarnya ada, dan penunjuk `checkout`
 *    kini benar-benar melempar sales ke sana, sebab menutup kunjungan memang pekerjaan yang
 *    tersisa.
 */

export function ActivityScreen({ outletId }: { outletId: string }) {
  const { data: outlet } = useOutlet(outletId);
  const { open, history, pendingIds, tripId } = useOutletActivities(outletId);

  /*
   * Penjaga lemparan — WAJIB, dan sebabnya melekat pada pilihan `push` di atas.
   *
   * Dengan `replace` (bentuk lama) layar ini lenyap begitu melempar, jadi tak ada yang bisa
   * melempar dua kali. Dengan `push` ia tetap hidup di bawah layar langkah, dan efek yang
   * bergantung pada objek `open` — referensi baru setiap kali `useLiveQuery` menyala — akan
   * melempar sales maju lagi tepat setelah ia menekan kembali. Ref, bukan state: nilainya tak
   * boleh memicu render, dan yang dijaga adalah kejadian, bukan tampilan.
   */
  const sudahMelempar = useRef(false);

  const openId = open?.id ?? null;
  const belumAdaKunjungan = tripId != null && outlet != null && history.length === 0;

  useEffect(() => {
    if (sudahMelempar.current) return;

    if (openId) {
      const tujuan = langkah(syncMetaDao.getVisitStep(openId) ?? "")?.route;
      // Penunjuk `checkout` berutas `route: null` — rantainya habis, biarkan hub memajang keadaan.
      if (!tujuan) return;
      sudahMelempar.current = true;
      router.push({ pathname: tujuan, params: { outletId, activityId: openId } });
      return;
    }

    /*
     * Outlet yang belum punya satu pun kunjungan langsung membuka Check-in (keputusan pemilik
     * proyek): tak ada riwayat maupun keadaan yang perlu dilihat di sini, jadi hub hanya akan
     * jadi satu ketukan kosong di tengah jalan. Ia tetap `push` — sales yang membatalkan
     * niatnya menekan kembali dan mendarat di hub, tempat tombol "Mulai kunjungan" menunggu.
     */
    if (belumAdaKunjungan) {
      sudahMelempar.current = true;
      router.push({ pathname: "/trip/activity/check-in", params: { outletId } });
    }
  }, [openId, belumAdaKunjungan, outletId]);

  if (!tripId) {
    return (
      <Screen>
        <Banner
          tone="info"
          title="Belum ada trip"
          message="Kunjungan hanya bisa dicatat di dalam trip yang sedang berjalan. Tarik tab Trip ke bawah untuk menyegarkan."
        />
      </Screen>
    );
  }

  if (!outlet) {
    return (
      <Screen>
        <EmptyState
          icon="download-cloud"
          tone="warning"
          pesan="Outlet ini belum tersalin ke perangkat, jadi datanya belum bisa ditampilkan. Buka tab Sinkron selagi ada jaringan."
        />
      </Screen>
    );
  }

  return (
    <Screen
      /*
        Satu tombol, tiga kalimat — dan yang menentukan bukan tombol melainkan KEADAAN.
        Kunjungan yang masih berjalan tidak menawarkan "Mulai kunjungan": mencatat kedatangan
        kedua untuk kedatangan yang sama adalah kesalahan yang tak terlihat sebagai kesalahan,
        sebab keduanya sah menurut server (satu outlet boleh didatangi lebih dari sekali).
      */
      aksi={
        open ? (
          <Button
            label="Lanjutkan kunjungan"
            iconLeft="play"
            onPress={() => {
              const tujuan = langkah(syncMetaDao.getVisitStep(open.id) ?? "")?.route;
              router.push(
                tujuan
                  ? { pathname: tujuan, params: { outletId, activityId: open.id } }
                  : {
                      pathname: "/trip/activity/check-in",
                      params: { outletId, activityId: open.id },
                    },
              );
            }}
          />
        ) : (
          <Button
            label={history.length > 0 ? "Kunjungi lagi" : "Mulai kunjungan"}
            iconLeft="log-in"
            onPress={() =>
              router.push({ pathname: "/trip/activity/check-in", params: { outletId } })
            }
          />
        )
      }
    >
      <OutletHeader outlet={outlet} />

      {open ? (
        <Banner
          tone="info"
          icon="tool"
          message="Kunjungan di outlet ini masih terbuka. Lanjutkan sampai langkah Checkout untuk menutupnya — tukar barang (swap) belum tersedia di aplikasi dan untuk sementara dicatat dari kantor."
        />
      ) : null}

      <VisitHistory
        items={history}
        pendingIds={pendingIds}
        outletId={outletId}
        openId={open?.id ?? null}
      />
    </Screen>
  );
}

/* ─────────────────────────────────────────────────────────── kepala outlet ── */

function OutletHeader({ outlet }: { outlet: Outlet }) {
  return (
    <Card>
      <View className="gap-1">
        <Text size="lg" className="font-bold text-foreground">
          {outlet.name}
        </Text>
        <Text size="sm" className="text-hint">
          {outlet.address}
          {outlet.city ? `, ${outlet.city}` : ""}
        </Text>
      </View>

      {/*
        Status outlet hanya disebut bila BUKAN keadaan normal. Menuliskan "Aktif" di setiap
        kunjungan membuat kata yang penting — outlet yang belum disetujui kantor — tenggelam
        di antara belasan kata yang tidak penting.
      */}
      {outlet.status === "PENDING_APPROVAL" ? (
        <Banner
          tone="warning"
          icon="clock"
          message="Outlet ini belum disetujui kantor. Kunjungannya tetap tercatat, tetapi penjualan dan penagihan di sini akan ditolak sampai owner menyetujuinya."
        />
      ) : null}
      {outlet.status === "INACTIVE" ? (
        <Banner
          tone="warning"
          icon="slash"
          message="Outlet ini berstatus nonaktif di kantor. Pastikan Anda memang diminta mendatanginya."
        />
      ) : null}
    </Card>
  );
}

/* ───────────────────────────────────────────────────────────────── riwayat ── */

function VisitHistory({
  items,
  pendingIds,
  outletId,
  openId,
}: {
  items: Activity[];
  pendingIds: Set<string>;
  outletId: string;
  /** Kunjungan yang masih berjalan — barisnya mengantar ke langkah, bukan ke rincian. */
  openId: string | null;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon="map-pin"
        pesan="Belum ada kunjungan di outlet ini pada trip berjalan. Mulai dari check-in."
      />
    );
  }

  return (
    <View className="gap-2">
      <SectionTitle
        judul="Kunjungan pada trip ini"
        keterangan="Satu outlet boleh didatangi lebih dari sekali — tutup saat pergi, buka saat pulang."
      />
      <Card>
        {items.map((activity, index) => (
          <VisitRow
            key={activity.id}
            activity={activity}
            pending={pendingIds.has(activity.id)}
            outletId={outletId}
            berjalan={activity.id === openId}
            divider={index > 0}
          />
        ))}
      </Card>
    </View>
  );
}

/** Label & nada satu baris riwayat — dipisah supaya keempat keadaannya terbaca sekaligus. */
function visitLabel(activity: Activity): { label: string; tone: Tone } {
  if (activity.status === "CANCELED") return { label: "Dibatalkan", tone: "danger" };
  if (activity.serviceType === "CLOSED") return { label: "Toko tutup", tone: "warning" };
  if (activity.status === "COMPLETED") return { label: "Selesai", tone: "success" };
  return { label: "Berjalan", tone: "info" };
}

function VisitRow({
  activity,
  pending,
  outletId,
  berjalan,
  divider,
}: {
  activity: Activity;
  pending: boolean;
  outletId: string;
  berjalan: boolean;
  divider: boolean;
}) {
  const { label, tone } = visitLabel(activity);
  const photoCount = activity.photos?.length ?? 0;

  /*
   * Ketukannya bercabang menurut keadaan kunjungan, dan itu inti perombakan 23 Agu 2026.
   *
   * Kunjungan yang masih BERJALAN mengantar ke langkah tempat sales berhenti — yang dicarinya
   * di baris itu adalah pekerjaan yang belum selesai, bukan catatan kedatangannya. Kunjungan
   * yang sudah DITUTUP mengantar ke rincian check-in-nya, tempat roadmap memajang persis
   * langkah yang meninggalkan dokumen; dari sana "Lanjut" menelusuri sisanya.
   *
   * `chevron-right` ikut dirender: baris yang bisa diketuk tanpa penanda apa pun hanya
   * ditemukan orang yang kebetulan mencoba.
   */
  const buka = () => {
    if (berjalan) {
      const tujuan = langkah(syncMetaDao.getVisitStep(activity.id) ?? "")?.route;
      if (tujuan) {
        router.push({ pathname: tujuan, params: { outletId, activityId: activity.id } });
        return;
      }
    }
    router.push({
      pathname: "/trip/activity/check-in",
      params: { outletId, activityId: activity.id },
    });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Buka kunjungan ${formatDateTime(activity.checkInAt, activity.createdTz)}`}
      onPress={buka}
      className={cn(
        "flex-row items-start justify-between gap-3 py-3 active:opacity-60",
        divider && "border-t border-border",
      )}
    >
      <View className="flex-1 gap-0.5">
        <Text size="sm" className="font-semibold text-foreground">
          {formatDateTime(activity.checkInAt, activity.createdTz)}
        </Text>
        {activity.notes ? (
          <Text size="xs" className="text-hint">
            {activity.notes}
          </Text>
        ) : null}
        <Text size="xs" className="text-hint">
          {activity.checkInLat != null && activity.checkInLng != null
            ? "Berkoordinat"
            : "Tanpa koordinat"}
          {photoCount > 0 ? ` · ${photoCount} foto` : ""}
          {pending ? " · menunggu terkirim" : ""}
        </Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <Chip label={label} tone={tone} />
        <Feather name="chevron-right" size={16} className="text-muted-foreground" />
      </View>
    </Pressable>
  );
}
