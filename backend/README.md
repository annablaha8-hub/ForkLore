# Forklore Backend

Spring Boot backend for Forklore. It uses Hibernate (JPA) to store data in MySQL.

## Running the Backend Tests

There are two ways to run the tests. Run all commands from the `backend` folder unless a step
says otherwise.

| Mode | Database used | Needs Docker? | Tests that run |
|------|---------------|---------------|----------------|
| Without Docker | In-memory H2 | No | All tests except `MySqlLoginIntegrationTest`, which is skipped |
| With Docker | H2 and your real MySQL | Yes | All tests, including `MySqlLoginIntegrationTest` |

### Tests without Docker

```sh
cd backend
./gradlew test
```

### Tests with Docker (includes the real MySQL test)

1. Open Docker Desktop and wait until it says the engine is running.
2. From the repo root, start the database:
   ```sh
   docker compose up -d db
   ```
   Wait until `docker ps` shows `forklore-db` as healthy.
3. Run the tests. Replace `yourUser`, `yourPassword`, and `forklore` with the `MYSQL_USER`,
   `MYSQL_PASSWORD`, and `MYSQL_DATABASE` values from your `.env`:
   ```sh
   cd backend
   DB_URL=jdbc:mysql://localhost:3306/forklore DB_USER=yourUser DB_PASSWORD=yourPassword ./gradlew test
   ```

The `VAR=value command` form above works in Git Bash. In PowerShell, set the variables first:

```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/forklore"
$env:DB_USER="yourUser"
$env:DB_PASSWORD="yourPassword"
.\gradlew test
```

The variables stay set in that PowerShell window. To go back to running without Docker, clear them
with `Remove-Item Env:DB_URL, Env:DB_USER, Env:DB_PASSWORD` or open a new window.

## Rerunning the Tests

Gradle skips the `test` task when nothing in your code has changed since the last run, and it
prints `5 actionable tasks: 5 up-to-date`. Environment variables such as `DB_URL` do not count as
changes. If you run the same command again, or run it with different `DB_*` values, Gradle may
reuse the old result and run no tests at all.

To force the tests to run again, use either of these:

```sh
./gradlew cleanTest test      # deletes the old test results, then runs the tests
./gradlew test --rerun        # ignores the up-to-date check for the test task
```

To rerun the real MySQL tests, include the variables as well:

```sh
DB_URL=jdbc:mysql://localhost:3306/forklore DB_USER=yourUser DB_PASSWORD=yourPassword ./gradlew cleanTest test
```

To run only the MySQL test class, add a filter:

```sh
DB_URL=jdbc:mysql://localhost:3306/forklore DB_USER=yourUser DB_PASSWORD=yourPassword ./gradlew cleanTest test --tests '*MySqlLoginIntegrationTest'
```

Other useful filters:

```sh
./gradlew test --tests '*UserRepositoryTest'                              # one class
./gradlew test --tests '*AuthControllerTest.loginFailsWithWrongPassword'  # one test
./gradlew test --tests 'com.team2c.forklore.auth.*'                       # one package
```

## Checkstyle

Run Checkstyle on production and test Java sources with:

```sh
./gradlew checkstyleMain checkstyleTest
```

The standard Gradle `check` task also runs both Checkstyle tasks.

## Checking That the MySQL Test Really Ran

`BUILD SUCCESSFUL` does not prove the MySQL test ran. If `DB_URL` is not set, that test is skipped
and the build still succeeds. To confirm:

```sh
grep -h "<testsuite " build/test-results/test/*MySql*.xml
```

You want `tests="2"`, `skipped="0"`, and `failures="0"`. If you see `skipped="2"`, the `DB_URL`
variable did not reach Gradle.

For a full report, open `backend/build/reports/tests/test/index.html` in a browser.

## Troubleshooting the MySQL Test

If `MySqlLoginIntegrationTest` fails, first find the underlying error:

```sh
grep -h "Caused by" build/test-results/test/*MySql*.xml | sort -u
```

| Error | Meaning and fix |
|-------|-----------------|
| `Communications link failure` or `Connection refused` | MySQL is not running or not ready. Open Docker Desktop, run `docker compose up -d db` from the repo root, and wait until `docker ps` shows `forklore-db` as healthy. |
| `Access denied for user` | The username or password does not match the account inside the container. See below. |
| `Unknown database` | The database name in `DB_URL` does not match `MYSQL_DATABASE` in `.env`. |
| `HibernateException` at `DialectFactoryImpl` | Hibernate could not connect to the database at all. Check the three causes above. |

You can check your credentials directly, outside of Gradle:

```sh
docker exec -it forklore-db mysql -uyourUser -pyourPassword forklore -e "select 1"
```

If this prints a table containing `1`, the credentials are correct.

### After changing `.env`

MySQL only creates its user and password from `MYSQL_USER` and `MYSQL_PASSWORD` the first time its
data volume is created. If you change those values in `.env` later, the container keeps the old
account and you will get `Access denied`. To apply the new values, from the repo root:

```sh
docker compose down -v
docker compose up -d db
```

`-v` deletes the database volume, so this erases all data in the local database. Hibernate
recreates the tables the next time the application or tests run.

To stop the database without erasing its data, use `docker compose down` without `-v`.