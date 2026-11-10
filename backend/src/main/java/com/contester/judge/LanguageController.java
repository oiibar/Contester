package com.contester.judge;

import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Languages")
@RestController
public class LanguageController {

    public record LanguageInfo(String id, String name, String version, String monaco, String template) {}

    private static final List<LanguageInfo> LANGUAGES = Arrays.stream(Language.values())
            .map(l -> new LanguageInfo(l.id(), l.displayName(), l.pistonVersion(), l.monaco(), l.template()))
            .toList();

    @GetMapping("/api/v1/languages")
    public ResponseEntity<List<LanguageInfo>> languages() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .body(LANGUAGES);
    }
}
