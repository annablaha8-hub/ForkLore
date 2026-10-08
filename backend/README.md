### Running the backend tests

**All tests, including the real MySQL test (needs Docker):**

1. Open Docker Desktop and wait until it says the engine is running.
2. From the repo root, start the database:
```sh
   docker compose up -d db
```
   Wait until `docker ps` shows `forklore-db` as healthy.
3. Run the tests. Replace `yourUser`, `yourPassword`, and `forklore` with the `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` values from your `.env`:
```sh
   cd backend
   DB_URL=jdbc:mysql://localhost:3306/forklore DB_USER=yourUser DB_PASSWORD=yourPassword ./gradlew test
```

**Tests that don't need Docker (in-memory H2 only; the MySQL test is skipped):**

```sh
cd backend
./gradlew test
```

**To rerun tests:**

```sh
./gradlew test --rerun
```