import { useRouter } from "expo-router";
import {
  bolehDituju,
  langkah,
  langkahKunjungan,
  paramLangkah,
  type VisitState,
  type VisitStepId,
} from "@/src/shared/lib/visit-flow";
import { VisitRoadmap } from "./VisitRoadmap";

/**
 * Bilah langkah kunjungan yang SUDAH tersambung ke navigasi.
 *
 * <b>Kenapa ada, padahal `VisitRoadmap` sudah ada.</b> `VisitRoadmap` sengaja presentasional
 * murni — ia tak tahu rute, tak tahu keadaan kunjungan. Akibatnya tiga layar yang memakainya
 * harus menyalin aturan yang sama: langkah mana yang ada, mana yang boleh dituju, parameter
 * apa yang dibawa. Salinan ketiga itu yang menyimpang lebih dulu — dan bentuk simpangannya
 * selalu sama: satu pil yang diam saat ditekan, atau satu pil yang membuka layar isian
 * padahal seharusnya membuka ringkasannya.
 *
 * Ia hidup di `shared/ui`, bukan di salah satu fitur, karena `features/*` dilarang saling
 * impor. Yang dibutuhkannya hanya `shared/lib/visit-flow` dan router — tidak satu pun fitur.
 */
export function BilahLangkah({
  aktifId,
  keadaan,
  selesai,
  outletId,
  activityId,
}: {
  aktifId: VisitStepId;
  keadaan: VisitState;
  /**
   * Langkah yang sudah TUNTAS menurut layar pemanggil.
   *
   * Diserahkan pemanggil, bukan disimpulkan di sini: yang tahu sebuah slip sudah terbit atau
   * sebuah hitungan sudah terkirim adalah layar yang membaca dokumennya. Menebaknya dari
   * posisi dalam daftar akan salah begitu sales melompat mundur lewat bilah ini.
   */
  selesai: readonly VisitStepId[];
  /** `null` pada rantai WALK-IN — parameternya ikut hilang dari rute (`paramLangkah`). */
  outletId: string | null;
  activityId: string;
}) {
  const router = useRouter();
  const daftar = langkahKunjungan(keadaan);

  return (
    <VisitRoadmap
      aktifId={aktifId}
      onPilih={(id) => {
        const tujuan = daftar.find((step) => step.id === id);
        if (!tujuan?.route) return;

        /*
         * ARAH animasi mengikuti arah langkah (23 Agu 2026, permintaan pemilik proyek):
         * maju bergeser kanan→kiri, mundur kiri→kanan. Tanpa itu setiap perpindahan terasa
         * sama, dan sales kehilangan satu-satunya isyarat non-teks tentang ia sedang maju
         * atau mundur di dalam alur.
         *
         * Caranya BUKAN memilih animasi, melainkan memilih OPERASI yang animasinya memang
         * begitu: `push` menumpuk (kanan→kiri), `dismissTo` mengupas kembali ke layar yang
         * sudah ada di tumpukan (kiri→kanan). Menyetel animasi secara langsung mustahil di
         * sini — ia opsi milik layar TUJUAN, yang belum terpasang saat navigasinya dipanggil.
         *
         * Efek sampingnya justru diinginkan: `dismissTo` MEMBUANG langkah-langkah di atasnya,
         * sehingga tumpukan tak pernah menumbuhkan jejak bolak-balik. Maju-mundur sepuluh kali
         * tetap menyisakan tumpukan sedalam posisi langkahnya sekarang.
         */
        const posisiSekarang = daftar.findIndex((step) => step.id === aktifId);
        const posisiTujuan = daftar.findIndex((step) => step.id === id);
        const tujuanRute = {
          pathname: tujuan.route,
          params: paramLangkah(tujuan, outletId, activityId),
        };

        /*
         * Langkah yang BERBAGI RUTE dengan langkah sekarang — isian ⇄ ringkasannya —
         * berpindah lewat `replace`, bukan `push`/`dismissTo` (25 Agu 2026).
         *
         * <b>Sebabnya bug yang nyata.</b> Keduanya route yang SAMA (`?ringkas=` yang
         * membedakan), sehingga `push` menumpuk instance baru di atas instance yang cuma beda
         * parameter, dan `dismissTo` tak punya layar berbeda untuk dituju. Bolak-balik
         * ringkasan⇄isian sepuluh kali karena itu menumbuhkan tumpukan sepuluh dalam, dan
         * tombol kembali di header harus ditekan sepuluh kali sebelum sales sampai ke langkah
         * SEBELUMNYA — padahal ia tak pernah berpindah langkah sama sekali.
         *
         * `replace` membuat kedalaman tumpukan tidak berubah sedikit pun, jadi "kembali"
         * selalu berarti langkah sebelum ini — berapa kali pun sales menengok ringkasannya.
         * Yang hilang cuma arah animasinya, dan di antara dua tampilan layar yang SAMA arah
         * itu memang tak pernah menceritakan apa-apa.
         */
        if (tujuan.route === langkah(aktifId)?.route) {
          router.replace(tujuanRute);
          return;
        }

        if (posisiTujuan < posisiSekarang) {
          router.dismissTo(tujuanRute);
          return;
        }
        router.push(tujuanRute);
      }}
      daftarLangkah={daftar.map((step) => ({
        id: step.id,
        label: step.label,
        bolehDituju: bolehDituju(step.id),
        /*
         * Langkah yang belum dibangun ditandai `takBerlaku`, bukan `belum`: "belum"
         * menjanjikan pekerjaan yang akan tiba giliranya hari ini, sedangkan ketiganya tak
         * akan pernah tiba sampai modulnya ada.
         */
        status: selesai.includes(step.id)
          ? "selesai"
          : step.route === null
            ? "takBerlaku"
            : "belum",
      }))}
    />
  );
}
