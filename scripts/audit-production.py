"""KORE production SEO, semantic, browser and performance evidence. No credentials."""
import argparse
import concurrent.futures
import datetime
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from collections import Counter, deque
from html.parser import HTMLParser
from pathlib import Path

ORIGIN = "https://kore.phileschoco.workers.dev"
AGENT = "KORE-Quality-Audit/1.0"
BOTS = ["Googlebot", "bingbot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot"]
BASE = urllib.parse.urlsplit(ORIGIN)
OUT = Path("audit-evidence")
OUT.mkdir(exist_ok=True)


def normalize(url):
    p = urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit((p.scheme.lower(), p.netloc.lower(), p.path.rstrip("/") or "/", "", ""))


def internal(url):
    p = urllib.parse.urlsplit(url)
    return p.scheme in ("http", "https") and p.netloc == BASE.netloc


def textnorm(s):
    return re.sub(r"\s+", " ", s or "").strip()


def request(url, agent=AGENT, method="GET"):
    redirects = []

    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            redirects.append({"from": req.full_url, "to": newurl, "status": code})
            if not internal(newurl):
                raise ValueError("Unexpected cross-origin redirect: " + newurl)
            return super().redirect_request(req, fp, code, msg, headers, newurl)

    opener = urllib.request.build_opener(Redirect())
    req = urllib.request.Request(url, headers={"User-Agent": agent, "Accept": "*/*"}, method=method)
    try:
        response = opener.open(req, timeout=30)
    except urllib.error.HTTPError as exc:
        response = exc
    with response:
        return response.status, response.geturl(), {k.lower(): v for k, v in response.headers.items()}, response.read(), redirects


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.meta, self.og, self.links, self.images, self.schemas, self.ids = {}, {}, [], [], [], []
        self.canonicals, self.headings, self.h1, self.main, self.article = [], [], [], [], []
        self.title, self.lang, self.errors = "", "", []
        self.stack, self.ld, self.heading = [], None, None
        self.alternates = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
        if a.get("id"):
            self.ids.append(a["id"])
        if tag == "meta":
            if a.get("name"):
                self.meta.setdefault(a["name"].lower(), []).append(a.get("content", ""))
            if a.get("property"):
                self.og.setdefault(a["property"].lower(), []).append(a.get("content", ""))
        if tag == "link" and a.get("hreflang") and "alternate" in a.get("rel", "").split():
            self.alternates.append((a["hreflang"], a.get("href", "")))
        if tag == "link" and "canonical" in a.get("rel", "").split():
            self.canonicals.append(a.get("href", ""))
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag == "img":
            self.images.append(a)
        if tag == "script" and a.get("type") == "application/ld+json":
            self.ld = ""
        if re.fullmatch(r"h[1-6]", tag):
            self.heading = [int(tag[1]), ""]
        if tag not in {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag, a))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag == "script" and self.ld is not None:
            try:
                self.schemas.append(json.loads(self.ld))
            except Exception as exc:
                self.errors.append("Invalid JSON-LD: " + str(exc))
            self.ld = None
        if self.heading and tag == "h" + str(self.heading[0]):
            self.headings.append((self.heading[0], textnorm(self.heading[1])))
            if self.heading[0] == 1:
                self.h1.append(textnorm(self.heading[1]))
            self.heading = None
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.ld is not None:
            self.ld += data
        tags = {x[0] for x in self.stack}
        if "title" in tags:
            self.title += data
        if tags & {"script", "style", "noscript", "template", "svg"}:
            return
        if self.heading:
            self.heading[1] += data
        if "main" in tags:
            self.main.append(data)
        if any("kore-post-body" in (a.get("class") or "").split() for _, a in self.stack):
            self.article.append(data)


def nodes(value):
    if isinstance(value, dict):
        if "@type" in value or "@id" in value:
            yield value
        for key, child in value.items():
            if key != "@context":
                yield from nodes(child)
    elif isinstance(value, list):
        for child in value:
            yield from nodes(child)


