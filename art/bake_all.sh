#!/bin/sh
# Bake every STORMCHART harbour view (about 3.5 minutes each on an RTX 5060 laptop GPU).
# Usage: sh art/bake_all.sh [blender executable]
BLENDER=${1:-blender}
OUT=art/out/views
mkdir -p "$OUT"
for spec in \
  cove-1:cove:day:1 cove-2:cove:day:2 lagoon-3:lagoon:day:3 lagoon-4:lagoon:day:4 fjord-5:fjord:day:5 fjord-6:fjord:day:6 \
  cove-7:cove:dusk:7 lagoon-8:lagoon:dusk:8 fjord-9:fjord:dusk:9 cove-10:cove:dusk:10 \
  cove-11:cove:night:11 fjord-12:fjord:night:12 lagoon-13:lagoon:night:13 cove-14:cove:night:14 fjord-16:fjord:night:16
do
  "$BLENDER" -b --factory-startup -P art/bake.py -- "$OUT" "$spec" 2>&1 | grep -E "KEEP|SKIP|Error|Traceback"
  echo "DONE $spec"
done
