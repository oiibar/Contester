package com.contester.mail;

/** Sends account e-mails. Implementations must not throw: a mail outage must not fail a request. */
public interface MailService {

    void send(String to, String subject, String body);
}