def kinds(node):
    value = node.get("@type", [])
    return [value] if isinstance(value, str) else value


def load_sitemap():
    status, _, _, raw, _ = request(ORIGIN + "/sitemap-index.xml")
    if status != 200:
        raise RuntimeError("Sitemap index HTTP " + str(status))
    entries = {}
    for loc in ET.fromstring(raw).findall(".//{*}loc"):
        if not internal(loc.text):
            raise RuntimeError("Unexpected sitemap origin")
        status, _, _, raw, _ = request(loc.text)
        if status != 200:
            raise RuntimeError("Sitemap HTTP " + str(status))
        for entry in ET.fromstring(raw).findall("{*}url"):
            url = normalize(entry.findtext("{*}loc") or "")
            if not url or not internal(url) or url in entries:
                raise RuntimeError("Duplicate or invalid sitemap URL")
            entries[url] = entry.findtext("{*}lastmod")
    if not entries:
        raise RuntimeError("Empty sitemap")
    return entries


def build_paths():
    root = Path("dist")
    paths = set()
    for file in root.rglob("*.html"):
        rel = file.relative_to(root).as_posix()
        path = "/" + rel.removesuffix("/index.html") if rel != "index.html" else "/"
        if rel == "404.html" or path.startswith(("/admin", "/api/")):
            continue
        paths.add(ORIGIN + path)
    return paths


def wait_revision(expected):
    if not expected:
        return
    for _ in range(45):
        try:
            code, _, _, data, _ = request(ORIGIN + "/?kore-audit=" + expected[:12])
            page = Page(data.decode("utf-8"))
            if code == 200 and page.meta.get("kore-build-revision") == [expected]:
                print("Production revision confirmed:", expected, flush=True)
                return
        except Exception as exc:
            print("Deployment probe:", str(exc), flush=True)
        time.sleep(10)
    raise RuntimeError("Exact requested production revision not confirmed; refusing to audit stale deployment")


