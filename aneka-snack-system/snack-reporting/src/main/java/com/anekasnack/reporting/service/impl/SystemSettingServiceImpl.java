package com.anekasnack.reporting.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.reporting.entity.SystemSetting;
import com.anekasnack.reporting.model.SettingValueItem;
import com.anekasnack.reporting.model.SystemSettingResponse;
import com.anekasnack.reporting.repository.SystemSettingRepository;
import com.anekasnack.reporting.service.SystemSettingService;
import com.anekasnack.common.event.AuditActor;
import com.anekasnack.reporting.service.audit.AuditLogRecorder;
import com.anekasnack.reporting.service.cache.SystemSettingCache;
import com.anekasnack.reporting.service.impl.SettingValidator.SettingValueRejected;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Implementasi UC-O-25. */
@Slf4j
@Service
public class SystemSettingServiceImpl implements SystemSettingService {

    /**
     * Satu-satunya pengaturan yang nilainya wajib berupa berkas YANG KITA SIMPAN SENDIRI.
     *
     * <p>Bukan aturan bagi seluruh pengaturan bertipe {@code URL}: setelan berikutnya bisa
     * saja sengaja menunjuk alamat di luar sistem (dasbor, dokumentasi), dan memaksanya ke
     * bucket kita akan menolak nilai yang benar. Yang membuat logo berbeda adalah ia
     * TERCETAK di kepala struk dan laporan — alamat milik server lain bisa berubah isinya
     * kapan saja, dan yang berubah adalah dokumen yang sudah diserahkan ke pemilik toko.
     */
    private static final String LOGO_KEY = "umkm_logo_url";

    private final SystemSettingRepository repository;
    private final AuditLogRecorder auditLogRecorder;
    private final SystemSettingCache cache;
    private final FileStorageClient fileStorageClient;
    private final SettingValidator validator;

    public SystemSettingServiceImpl(SystemSettingRepository repository,
                                    AuditLogRecorder auditLogRecorder,
                                    SystemSettingCache cache,
                                    FileStorageClient fileStorageClient,
                                    ObjectMapper objectMapper) {
        this.repository = repository;
        this.auditLogRecorder = auditLogRecorder;
        this.cache = cache;
        this.fileStorageClient = fileStorageClient;
        this.validator = new SettingValidator(objectMapper);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SystemSettingResponse> list(String category) {
        List<SystemSettingResponse> all = cache.all(
                () -> repository.findAllOrdered().stream().map(this::toResponse).toList());
        if (category == null || category.isBlank()) {
            return all;
        }
        // Penyaringan di memori, bukan query kedua: potretnya utuh dan hanya 12 baris,
        // dan query per kategori akan melewati cache yang baru saja diisi.
        return all.stream().filter(s -> s.category().equalsIgnoreCase(category.trim())).toList();
    }

    @Override
    @Transactional
    public SystemSettingResponse update(String key, String value, AuditActor ctx) {
        SystemSetting setting = repository.findByKey(key)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Pengaturan '%s' tidak dikenal".formatted(key)));

        if (!setting.isEditable()) {
            throw new BusinessException(ErrorCode.SETTING_NOT_EDITABLE,
                    "%s dikunci sistem dan tidak bisa diubah".formatted(setting.getKey()));
        }
        String normalized;
        try {
            normalized = normalize(setting, value);
        } catch (SettingValueRejected e) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, e.getMessage());
        }

