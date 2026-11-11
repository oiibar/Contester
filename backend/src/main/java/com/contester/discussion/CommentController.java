package com.contester.discussion;

import com.contester.auth.CurrentUser;
import com.contester.common.ratelimit.RateLimiter;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.config.AppProperties;
import com.contester.discussion.CommentService.Comment;
import com.contester.discussion.CommentService.CommentInput;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Discussions")
@RestController
@RequestMapping("/api/v1")
public class CommentController {

    private final CommentService comments;
    private final RateLimiter rateLimiter;
    private final AppProperties.RateLimits limits;

    public CommentController(CommentService comments, RateLimiter rateLimiter, AppProperties properties) {
        this.comments = comments;
        this.rateLimiter = rateLimiter;
        this.limits = properties.rateLimits();
    }

    @GetMapping("/problems/{id}/comments")
    public PageResponse<Comment> list(
            @PathVariable long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return comments.list(id, new PageQuery(page, size));
    }

    @PostMapping("/problems/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public Comment create(@PathVariable long id, @Valid @RequestBody CommentInput input) {
        rateLimiter.consume(
                "comment",
                Long.toString(CurrentUser.required().id()),
                limits.commentPerMinute(),
                Duration.ofMinutes(1));
        return comments.create(id, input);
    }

    @DeleteMapping("/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        comments.delete(id);
    }
}
