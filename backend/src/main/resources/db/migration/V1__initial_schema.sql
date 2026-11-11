-- Contester initial schema. Owned by Flyway; Hibernate only validates it.

-- ---------------------------------------------------------------- users --
CREATE TABLE users (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email             VARCHAR(254) NOT NULL,
    username          VARCHAR(20)  NOT NULL,
    password_hash     VARCHAR(255) NOT NULL,
    role              VARCHAR(10)  NOT NULL DEFAULT 'USER',
    first_name        VARCHAR(50),
    last_name         VARCHAR(50),
    bio               VARCHAR(500),
    country           VARCHAR(2),
    email_verified_at TIMESTAMPTZ,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_users_role CHECK (role IN ('USER', 'ADMIN')),
    CONSTRAINT chk_users_email_lower CHECK (email = lower(email)),
    CONSTRAINT chk_users_username CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),
    CONSTRAINT chk_users_country CHECK (country IS NULL OR country ~ '^[A-Z]{2}$')
);
CREATE UNIQUE INDEX uq_users_email ON users (email);
CREATE UNIQUE INDEX uq_users_username_ci ON users (lower(username));

-- Single-use tokens for e-mail verification and password reset. Only the
-- SHA-256 hash of the token is stored.
CREATE TABLE auth_tokens (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    purpose    VARCHAR(20)  NOT NULL,
    token_hash CHAR(64)     NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_auth_tokens_purpose CHECK (purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD'))
);
CREATE UNIQUE INDEX uq_auth_tokens_hash ON auth_tokens (token_hash);
CREATE INDEX idx_auth_tokens_user_purpose ON auth_tokens (user_id, purpose);

-- ------------------------------------------------------------- contests --
CREATE TABLE contests (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title       VARCHAR(120)  NOT NULL,
    description VARCHAR(10000) NOT NULL DEFAULT '',
    starts_at   TIMESTAMPTZ   NOT NULL,
    ends_at     TIMESTAMPTZ   NOT NULL,
    published   BOOLEAN       NOT NULL DEFAULT FALSE,
    created_by  BIGINT        REFERENCES users (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_contests_window CHECK (ends_at > starts_at),
    CONSTRAINT chk_contests_duration CHECK (ends_at - starts_at <= INTERVAL '30 days')
);
-- Listing by status filters and sorts on the time window.
CREATE INDEX idx_contests_published_starts ON contests (published, starts_at);
CREATE INDEX idx_contests_published_ends ON contests (published, ends_at);

CREATE TABLE contest_registrations (
    contest_id    BIGINT      NOT NULL REFERENCES contests (id) ON DELETE CASCADE,
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (contest_id, user_id)
);
CREATE INDEX idx_contest_registrations_user ON contest_registrations (user_id);

-- ------------------------------------------------------------- problems --
CREATE TABLE problems (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contest_id      BIGINT        NOT NULL REFERENCES contests (id) ON DELETE CASCADE,
    position        SMALLINT      NOT NULL,
    title           VARCHAR(120)  NOT NULL,
    statement       VARCHAR(20000) NOT NULL,
    input_spec      VARCHAR(20000) NOT NULL DEFAULT '',
    output_spec     VARCHAR(20000) NOT NULL DEFAULT '',
    time_limit_ms   INTEGER       NOT NULL DEFAULT 2000,
    memory_limit_mb INTEGER       NOT NULL DEFAULT 256,
    points          INTEGER       NOT NULL DEFAULT 100,
    difficulty      VARCHAR(10)   NOT NULL DEFAULT 'EASY',
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_problems_contest_position UNIQUE (contest_id, position) DEFERRABLE INITIALLY IMMEDIATE,
    CONSTRAINT chk_problems_position CHECK (position BETWEEN 1 AND 26),
    CONSTRAINT chk_problems_time_limit CHECK (time_limit_ms BETWEEN 250 AND 10000),
    CONSTRAINT chk_problems_memory_limit CHECK (memory_limit_mb BETWEEN 32 AND 512),
    CONSTRAINT chk_problems_points CHECK (points BETWEEN 1 AND 10000),
    CONSTRAINT chk_problems_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD'))
);

CREATE TABLE test_cases (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    problem_id      BIGINT   NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    position        SMALLINT NOT NULL,
    input           TEXT     NOT NULL,
    expected_output TEXT     NOT NULL,
    sample          BOOLEAN  NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_test_cases_problem_position UNIQUE (problem_id, position),
    CONSTRAINT chk_test_cases_position CHECK (position BETWEEN 1 AND 100),
    CONSTRAINT chk_test_cases_size CHECK (octet_length(input) <= 1048576 AND octet_length(expected_output) <= 1048576)
);

-- ---------------------------------------------------------- submissions --
CREATE TABLE submissions (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id        BIGINT      NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    -- Denormalised from problems so standings read one table.
    contest_id        BIGINT      NOT NULL REFERENCES contests (id) ON DELETE CASCADE,
    client_request_id UUID        NOT NULL,
    language          VARCHAR(16) NOT NULL,
    source_code       TEXT        NOT NULL,
    status            VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    in_contest        BOOLEAN     NOT NULL,
    passed_count      SMALLINT    NOT NULL DEFAULT 0,
    total_count       SMALLINT    NOT NULL DEFAULT 0,
    failed_test       SMALLINT,
    time_ms           INTEGER,
    compile_output    TEXT,
    attempts          SMALLINT    NOT NULL DEFAULT 0,
    -- Not claimed before this time; pushed back after a judge failure.
    available_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    started_at        TIMESTAMPTZ,
    judged_at         TIMESTAMPTZ,
    CONSTRAINT uq_submissions_user_request UNIQUE (user_id, client_request_id),
    CONSTRAINT chk_submissions_language CHECK (language IN ('python', 'javascript', 'java', 'cpp')),
    CONSTRAINT chk_submissions_status CHECK (status IN (
        'QUEUED', 'RUNNING', 'ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED',
        'MEMORY_LIMIT_EXCEEDED', 'RUNTIME_ERROR', 'COMPILATION_ERROR', 'INTERNAL_ERROR')),
    CONSTRAINT chk_submissions_source_size CHECK (octet_length(source_code) <= 65536)
);
-- Judge queue: claim the oldest queued submission.
CREATE INDEX idx_submissions_queue ON submissions (available_at, id) WHERE status = 'QUEUED';
-- "My submissions" lists, newest first.
CREATE INDEX idx_submissions_user_created ON submissions (user_id, created_at DESC, id DESC);
-- Standings: in-contest submissions of one contest.
CREATE INDEX idx_submissions_contest_standings ON submissions (contest_id, user_id, problem_id, created_at)
    WHERE in_contest;
-- Leaderboard and "solved" flags: accepted (user, problem) pairs.
CREATE INDEX idx_submissions_accepted ON submissions (user_id, problem_id) WHERE status = 'ACCEPTED';
CREATE INDEX idx_submissions_problem ON submissions (problem_id);

CREATE TABLE submission_results (
    submission_id BIGINT      NOT NULL REFERENCES submissions (id) ON DELETE CASCADE,
    position      SMALLINT    NOT NULL,
    verdict       VARCHAR(24) NOT NULL,
    time_ms       INTEGER,
    -- Program output, kept only for sample tests (truncated to 4 KB).
    actual_output TEXT,
    PRIMARY KEY (submission_id, position)
);

-- ------------------------------------------------------------- comments --
CREATE TABLE comments (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    problem_id BIGINT        NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    author_id  BIGINT        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    parent_id  BIGINT        REFERENCES comments (id) ON DELETE CASCADE,
    body       VARCHAR(2000) NOT NULL,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_comments_body CHECK (length(btrim(body)) > 0)
);
CREATE INDEX idx_comments_problem_top ON comments (problem_id, created_at DESC) WHERE parent_id IS NULL;
CREATE INDEX idx_comments_parent ON comments (parent_id, created_at);

-- ------------------------------------------------- Spring Session (JDBC) --
-- Schema from spring-session-jdbc (schema-postgresql.sql).
CREATE TABLE spring_session (
    primary_id            CHAR(36)     NOT NULL,
    session_id            CHAR(36)     NOT NULL,
    creation_time         BIGINT       NOT NULL,
    last_access_time      BIGINT       NOT NULL,
    max_inactive_interval INT          NOT NULL,
    expiry_time           BIGINT       NOT NULL,
    principal_name        VARCHAR(100),
    CONSTRAINT spring_session_pk PRIMARY KEY (primary_id)
);
CREATE UNIQUE INDEX spring_session_ix1 ON spring_session (session_id);
CREATE INDEX spring_session_ix2 ON spring_session (expiry_time);
CREATE INDEX spring_session_ix3 ON spring_session (principal_name);

CREATE TABLE spring_session_attributes (
    session_primary_id CHAR(36)     NOT NULL,
    attribute_name     VARCHAR(200) NOT NULL,
    attribute_bytes    BYTEA        NOT NULL,
    CONSTRAINT spring_session_attributes_pk PRIMARY KEY (session_primary_id, attribute_name),
    CONSTRAINT spring_session_attributes_fk FOREIGN KEY (session_primary_id)
        REFERENCES spring_session (primary_id) ON DELETE CASCADE
);
