#!/bin/sh
set -eu

OUT_FILE="${ANTRERAPI_ENV_OUT:-/usr/share/nginx/html/env.js}"
APP_ENV="${ANTRERAPI_APP_ENV:-production}"
API_BASE_URL="${ANTRERAPI_API_BASE_URL:-https://api.antrerapi.test}"
TENANT_MODE="${ANTRERAPI_TENANT_MODE:-subdomain}"
RELEASE_VERSION="${ANTRERAPI_RELEASE_VERSION:-2026.12.0}"

escape_js() {
  printf '%s' "$1" | tr -d '\r\n' | sed -e 's/\\/\\\\/g' -e "s/'/\\\\'/g"
}

cat > "$OUT_FILE" <<EOF
// File: public/env.js
window.__ENV__ = Object.freeze({
  appEnv: '$(escape_js "$APP_ENV")',
  apiBaseUrl: '$(escape_js "$API_BASE_URL")',
  tenantMode: '$(escape_js "$TENANT_MODE")',
  releaseVersion: '$(escape_js "$RELEASE_VERSION")',
});
EOF
