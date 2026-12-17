"""Export the FastAPI OpenAPI 3.1 schema to docs/openapi.yaml."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]


def render_openapi_yaml() -> str:
    """Serialize FastAPI's generated OpenAPI schema into deterministic YAML."""
    if str(REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(REPO_ROOT))
    from backend.api.main import app

    schema = app.openapi()
    return yaml.safe_dump(schema, sort_keys=False, allow_unicode=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=REPO_ROOT / "docs" / "openapi.yaml",
        help="Destination YAML path (default: docs/openapi.yaml).",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify the existing YAML file matches the current FastAPI schema.",
    )
    args = parser.parse_args()

    rendered = render_openapi_yaml()
    output_path: Path = args.output

    if args.check:
        if not output_path.is_file():
            print(f"OpenAPI spec not found at {output_path}", file=sys.stderr)
            return 1
        existing = output_path.read_text(encoding="utf-8")
        if existing != rendered:
            print(
                f"OpenAPI spec at {output_path} is out of date. "
                "Run backend/scripts/export_openapi.py to refresh it.",
                file=sys.stderr,
            )
            return 1
        print(f"OpenAPI spec up to date: {output_path}")
        return 0

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(rendered)
    print(f"Exported OpenAPI spec to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
