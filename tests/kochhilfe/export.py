from pathlib import Path
import json
import re

root = Path(__file__).resolve().parents[2] / "docs/kochhilfe"
records = list(map(json.loads,(root/"02-Wissen.jsonl").read_text().splitlines()))
assert len(records) == len({r["question"] for r in records}) == 100
output = ["# KitchenMum – Kochberatung\n\nAllgemeines Küchenwissen. Rezeptangaben stammen aus der aktuellen Sitzung. Die Antwortsprache folgt der Website."]
for n,r in enumerate(records,1):
    assert r["id"] == f"km-de-{n:03}" and r["language"] == "de"
    assert r["source"] and r["text"].startswith(r["question"])
    output.append(f"## {r['id']} · {r['category']} · {r['question']}\n\n{r['text'].split(chr(10),1)[1].replace(chr(10),chr(10)*2)}")
file=root/"KitchenMum-Foundry-RAG.md"
file.write_text("\n\n".join(output)+"\n",encoding="utf-8")
text=file.read_text(encoding="utf-8")
assert len(re.findall("^## km-de-",text,re.M))==100
assert all(x not in text for x in ("chocolate-cake","sourdough","350 ml","200 Gramm","dreihundert Gramm"))
for query,expected in [('unterheben',29),('Zwiebeln',30),('Milchallergie',47),('Deckel',89),('Risotto',62),('Fenstertest',87),('Blindbacken',84),('Füllhöhe',97)]:
    hits=[r['id'] for r in records if query.lower() in r["text"].lower()][:3]
    print(query,hits)
    assert f"km-de-{expected:03}" in hits
