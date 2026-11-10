package com.contester.judge;

/** The sandbox failed for reasons unrelated to the program being judged. */
public class JudgeUnavailableException extends RuntimeException {

    public JudgeUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }

    public JudgeUnavailableException(String message) {
        super(message);
    }
}
