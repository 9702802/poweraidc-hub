"""Reference implementation for Dot (Python 3, standard library only).

Usage:
    python3 fingerprint.py <item.md> [<snapshot.txt>]

Prints the `fingerprint` for the item and, if given, the `snapshotSha256`.
It matches scripts/validate/lib.ts on the condition that `sourceUrl` is already
canonical: https, lowercase host, no #fragment, no utm_* / fbclid / gclid
parameters, and no trailing "/" (except for the site root). DOT.md requires this.
If CI says FINGERPRINT_MISMATCH, it prints the expected value: use that one.
"""
import hashlib
import re
import sys
import unicodedata


def split_frontmatter(raw: str):
    m = re.match(r"^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$", raw)
    if not m:
        raise SystemExit("missing --- frontmatter ---")
    return m.group(1), m.group(2)


def field(frontmatter: str, name: str) -> str:
    m = re.search(rf"^{name}:\s*(.+?)\s*$", frontmatter, re.M)
    if not m:
        raise SystemExit(f"frontmatter has no {name}")
    return m.group(1).strip().strip('"').strip("'")


def normalize_text(s: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", s)).strip().lower()


def sha256_hex(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def fingerprint(source_url: str, doc_version: str, body: str) -> str:
    return sha256_hex(f"{source_url}\n{doc_version.strip()}\n{normalize_text(body)}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    with open(sys.argv[1], encoding="utf-8", newline="") as f:
        fm, body = split_frontmatter(f.read())
    print("fingerprint:", fingerprint(field(fm, "sourceUrl"), field(fm, "docVersion"), body))
    if len(sys.argv) > 2:
        with open(sys.argv[2], encoding="utf-8", newline="") as f:
            print("snapshotSha256:", sha256_hex(f.read()))
