#!/bin/sh
# usage: tools/check_batch.sh NN
n=$1
python -I tools/check_words.py data/gept_elementary_official.json private/content/words_$n.json 2>&1 | grep -v "^專有"
python -I - "$n" <<'PY'
import json,sys
n=sys.argv[1]
want=[l.split(" | ")[0] for l in open(f"private/work/batch_{n}.txt",encoding="utf-8")]
have=[w["w"] for w in json.load(open(f"private/content/words_{n}.json",encoding="utf-8"))["words"]]
m=[w for w in want if w not in have]; x=[w for w in have if w not in want]
if m or x: print("missing:",m,"extra:",x)
PY
