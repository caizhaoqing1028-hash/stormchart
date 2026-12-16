#!/bin/sh
# Bake every STORMCHART harbour view (about 5 minutes each on an RTX 5060 laptop GPU).
# Usage: sh art/bake_all.sh [blender executable] [output dir]
# Views already baked (their view.json exists) are skipped; the order mixes day, dusk and night so a
# partial bake still has all three lights.
BLENDER=${1:-blender}
OUT=${2:-art/out/views}
mkdir -p "$OUT"
for spec in \
  cove-1:cove:day:1 lagoon-3:lagoon:day:3 fjord-5:fjord:day:5 \
  cove-7:cove:dusk:7 fjord-12:fjord:night:12 lagoon-8:lagoon:dusk:8 cove-11:cove:night:11 \
  fjord-9:fjord:dusk:9 lagoon-13:lagoon:night:13 cove-2:cove:day:2 cove-10:cove:dusk:10 \
  cove-14:cove:night:14 lagoon-4:lagoon:day:4 fjord-19:fjord:dusk:19 fjord-16:fjord:night:16 \
  fjord-6:fjord:day:6 lagoon-18:lagoon:dusk:18 lagoon-20:lagoon:night:20 cove-17:cove:day:17 cove-21:cove:dusk:21
do
  if [ -f "$OUT/${spec%%:*}/view.json" ]; then echo "SKIP-DONE $spec"; continue; fi
  "$BLENDER" -b --factory-startup -P art/bake.py -- "$OUT" "$spec" 2>&1 | grep -E "KEEP|SKIP|Error|Traceback"
  echo "DONE $spec"
done
