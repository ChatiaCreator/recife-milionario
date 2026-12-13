#!/usr/bin/env python3
"""Apply reviewed V4 material proposal from repository root. Never overwrite a divergent source."""
import json, pathlib, sys
p=pathlib.Path(__file__).with_name("materiais-v4.json")
m=json.loads(p.read_text(encoding="utf-8"))
f=pathlib.Path(m["source"])
s=f.read_text(encoding="utf-8")
for c in m["changes"]:
    if s.count(c["before"])!=1:
        sys.exit("ABORT: source changed or patch already applied: "+c["before"])
    s=s.replace(c["before"],c["after"],1)
if "--apply" in sys.argv:
    f.write_text(s,encoding="utf-8")
    print("Applied candidate; run runtime tests before commit.")
else:
    print("Dry run OK: "+str(len(m["changes"]))+" replacements. Use --apply after review.")
