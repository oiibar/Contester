package com.contester.user;

import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.user.UserQueries.Activity;
import com.contester.user.UserQueries.LeaderboardRow;
import com.contester.user.UserQueries.PublicProfile;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Users and leaderboard")
@RestController
@RequestMapping("/api/v1")
public class UserController {

    private final UserQueries queries;
    private final UserRepository users;

    public UserController(UserQueries queries, UserRepository users) {
        this.queries = queries;
        this.users = users;
    }

    @GetMapping("/users/{username}")
    @Transactional(readOnly = true)
    public PublicProfile profile(@PathVariable String username) {
        return queries.profile(username).orElseThrow(() -> ApiException.notFound("User"));
    }

    @GetMapping("/users/{username}/activity")
    @Transactional(readOnly = true)
    public List<Activity> activity(
            @PathVariable String username, @RequestParam(defaultValue = "10") @Min(1) @Max(50) int limit) {
        User user = users.findByUsernameIgnoreCase(username).orElseThrow(() -> ApiException.notFound("User"));
        return queries.activity(user.getId(), limit);
    }

    @GetMapping("/leaderboard")
    @Transactional(readOnly = true)
    public PageResponse<LeaderboardRow> leaderboard(
            @RequestParam(required = false) @Pattern(regexp = "^[A-Z]{2}$") String country,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return queries.leaderboard(country, new PageQuery(page, size));
    }
}
