"""Jalankan dari akar proyek dengan Python 3 dan openpyxl."""
import csv
import json
import sys
from pathlib import Path
from openpyxl import load_workbook

with open("tools/negara.csv", encoding="utf-8") as file:
    mapping = {row["asli"]: row for row in csv.DictReader(file)}

sheet = load_workbook(sys.argv[1], read_only=True, data_only=True).active
records = []
seen = set()
for year, rank, source, value, *_ in sheet.iter_rows(min_row=2, values_only=True):
    if not year or not 2014 <= year <= 2025:
        continue
    item = mapping[source]
    key = (year, item["negara"])
    assert key not in seen and 0 <= value <= 10, key
    seen.add(key)
    # Empat desimal mempertahankan presisi tahun 2019 dan menghapus derau float.
    records.append(dict(year=int(year), country=item["negara"], region=item["wilayah"],
                        code=item["kode"], score=round(value, 4)))
assert len(records) == 1804
records.sort(key=lambda r: (-r["year"], -r["score"]))
lines = [json.dumps(r, ensure_ascii=False) for r in records]
Path("data/happiness.json").write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")
