package com.anekasnack.reporting.service.export;

import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.entity.ReportType;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Peta {@link ReportType} → {@link ReportBuilder} dan {@link ReportFormat} →
 * {@link ReportWriter} (UC-O-26 §19).
 *
 * <p><b>MENOLAK BOOT bila ada jenis atau format yang tak punya perakitnya.</b> Itu bukan
 * kerewelan: jenis laporan yang lolos ke daftar pilihan tanpa builder-nya akan lahir sebagai
 * job yang SELALU gagal, dan satu-satunya yang menemukannya adalah owner — beberapa menit
 * setelah ia menunggu berkas yang tak akan pernah datang. Kegagalan boot terlihat seketika di
 * log pengembang; kegagalan job terlihat berhari-hari kemudian di layar orang lain.</p>
 *
 * <p>Nilai kembar juga ditolak: dua builder untuk jenis yang sama berarti mana yang menang
 * ditentukan urutan pemindaian Spring, dan urutan itu bisa berubah tanpa satu baris kode pun
 * disunting.</p>
 */
@Component
public class ReportBuilderRegistry {

    private final Map<ReportType, ReportBuilder> builders = new EnumMap<>(ReportType.class);
    private final Map<ReportFormat, ReportWriter> writers = new EnumMap<>(ReportFormat.class);

    public ReportBuilderRegistry(List<ReportBuilder> builderBeans, List<ReportWriter> writerBeans) {
        for (ReportBuilder b : builderBeans) {
            ReportBuilder existing = builders.put(b.type(), b);
            if (existing != null) {
                throw new IllegalStateException(
                        "Dua ReportBuilder untuk jenis " + b.type() + " ("
                                + existing.getClass().getSimpleName() + " dan "
                                + b.getClass().getSimpleName()
                                + "). Mana yang menang akan ditentukan urutan pemindaian Spring.");
            }
        }
        for (ReportWriter w : writerBeans) {
            ReportWriter existing = writers.put(w.format(), w);
            if (existing != null) {
                throw new IllegalStateException(
                        "Dua ReportWriter untuk format " + w.format() + ".");
            }
        }

        for (ReportType type : ReportType.values()) {
            if (!builders.containsKey(type)) {
                throw new IllegalStateException(
                        "Jenis laporan " + type + " tidak punya ReportBuilder. Ia akan tetap "
                                + "muncul di daftar pilihan owner dan setiap ekspornya akan "
                                + "gagal — tambahkan builder-nya atau cabut nilainya dari enum "
                                + "beserta CHECK constraint di V014.");
            }
        }
        for (ReportFormat format : ReportFormat.values()) {
            if (!writers.containsKey(format)) {
                throw new IllegalStateException(
                        "Format " + format + " tidak punya ReportWriter.");
            }
        }
    }

    public ReportBuilder builderFor(ReportType type) {
        return builders.get(type);
    }

    public ReportWriter writerFor(ReportFormat format) {
        return writers.get(format);
    }
}
