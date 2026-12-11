"""Convert Harvestify's HTML disease dictionary into clean plain-text JSON."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from harvestify.disease import disease_dic  # noqa: E402


def strip_html(raw: str) -> str:
    text = re.sub(r"<br\s*/?>", "\n", raw, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned


def main() -> None:
    remedies = {key: strip_html(val) for key, val in disease_dic.items()}
    out_path = ROOT / "data" / "remedies.json"
    out_path.write_text(json.dumps(remedies, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(remedies)} remedies to {out_path}")


if __name__ == "__main__":
    main()

