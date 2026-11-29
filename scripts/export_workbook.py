#!/usr/bin/env python3
"""Generate current working Excel view; requires artifact_tool."""
import csv
import json
from pathlib import Path
from artifact_tool import Workbook, SpreadsheetFile
from validate_catalogue import ROOT, main as validate

def main():
    validate()
    state = json.loads((ROOT / "PROJECT_STATE.json").read_text(encoding="utf-8"))
    w = Workbook.create()
    summary = w.worksheets.add("Summary")
    rows = [["Measure", "Value"], ["Baseline", state["baseline"]]]
    rows += [[k, str(v)] for k, v in state["catalogue"].items()]
    rows += [["Next printed page", str(state["next_printed_page"])]]
    summary.get_range_by_indexes(0, 0, len(rows), 2).values = rows
    summary.get_range("A1:B1").format = {"fill":"#17324D","font":{"color":"#FFFFFF","bold":True}}
    summary.get_range("A1:A1").format.column_width = 36
    summary.get_range("B1:B1").format.column_width = 24
    summary.freeze_panes.freeze_rows(1)
    files = [("data/full_profiles.csv","Full Profiles"),("data/compact_profiles.csv","Compact Profiles"),("data/population_units.csv","Population Units"),("research/prose_review.csv","Prose Review"),("data/demographic_evidence.csv","Demographic Evidence"),("data/construct_production.csv","Construct Production"),("data/dragon_age_stages.csv","Dragon Age Stages"),("research/legacy_crosswalk.csv","Legacy Crosswalk"),("research/source_rules.csv","Source Rules")]
    for path, title in files:
        with (ROOT / path).open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.reader(f))
        sh = w.worksheets.add(title)
        n = len(rows[0])
        for start in range(0, len(rows), 150):
            block = rows[start:start+150]
            sh.get_range_by_indexes(start, 0, len(block), n).values = block
        sh.get_range_by_indexes(0, 0, 1, n).format = {"fill":"#17324D","font":{"color":"#FFFFFF","bold":True},"wrap_text":True}
        for j, name in enumerate(rows[0]):
            sh.get_range_by_indexes(0,j,1,1).format.column_width = 18 if "id" in name or "page" in name else 35
        sh.freeze_panes.freeze_rows(1)
    out = ROOT / "exports"
    out.mkdir(exist_ok=True)
    path = out / ("Gygaxian_Ecology_" + state["baseline"] + ".xlsx")
    SpreadsheetFile.export_xlsx(w).save(str(path))
    print(path)

if __name__ == "__main__":
    main()
