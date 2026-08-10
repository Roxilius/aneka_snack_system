package com.anekasnack.common.web;

import java.util.List;

/**
 * Wrapper list ber-pagination — dibungkus lagi oleh {@link ApiResponse}
 * sebagai {@code data} (API_CONTRACT.md §1.2).
 * Query param standar: {@code ?page=0&size=20&sort=createdAt,desc}.
 */
public record PageResponse<T>(List<T> content, Metadata metadata) {

    public record Metadata(
            int page,
            int size,
            long totalElements,
            int totalPages,
            boolean first,
            boolean last,
            boolean empty
    ) {
    }
}
