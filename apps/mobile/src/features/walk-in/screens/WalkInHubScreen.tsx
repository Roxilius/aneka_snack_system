import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { Activity } from "@anekasnack/types";
import { syncMetaDao } from "@/src/db/dao";
import { langkah } from "@/src/shared/lib/visit-flow";
import { cn } from "@/src/shared/lib/cn";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { useWalkInActivities } from "../hooks";

/**
 * HUB penjualan WALK-IN — pembeli perorangan di depan van (26 Agu 2026).
 *
 * <b>Sejajar dengan hub outlet, bukan turunannya.</b> Keduanya menjawab pertanyaan yang sama
 * bentuknya — "apa yang sudah terjadi di sini, dan apa yang masih tertinggal" — tetapi
 * lingkupnya berbeda: yang itu satu TOKO, yang ini satu TRIP. Karena walk-in tak beroutlet,
 * ia tak punya alamat untuk dituju; `/trip/walk-in` adalah alamat tetap yang berlaku selama
 * tripnya berjalan.
 *
 * <b>Tiga hal yang membedakannya dari hub outlet, dan ketiganya berasal dari satu sebab —
 * walk-in bisa ada BEBERAPA yang terbuka sekaligus:</b>
 *
 * 1. **Ia TIDAK melempar sendiri.** Hub outlet melempar sales ke langkah tempat ia berhenti,
 *    sebab satu outlet paling banyak punya satu kunjungan terbuka sehingga tujuannya tunggal.
 *    Di sini sales bisa meninggalkan penjualan pertama yang belum lunas lalu melayani pembeli
 *    kedua; lemparan otomatis akan membuka penjualan yang bukan yang sedang dihadapinya.
 * 2. **Yang belum lunas DIDATANGKAN sebagai banner**, bukan disembunyikan di daftar. Penjualan
 *    walk-in tak bisa ditutup selama tagihannya belum lunas (W8), jadi yang tertinggal di sana
 *    adalah pekerjaan yang benar-benar menghalangi — dan uang yang tak akan pernah tertagih
 *    bila pembelinya sudah pergi.
 * 3. **Tombol utamanya selalu "Mulai penjualan baru".** Berbeda dari hub outlet, mencatat
 *    penjualan kedua di sini bukan kekeliruan yang perlu dicegah — ia memang pembeli lain.
 */
export function WalkInHubScreen() {
  const { open, history, pendingIds, tripId } = useWalkInActivities();

  if (!tripId) {
    return (
      <Screen>
        <Banner
          tone="info"
          title="Belum ada trip"
          message="Penjualan di van hanya bisa dicatat di dalam trip yang sedang berjalan. Tarik tab Trip ke bawah untuk menyegarkan."
        />
      </Screen>
    );
  }

  return (
    <Screen
      aksi={
        <Button
          label="Mulai penjualan baru"
          iconLeft="plus"
          onPress={() => router.push({ pathname: "/trip/activity/check-in", params: {} })}
        />
      }
    >
      <SectionTitle
        judul="Penjualan di van"
        keterangan="Pembeli perorangan yang membeli langsung dari van. Barangnya dibawa pulang saat itu juga, jadi pembayarannya wajib lunas sebelum penjualannya ditutup."
      />

      {/*
        Pekerjaan yang menunggu DIDATANGKAN, bukan disembunyikan di balik ketukan — pola banner
        antrean yang sama dengan tab Trip dan hub gudang. Yang disebut angkanya, sebab satu
        penjualan tertinggal dan tiga penjualan tertinggal menuntut tindakan yang berbeda.
      */}
      {open.length > 0 ? (
        <Banner
          tone="warning"
          icon="clock"
          title={`${formatNumber(open.length)} penjualan belum ditutup`}
          message="Penjualan di van tidak bisa ditutup sebelum lunas, dan pembelinya tidak bisa ditagih belakangan. Buka barisnya di bawah untuk melanjutkan."
        />
      ) : null}

      <RiwayatWalkIn items={history} pendingIds={pendingIds} openIds={new Set(open.map((a) => a.id))} />
    </Screen>
  );
}

/* ───────────────────────────────────────────────────────────────── riwayat ── */

function RiwayatWalkIn({
  items,
  pendingIds,
  openIds,
}: {
  items: Activity[];
  pendingIds: Set<string>;
  /** Penjualan yang masih dikerjakan — barisnya mengantar ke langkah, bukan ke rincian. */
  openIds: Set<string>;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon="shopping-bag"
        pesan="Belum ada penjualan di van pada trip ini. Mulai dari tombol di bawah — pembeli tidak perlu terdaftar sebagai outlet."
      />
    );
  }

  return (
    <View className="gap-2">
      <SectionTitle
        judul="Penjualan pada trip ini"
        keterangan="Terbaru lebih dulu. Setiap pembeli berdiri sebagai penjualan sendiri."
      />
      <Card>
        {items.map((activity, index) => (
          <BarisWalkIn
            key={activity.id}
            activity={activity}
            pending={pendingIds.has(activity.id)}
            berjalan={openIds.has(activity.id)}
            divider={index > 0}
          />
        ))}
      </Card>
    </View>
  );
}

/** Label & nada satu baris — dipisah supaya ketiga keadaannya terbaca sekaligus. */
function labelWalkIn(activity: Activity): { label: string; tone: Tone } {
  if (activity.status === "CANCELED") return { label: "Dibatalkan", tone: "danger" };
  if (activity.status === "COMPLETED") return { label: "Selesai", tone: "success" };
  return { label: "Berjalan", tone: "info" };
}

function BarisWalkIn({
  activity,
  pending,
  berjalan,
  divider,
}: {
  activity: Activity;
  pending: boolean;
  berjalan: boolean;
  divider: boolean;
}) {
  const { label, tone } = labelWalkIn(activity);

  /*
   * Ketukannya bercabang sama seperti baris riwayat hub outlet: yang masih BERJALAN mengantar
   * ke langkah tempat sales berhenti — yang dicarinya di sana adalah pekerjaan yang belum
   * selesai — sedangkan yang sudah DITUTUP mengantar ke rincian pembukanya, tempat roadmap
   * memajang langkah yang meninggalkan dokumen.
   *
   * `outletId` sengaja TIDAK ikut di params: `paramLangkah` pun menghilangkannya pada rantai
   * walk-in, dan parameter kosong yang tertinggal akan dibaca layar sebagai outlet yang ada
   * tapi tak dikenal.
   */
  const buka = () => {
    if (berjalan) {
      const tujuan = langkah(syncMetaDao.getVisitStep(activity.id) ?? "")?.route;
      if (tujuan) {
        router.push({ pathname: tujuan, params: { activityId: activity.id } });
        return;
      }
    }
    router.push({
      pathname: "/trip/activity/check-in",
      params: { activityId: activity.id },
    });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Buka penjualan ${formatDateTime(activity.checkInAt, activity.createdTz)}`}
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
        {pending ? (
          <Text size="xs" className="text-hint">
            Menunggu terkirim
          </Text>
        ) : null}
      </View>
      <View className="flex-row items-center gap-1.5">
        <Chip label={label} tone={tone} />
        <Feather name="chevron-right" size={16} className="text-muted-foreground" />
      </View>
    </Pressable>
  );
}