        SystemSettingResponse applied = apply(setting, normalized, ctx);
        cache.invalidate();
        return applied;
    }

    @Override
    @Transactional
    public List<SystemSettingResponse> updateAll(List<SettingValueItem> items, AuditActor ctx) {
        rejectDuplicateKeys(items);

        Map<String, SystemSetting> found = repository
                .findByKeyIn(items.stream().map(SettingValueItem::key).toList())
                .stream()
                .collect(Collectors.toMap(SystemSetting::getKey, s -> s, (a, b) -> a, LinkedHashMap::new));

        // SELURUH item dinilai lebih dulu, baru satu pun ditulis. Owner melihat setiap
        // penolakan sekaligus alih-alih memperbaikinya satu per satu, dan tak ada
        // simpanan separuh: layar punya SATU tombol Simpan, jadi keadaan setengah-lama
        // setengah-baru adalah keadaan yang tak pernah dilihat siapa pun.
        List<String> rejections = new ArrayList<>();
        // Nilai ternormalkan disimpan di sini saat dinilai, bukan dihitung ulang di
        // penyimpanan: dua panggilan validasi untuk satu nilai adalah dua tempat yang bisa
        // menyimpang, dan yang menyimpang di sini adalah nilai yang benar-benar tersimpan
        // versus nilai yang barusan dinyatakan sah.
        Map<String, String> normalized = new LinkedHashMap<>();
        for (SettingValueItem item : items) {
            SystemSetting setting = found.get(item.key());
            if (setting == null) {
                rejections.add("Pengaturan '%s' tidak dikenal".formatted(item.key()));
                continue;
            }
            if (!setting.isEditable()) {
                rejections.add("%s dikunci sistem dan tidak bisa diubah".formatted(setting.getKey()));
                continue;
            }
            try {
                normalized.put(item.key(), normalize(setting, item.value()));
            } catch (SettingValueRejected e) {
                rejections.add(e.getMessage());
            }
        }
        if (!rejections.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, String.join("; ", rejections));
        }

        List<SystemSettingResponse> saved = items.stream()
                .map(item -> apply(found.get(item.key()), normalized.get(item.key()), ctx))
                .toList();
        cache.invalidate();
        return saved;
    }

    /**
     * Validasi tipe (via {@link SettingValidator}) DITAMBAH aturan yang hanya berlaku bagi
     * pengaturan tertentu, lalu kembalikan bentuk yang siap disimpan.
     *
     * <p>Aturan tambahan itu hidup di sini, bukan di dalam {@code SettingValidator}: yang
     * dibutuhkannya adalah {@code FileStorageClient} — sebuah bean — sedangkan validator
     * sengaja murni dan tanpa state agar seluruh aturan tipenya bisa dibaca dalam satu
     * berkas tanpa menelusuri injeksi.
     */
    private String normalize(SystemSetting setting, String value) {
        String normalized = validator.validate(setting, value);
        if (LOGO_KEY.equals(setting.getKey()) && !normalized.isEmpty()) {
            requireOwnedLogo(normalized);
        }
        return normalized;
    }

    /**
     * Logo wajib berkas yang diunggah lewat {@code POST /files/presign} ber-{@code kind
     * BRANDING} — bukan alamat sembarangan yang kebetulan berbentuk URL.
     *
     * <p>Pemeriksaannya sama persis dengan yang menjaga foto bukti lapangan, dan sengaja
     * memakai jalur yang sama alih-alih menulis pola sendiri: aturan bentuk key hidup di
     * {@code FileStorageServiceImpl}, dan salinan kedua di sini akan diam-diam berbeda
     * begitu pola itu berubah. {@code tripId} null sebab {@code BRANDING} tak ber-trip.
     *
     * <p>Pesannya menyebut CARA memperbaikinya, bukan sekadar menyatakan URL-nya ditolak:
     * owner yang menempelkan tautan dari internet tidak akan menebak sendiri bahwa layar
     * ini punya tombol unggah.
     */
    private void requireOwnedLogo(String url) {
        try {
            fileStorageClient.validateUrls(FileKind.BRANDING, null, List.of(url));
        } catch (BusinessException e) {
            throw new SettingValueRejected(
                    "%s harus berkas yang diunggah lewat tombol Unggah logo di halaman ini"
                            .formatted(LOGO_KEY));
        }
    }

    /**
     * Menyimpan satu nilai yang SUDAH divalidasi.
     *
     * <p><b>No-op guard.</b> Nilai yang sama persis dikembalikan apa adanya — tidak
     * ditulis, dan tidak melahirkan baris audit. Tanpa ini, tombol Simpan yang mengirim
     * seluruh form akan menumpuk 12 baris audit setiap kali ditekan, dan riwayat
     * perubahan berhenti bisa menjawab apa yang sebenarnya pernah berubah. Ia sekaligus
     * yang membuat PUT aman diulang.
     */
    private SystemSettingResponse apply(SystemSetting setting, String normalized, AuditActor ctx) {
        String before = setting.getValue();
        if (normalized.equals(before)) {
            return toResponse(setting);
        }
        setting.setValue(normalized);
        setting.setUpdatedByUserId(ctx.userId());
        // saveAndFlush, bukan save: `updatedAt` diisi Hibernate saat FLUSH, dan tanpa
        // memaksanya respons memulangkan stempel waktu LAMA atas baris yang baru saja
        // diubah — layar yang memajangnya akan melaporkan perubahan sebagai gagal.
        SystemSetting persisted = repository.saveAndFlush(setting);
        auditLogRecorder.recordSettingUpdate(persisted, before, normalized, ctx);
        log.info("Pengaturan {} diubah oleh {}", persisted.getKey(), ctx.userId());
        return toResponse(persisted);
    }

    private void rejectDuplicateKeys(List<SettingValueItem> items) {
        Set<String> seen = new HashSet<>();
        List<String> duplicates = items.stream()
                .map(SettingValueItem::key)
                .filter(key -> !seen.add(key))
                .distinct()
                .toList();
        if (!duplicates.isEmpty()) {
            // Dua nilai untuk satu kunci dalam satu simpanan tidak punya jawaban benar.
            // Memenangkan yang terakhir akan menyimpan diam-diam nilai yang tidak dilihat
            // pengguna di layar mana pun.
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunci dikirim lebih dari sekali: " + String.join(", ", duplicates));
        }
    }

    private SystemSettingResponse toResponse(SystemSetting setting) {
        return new SystemSettingResponse(
                setting.getKey(),
                setting.getValue(),
                setting.getValueType(),
                SettingValidator.enumOptions(setting),
                setting.getDescription(),
                setting.getCategory(),
                setting.isEditable(),
                setting.getUpdatedAt());
    }
}
