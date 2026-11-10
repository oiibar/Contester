package com.contester.submission;

public enum SubmissionStatus {
    QUEUED,
    RUNNING,
    ACCEPTED,
    WRONG_ANSWER,
    TIME_LIMIT_EXCEEDED,
    MEMORY_LIMIT_EXCEEDED,
    RUNTIME_ERROR,
    COMPILATION_ERROR,
    /** The judge itself failed after every retry; the submission can be rejudged. */
    INTERNAL_ERROR;

    public boolean isFinal() {
        return this != QUEUED && this != RUNNING;
    }
}
