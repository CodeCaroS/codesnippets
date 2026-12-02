#!/bin/sh
set -eu

# Volumes created by earlier images belong to root. Hand /data over once, then drop privileges.
if [ "$(id -u)" = 0 ]; then
  chown -R node:node /data
  exec setpriv --reuid=node --regid=node --init-groups --no-new-privs "$@"
fi

exec "$@"
