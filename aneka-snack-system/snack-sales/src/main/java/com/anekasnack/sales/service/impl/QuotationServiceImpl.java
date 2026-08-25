package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.PriceClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceItem;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationPhoto;
import com.anekasnack.sales.entity.QuotationStatus;
import com.anekasnack.sales.model.CreateQuotationRequest;
import com.anekasnack.sales.model.QuotationResponse;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationPhotoRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.service.QuotationService;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.VisitGuard;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Stock in slip (API_CONTRACT §8.1) — konsinyasi maupun direct sale.
 *
 * <p><b>Empat pagar yang berdiri sebelum satu barang pun bergerak</b>, dan urutannya
 * disengaja: yang paling murah dan paling sering gagal diperiksa lebih dulu.</p>
 *
 * <ol>
 *   <li><b>Kunjungan harus TERBUKA dan bukan "toko tutup".</b> Kunjungan
 *       {@code serviceType = CLOSED} langsung {@code COMPLETED} sejak check-in dan tidak
 *       boleh punya transaksi apa pun (§7.1) — outlet yang tertutup tidak menerima barang.</li>
 *   <li><b>Outlet harus sudah disetujui.</b> {@code PENDING_APPROVAL} boleh DIKUNJUNGI
 *       (keputusan 21 Agu 2026) tetapi tidak boleh bertransaksi: outlet yang belum diperiksa
 *       owner bisa langsung punya piutang, dan persetujuan outlet kehilangan artinya sebagai
 *       kendali.</li>
 *   <li><b>Satu slip terbuka per outlet</b> (J10). Invarian inilah yang membuat menu Balance
 *       stock punya jawaban TUNGGAL dan bisa benar-benar hilang saat tak ada pekerjaan;
 *       begitu dua slip terbuka berdampingan, sisa titipan di toko berhenti bisa dihitung
 *       dari dokumen mana pun. Pesannya menyebut {@code docNo} penghalangnya.</li>
 *   <li><b>Harga dihitung ULANG dari price code</b> (D4). Server tidak pernah memakai angka
 *       klien; yang dikirim klien hanya dicocokkan, dan selisihnya ditolak
 *       {@code UNIT_PRICE_MISMATCH}.</li>
 * </ol>
 *
 * <p><b>Barang keluar van ke lokasi OUTLET, bukan ke ketiadaan</b> (D2/J11). Konsinyasi dan
 * direct sale sama-sama memindahkannya ke sana: barang yang lenyap dari ledger lalu muncul
 * kembali saat diretur membuat "berapa barang kita di toko orang" tak punya jawaban. Yang
 * mengosongkan lokasi itu adalah balance stock, bukan dokumen ini.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class QuotationServiceImpl implements QuotationService {

    /** §8.2 — prefiks stock in slip. */
    private static final String DOC_PREFIX = "SI";
    /** §8.2 — prefiks invoice. */
    private static final String INVOICE_PREFIX = "IN";

    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final QuotationPhotoRepository quotationPhotoRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final OutletClient outletClient;
    private final PriceClient priceClient;
    private final StockClient stockClient;
    private final DocumentNumberClient documentNumberClient;
    private final FileStorageClient fileStorageClient;
    private final SalesLabeler labeler;
    private final VisitGuard visitGuard;

    @Override
    @Transactional
    public QuotationResponse create(CreateQuotationRequest request, UUID salesUserId) {
        TripClientResponse trip = visitGuard.requireOwnActiveTrip(request.tripId(), salesUserId,
                "slip tidak bisa diterbitkan");
        Activity activity = visitGuard.requireOpenActivity(request.activityId(), request.outletId(),
                salesUserId);
        OutletClientResponse outlet = requireSellableOutlet(request.outletId());
        requireNoOpenQuotation(request.outletId());

        // Foto diperiksa SEBELUM apa pun tersimpan: URL yang bukan terbitan kita tidak boleh
        // sempat menempel pada slip, walau sesaat. Pola `ActivityServiceImpl.checkIn`.
        fileStorageClient.validateUrls(FileKind.QUOTATION, request.tripId(), request.photoUrls());

        UUID id = request.id() == null ? UUID.randomUUID() : request.id();
        if (quotationRepository.existsById(id)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Stock in slip dengan id " + id + " sudah ada");
        }

        List<PricedItem> items = priceItems(request);
        long subtotal = items.stream().mapToLong(PricedItem::subtotal).sum();

        Quotation quotation = new Quotation();
        quotation.setId(id);
        quotation.setDocNo(documentNumberClient.next(DOC_PREFIX));
        quotation.setActivity(activity);
        quotation.setOutletId(request.outletId());
        quotation.setTripId(request.tripId());
        /*
         * POTRET pembeli, bukan sumber kebenaran (22 Agu 2026). Nama & nomor yang BERLAKU
         * tetap milik master.outlets dan dibaca lewat OutletClient saat dokumen ditampilkan;
         * salinan ini ada supaya dokumen lama tetap menyebut toko yang benar-benar
         * bertransaksi — termasuk setelah outletnya berganti nama atau di-soft-delete,
         * keadaan yang membuat `outletName` di respons menjadi null.
         *
         * Kolomnya sengaja dilebarkan ke 200 menyamai nama outlet: lebih pendek berarti
         * toko bernama panjang menggagalkan seluruh slip dengan galat database.
         */
        quotation.setCustomerName(outlet.name());
        quotation.setCustomerPhone(outlet.contactPhone());
        quotation.setWalkIn(false);
        quotation.setStatus(request.confirmWithInvoice()
                ? QuotationStatus.SUCCESS : QuotationStatus.PENDING);
        /*
         * Direct sale ditandai SUDAH DIRETUR sejak lahir? TIDAK — dan itu keputusan yang
         * mudah salah. `isReturned` menjawab "sudah di-balance?", dan direct sale pun perlu
         * di-balance: barangnya fisik ada di toko sampai kunjungan berikutnya, dan yang
         * mengembalikan sisanya ke van adalah balance stock (§9.1.2). Menandainya lunas
         * sejak awal membuat barang itu menghilang dari menu balance, lalu menggantung
         * selamanya di saldo lokasi outlet.
         */
        quotation.setReturned(false);
        quotation.setSubtotal(subtotal);
        quotation.setNotes(request.notes());
        quotation.setCreatedByUserId(salesUserId);
        quotation.setCreatedTz(request.createdTz());
        /*
         * Hasil `save()` yang DIPAKAI, bukan objek yang tadi dirakit — konsekuensi langsung
         * dari id yang ditetapkan klien (§3.1a). Spring Data melihat id tidak null, menyimpulkan
         * entity ini DETACHED, lalu memanggil `merge()`; yang dikembalikan merge adalah salinan
         * MANAGED yang baru, sementara objek asli tetap transient. Anak yang menunjuk objek asli
         * karena itu ditolak `TransientPropertyValueException` — 500 tanpa keterangan, dan hanya
         * muncul pada dokumen yang punya baris anak.
         */
        Quotation saved = quotationRepository.save(quotation);

        for (PricedItem item : items) {
            QuotationItem row = new QuotationItem();
            row.setQuotation(saved);
            row.setProductId(item.productId());
            row.setQty(item.qty());
            row.setUnitPrice(item.unitPrice());
            quotationItemRepository.save(row);
        }

        List<String> photoUrls = savePhotos(saved, request.photoUrls());

        moveStockToOutlet(saved, trip, outlet, items, salesUserId);

        Invoice invoice = request.confirmWithInvoice()
                ? issueInvoice(request, saved, outlet, items, subtotal, salesUserId)
                : null;

        log.info("Stock in slip {} terbit untuk outlet {} ({}), subtotal {}",
                saved.getDocNo(), request.outletId(),
                request.confirmWithInvoice() ? "direct sale" : "konsinyasi", subtotal);

        return toResponse(saved, items, invoice, photoUrls);
    }

    private OutletClientResponse requireSellableOutlet(UUID outletId) {
        OutletClientResponse outlet = outletClient.getOutlet(outletId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Outlet " + outletId + " tidak ditemukan"));
        if ("PENDING_APPROVAL".equals(outlet.status())) {
            throw new BusinessException(ErrorCode.OUTLET_PENDING_APPROVAL);
        }
        return outlet;
    }

    /** J10 — satu slip terbuka per outlet; pesannya menyebut dokumen penghalangnya. */
    private void requireNoOpenQuotation(UUID outletId) {
        List<Quotation> open = quotationRepository.findOpenByOutlet(outletId);
        if (!open.isEmpty()) {
            throw new BusinessException(ErrorCode.OUTLET_HAS_OPEN_QUOTATION,
                    "Selesaikan balance stock " + open.getFirst().getDocNo()
                            + " dulu sebelum menerbitkan slip baru di outlet ini");
        }
    }

    /**
     * Harga dihitung ULANG dari price code, dan yang dikirim klien hanya DICOCOKKAN (D4).
     *
     * <p>Katalog di perangkat sales bisa berumur berhari-hari, sementara harga adalah
     * wewenang owner (FR-PRICE-01). Kalau angka klien dipakai apa adanya, harga lama
     * diam-diam menjadi harga yang ditagihkan — dan tak ada satu pun layar yang terlihat
     * salah. Kalau angka klien diabaikan begitu saja, struk yang sudah dipegang pemilik toko
     * akan berbeda dari tagihannya, dan yang menanggung selisihnya adalah sales yang sudah
     * pergi. Menolak keduanya di sini membuat perbedaan itu ketahuan saat orangnya masih
     * berdiri di sana.</p>
     */
    private List<PricedItem> priceItems(CreateQuotationRequest request) {
        List<PricedItem> priced = new ArrayList<>();
        for (CreateQuotationRequest.Item item : request.items()) {
            long effective = priceClient.getEffectivePrice(request.outletId(), item.productId());
            if (item.unitPrice() != effective) {
                throw new BusinessException(ErrorCode.UNIT_PRICE_MISMATCH,
                        "Harga produk " + item.productId() + " di outlet ini " + effective
                                + ", bukan " + item.unitPrice() + "; segarkan katalog lalu ulangi");
            }
            priced.add(new PricedItem(item.productId(), item.qty(), effective));
        }
        return priced;
    }

    /**
     * Barang keluar van MASUK ke lokasi outlet (D2/J11) — satu perintah untuk seluruh baris.
     *
     * <p>{@code moveAll}, bukan perulangan {@code move}: kegagalan di baris ketiga wajib
     * membatalkan dua baris sebelumnya juga. Slip yang separuh berpindah lebih buruk daripada
     * slip yang gagal terbit — tidak ada dokumen yang mencatat separuh itu.</p>
     *
     * <p>Kondisinya selalu {@code GOOD} (J14): item slip memang tidak membawa kondisi, dan
     * barang OBBF/rusak tidak dijual.</p>
     */
    private void moveStockToOutlet(Quotation quotation, TripClientResponse trip,
                                   OutletClientResponse outlet, List<PricedItem> items,
                                   UUID salesUserId) {
        UUID outletLocationId = stockClient.findOrCreateOutletLocation(outlet.id(), outlet.name());
        List<StockClient.MoveCommand> commands = items.stream()
                .map(item -> new StockClient.MoveCommand(
                        item.productId(), trip.vanLocationId(), outletLocationId, item.qty(),
                        StockCondition.GOOD, StockMovementType.TRANSFER,
                        StockMovementRef.QUOTATION, quotation.getId(), quotation.getDocNo(),
                        salesUserId, null,
                        // Zona DIWARISI dokumennya, bukan dibaca server (server berjalan UTC).
                        quotation.getCreatedTz()))
                .toList();
        stockClient.moveAll(commands);
    }

    /**
     * Invoice direct sale — {@code due_date} MEWARISI termin outlet (D3).
     *
     * <p>Sebelum termin punya kolomnya sendiri, {@code due_date} tak punya asal-usul dan
     * selalu null, sehingga sebaran umur piutang (§13.1a) mustahil menyatakan satu baris pun
     * {@code OVERDUE}. Termin 0 sah dan berarti tunai: jatuh tempo pada hari yang sama.</p>
     */
    private Invoice issueInvoice(CreateQuotationRequest request, Quotation quotation,
                                 OutletClientResponse outlet, List<PricedItem> items,
                                 long subtotal, UUID salesUserId) {
        UUID invoiceId = request.invoiceId() == null ? UUID.randomUUID() : request.invoiceId();
        if (invoiceRepository.existsById(invoiceId)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Invoice dengan id " + invoiceId + " sudah ada");
        }

        LocalDateTime issuedAt = LocalDateTime.now();
        Invoice invoice = new Invoice();
        invoice.setId(invoiceId);
        invoice.setDocNo(documentNumberClient.next(INVOICE_PREFIX));
        invoice.setQuotation(quotation);
        invoice.setOutletId(request.outletId());
        invoice.setTripId(request.tripId());
        invoice.setTotalAmount(subtotal);
        invoice.setPaidAmount(0L);
        invoice.setStatus(InvoiceStatus.UNPAID);
        invoice.setIssuedAt(issuedAt);
        invoice.setDueDate(issuedAt.toLocalDate()
                .plusDays(outlet.paymentTermDays() == null ? 0 : outlet.paymentTermDays()));
        invoice.setCreatedByUserId(salesUserId);
        // Invoice MEWARISI zona quotation-nya, tidak membaca zona server: dokumen turunan
        // yang membaca UTC akan tampil 7 jam meleset dari induknya.
        invoice.setCreatedTz(quotation.getCreatedTz());
        // Alasan yang sama seperti di atas: id invoice pun datang dari klien.
        Invoice savedInvoice = invoiceRepository.save(invoice);

        for (PricedItem item : items) {
            InvoiceItem row = new InvoiceItem();
            row.setInvoice(savedInvoice);
            row.setProductId(item.productId());
            row.setQty(item.qty());
            row.setUnitPrice(item.unitPrice());
            invoiceItemRepository.save(row);
        }
        return savedInvoice;
    }

    /**
     * Simpan foto bukti slip; kembalikan URL-nya untuk response.
     *
     * <p>URL-nya sudah divalidasi di awal {@link #create} — sebelum satu baris pun tersimpan.
     * Yang dikembalikan adalah daftar yang MASUK, bukan hasil pembacaan ulang: baris yang
     * baru disimpan belum tentu terbaca kembali sebelum transaksinya selesai, dan membaca
     * ulang demi nilai yang sudah dipegang adalah query yang jawabannya sudah pasti.</p>
     */
    private List<String> savePhotos(Quotation quotation, List<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return List.of();
        }
        quotationPhotoRepository.saveAll(urls.stream().map(url -> {
            QuotationPhoto photo = new QuotationPhoto();
            photo.setQuotation(quotation);
            photo.setPhotoUrl(url);
            photo.setCapturedAt(quotation.getCreatedAt() == null
                    ? LocalDateTime.now() : quotation.getCreatedAt());
            return photo;
        }).toList());
        return List.copyOf(urls);
    }

    private QuotationResponse toResponse(Quotation quotation, List<PricedItem> items,
                                         Invoice invoice, List<String> photoUrls) {
        Map<UUID, ProductClientResponse> products = labeler.products(
                items.stream().map(PricedItem::productId).collect(Collectors.toSet()));

        List<QuotationResponse.Item> rows = items.stream()
                .map(item -> new QuotationResponse.Item(
                        item.productId(), SalesLabeler.productName(products, item.productId()),
                        item.qty(), item.unitPrice(), item.subtotal()))
                .toList();

        return new QuotationResponse(
                quotation.getId(), quotation.getDocNo(), quotation.getActivity() == null
                        ? null : quotation.getActivity().getId(),
                quotation.getOutletId(), quotation.getTripId(),
                quotation.getCustomerName(), quotation.getCustomerPhone(),
                quotation.isWalkIn(),
                quotation.getStatus(),
                quotation.isReturned(), quotation.getSubtotal(), quotation.getNotes(),
                quotation.getCreatedAt(), rows,
                invoice == null ? null : new QuotationResponse.InvoiceSummary(
                        invoice.getId(), invoice.getDocNo(), invoice.getTotalAmount(),
                        invoice.getStatus()),
                photoUrls,
                quotation.getCreatedTz());
    }

    /** Baris yang harganya SUDAH dipastikan server — bukan lagi angka kiriman klien. */
    private record PricedItem(UUID productId, int qty, long unitPrice) {
        long subtotal() {
            return (long) qty * unitPrice;
        }
    }
}
