package com.contester.common.web;

import com.contester.common.error.ApiException;

/** Validated page/size parameters (page from 0, size 1-100). */
public record PageQuery(int page, int size) {

    public static final int MAX_SIZE = 100;

    public PageQuery {
        if (page < 0 || page > 100_000) {
            throw ApiException.badRequest("page must be between 0 and 100000");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw ApiException.badRequest("size must be between 1 and " + MAX_SIZE);
        }
    }

    public long offset() {
        return (long) page * size;
    }
}
