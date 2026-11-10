package com.contester.problem;

import com.contester.problem.ProblemDtos.TestCase;
import com.contester.problem.ProblemDtos.TestCaseInput;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** Test data is large and always handled as a whole set, so it is read and written with plain SQL. */
@Repository
public class TestCaseRepository {

    private final JdbcClient jdbc;

    public TestCaseRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<TestCase> findByProblem(long problemId) {
        return jdbc.sql("""
                        SELECT id, position, input, expected_output, sample
                        FROM test_cases WHERE problem_id = ? ORDER BY position
                        """)
                .param(problemId)
                .query((rs, i) -> new TestCase(
                        rs.getLong("id"),
                        rs.getInt("position"),
                        rs.getString("input"),
                        rs.getString("expected_output"),
                        rs.getBoolean("sample")))
                .list();
    }

    public List<TestCase> findSamples(long problemId) {
        return jdbc.sql("""
                        SELECT id, position, input, expected_output, sample
                        FROM test_cases WHERE problem_id = ? AND sample ORDER BY position
                        """)
                .param(problemId)
                .query((rs, i) -> new TestCase(
                        rs.getLong("id"),
                        rs.getInt("position"),
                        rs.getString("input"),
                        rs.getString("expected_output"),
                        true))
                .list();
    }

    /** Test and sample counts of one problem. */
    public Counts counts(long problemId) {
        return jdbc.sql("SELECT count(*), count(*) FILTER (WHERE sample) FROM test_cases WHERE problem_id = ?")
                .param(problemId)
                .query((rs, i) -> new Counts(rs.getInt(1), rs.getInt(2)))
                .single();
    }

    /** Replaces every test of the problem in one transaction; positions follow list order. */
    @Transactional
    public List<TestCase> replaceAll(long problemId, List<TestCaseInput> tests) {
        jdbc.sql("DELETE FROM test_cases WHERE problem_id = ?").param(problemId).update();
        int position = 1;
        for (TestCaseInput test : tests) {
            jdbc.sql("""
                            INSERT INTO test_cases (problem_id, position, input, expected_output, sample)
                            VALUES (?, ?, ?, ?, ?)
                            """)
                    .params(problemId, position++, test.input(), test.expectedOutput(), test.sample())
                    .update();
        }
        return findByProblem(problemId);
    }

    public record Counts(int tests, int samples) {}
}
