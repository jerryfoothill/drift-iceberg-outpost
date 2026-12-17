#!/bin/zsh
cd "$(dirname "$0")"
echo "Starting DRIFT: The Melting Iceberg Outpost on http://localhost:8420 ..."
open "http://localhost:8420"
python3 -m http.server 8420
