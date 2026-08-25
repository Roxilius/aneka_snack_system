import { useMemo, useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { outboxDao, syncMetaDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import {
  isVisitLocked,
  langkahBerikutnya,
  langkahKunjungan,
  paramLangkah,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { Activity, ActivityServiceType, Outlet, Quotation } from "@anekasnack/types";
import { useCurrentPosition } from "@/src/shared/hooks/use-current-position";
import { cn } from "@/src/shared/lib/cn";
import { failureMessage } from "@/src/shared/lib/failure-message";
import { isPhotoOfflineReady, photoSource } from "@/src/shared/lib/photo-source";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, DataRow, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { Input } from "@/src/shared/ui/Input";
import { PhotoEvidence } from "@/src/shared/ui/PhotoEvidence";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { BilahLangkah } from "@/src/shared/ui/BilahLangkah";
import {
  useActivity,
  useOpenQuotation,
  useOutlet,
  useOutletVisitHistory,
  useVisitDocs,
} from "../hooks";
import { FieldMutationError, startVisit } from "../mutations";

/**
 * Layar CHECK-IN — langkah pertama kunjungan, dan sejak 23 Agu 2026 ia berdiri sendiri.
 *
 * <b>Kenapa dipisah dari layar Kunjungan</b> (keputusan pemilik proyek). Sebelumnya form ini
 * menumpang layar kunjungan, yang sekaligus jadi hub, layar keadaan, dan pintu masuk rantai.
 * Akibatnya hub tak pernah bisa dilihat: begitu kunjungan sebelumnya selesai, isinya langsung
 * berganti menjadi form kunjungan BERIKUTNYA — riwayat outlet itu tertutup oleh isian yang
 * belum tentu ingin diisi sales. Sekarang hub memajang keadaan, dan check-in adalah langkah
 * yang dituju dengan sengaja.
 *
 * <b>Dua wajah, dan yang menentukan bukan tombol melainkan KEADAAN.</b> Tanpa `activityId` ia
 * form; dengan `activityId` ia rincian baca-saja dari kunjungan itu — pil "Check-in" di bilah
 * roadmap dan baris riwayat di hub sama-sama mengantar ke sana.
 *
 * Tiga aturan yang tidak berubah sejak versi sebelumnya:
 *
 * 1. **Hasil kunjungan dipilih SEBELUM mencatat, bukan sesudah.** "Toko tutup" bukan
 *    kegagalan check-in melainkan hasil kunjungan yang sah (§7.1), jadi ia berdiri sejajar
 *    dengan "Toko buka" — bukan disembunyikan sebagai pembatalan.
 * 2. **GPS adalah keterangan, bukan syarat.** Izin yang ditolak atau sinyal yang gagal
 *    mengunci TIDAK mematikan tombolnya; layar mengatakan apa yang hilang, dan kunjungan
 *    tetap tercatat (R-06). Mewajibkannya berarti menghalangi penjualan di tempat
 *    bersinyal buruk — persis tempat yang paling sering dikunjungi.
 * 3. **Kunjungan tersimpan di perangkat lebih dulu**, lengkap dengan penanda "menunggu
 *    terkirim". Tanpa itu sales yang bekerja tanpa sinyal akan mengetuk check-in berkali-kali
 *    sebab tak ada satu pun tanda bahwa yang pertama tersimpan.
 */

export function CheckInScreen({
  outletId,
  activityId,
}: {
  outletId: string;
  /**
   * Kunjungan yang RINCIANNYA diminta. Kosong = form untuk kunjungan baru.
   *
   * Ada supaya kunjungan yang sudah selesai bisa dibuka kembali beserta roadmapnya — baris di
   * "Kunjungan pada trip ini" mengantar ke sini dengan id itu.
   */
  activityId?: string;
}) {
  const { data: outlet } = useOutlet(outletId);
  const { data: kunjungan } = useActivity(activityId ?? null);
  const { history, pendingIds, tripId } = useOutletVisitHistory(outletId);
  const { data: openQuotation } = useOpenQuotation(outletId);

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

  /*
   * Id yang tak ketemu di cache diperlakukan seperti tidak diminta — cache perangkat bisa saja
   * belum memuat kunjungan itu. Layar yang kosong sama sekali lebih buruk daripada form yang
   * memang bisa dipakai.
   */
  if (activityId && kunjungan) {
    return (
      <VisitDetail
        activity={kunjungan}
        outletId={outletId}
        pending={pendingIds.has(kunjungan.id)}
        openQuotation={openQuotation}
      />
    );
  }

  return (
    <CheckInForm
      outletId={outletId}
      outlet={outlet}
      revisit={history.length > 0}
      adaSlipTerbuka={openQuotation != null}
    />
  );
}

/* ──────────────────────────────────────────────────────────── form check-in ── */

const SERVICE_TYPES: {
  value: ActivityServiceType;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  hint: string;
}[] = [
  {
    value: "NORMAL",
    label: "Toko buka",
    icon: "check-circle",
    hint: "Kunjungan berjalan; penjualan dan penagihan dicatat di dalamnya.",
  },
  {
    value: "CLOSED",
    label: "Toko tutup",
    icon: "x-circle",
    hint: "Kunjungan langsung selesai. Tidak ada transaksi yang bisa dicatat.",
  },
];

/**
 * Antar sales ke langkah berikutnya, sekaligus MENCATAT di mana ia berada.
 *
 * Penunjuk langkah (`sync_meta`) ditulis SEBELUM berpindah, bukan oleh layar tujuannya:
 * kalau aplikasi mati tepat di antara keduanya, yang tercatat harus tempat yang dituju —
 * kembali ke langkah sebelumnya berarti sales mengerjakan ulang hal yang sudah selesai.
 *
 * `replace`, bukan `push`. Layar ini tak boleh tertinggal di tumpukan: kunjungannya sudah
 * tercatat, jadi tombol kembali yang mengantar sales ke form check-in hanya menawarkan
 * pencatatan kedua untuk kedatangan yang sama. Yang tersisa di bawahnya adalah hub, dan ke
 * sanalah "kembali" seharusnya mengantar.
 */
function lanjutKe(activityId: string, outletId: string, hasOtherOpenQuotation: boolean) {
  const keadaan: VisitState = {
    hasOtherOpenQuotation,
    hasBalanceContent: false,
    hasQuotationContent: false,
  };
  const berikutnya = langkahBerikutnya("check-in", keadaan);
  /*
   * Tak ada langkah berlayar = rantainya habis di sini. Penunjuknya disetel ke langkah
   * TERAKHIR alur supaya hub tahu ia harus memajang keadaan, bukan melempar sales maju lagi —
   * tanpa penanda itu, keduanya saling melempar tanpa henti.
   */
  syncMetaDao.setVisitStep(activityId, berikutnya?.id ?? "checkout");
  if (!berikutnya?.route) {
    router.back();
    return;
  }
  router.replace({
    pathname: berikutnya.route,
    params: paramLangkah(berikutnya, outletId, activityId),
  });
}

function CheckInForm({
  outletId,
  outlet,
  revisit,
  adaSlipTerbuka,
}: {
  outletId: string;
  outlet: Outlet;
  /** Outlet ini sudah pernah didatangi pada trip yang sama. */
  revisit: boolean;
  /** Menentukan langkah sesudah check-in: Balance stock hanya berlaku bila ada slipnya. */
  adaSlipTerbuka: boolean;
}) {
  const [serviceType, setServiceType] = useState<ActivityServiceType>("NORMAL");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { koordinat, izin, memuat, minta, segarkan } = useCurrentPosition();

  const outletHasPoint = outlet.latitude != null && outlet.longitude != null;

  function submit() {
    setError(null);
    setSaving(true);
    try {
      const activity = startVisit({
        outletId,
        serviceType,
        lat: koordinat?.latitude ?? null,
        lng: koordinat?.longitude ?? null,
        notes: notes.trim() || null,
        photoUris: photos,
      });
      setNotes("");
      setPhotos([]);
      /*
       * Rantai, bukan papan menu: layar berikutnya dibuka SENDIRI, sales tidak memilih.
       *
       * `CLOSED` tidak ikut — kunjungan ke toko yang tutup langsung `COMPLETED` dan tak
       * boleh punya transaksi apa pun (§7.1). Mengantarkannya ke Balance stock berarti
       * menawarkan pekerjaan yang pasti ditolak server. Ia kembali ke hub, tempat kunjungan
       * yang barusan dicatat sudah muncul di riwayat — bukti bahwa ketukannya tersimpan.
       */
      if (serviceType === "NORMAL") lanjutKe(activity.id, outletId, adaSlipTerbuka);
      else router.back();
    } catch (err) {
      // `FieldMutationError` sudah berpesan dalam bahasa yang bisa ditindaklanjuti sales;
      // kesalahan lain tidak, jadi jangan pajang isinya mentah-mentah.
      setError(
        err instanceof FieldMutationError
          ? err.message
          : failureMessage(err, "Kunjungan gagal dicatat. Coba lagi."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    /*
      Tombol utama LENGKET di dasar layar, bukan di ujung kartu: form ini sepanjang dua layar
      begitu foto terpasang, dan tombol yang hanya ditemukan dengan menggulung sampai dasar
      membuat sales mengira check-in-nya belum bisa dikirim.
    */
    <Screen
      aksi={
        <>
          {error ? <Banner tone="danger" message={error} /> : null}
          <Button
            label={serviceType === "CLOSED" ? "Catat toko tutup" : "Mulai kunjungan"}
            iconLeft={serviceType === "CLOSED" ? "x-circle" : "log-in"}
            loading={saving}
            onPress={submit}
          />
        </>
      }
    >
      <SectionTitle
        judul={revisit ? "Kunjungi lagi" : "Mulai kunjungan"}
        keterangan={
          revisit
            ? "Outlet ini sudah pernah didatangi pada trip ini. Kunjungan baru berdiri sendiri — yang lama tetap tercatat."
            : "Tersimpan di perangkat lebih dulu, lalu terkirim sendiri begitu ada jaringan."
        }
      />

      <Card>
        <View className="gap-2">
          <Text size="sm" className="font-semibold text-foreground">
            Hasil kunjungan
          </Text>
          {SERVICE_TYPES.map((option) => (
            <ServiceTypeOption
              key={option.value}
              label={option.label}
              icon={option.icon}
              hint={option.hint}
              selected={serviceType === option.value}
              onSelect={() => setServiceType(option.value)}
            />
          ))}
        </View>

        <LocationNote
          izin={izin}
          loading={memuat}
          hasPoint={koordinat != null}
          outletHasPoint={outletHasPoint}
          onAsk={() => void minta()}
          onRetry={() => void segarkan()}
        />

        <PhotoEvidence
          value={photos}
          onChange={setPhotos}
          title="Foto bukti (opsional)"
          hint="Foto tersimpan di ponsel dan terunggah sendiri begitu ada jaringan — memotret di daerah tanpa sinyal aman."
        />

        <Input
          label="Catatan (opsional)"
          icon="edit-3"
          placeholder="mis. pemilik minta dikirim lagi minggu depan"
          value={notes}
          onChangeText={setNotes}
        />
      </Card>
    </Screen>
  );
}

function ServiceTypeOption({
  label,
  icon,
  hint,
  selected,
  onSelect,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  hint: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onSelect}
      className={cn(
        "flex-row items-start gap-3 rounded-xl border p-3 active:opacity-70",
        selected ? "border-primary bg-primary-soft" : "border-border bg-card",
      )}
    >
      <Feather name={icon} size={18} color={selected ? "#2563eb" : "#94a3b8"} />
      <View className="flex-1 gap-0.5">
        <Text size="sm" className={cn("font-semibold", selected ? "text-primary" : "text-foreground")}>
          {label}
        </Text>
        <Text size="xs" className="text-hint">
          {hint}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Keadaan GPS — dikatakan, bukan didiamkan, dan TIDAK pernah menghalangi.
 *
 * Yang sudah punya titik tetap disebut sebaris: ia keterangan bahwa bukti kedatangan ikut
 * tercatat, dan itu satu-satunya cara sales tahu bahwa diamnya layar berarti "sudah",
 * bukan "gagal". Outlet yang koordinatnya masih kosong mendapat kalimat tambahan — check-in
 * inilah yang akan mengisinya (D13–D16), dan itu pekerjaan yang pantas diketahui pelakunya.
 */
function LocationNote({
  izin,
  loading,
  hasPoint,
  outletHasPoint,
  onAsk,
  onRetry,
}: {
  izin: "diizinkan" | "belum-ditanya" | "ditolak" | "mati" | null;
  loading: boolean;
  hasPoint: boolean;
  outletHasPoint: boolean;
  onAsk: () => void;
  onRetry: () => void;
}) {
  if (izin === "belum-ditanya") {
    return (
      <View className="gap-2">
        <Banner
          tone="info"
          icon="map-pin"
          message="Izinkan lokasi supaya kunjungan ini membawa bukti koordinat. Tanpa itu kunjungan tetap bisa dicatat."
        />
        <Button
          label="Izinkan lokasi"
          iconLeft="map-pin"
          variant="outline"
          size="sm"
          loading={loading}
          onPress={onAsk}
        />
      </View>
    );
  }

  if (izin === "ditolak" || izin === "mati") {
    return (
      <Banner
        tone="info"
        icon="map-pin"
        message={
          izin === "ditolak"
            ? "Izin lokasi belum diberikan, jadi kunjungan ini tercatat tanpa koordinat. Anda bisa mengubahnya di setelan aplikasi pada ponsel."
            : "Layanan lokasi ponsel sedang mati, jadi kunjungan ini tercatat tanpa koordinat. Nyalakan GPS lalu coba kunci lagi."
        }
      />
    );
  }

  if (!hasPoint) {
    return (
      <View className="gap-2">
        <Banner
          tone="info"
          icon="map-pin"
          message="Koordinat belum terkunci. Kunjungan tetap bisa dicatat — hanya tanpa bukti posisi."
        />
        <Button
          label="Coba kunci lokasi"
          iconLeft="refresh-cw"
          variant="outline"
          size="sm"
          loading={loading}
          onPress={onRetry}
        />
      </View>
    );
  }

  return (
    <Banner
      tone="success"
      icon="map-pin"
      message={
        outletHasPoint
          ? "Koordinat terkunci dan akan ikut tersimpan sebagai bukti kedatangan."
          : "Koordinat terkunci. Outlet ini belum punya titik di kantor, jadi check-in Anda sekaligus mengisinya."
      }
    />
  );
}

/* ─────────────────────────────────────────────────────── rincian check-in ── */

/**
 * Rincian check-in sebuah kunjungan — BACA-SAJA, tanpa satu pun isian.
 *
 * Ia dicapai dari dua arah yang berbeda tetapi menuntut hal yang sama: pil "Check-in" pada
 * kunjungan yang sedang berjalan (sales ingin memeriksa apa yang tadi dikirimnya), dan baris
 * riwayat pada kunjungan yang sudah ditutup. Keduanya memeriksa, bukan mengubah — `POST
 * /activities` memang tak punya pasangan `PUT`, jadi isian di sini akan menjanjikan sesuatu
 * yang tak pernah bisa disimpan.
 *
 * Roadmap-nya BERBEDA menurut keadaan kunjungan, dan itu intinya: pada kunjungan yang sudah
 * ditutup ia hanya memajang langkah yang meninggalkan dokumen (`isHistory`), sehingga
 * kunjungan "Toko tutup" berhenti memajang lima pil yang tak satu pun bisa dibuka.
 */
function VisitDetail({
  activity,
  outletId,
  pending,
  openQuotation,
}: {
  activity: Activity;
  outletId: string;
  pending: boolean;
  /**
   * Slip terbuka outlet ini, dilanggan SEKALI di layar lalu dioperkan sebagai prop.
   *
   * Melangganinya lagi di dalam sini berarti dua `useLiveQuery` atas tabel yang sama, dan dua
   * langganan atas satu tabel bisa berselisih satu render — cukup untuk membuat pil roadmap
   * dan isi layar bercerita berbeda tentang kunjungan yang sama.
   */
  openQuotation: Quotation | null;
}) {
  const { data: outboxRows } = useLiveQuery(outboxDao.pendingQuery());

  /*
   * Foto yang masih di perangkat dibaca dari payload outbox — sebelum entri terkirim, satu-
   * satunya tempat berkas itu disebut adalah antreannya sendiri. Pembacaannya tak pernah
   * melempar: entri yang payload-nya rusak justru yang paling ingin diperiksa pemiliknya.
   */
  const photoUrisLokal = useMemo(() => {
    const entry = outboxDao
      .toDomain(outboxRows)
      .find((e) => e.entity === "ACTIVITY" && e.payload.includes(activity.id));
    if (!entry) return [];
    try {
      const parsed = JSON.parse(entry.payload);
      const urls: string[] = parsed.photoUrls ?? [];
      return urls.filter((u) => u.length > 0);
    } catch {
      return [];
    }
  }, [outboxRows, activity.id]);

  const terkunci = isVisitLocked(activity);
  const slipKunjunganIni = openQuotation?.activityId === activity.id;

  /*
   * Dokumen kunjungan ini — dipakai HANYA oleh mode riwayat, dan sengaja lewat perakit yang
   * sama dengan kedua layar langkah lain (`db/read/visit-docs`). `openQuotation` tidak cukup
   * di sana: ia hanya memuat slip yang masih TERBUKA, sedangkan slip kunjungan yang sudah
   * ditutup umumnya sudah ditandai diretur — pilnya akan hilang justru pada kunjungan yang
   * benar-benar menyerahkan barang.
   */
  const dokumen = useVisitDocs(activity.id);

  const keadaan: VisitState = terkunci
    ? {
        hasOtherOpenQuotation: false,
        hasBalanceContent: dokumen.balance != null,
        hasQuotationContent: dokumen.slipDibuat != null,
        hasReceiptContent: dokumen.payments.length > 0,
        /*
         * Kunjungan yang sudah DITUTUP meninggalkan jejak checkout — itulah yang memunculkan
         * pilnya di mode riwayat (25 Agu 2026). Sebelumnya tak ada satu pun layar yang
         * mengisinya, sehingga pil Checkout MUSTAHIL muncul pada kunjungan yang justru sudah
         * selesai.
         *
         * `serviceType NORMAL` ikut disyaratkan: kunjungan bertanda TOKO TUTUP tertutup
         * sendiri sejak check-in (§7.1) tanpa pernah menyentuh layar checkout, dan pil yang
         * berdiri di sana mengantar ke layar yang tak punya apa pun untuk ditunjukkan.
         */
        hasCheckoutContent:
          activity.status === "COMPLETED" && activity.serviceType === "NORMAL",
        isHistory: true,
      }
    : {
        /*
         * Slip milik kunjungan INI tidak dihitung sebagai "ada yang perlu di-balance":
         * barangnya baru saja diserahkan, dan sisanya dihitung pada kunjungan berikutnya.
         * Tanpa pembedaan ini, pil Balance stock hidup lalu mengantar ke layar yang berkata
         * tak ada pekerjaan — pil yang mengantar ke jalan buntu.
         */
        hasOtherOpenQuotation: openQuotation != null && !slipKunjunganIni,
        /*
         * Balance kunjungan INI, bukan `false` (25 Agu 2026). Mengirim hitungan menandai
         * slipnya `is_returned`, sehingga slip itu berhenti muncul sebagai slip terbuka — dan
         * pil Balance stock lenyap dari roadmap tepat pada gerakan yang baru saja dilakukan
         * sales, bersama satu-satunya jalan menuju hitungan yang barusan dikirimnya.
         */
        hasBalanceContent: dokumen.balance != null,
        hasQuotationContent: slipKunjunganIni,
        hasReceiptContent: dokumen.payments.length > 0,
      };

  const startedAt = useMemo(
    () => formatDateTime(activity.checkInAt, activity.createdTz),
    [activity.checkInAt, activity.createdTz],
  );

  /*
   * Langkah berikutnya dihitung dari `keadaan` yang SUDAH membawa `isHistory` bila perlu,
   * jadi satu panggilan melayani kedua keadaan — tak ada dua jalur yang bisa menyimpang.
   */
  const berikutnya = langkahBerikutnya("check-in", keadaan);

  /*
   * Di mode riwayat, SELURUH pil yang tersisa sudah selesai — penyaringnya memang "punya
   * dokumen", dan dokumen yang ada berarti langkahnya sudah dikerjakan. Menghitungnya dari
   * daftar yang sudah tersaring, bukan mendaftarnya sendiri: dua daftar untuk satu jawaban
   * akan menyimpang persis ketika satu langkah disisipkan, dan yang menyimpang diam-diam
   * adalah centangnya.
   */
  const selesai = terkunci
    ? langkahKunjungan(keadaan).map((step) => step.id)
    : slipKunjunganIni
      ? SELESAI_SAMPAI_SLIP
      : SELESAI_CHECK_IN;

  return (
    <Screen
      /*
        Bilah langkah LENGKET di bawah header, di luar daerah gulir. Sebelumnya ia ikut
        tergulung bersama isi, sehingga pada layar berkartu ia tampak melayang di TENGAH layar
        seakan bagian dari isi, lalu tersapu hilang begitu sales menggulung ke bawah.
      */
      lekat={
        <BilahLangkah
          aktifId="check-in"
          keadaan={keadaan}
          selesai={selesai}
          outletId={outletId}
          activityId={activity.id}
        />
      }
      /*
        Tombol lengket ADA pada kedua keadaan — kunjungan berjalan maupun yang sudah ditutup.
        Check-in tak pernah punya isian untuk dikirim di layar ini (`POST /activities` sudah
        terjadi saat formnya ditekan), jadi satu-satunya pekerjaan yang tersisa memang
        meneruskan. Ketiga layar langkah karena itu berperilaku sama, dan sales tidak perlu
        mengingat bahwa yang satu ini jalan keluarnya lewat bilah roadmap.
      */
      aksi={
        <Button
          /*
           * Label BERUBAH di ujung rantai (keputusan pemilik proyek): "Lanjut" pada langkah
           * terakhir menjanjikan layar berikutnya yang tidak ada.
           */
          label={berikutnya ? "Lanjut" : "Selesai"}
          icon={berikutnya ? "arrow-right" : undefined}
          onPress={() => {
            if (berikutnya?.route) {
              router.push({
                pathname: berikutnya.route,
                params: paramLangkah(berikutnya, outletId, activity.id),
              });
              return;
            }
            /*
             * Penunjuk `checkout` ditulis hanya pada kunjungan yang masih dikerjakan: ia
             * menjawab "sales berhenti di mana", dan kunjungan kemarin tak punya tempat
             * berhenti lagi untuk dicatat.
             */
            if (!terkunci) syncMetaDao.setVisitStep(activity.id, "checkout");
            /*
             * `dismissTo`, bukan `back`: hub ada di dasar tumpukan, dan mengupas kembali ke
             * sana membuang seluruh langkah yang telanjur menumpuk di atasnya — sekaligus
             * bergerak kiri→kanan, arah yang benar untuk "kembali".
             */
            router.dismissTo({
              pathname: "/trip/activity/[outletId]",
              params: { outletId },
            });
          }}
        />
      }
    >
      <SectionTitle
        judul={terkunci ? "Kunjungan selesai" : "Kunjungan berjalan"}
        keterangan={`Dimulai ${startedAt}`}
        aksi={
          <Chip
            label={pending ? "Menunggu terkirim" : "Tercatat"}
            tone={pending ? "info" : "success"}
          />
        }
      />

      {pending ? (
        <Banner
          tone="info"
          icon="upload-cloud"
          message="Kunjungan ini masih menunggu terkirim. Semuanya sudah tersimpan di perangkat, jadi Anda boleh melanjutkan tanpa jaringan."
        />
      ) : null}

      <Card>
        <Text size="sm" className="font-semibold text-foreground">
          Yang tercatat saat check-in
        </Text>

        <DataRow
          label="Hasil kunjungan"
          nilai={activity.serviceType === "CLOSED" ? "Toko tutup" : "Toko buka"}
          catatan={
            activity.serviceType === "CLOSED"
              ? "Kunjungan langsung selesai; tidak ada transaksi yang bisa dicatat."
              : undefined
          }
        />

        {/*
          Koordinat disebut ADA atau TIDAK, bukan dipajang angkanya: derajat lintang-bujur
          tak bisa diperiksa siapa pun dengan mata, sedangkan "berkoordinat" menjawab
          pertanyaan yang benar-benar dibawa sales — apakah bukti kedatangannya ikut terkirim.
        */}
        <DataRow
          label="Koordinat"
          nilai={
            activity.checkInLat != null && activity.checkInLng != null
              ? "Terekam"
              : "Tidak terekam"
          }
          catatan={
            activity.checkInLat != null && activity.checkInLng != null
              ? undefined
              : "GPS tidak mengunci saat check-in. Kunjungannya tetap sah."
          }
        />

        <DataRow
          label="Foto"
          nilai={
            photoUrisLokal.length > 0
              ? `${photoUrisLokal.length} foto`
              : activity.photos?.length
                ? `${formatNumber(activity.photos.length)} foto`
                : "Tidak ada"
          }
          pemisah={photoUrisLokal.length === 0 && !activity.photos?.length && !activity.notes}
        />

        <PhotoThumbnails
          uris={
            photoUrisLokal.length > 0
              ? photoUrisLokal
              : (activity.photos ?? []).map((p) => p.photoUrl)
          }
        />

        {activity.notes ? (
          <View className="gap-1">
            <Text size="xs" className="font-semibold text-hint">
              Catatan
            </Text>
            <Text size="sm" className="text-foreground">
              {activity.notes}
            </Text>
          </View>
        ) : null}
      </Card>

      {terkunci ? null : (
        <Banner
          tone="info"
          icon="tool"
          message="Kunjungan ini masih terbuka. Tukar barang, pembayaran, dan checkout belum tersedia di aplikasi, jadi penutupannya untuk sementara dilakukan dari kantor."
        />
      )}
    </Screen>
  );
}

/*
 * Diletakkan di luar komponen supaya tidak lahir ulang tiap render — larik baru pada tiap
 * render membuat `BilahLangkah` menghitung ulang seluruh pilnya tanpa satu pun yang berubah.
 */
const SELESAI_CHECK_IN: VisitStepId[] = ["check-in"];
const SELESAI_SAMPAI_SLIP: VisitStepId[] = ["check-in", "stock-in-slip", "slip-summary"];

/**
 * Foto bukti kunjungan.
 *
 * <b>Alamatnya lewat `photoSource`, bukan `uri` apa adanya</b> (K15, 24 Agu 2026). Foto yang
 * sudah tersinkron tersimpan di server sebagai URL, dan tanpa jaringan `<Image>` yang
 * menunjuknya gagal DIAM-DIAM — kotak kosong tanpa satu pun keterangan. Justru sales yang
 * offline-lah yang paling sering membukanya: menjawab sanggahan pemilik toko atas kunjungan
 * minggu lalu.
 *
 * Yang belum tersalin TETAP dirender memakai URL-nya (tampil saat online) dan diberi penanda
 * "belum tersalin" supaya kotak kosong saat offline tidak terbaca sebagai bukti yang HILANG —
 * dua hal yang berbeda jauh bagi orang yang sedang berdebat di depan tokonya.
 */
function PhotoThumbnails({ uris }: { uris: string[] }) {
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  if (uris.length === 0) return null;

  return (
    <>
      <View className="flex-row flex-wrap gap-2 mt-2">
        {uris.map((uri, i) => (
          <Pressable key={uri || i} onPress={() => setPreviewUri(uri)}>
            <Image
              source={{ uri: photoSource(uri) }}
              style={{ width: 80, height: 80, borderRadius: 8 }}
              resizeMode="cover"
            />
            {isPhotoOfflineReady(uri) ? null : (
              <View className="absolute bottom-0 left-0 right-0 bg-foreground/70 px-1 py-0.5">
                <Text size="xs" className="text-center text-background">
                  belum tersalin
                </Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <Modal visible={previewUri !== null} transparent animationType="fade">
        <Pressable
          onPress={() => setPreviewUri(null)}
          className="flex-1 bg-black/90 items-center justify-center"
        >
          {previewUri ? (
            <Image
              source={{ uri: photoSource(previewUri) }}
              style={{ width: "100%", height: "80%" }}
              resizeMode="contain"
            />
          ) : null}
          <Pressable
            onPress={() => setPreviewUri(null)}
            className="absolute top-12 right-4 p-3"
            accessibilityLabel="Tutup"
          >
            <Feather name="x" size={24} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
