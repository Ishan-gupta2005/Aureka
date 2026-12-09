"""Embed data/result.json into a single self-contained dashboard file: dist/dashboard.html"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
data = (ROOT / "data" / "result.json").read_text(encoding="utf-8")
html = html.replace("<script>\nconst TABS", "<script>window.__DATA__=" + json.dumps(json.loads(data)) + ";</script>\n<script>\nconst TABS", 1)
(ROOT / "dist").mkdir(exist_ok=True)
(ROOT / "dist" / "dashboard.html").write_text(html, encoding="utf-8")
print("wrote dist/dashboard.html")