def schema_checks(pages, errors, warnings):
    definitions, references = {}, set()
    vocab_types, vocab_properties = set(), set()
    try:
        req = urllib.request.Request("https://schema.org/version/latest/schemaorg-current-https.jsonld", headers={"User-Agent": AGENT})
        with urllib.request.urlopen(req, timeout=45) as f:
            graph = json.load(f)["@graph"]
        for node in graph:
            key = node.get("@id", "")
            if not key.startswith("schema:") and not key.startswith("https://schema.org/"):
                continue
            key = key.split(":")[-1] if key.startswith("schema:") else key.rsplit("/", 1)[-1]
            t = node.get("@type", [])
            t = [t] if isinstance(t, str) else t
            if any(x.endswith("Class") for x in t):
                vocab_types.add(key)
            if any(x.endswith("Property") for x in t):
                vocab_properties.add(key)
        if not vocab_types or not vocab_properties:
            raise ValueError("Empty schema vocabulary")
    except Exception as exc:
        warnings.append("Official vocabulary unavailable; local relationship and property checks remain active: " + str(exc))

    required = {
        "WebSite": ("name", "url", "publisher"),
        "ProfilePage": ("url", "mainEntity"),
        "CollectionPage": ("name", "url", "mainEntity"),
        "ContactPage": ("url", "mainEntity"),
        "WebPage": ("url", "name", "isPartOf"),
        "BlogPosting": ("headline", "description", "datePublished", "dateModified", "author", "publisher", "mainEntityOfPage", "url"),
        "BreadcrumbList": ("itemListElement",),
        "ItemList": ("itemListElement",),
        "Service": ("name", "description", "provider", "url"),
        "ListItem": ("name", "position"),
    }
    author_id = ORIGIN + "/about#person"
    website_id = ORIGIN + "/#website"
    for url, page in pages.items():
        local = list(nodes(page.schemas))
        for node in local:
            identifier = node.get("@id")
            if isinstance(identifier, str) and identifier.startswith(ORIGIN):
                if node.get("@type"):
                    old = definitions.setdefault(identifier, {})
                    for key in ("name", "url"):
                        if key in old and key in node and old[key] != node[key]:
                            errors.append(f"{url}: conflicting entity {identifier} {key}")
                    old.update(node)
                else:
                    references.add(identifier)
            for t in kinds(node):
                if vocab_types and t not in vocab_types:
                    errors.append(f"{url}: unknown Schema.org type {t}")
                for prop in required.get(t, ()):
                    if prop not in node or node[prop] in ("", None):
                        errors.append(f"{url}: {t} missing {prop}")
            for key in node:
                if vocab_properties and not key.startswith("@") and key not in vocab_properties:
                    errors.append(f"{url}: unknown Schema.org property {key}")
            if "BlogPosting" in kinds(node):
                if page.h1 != [textnorm(node.get("headline"))]:
                    errors.append(url + ": article headline differs from visible H1")
                for key in ("datePublished", "dateModified"):
                    try:
                        datetime.datetime.fromisoformat(node[key].replace("Z", "+00:00"))
                    except Exception:
                        errors.append(url + ": invalid " + key)
                if node.get("dateModified", "") < node.get("datePublished", ""):
                    errors.append(url + ": modified before publication")
                if node.get("publisher", {}).get("@id") != author_id:
                    errors.append(url + ": publisher entity mismatch")
                if node.get("isPartOf", {}).get("@id") != website_id:
                    errors.append(url + ": website entity mismatch")
                if node.get("mainEntityOfPage", {}).get("@id") != url + "#webpage":
                    errors.append(url + ": article page reference mismatch")
                if not textnorm(" ".join(page.article)):
                    errors.append(url + ": article body missing from raw HTML")
            if "BreadcrumbList" in kinds(node) or "ItemList" in kinds(node):
                items = node.get("itemListElement", [])
                if [x.get("position") for x in items] != list(range(1, len(items) + 1)):
                    errors.append(url + ": nonsequential list positions")
                for item in items:
                    target = item.get("item") or item.get("url")
                    if isinstance(target, str) and internal(target) and normalize(target) not in pages:
                        errors.append(url + ": schema list target missing " + target)
    for ref in sorted(references - definitions.keys()):
        errors.append("Unresolved internal schema entity: " + ref)
    for ref, expected_type in [(author_id, "Person"), (website_id, "WebSite")]:
        if expected_type not in kinds(definitions.get(ref, {})):
            errors.append("Missing stable entity: " + ref)
    for url, page in pages.items():
        if "/articles/" in url:
            node = definitions.get(url + "#webpage", {})
            if node.get("mainEntity", {}).get("@id") != url + "#article":
                errors.append(url + ": WebPage mainEntity does not point back to article")
    return {"entities": sorted(definitions), "reference_count": len(references), "vocabulary_checked": bool(vocab_types and vocab_properties)}


