package com.contester.common.web;

import java.util.List;
import java.util.function.Function;

/** The paged collection envelope used by every list endpoint. */
public record PageResponse<T>(List<T> items, int page, int size, long totalItems, int totalPages) {

    public static <T> PageResponse<T> of(List<T> items, PageQuery query, long total) {
        int pages = (int) Math.ceil(total / (double) query.size());
        return new PageResponse<>(items, query.page(), query.size(), total, pages);
    }

    public <R> PageResponse<R> map(Function<T, R> mapper) {
        return new PageResponse<>(items.stream().map(mapper).toList(), page, size, totalItems, totalPages);
    }
}
