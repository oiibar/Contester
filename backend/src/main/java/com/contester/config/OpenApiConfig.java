package com.contester.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** OpenAPI description served at {@code /api/docs} when {@code SWAGGER_ENABLED=true}. */
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI contesterOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Contester API")
                        .version("1.0.0")
                        .description("""
                                Programming contest platform. Authentication uses the CONTESTER_SESSION \
                                cookie; state-changing requests also need the X-XSRF-TOKEN header with \
                                the value of the XSRF-TOKEN cookie (load it with GET /api/v1/auth/csrf). \
                                Errors are RFC 9457 problem details.""")
                        .license(new License().name("See repository")))
                .components(new Components()
                        .addSecuritySchemes(
                                "session",
                                new SecurityScheme()
                                        .type(SecurityScheme.Type.APIKEY)
                                        .in(SecurityScheme.In.COOKIE)
                                        .name("CONTESTER_SESSION")))
                .addSecurityItem(new SecurityRequirement().addList("session"));
    }
}
