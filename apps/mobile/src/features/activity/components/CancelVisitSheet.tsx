import { useEffect, useState } from "react";
import { View } from "react-native";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
import { Sheet } from "@/src/shared/ui/Sheet";
import { Text } from "@/src/shared/ui/Text";

/**
 * Dialog pembatalan kunjungan (§7.4, UC-S-08).
 *
 * <b>Sengaja BUKAN `ConfirmDialog`</b>, satu-satunya aksi merusak di aplikasi ini yang begitu.
 * Alasannya WAJIB terisi (server menjaganya `@NotBlank`), dan `ConfirmDialog` tidak punya
 * tempat mengetik: memakainya berarti menanyakan alasan di layar terpisah sebelum bertanya
 * "yakin?", yakni dua sheet berturut-turut untuk satu keputusan. `Sheet` memberi bentuk yang
 * sama — muncul dari tepi bawah, di tempat jempol sudah berada — dengan isian di dalamnya.
 *
 * <b>Pesannya menyebut apa yang HILANG, bukan bertanya "yakin?"</b>. Yang menekan tombol ini
 * sudah tahu ia hendak membatalkan; yang belum tentu ia tahu adalah bahwa check-in, slip,
 * balance, kuitansi, dan barang gratisnya ikut terbuang — dan bahwa kunjungan berikutnya ke
 * outlet yang sama harus dimulai dari check-in lagi.
 *
 * <b>Tombolnya tetap HIDUP saat alasan masih kosong, sebabnya yang dikatakan</b> — pola yang
 * sudah dipakai layar Titipan. Tombol mati tanpa keterangan membuat sales mengira dialognya
 * rusak, sedangkan yang sebenarnya kurang hanya satu kalimat.
 */

/** Sejalan dengan `cancelActivityPayloadSchema` di `@anekasnack/contracts`. */
const MAKS_ALASAN = 500;

export function CancelVisitSheet({
  visible,
  pendingEntries,
  sedangJalan,
  galat,
  onKonfirmasi,
  onTutup,
}: {
  visible: boolean;
  /**
   * Entri antrean kunjungan ini yang belum sampai server. Selama masih ada, pembatalan
   * DITAHAN di sini — ia online-only dan bekerja atas dokumen yang sudah dikenal server,
   * sehingga entri yang menyusul akan menempel pada kunjungan yang sudah batal lalu ditolak.
   */
  pendingEntries: number;
  sedangJalan: boolean;
  /** Penolakan server, sudah diterjemahkan layar — ditampilkan DI DALAM sheet. */
  galat: string | null;
  onKonfirmasi: (reason: string) => void;
  onTutup: () => void;
}) {
  const [reason, setReason] = useState("");
  const [tersentuh, setTersentuh] = useState(false);

  // Isian dikosongkan setiap kali sheet dibuka: alasan pembatalan sebelumnya yang tertinggal
  // akan terkirim apa adanya untuk kunjungan yang sama sekali berbeda.
  useEffect(() => {
    if (visible) {
      setReason("");
      setTersentuh(false);
    }
  }, [visible]);

  const kosong = reason.trim().length === 0;
  const tertahan = pendingEntries > 0;

  return (
    <Sheet
      visible={visible}
      judul="Batalkan kunjungan"
      keterangan="Kunjungan yang catatannya keliru — salah pilih outlet, atau salah input yang sudah tercatat."
      onTutup={sedangJalan ? () => undefined : onTutup}
      aksi={
        <View className="gap-2">
          <Button
            label="Batalkan kunjungan"
            variant="danger"
            iconLeft="trash-2"
            loading={sedangJalan}
            onPress={() => {
              setTersentuh(true);
              if (kosong || tertahan) return;
              onKonfirmasi(reason.trim());
            }}
          />
          <Button
            label="Kembali"
            variant="ghost"
            disabled={sedangJalan}
            onPress={onTutup}
          />
        </View>
      }
    >
      <View className="gap-3">
        {tertahan ? (
          <Banner
            tone="warning"
            icon="upload-cloud"
            title="Masih ada yang belum terkirim"
            message={`${pendingEntries} catatan kunjungan ini masih menunggu di antrean. Pembatalan dikerjakan di server, jadi catatan yang menyusul akan menempel pada kunjungan yang sudah batal lalu ditolak. Buka tab Sinkron, kirim atau batalkan antreannya dulu.`}
          />
        ) : (
          <Text size="sm" className="text-hint">
            Seluruh isi kunjungan ini ikut dibatalkan: check-in, stock in slip, balance stock,
            tukar barang, barang gratis, dan pembayaran yang dicatat di dalamnya. Barangnya
            kembali ke van, dan tagihannya dibatalkan. Untuk mendatangi outlet ini lagi, mulai
            dari check-in.
          </Text>
        )}

        <Input
          label="Alasan"
          placeholder="Contoh: salah pilih outlet"
          value={reason}
          onChangeText={setReason}
          multiline
          maxLength={MAKS_ALASAN}
          editable={!sedangJalan}
          error={tersentuh && kosong ? "Alasan pembatalan belum diisi." : null}
        />

        {galat ? <Banner tone="danger" icon="alert-triangle" message={galat} /> : null}
      </View>
    </Sheet>
  );
}
