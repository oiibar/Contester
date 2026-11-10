package com.contester.mail;

import com.contester.config.AppProperties;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends plain-text mail over SMTP on a background virtual thread, so a slow or unavailable mail
 * server never delays an HTTP response. Failures are logged without the message body (which may
 * contain a token).
 */
@Service
public class SmtpMailService implements MailService, AutoCloseable {

    private static final Logger log = LoggerFactory.getLogger(SmtpMailService.class);

    private final JavaMailSender sender;
    private final AppProperties.Mail settings;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

    public SmtpMailService(JavaMailSender sender, AppProperties properties) {
        this.sender = sender;
        this.settings = properties.mail();
    }

    @Override
    public void send(String to, String subject, String body) {
        if (!settings.enabled()) {
            log.info("Mail disabled; not sending \"{}\"", subject);
            return;
        }
        executor.execute(() -> {
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(settings.from());
                message.setTo(to);
                message.setSubject(subject);
                message.setText(body);
                sender.send(message);
            } catch (RuntimeException e) {
                log.warn("Could not send \"{}\": {}", subject, e.getMessage());
            }
        });
    }

    @Override
    public void close() {
        executor.close();
    }
}
