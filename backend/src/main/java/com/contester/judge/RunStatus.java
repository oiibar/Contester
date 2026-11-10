package com.contester.judge;

/** Outcome of executing a program once. */
public enum RunStatus {
    OK,
    COMPILATION_ERROR,
    RUNTIME_ERROR,
    TIME_LIMIT_EXCEEDED,
    MEMORY_LIMIT_EXCEEDED
}
