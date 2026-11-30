#!/usr/bin/env bash
# Loads demo data into the MySQL container started by `docker compose up -d db`.
# Usage (from anywhere): database/seed.sh
set -euo pipefail

cd "$(dirname "$0")/.."
set -a; source .env; set +a

mysql_run() { docker exec -i forklore-db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" "$@" 2> >(grep -v "Using a password" >&2); }

# The backend only creates tables for the entities it has so far, so some tables may be missing
<<<<<<< HEAD
# (story_edges has no entity yet). Load schema.sql if a node, edge, tag or bookmark table is missing.
has_tables=$(docker exec -i forklore-db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" -N -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN ('story_nodes', 'story_edges', 'tags', 'story_tags', 'bookmarks', 'comments')" 2>/dev/null)
if [ "$has_tables" != "6" ]; then
  echo "story_nodes, story_edges, tags, story_tags, bookmarks, or comments missing: applying schema.sql (errors for tables that already exist are ignored)"
=======
# (story_edges has no entity yet). Load schema.sql if any of these tables is missing.
required_tables=(story_nodes story_node_docs story_edges tags story_tags bookmarks)
table_list=$(printf "'%s'," "${required_tables[@]}")
table_list=${table_list%,}

has_tables=$(mysql_run -N -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN ($table_list)" 2>/dev/null)
if [ "$has_tables" != "${#required_tables[@]}" ]; then
  echo "One of ${required_tables[*]} is missing: applying schema.sql (errors for tables that already exist are ignored)"
>>>>>>> origin/main
  mysql_run --force < database/schema.sql >/dev/null 2>&1 || true
fi

mysql_run < database/seed.sql
echo "Seeded users alice, bob, carol (password: demo1234) 5 tags and 13 stories"