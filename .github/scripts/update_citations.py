#!/usr/bin/env python3
"""Reads the citation count for the ORCID in _config.yml from OpenAlex and writes it to _data/scholar.yml
when it differs from the number there. Used by .github/workflows/citations.yml; it also runs on a laptop:
    python3 .github/scripts/update_citations.py
Only the Python standard library is used. Exit code 1 means the count could not be read (nothing is changed)."""
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CONFIG = os.path.join(ROOT, "_config.yml")
DATA = os.path.join(ROOT, "_data", "scholar.yml")
SOURCE = "OpenAlex"


def orcid():
    text = open(CONFIG, encoding="utf-8").read()
    m = re.search(r'^\s*orcid:\s*["\']?(\d{4}-\d{4}-\d{4}-\d{3}[\dX])["\']?\s*$', text, re.M)
    if not m:
        sys.exit("No ORCID found in _config.yml (owner: orcid:).")
    return m.group(1)


def fetch(orcid_id):
    """Returns (count, author page). Tries a few times, since a shared server address can be told to wait."""
    query = {"select": "id,cited_by_count"}
    key = os.environ.get("OPENALEX_API_KEY", "").strip()
    if key:
        query["api_key"] = key
    url = "https://api.openalex.org/authors/orcid:%s?%s" % (orcid_id, urllib.parse.urlencode(query))
    req = urllib.request.Request(url, headers={"User-Agent": "citation-count-refresh (GitHub Actions)", "Accept": "application/json"})
    last = ""
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                body = json.load(res)
            count = body.get("cited_by_count")
            page = str(body.get("id") or "")
            if isinstance(count, bool) or not isinstance(count, int) or count <= 0:
                sys.exit("OpenAlex answered without a usable count: %r" % (count,))
            if not re.fullmatch(r"https://openalex\.org/A\d+", page):
                page = ""
            return count, page
        except urllib.error.HTTPError as e:
            last = "HTTP %s" % e.code
            if e.code == 404:
                sys.exit("OpenAlex has no author for ORCID %s." % orcid_id)
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            last = str(e)
        time.sleep(20 * (attempt + 1))
    sys.exit("Could not read the count from OpenAlex after several tries (%s). Nothing was changed." % last)


def read_field(text, name):
    m = re.search(r'^%s:[ \t]*(.*?)[ \t]*(?:#.*)?$' % re.escape(name), text, re.M)
    return m.group(1).strip().strip('"').strip("'") if m else ""


def set_field(text, name, value):
    line = "%s: %s" % (name, value)
    if re.search(r'^%s:.*$' % re.escape(name), text, re.M):
        return re.sub(r'^%s:.*$' % re.escape(name), lambda _: line, text, count=1, flags=re.M)
    return text.rstrip("\n") + "\n" + line + "\n"


def output(**pairs):
    path = os.environ.get("GITHUB_OUTPUT")
    for k, v in pairs.items():
        print("%s=%s" % (k, v))
        if path:
            with open(path, "a", encoding="utf-8") as f:
                f.write("%s=%s\n" % (k, v))


def main():
    count, page = fetch(orcid())
    text = open(DATA, encoding="utf-8").read()
    old = read_field(text, "citations")
    old_source = read_field(text, "source") or "Google Scholar"
    if old == str(count) and old_source == SOURCE:
        output(changed="false", old=old, new=count, source=SOURCE, old_source=old_source)
        return
    text = set_field(text, "citations", str(count))
    text = set_field(text, "source", SOURCE)
    text = set_field(text, "source_url", '"%s"' % page)
    text = set_field(text, "checked", datetime.date.today().isoformat())
    open(DATA, "w", encoding="utf-8").write(text)
    output(changed="true", old=old or "none", new=count, source=SOURCE, old_source=old_source)


if __name__ == "__main__":
    main()
