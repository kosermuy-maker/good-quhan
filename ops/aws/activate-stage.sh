#!/bin/bash
# Run as root after an unprivileged, verified extraction into a root-owned release directory.
set -euo pipefail
cd /opt/quhan-stage
exec 9>/run/quhan-stage-release.lock
flock -n 9
[[ ${1:-} =~ ^[0-9a-f]{40}-[0-9]+$ || ${1:-} == 4f902b2-1 ]]
next="releases/$1"
test -f "$next/dist/index.html"
test -f "$next/ops/aws/service.mjs"
test -z "$(find "$next" \( -type l -o ! -user root -o -perm /022 \) -print -quit)"
node/bin/node --check "$next/ops/aws/service.mjs"
# New SQL needs a separately reviewed offline upgrade, never run arbitrary SQL as root.
diff --strip-trailing-cr -qr current/server/migrations "$next/server/migrations"
old=$(readlink current)
switch_to(){
  ln -s "$1" "link-$$"
  mv -Tf "link-$$" current
}
probe(){
  for i in {1..10}; do
    if curl --noproxy '*' -fsS --max-time 2 --cacert /etc/quhan-stage/tls.crt https://127.0.0.1:19443/api/health 2>/dev/null | grep -q '"ready":true'; then return 0; fi
    sleep 1
  done
  return 1
}
systemctl start quhan-stage-backup.service
probe
switch_to "$next"
if systemctl restart quhan-stage && probe; then
  printf '%s\n' "$old" >/etc/quhan-stage/previous
  exit 0
fi
switch_to "$old"
systemctl restart quhan-stage
probe
exit 1
