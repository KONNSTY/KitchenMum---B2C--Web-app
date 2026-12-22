#!/bin/sh
set -eu

DOCKER_CONFIG=${DOCKER_CONFIG:-/tmp/kitchenmum-docker-config}
export DOCKER_CONFIG
mkdir -p "$DOCKER_CONFIG"

check_http() {
  name=$1
  url=$2
  curl --fail --silent --show-error --max-time 10 --output /dev/null "$url"
  printf '%s=ok\n' "$name"
}

check_container() {
  name=$1
  expected_health=${2:-}
  status=$(docker inspect --format '{{.State.Status}}' "$name")
  if [ "$status" != "running" ]; then
    printf '%s=failed status=%s\n' "$name" "$status" >&2
    return 1
  fi
  if [ -n "$expected_health" ]; then
    health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}missing{{end}}' "$name")
    if [ "$health" != "$expected_health" ]; then
      printf '%s=failed health=%s\n' "$name" "$health" >&2
      return 1
    fi
  fi
  printf '%s=ok\n' "$name"
}

check_http frontend_http http://127.0.0.1:3002/
check_http api_ready_http http://127.0.0.1:8000/health/ready
check_container frontend-frontend-1 healthy
check_container kitchenmum-api healthy
check_container kitchenmum-postgres healthy
check_container kitchenmum-mail-worker
check_container kitchenmum-billing-reconciliation