def crawl(expected):
    wait_revision(expected)
    sitemap = load_sitemap()
    urls = sorted(set(sitemap) | build_paths())
    if not urls:
        raise RuntimeError("No public URLs")
    errors, warnings, records, pages, resources = [], [], {}, {}, set()
    robot = urllib.robotparser.RobotFileParser()
    code, _, _, raw, _ = request(ORIGIN + "/robots.txt")
    if code != 200:
        errors.append("robots.txt not HTTP 200")
    robot.parse(raw.decode("utf-8").splitlines())

    def fetch(url):
        status, final, headers, raw, redirects = request(url)
        return url, status, final, headers, raw, redirects, Page(raw.decode("utf-8", errors="replace"))

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for url, status, final, headers, raw, redirects, page in pool.map(fetch, urls):
            pages[url] = page
            indexed = url in sitemap
            directives = " ".join(page.meta.get("robots", []) + page.meta.get("googlebot", []) + page.meta.get("bingbot", []) + [headers.get("x-robots-tag", "")])
            noindex = bool(re.search(r"\b(noindex|none)\b", directives, re.I))
            issues = list(page.errors)
            if status != 200 or normalize(final) != url or redirects:
                issues.append("Unexpected HTTP/redirect: " + str(status))
            if expected and page.meta.get("kore-build-revision") != [expected]:
                for _ in range(5):
                    _, _, _, fresh, _ = request(url + "?kore-audit=" + expected[:12])
                    fresh_page = Page(fresh.decode("utf-8", errors="replace"))
                    if fresh_page.meta.get("kore-build-revision") == [expected]:
                        warnings.append(url + ": unversioned response revision differs from fresh response")
                        break
                    time.sleep(3)
                else:
                    issues.append("Build revision mismatch")
            locales = ("en", "ja", "zh", "de", "fr", "es", "pt", "ar", "id")
            parts = urllib.parse.urlsplit(url).path.strip("/").split("/")
            language = parts.pop(0) if parts[0] in locales else "ko"
            suffix = "/" + "/".join(parts) if parts and parts[0] else ""
            targets = {code: ORIGIN + "/" + code + suffix for code in locales}
            targets.update({"ko": ORIGIN + (suffix or "/"), "x-default": targets["en"]})
            if indexed and sorted(page.alternates) != sorted(targets.items()):
                issues.append("Missing, duplicated or incorrect page hreflang")
            if page.lang.split("-")[0] != language or not textnorm(page.title) or not page.meta.get("description"):
                issues.append("Missing language/title/description")
            if len(page.h1) != 1 or not textnorm(" ".join(page.main)):
                issues.append("Missing or ambiguous H1/main content")
            if indexed == noindex:
                issues.append("Sitemap/index policy mismatch")
            if indexed and ([normalize(c) for c in page.canonicals] != [url] or not sitemap[url]):
                issues.append("Canonical/lastmod mismatch")
            if indexed and not robot.can_fetch("Googlebot", url):
                issues.append("Googlebot blocked")
            if len(set(page.ids)) != len(page.ids):
                issues.append("Duplicate HTML id")
            for header in ("x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy", "strict-transport-security"):
                if not headers.get(header):
                    issues.append("Missing security header: " + header)
            if indexed and not page.og.get("og:title"):
                issues.append("Missing Open Graph title")
            for img in page.images:
                if "alt" not in img:
                    issues.append("Image missing alt")
                if not img.get("width") or not img.get("height"):
                    issues.append("Image missing dimensions: " + str(img.get("src")))
                for src in [img.get("src", "")] + [x.strip().split()[0] for x in img.get("srcset", "").split(",") if x.strip()]:
                    resolved = urllib.parse.urljoin(url, src)
                    if src and internal(resolved):
                        resources.add(normalize(resolved))
                if img.get("src", "").startswith("/thumbnails/") and not img.get("srcset"):
                    issues.append("Thumbnail missing responsive candidates")
            for i in range(1, len(page.headings)):
                if page.headings[i][0] > page.headings[i-1][0] + 1:
                    warnings.append(url + ": heading level skip " + str(page.headings[i-1][0]) + "->" + str(page.headings[i][0]))
            records[url] = {"indexable": indexed, "status": status, "canonical": page.canonicals, "html_bytes": len(raw), "title": textnorm(page.title), "main_chars": len(textnorm(" ".join(page.main))), "images": len(page.images), "issues": issues}

    edges = {url: set() for url in urls}
    assets = set(resources)
    for url, page in pages.items():
        for href in page.links:
            resolved = urllib.parse.urljoin(url, href)
            if not internal(resolved):
                continue
            p = urllib.parse.urlsplit(resolved)
            target = normalize(resolved)
            if target in pages:
                edges[url].add(target)
                if p.fragment and urllib.parse.unquote(p.fragment) not in pages[target].ids:
                    records[url]["issues"].append("Broken fragment: " + href)
            elif p.path.startswith(("/admin", "/api/")):
                warnings.append(url + ": public link to excluded admin/API route: " + href)
            else:
                assets.add(target)
    depth = {ORIGIN + "/": 0}
    queue = deque(depth)
    while queue:
        current = queue.popleft()
        for target in edges.get(current, []):
            if target not in depth:
                depth[target] = depth[current] + 1
                queue.append(target)
    for url in sitemap:
        if url not in depth:
            records[url]["issues"].append("Orphan indexable URL")
    for url in records:
        records[url]["crawl_depth"] = depth.get(url)
    title_counts = Counter(records[url]["title"] for url in sitemap)
    for title, count in title_counts.items():
        if count > 1:
            errors.append("Duplicate indexable title: " + title)
    def asset_check(url):
        status, final, headers, _, redirects = request(url, method="HEAD")
        return {"url": url, "status": status, "final": final, "redirects": redirects, "type": headers.get("content-type"), "bytes": headers.get("content-length"), "cache": headers.get("cache-control")}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        resource_rows = list(pool.map(asset_check, sorted(assets)))
    for item in resource_rows:
        if item["status"] != 200:
            errors.append("Broken linked resource: " + item["url"] + " HTTP " + str(item["status"]))
        if item["url"] in resources and not (item["type"] or "").startswith("image/"):
            errors.append("Image content type mismatch: " + item["url"])
    # Explicit canonical variants and genuine missing route.
    variants = []
    for url in sorted(sitemap):
        for variant in [url + "?utm_source=kore_audit"] + ([url + "/"] if url != ORIGIN + "/" else []):
            status, final, _, raw, redirects = request(variant)
            page = Page(raw.decode("utf-8", errors="replace"))
            ok = status == 200 and [normalize(c) for c in page.canonicals] == [url] and len(redirects) <= 1
            variants.append({"url": variant, "status": status, "redirects": redirects, "canonical": page.canonicals, "pass": ok})
            if not ok:
                errors.append("Canonical variant failed: " + variant)
    missing = ORIGIN + "/kore-audit-nonexistent-404-7a91"
    status, _, headers, raw, _ = request(missing)
    if status != 404:
        errors.append("Missing route is not a true HTTP 404")
    for legacy in ("/home", "/home/"):
        code, final, _, _, redirects = request(ORIGIN + legacy)
        if code != 200 or normalize(final) != ORIGIN + "/" or not redirects or redirects[0]["status"] != 301:
            errors.append("Legacy homepage redirect failed: " + legacy)
    code, _, headers, _, _ = request(ORIGIN + "/favicon.svg", "Googlebot-Image")
    if code != 200 or not headers.get("content-type", "").startswith("image/") or not robot.can_fetch("Googlebot-Image", ORIGIN + "/favicon.svg"):
        errors.append("Public favicon access failed")
    # RSS feed must agree with indexable article URLs.
    code, _, _, raw, _ = request(ORIGIN + "/rss.xml")
    rss_links = set()
    if code == 200:
        rss_links = {normalize(x.text) for x in ET.fromstring(raw).findall(".//item/link") if x.text}
    if rss_links != {u for u in sitemap if u.startswith(ORIGIN + "/articles/")}:
        errors.append("RSS article inventory differs from sitemap")
    semantics = schema_checks(pages, errors, warnings)
    def bot_check(pair):
        agent, url = pair
        status, final, _, raw, _ = request(url, agent)
        page = Page(raw.decode("utf-8", errors="replace"))
        expected_page = pages[url]
        main = textnorm(" ".join(page.article or page.main))
        expected_text = textnorm(" ".join(expected_page.article or expected_page.main))
        ok = status == 200 and normalize(final) == url and robot.can_fetch(agent, url) and main == expected_text and bool(main)
        return {"agent": agent, "url": url, "status": status, "content_matches": main == expected_text, "content_sha256": hashlib.sha256(main.encode()).hexdigest(), "pass": ok}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        bots = list(pool.map(bot_check, [(agent, url) for agent in BOTS for url in sorted(sitemap)]))
    for row in bots:
        if not row["pass"]:
            errors.append("Crawler content mismatch: " + row["agent"] + " " + row["url"])
    for url, record in records.items():
        errors.extend(url + ": " + issue for issue in record["issues"])
    result = {"revision": expected, "pages": records, "resources": resource_rows, "variants": variants, "schema": semantics, "bots": bots, "rss_articles": sorted(rss_links), "errors": errors, "warnings": warnings, "note": "User-agent simulation, not verified crawler visits. No external link status or private-account data asserted."}
    (OUT / "crawl.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    # Preserve diagnostic coverage even if the audit finds problems.
    # Crawl every language. Run expensive browser jobs for the entire base
    # site and each translated template without duplicating tag archives.
    tested = [u for u in urls if not re.match(r"^/[a-z]{2}/tag/", urllib.parse.urlsplit(u).path)]
    matrix = [{"url": u, "indexable": u in sitemap, "id": i} for i, u in enumerate(tested)]
    (OUT / "matrix.json").write_text(json.dumps(matrix))
    print("Public pages:", len(urls), "Indexable:", len(sitemap), "Resources:", len(resource_rows), "Variants:", len(variants), "Bot checks:", sum(x["pass"] for x in bots), "/", len(bots), "Entities:", len(semantics["entities"]), "Errors:", len(errors), "Warnings:", len(warnings))
    for item in errors + warnings:
        print(item)
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write("matrix=" + json.dumps({"include": matrix}, separators=(",", ":")) + "\n")


def browser(url, indexable, identifier, axe_path):
    from playwright.sync_api import sync_playwright
    issues, reports = [], []
    article = "/articles/" in url
    selector = ".kore-post-body" if article else "main"
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", args=["--no-sandbox"])
        for mode, size in [("mobile", {"width": 390, "height": 844}), ("desktop", {"width": 1440, "height": 900})]:
            contexts = []
            extracts = {}
            for js in (False, True):
                context = browser.new_context(locale="ko-KR", viewport=size, java_script_enabled=js, is_mobile=mode == "mobile", device_scale_factor=1)
                contexts.append(context)
                page = context.new_page()
                failed = []
                page.on("pageerror", lambda error: failed.append(str(error)))
                response = page.goto(url, wait_until="domcontentloaded", timeout=45000)
                if not response or response.status != 200:
                    issues.append(mode + ": navigation failed")
                if js:
                    page.evaluate("document.fonts.ready")
                locator = page.locator(selector)
                locator.wait_for(state="attached", timeout=10000)
                if article:
                    extracts[js] = textnorm(locator.text_content())
                else:
                    # Compare stable heading and static paragraph text; ignore interactive widgets.
                    extracts[js] = textnorm(" ".join(page.locator("main h1, main h2, main h3, main p").all_text_contents()))
                if js:
                    metrics = page.evaluate("""() => ({viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth, h1: document.querySelectorAll('h1').length, missingImages: Array.from(document.images).filter(i => i.complete && i.naturalWidth === 0).map(i=>i.src), title: document.title})""")
                    if metrics["scrollWidth"] > metrics["viewport"] + 2:
                        issues.append(mode + ": horizontal page overflow")
                    if metrics["missingImages"]:
                        issues.append(mode + ": image load failure")
                    page.add_script_tag(path=axe_path)
                    axe = page.evaluate("""async () => { const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})); }""")
                    for v in axe:
                        issues.append(mode + ": axe " + v["id"] + " " + str(v["nodes"])[:500])
                    if url.rstrip("/") == ORIGIN:
                        enter = page.locator('#intro a[data-kore-event="landing_enter"]')
                        if enter.is_visible():
                            enter.click()
                            if page.locator("#intro").is_visible() or urllib.parse.urlsplit(page.url).fragment:
                                issues.append(mode + ": intro transition or clean URL failed")
                            if not page.locator("#home-content").is_visible():
                                issues.append(mode + ": home content unavailable after entry")
                    for err in failed:
                        issues.append(mode + ": JS error " + err)
                    reports.append({"mode": mode, "metrics": metrics, "axe": axe, "js_errors": failed})
            if not extracts[False] or extracts[False] != extracts[True]:
                issues.append(mode + ": raw/no-JS vs rendered content mismatch")
            for ctx in contexts:
                ctx.close()
        browser.close()
    result = {"url": url, "indexable": indexable, "browser": reports, "errors": issues}
    (OUT / ("browser-" + str(identifier) + ".json")).write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print(url, "Browser issues:", len(issues), *issues, sep="\n")


def performance(identifier, url, indexable):
    result = {"url": url, "indexable": indexable, "modes": {}, "errors": []}
    for mode in ("mobile", "desktop"):
        files = sorted(OUT.glob(f"lh-{identifier}-{mode}-*.json"))
        runs = [json.loads(f.read_text()) for f in files]
        if not runs or any(r.get("runtimeError") for r in runs):
            result["errors"].append(mode + ": missing/invalid Lighthouse report")
            continue
        metrics = ["total-blocking-time", "largest-contentful-paint", "cumulative-layout-shift", "first-contentful-paint", "speed-index"]
        data = {}
        for k in metrics:
            values = sorted(r["audits"][k]["numericValue"] for r in runs)
            data[k] = values[len(values)//2]
        for k in ("performance", "accessibility", "best-practices", "seo"):
            values = sorted(round(r["categories"][k]["score"] * 100) for r in runs)
            data[k] = values[len(values)//2]
        result["modes"][mode] = data
        if data["total-blocking-time"] > 200 or data["largest-contentful-paint"] > 2500 or data["cumulative-layout-shift"] > .1 or data["performance"] < 90:
            result["errors"].append(mode + ": performance budget exceeded")
        if data["accessibility"] < 95 or data["best-practices"] < 95 or (indexable and data["seo"] < 95):
            result["errors"].append(mode + ": quality score budget exceeded")
    (OUT / ("perf-" + str(identifier) + ".json")).write_text(json.dumps(result, indent=2))
    print(url, json.dumps(result["modes"]), "Issues:", result["errors"])


def summary():
    crawl_report = json.loads(next(Path(".").rglob("crawl.json")).read_text())
    perf = [json.loads(p.read_text()) for p in Path(".").rglob("perf-*.json")]
    browsers = [json.loads(p.read_text()) for p in Path(".").rglob("browser-*.json")]
    errors = crawl_report["errors"] + [r["url"] + ": " + e for r in perf + browsers for e in r["errors"]]
    expected = len(json.loads(next(Path(".").rglob("matrix.json")).read_text()))
    if len(perf) != expected or len(browsers) != expected:
        errors.append(f"Missing reports: performance {len(perf)}/{expected}, browser {len(browsers)}/{expected}")
    lines = [f"Public URLs: {len(crawl_report['pages'])}; indexable: {sum(r['indexable'] for r in crawl_report['pages'].values())}", f"Performance page reports: {len(perf)}/{expected}; device reports: {sum(len(r['modes']) for r in perf)}/{expected*2}", f"Browser page reports: {len(browsers)}/{expected}", f"Schema vocabulary checked: {crawl_report['schema']['vocabulary_checked']}; entities: {len(crawl_report['schema']['entities'])}", f"Bot simulation: {sum(r['pass'] for r in crawl_report['bots'])}/{len(crawl_report['bots'])}", f"Resources: {len(crawl_report['resources'])}; URL variants: {len(crawl_report['variants'])}", f"Errors: {len(errors)}; warnings: {len(crawl_report['warnings'])}"]
    lines += [f"{r['url']} {json.dumps(r['modes'], ensure_ascii=False)}" for r in sorted(perf, key=lambda r:r["url"])]
    lines += errors + crawl_report["warnings"]
    print("\n".join(lines))
    if os.getenv("GITHUB_STEP_SUMMARY"):
        Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text("\n\n".join(lines) + "\n")
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["crawl", "browser", "performance", "summary"])
    parser.add_argument("--revision", default="")
    parser.add_argument("--url")
    parser.add_argument("--id", type=int)
    parser.add_argument("--indexable", default="false")
    parser.add_argument("--axe")
    args = parser.parse_args()
    if args.mode == "crawl":
        crawl(args.revision)
    elif args.mode == "browser":
        browser(args.url, args.indexable == "true", args.id, args.axe)
    elif args.mode == "performance":
        performance(args.id, args.url, args.indexable == "true")
    else:
        summary()
