import type { ReactNode } from "react";
import { View } from "react-native";
import { Link } from "expo-router";
import Constants from "expo-constants";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { User } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { BarisKartu } from "@/src/shared/ui/BarisKartu";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { ListRow } from "@/src/shared/ui/ListRow";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { useLastSyncedAt, usePendingOutboxCount } from "../hooks";

/**
 * Tab Profil — identitas pemakai perangkat, keadaan perangkatnya, dan pintu keluar.
 *
 * Empat aturan yang membentuk layar ini:
 *
 * 1. **Tombol Keluar tinggal di SINI, bukan di header setiap tab.** Sebelumnya ia
 *    menempel di `headerRight` seluruh tab: aksi yang memutus sesi dan menghapus token
 *    berada satu ketukan meleset dari tombol yang dipakai sepanjang hari. Aksi yang jarang
 *    dipakai dan berat akibatnya tidak boleh berbagi tepi layar dengan aksi harian.
 * 2. **Status printer MENGAKU belum tersedia.** Aplikasi ini tidak punya jalur cetak sama
 *    sekali — tidak ada transport BLE, tidak ada driver, yang ada baru spike terpisah di
 *    luar aplikasi. Menampilkan "Terhubung" atau "Terputus" berarti mengarang keadaan
 *    perangkat yang tak seorang pun di aplikasi ini bisa mengetahuinya, dan sales yang
 *    membacanya akan berdiri di depan pelanggan menunggu struk yang takkan pernah keluar.
 * 3. **Waktu sinkron terakhir berdampingan dengan antrean yang belum terkirim.** Keduanya
 *    menjawab pertanyaan yang sama ("apakah yang saya catat sudah sampai?") dan terpisah
 *    hanya membuat salah satunya terbaca sebagai jawaban penuh.
 * 4. **Versi aplikasi dipajang** karena laporan masalah dari lapangan datang lewat telepon,
 *    dan pertanyaan pertama yang selalu ditanyakan adalah versi berapa yang terpasang.
 *
 * Baris keadaan perangkat memakai lencana ikon (bukan label polos) supaya baris yang sedang
 * MENUNTUT perhatian bisa mengatakannya lewat warna: antrean yang belum kosong bernada
 * peringatan, sisanya diam. Daftar yang seluruh barisnya seragam menuntut dibaca satu per
 * satu, dan itu persis yang tidak dilakukan orang yang membuka tab ini sambil menyetir.
 */
export function ProfileScreen({
  user,
  logoutSlot,
}: {
  /**
   * Datang sebagai PROP, dirakit di lapisan `app`. `features/profile` dilarang mengimpor
   * `features/auth`, dan tipe yang dipakai adalah tipe BASE `@anekasnack/types` — bukan
   * alias milik fitur lain.
   */
  user: User | null;
  /** Tombol Keluar milik `features/auth`, dipasang lapisan `app` (pola `logoutSlot` di web). */
  logoutSlot: ReactNode;
}) {
  const syncedAt = useLastSyncedAt();
  const antre = usePendingOutboxCount();

  return (
    <Screen withTabBar>
      <KartuIdentitas user={user} />

      <View className="gap-2">
        <SectionTitle judul="Perangkat ini" />
        <Card className="gap-0 py-1.5">
          <BarisKartu
            icon="refresh-cw"
            label="Sinkron terakhir"
            /* Waktu PERANGKAT, bukan waktu dokumen → tanpa argumen zona, tampil WIB
               tanpa label (aturan §8). */
            nilai={syncedAt ? formatDateTime(syncedAt) : "Belum pernah"}
            keterangan={syncedAt ? undefined : "Perangkat ini belum pernah menarik data server."}
            pemisah={false}
          />
          <BarisKartu
            icon="upload-cloud"
            tone={antre > 0 ? "warning" : "netral"}
            label="Antrean belum terkirim"
            nilai={formatNumber(antre)}
            keterangan={
              antre > 0
                ? "Tersimpan di perangkat dan terkirim sendiri begitu ada jaringan."
                : "Semua yang dicatat di perangkat ini sudah sampai ke server."
            }
          />
          <BarisPrinter />
          <BarisKartu icon="smartphone" label="Versi aplikasi" nilai={versiAplikasi()} />
        </Card>
      </View>

      <View className="gap-2">
        <SectionTitle judul="Lainnya" />
        {/* Sengaja BUKAN `asChild`: bentuk itu menuntut anaknya meneruskan `ref`, dan
            komponen fungsi biasa diam-diam kehilangan ketukannya. Pola yang sama dengan
            daftar pekerjaan lapangan di tab Trip. */}
        <Link href="/profile/settings">
          <ListRow
            icon="sliders"
            label="Setelan"
            keterangan="Tema, ukuran teks, sinkron otomatis, hapus data lokal"
            chevron
          />
        </Link>
      </View>

      {/* Keluar dipisah dengan jarak dari daftar di atasnya: ia bukan salah satu baris
          menu, dan menempatkannya sebagai baris keempat membuatnya tertekan tanpa niat.
          Jaraknya sengaja lebih lebar daripada jarak antar-bagian yang lain — yang
          memisahkannya bukan pergantian topik melainkan perbedaan akibat. */}
      <View className="mt-4 gap-3">
        {antre > 0 ? (
          <Banner
            tone="warning"
            icon="upload-cloud"
            title="Masih ada yang belum terkirim"
            message={`${formatNumber(antre)} mutasi menunggu di antrean. Antrean TIDAK hilang saat Anda keluar — ia terkirim setelah masuk kembali di perangkat ini.`}
          />
        ) : null}
        {logoutSlot}
      </View>
    </Screen>
  );
}

