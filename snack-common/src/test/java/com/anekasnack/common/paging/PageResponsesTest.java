package com.anekasnack.common.paging;

import com.anekasnack.common.web.PageResponse;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PageResponsesTest {

    @Test
    void memetakanMetadataPageSpringKePageResponse() {
        var pageable = PageRequest.of(1, 2, Sort.by("name"));
        var page = new PageImpl<>(List.of("b", "c"), pageable, 5); // total 5, halaman index 1

        PageResponse<String> result = PageResponses.from(page);

        assertThat(result.content()).containsExactly("b", "c");
        assertThat(result.metadata().page()).isEqualTo(1);
        assertThat(result.metadata().size()).isEqualTo(2);
        assertThat(result.metadata().totalElements()).isEqualTo(5);
        assertThat(result.metadata().totalPages()).isEqualTo(3);
        assertThat(result.metadata().first()).isFalse();
        assertThat(result.metadata().last()).isFalse();
        assertThat(result.metadata().empty()).isFalse();
    }

    @Test
    void paramsMerangkumPageSizeSort() {
        var pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));

        assertThat(PageResponses.params(pageable)).isEqualTo("0;20;createdAt: DESC");
    }
}
