#!/bin/sh
set -eu

# Fail fast if production secrets are missing or still the development values.
node dist/scripts/validateProductionEnv.js

# Apply committed migrations only; never run the sample seed in production.
./node_modules/.bin/prisma migrate deploy

# Make sure the required "Rings" category exists without creating sample products.
node dist/scripts/ensureCategory.js

# Allow one-off commands such as `npm run admin:create` via `docker compose run`.
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

exec node dist/index.js
