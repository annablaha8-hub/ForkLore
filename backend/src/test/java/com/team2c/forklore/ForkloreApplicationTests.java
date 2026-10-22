package com.team2c.forklore;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.sql.Connection;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Smoke tests that check the application starts and is wired to the test database.
 *
 * <p>The database settings come from {@code src/test/resources/application.properties}, which
 * points tests at in-memory H2.
 */
@SpringBootTest
class ForkloreApplicationTests {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    /** The Spring application context starts without errors. */
    @Test
    void contextLoads() {
    }

    /** Tests use the in-memory H2 database, so a plain test run needs no Docker. */
    @Test
    void testsRunOnH2() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            String product = connection.getMetaData().getDatabaseProductName();

            assertEquals("H2", product);
        }
    }

    /** Hibernate created the users table from the User entity at startup. */
    @Test
    void hibernateCreatesUsersTable() {
        Integer count = jdbcTemplate.queryForObject("select count(*) from users", Integer.class);

        assertNotNull(count);
    }
}