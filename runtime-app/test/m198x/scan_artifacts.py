import hashlib
import json
import os
import re
import sys
from pathlib import Path


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: scan_artifacts.py ARTIFACT_DIR")
    root = Path(sys.argv[1])
    key = os.environ.get("MISTRAL_API_KEY", "")
    findings = []
    files = sorted(path for path in root.rglob("*") if path.is_file() and path.name not in {"SHA256SUMS", "security-scan.json"})
    for path in files:
        payload = path.read_bytes()
        relative = str(path.relative_to(root))
        if key and key.encode("utf-8") in payload:
            findings.append({"file": relative, "kind": "api-key-value"})
        if path.suffix.lower() in {".json", ".md", ".csv", ".txt", ".mjs", ".py", ".yml", ".yaml"}:
            text = payload.decode("utf-8", errors="ignore")
            if re.search(r"(?i)bearer\s+[a-z0-9._~+/-]{8,}", text):
                findings.append({"file": relative, "kind": "bearer-token-pattern"})
    report = {
        "safe": not findings,
        "filesScanned": len(files),
        "findings": findings,
        "keyValueDisplayed": False
    }
    (root / "security-scan.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    manifest = []
    for path in sorted(item for item in root.rglob("*") if item.is_file() and item.name != "SHA256SUMS"):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        manifest.append(f"{digest}  {path.relative_to(root)}")
    (root / "SHA256SUMS").write_text("\n".join(manifest) + "\n", encoding="utf-8")
    report["manifestEntries"] = len(manifest)
    print(json.dumps(report))


if __name__ == "__main__":
    main()
