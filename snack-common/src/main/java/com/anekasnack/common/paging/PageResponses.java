package com.anekasnack.common.paging;

import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/**
 * Jembatan Spring {@link Page} → {@link PageResponse} (API_CONTRACT §1.2) —
 * PageResponse pure Java, jadi factory dari tipe Spring ada di sini agar
 * tidak diduplikasi per modul domain.
 */
public final class PageResponses {

    private PageResponses() {
    }

    public static <T> PageResponse<T> from(Page<T> page) {
        return new PageResponse<>(page.getContent(), new PageResponse.Metadata(
                page.getNumber(), page.getSize(), page.getTotalElements(),
                page.getTotalPages(), page.isFirst(), page.isLast(), page.isEmpty()));
    }

    /** Komponen kunci cache list yang mewakili pagination & sort. */
    public static String params(Pageable pageable) {
        return pageable.getPageNumber() + ";" + pageable.getPageSize() + ";" + pageable.getSort();
    }
}
