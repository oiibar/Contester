package com.contester.auth;

import com.contester.auth.AuthDtos.ChangePasswordRequest;
import com.contester.auth.AuthDtos.CurrentUserResponse;
import com.contester.auth.AuthDtos.DeleteAccountRequest;
import com.contester.auth.AuthDtos.UpdateProfileRequest;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Account")
@RestController
@RequestMapping("/api/v1/me")
public class AccountController {

    private final AccountService accounts;
    private final SessionService sessions;

    public AccountController(AccountService accounts, SessionService sessions) {
        this.accounts = accounts;
        this.sessions = sessions;
    }

    @PatchMapping
    public CurrentUserResponse update(@Valid @RequestBody UpdateProfileRequest body) {
        return CurrentUserResponse.of(
                accounts.updateProfile(CurrentUser.required().id(), body));
    }

    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody ChangePasswordRequest body, HttpServletRequest request) {
        accounts.changePassword(
                CurrentUser.required().id(),
                body.currentPassword(),
                body.newPassword(),
                SessionService.currentSessionId(request));
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@Valid @RequestBody DeleteAccountRequest body, HttpServletRequest request) {
        accounts.deleteAccount(CurrentUser.required().id(), body.password());
        sessions.logout(request);
    }
}
