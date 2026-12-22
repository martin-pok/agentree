#!/usr/bin/env bash
# GitHub's Ubuntu runners can time out while apt is unpacking Playwright dependencies.
# Recover the interrupted package state before retrying. Do not retry apt for CDN failures.
set -euo pipefail

if (( $# == 0 )); then
  echo 'Usage: ci-install-playwright-browsers.sh chromium [webkit]' >&2
  exit 2
fi
for browser in "$@"; do
  case "$browser" in
    chromium|webkit) ;;
    *) echo "Unsupported CI browser: $browser" >&2; exit 2 ;;
  esac
done
playwright=./node_modules/.bin/playwright
test -x "$playwright"

repair_dpkg() {
  local deadline=$((SECONDS + 120)) remaining status output
  while (( SECONDS < deadline )); do
    remaining=$((deadline - SECONDS))
    if output=$(sudo -n timeout -k 10s "$remaining" env LC_ALL=C DEBIAN_FRONTEND=noninteractive dpkg --configure -a 2>&1); then
      if [[ -n "$output" ]]; then printf '%s\n' "$output"; fi
      return 0
    else
      status=$?
    fi
    printf '%s\n' "$output" >&2
    # Retrying the recovery is safe only while another process holds a dpkg lock.
    # Do not remove the lock file or interrupt the process that owns it.
    if [[ "$status" != 2 ]] || ! grep -Eq '^dpkg: error: dpkg (frontend|database) lock (was locked|is locked) by another process' <<<"$output"; then
      return "$status"
    fi
    remaining=$((deadline - SECONDS))
    if (( remaining <= 0 )); then break; fi
    if (( remaining > 5 )); then remaining=5; fi
    sleep "$remaining"
  done
  echo '::error::dpkg still locked after 120 seconds; stopping without modifying the lock.' >&2
  return 124
}

for attempt in 1 2 3; do
  # The time limit itself must run as root. An unprivileged one cannot stop the apt that Playwright starts
  # through sudo: apt kept the lock on a stalled mirror and the fallback mirror below was never reached.
  if sudo -n timeout -k 10s 5m env "PATH=$PATH" "$playwright" install-deps "$@"; then
    break
  else
    status=$?
  fi
  if (( attempt == 3 )); then
    exit "$status"
  fi
  echo "::warning::Playwright system dependencies failed (attempt $attempt, exit $status); repairing pending dpkg configuration before retry."
  repair_dpkg
  if (( attempt == 1 )); then
    # Hosted Ubuntu uses mirror+file; retain the existing fallback to the Ubuntu archive.
    echo 'http://archive.ubuntu.com/ubuntu/' | sudo -n tee /etc/apt/apt-mirrors.txt >/dev/null
    sudo -n sed -i 's#http://azure.archive.ubuntu.com/ubuntu#http://archive.ubuntu.com/ubuntu#g' /etc/apt/sources.list.d/ubuntu.sources
  fi
done

for attempt in 1 2 3; do
  if timeout -k 10s 5m "$playwright" install "$@"; then
    exit 0
  else
    status=$?
  fi
  if (( attempt == 3 )); then
    exit "$status"
  fi
  echo "::warning::Playwright browser download failed (attempt $attempt, exit $status); retrying only the browser download."
done
