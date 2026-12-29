#!/bin/sh
# Development database, using the PostgreSQL that the desktop package already downloads.
# Usage: npm run db:start | npm run db:stop
set -e
bin=desktop/node_modules/@embedded-postgres/darwin-x64/native/bin
data=.data/postgres
export LC_ALL=en_US.UTF-8

if [ "$1" = stop ]; then
  exec "$bin/pg_ctl" -D "$data" -m fast stop
fi
# Trust authentication: listens on this computer only, development data only.
[ -f "$data/PG_VERSION" ] || "$bin/initdb" -D "$data" -E UTF8 --auth=trust >/dev/null
exec "$bin/pg_ctl" -D "$data" -l .data/postgres.log -o "-p 5432 -h localhost -k ''" -w start
