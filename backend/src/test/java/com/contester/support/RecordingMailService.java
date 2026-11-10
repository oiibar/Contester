package com.contester.support;

import com.contester.mail.MailService;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Keeps sent mail in memory so tests can follow verification and reset links. */
public class RecordingMailService implements MailService {

    public record Mail(String to, String subject, String body) {}

    private static final Pattern TOKEN = Pattern.compile("token=([A-Za-z0-9_-]+)");

    public final List<Mail> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(String to, String subject, String body) {
        sent.add(new Mail(to, subject, body));
    }

    /** The token from the most recent mail to {@code to}. */
    public String lastToken(String to) {
        Mail mail = sent.reversed().stream()
                .filter(m -> m.to().equals(to))
                .findFirst()
                .orElseThrow(() -> new AssertionError("no mail sent to " + to));
        Matcher matcher = TOKEN.matcher(mail.body());
        if (!matcher.find()) {
            throw new AssertionError("no token in mail: " + mail.body());
        }
        return matcher.group(1);
    }
}