/**
 * Kepala layar: siapa yang sedang memakai perangkat ini.
 *
 * Urutannya inisial → nama → peran → email, dan itu urutan yang dicari matanya: yang
 * pertama dipastikan orang saat membuka tab ini adalah "apakah ini akun saya", dan
 * jawabannya ada di nama, bukan di alamat surelnya. Perannya berupa pil karena ia yang
 * menentukan tab dan tombol mana yang terlihat sepanjang aplikasi — ia keterangan
 * berstatus, bukan sekadar baris teks lain.
 */
function KartuIdentitas({ user }: { user: User | null }) {
  // Tanpa sesi layar ini sebenarnya tak bisa dicapai (guard `(app)/_layout` mengalihkan ke
  // login). Tetap ditangani supaya ia tidak jatuh dengan layar putih di celah satu render
  // antara logout dan redirect.
  if (!user) {
    return (
      <Banner
        tone="warning"
        message="Data pengguna tidak tersedia. Keluar lalu masuk kembali untuk memuatnya."
      />
    );
  }

  const inisial = user.fullName.trim().charAt(0).toUpperCase() || "?";

  return (
    <Card className="flex-row items-center gap-4">
      {/* Ukuran lewat `style`: ia harus PERSIS persegi, dan nilai yang sama dipakai dua
          kali. Sama seperti `IconBadge`. */}
      <View
        style={{ width: 64, height: 64 }}
        className="items-center justify-center rounded-2xl bg-primary"
      >
        <Text size="2xl" className="font-bold text-primary-foreground">
          {inisial}
        </Text>
      </View>
      <View className="flex-1 items-start gap-1.5">
        <Text size="xl" className="font-bold text-foreground">
          {user.fullName}
        </Text>
        <Chip label={user.role.name} tone="primary" />
        <Text size="sm" className="text-muted-foreground">
          {user.email}
        </Text>
      </View>
    </Card>
  );
}

/**
 * **Jujur, bukan menghibur.** Tidak ada transport cetak di aplikasi ini, jadi tidak ada
 * yang bisa menjawab apakah printer terhubung. Barisnya menyebut ketiadaannya dan
 * menjelaskan artinya — struk hari ini ditulis tangan.
 */
function BarisPrinter() {
  return (
    <BarisKartu
      icon="printer"
      label="Printer struk"
      nilai="Belum tersedia"
      keterangan="Pencetakan struk belum ada di aplikasi ini, jadi tidak ada status terhubung/terputus yang bisa ditampilkan."
    />
  );
}

/**
 * Versi dari `app.json` lewat `expo-constants`. `expoConfig` bernilai null pada sebagian
 * runtime (mis. bila manifesnya tak terbaca), dan "—" jauh lebih baik daripada "undefined"
 * yang terbaca sebagai kerusakan oleh orang yang sedang melaporkan masalah.
 */
function versiAplikasi(): string {
  return Constants.expoConfig?.version ?? "—";
}
