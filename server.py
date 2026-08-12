#!/usr/bin/env python3
"""
LottoSense UK – Local Server
Serves the app and proxies the National Lottery results XML endpoint.
Caches results locally so draws are only re-fetched when the cache is stale.

Usage:  python3 server.py
        Then open http://localhost:8765 in your browser.
"""

import gzip
import http.server
import json
import re
import socketserver
import urllib.request
import urllib.error
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

# ── Config ────────────────────────────────────────────────────────────────────
PORT       = 8765
BASE_DIR   = Path(__file__).parent
CACHE_FILE = BASE_DIR / "data" / "live_results_cache.json"
NL_BASE    = "https://www.national-lottery.co.uk"

LOTTERY_ENDPOINTS = {
    "lotto":        f"{NL_BASE}/results/lotto/draw-history/xml",
    "setforlife":   f"{NL_BASE}/results/set-for-life/draw-history/xml",
    "euromillions": f"{NL_BASE}/results/euromillions/draw-history/xml",
    "powerball":    "https://www.powerball.com/previous-results?gc=powerball",
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
}

# ── Cache helpers ─────────────────────────────────────────────────────────────
def load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text())
        except Exception:
            pass
    return {}

def save_cache(data):
    CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    CACHE_FILE.write_text(json.dumps(data, indent=2))

# ── HTTP fetch with manual redirect following ─────────────────────────────────
def fetch_url(url, max_redirects=8):
    """Fetch URL following ALL redirects (including 307/308) manually."""
    for _ in range(max_redirects):
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.read().decode("utf-8", errors="replace"), resp.geturl()
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                loc = e.headers.get("Location", "")
                if not loc:
                    raise
                url = urllib.parse.urljoin(NL_BASE, loc)
                print(f"    ↳ Redirect {e.code} → {url}")
            else:
                raise
    raise Exception("Too many redirects")

# ── National Lottery XML parser ───────────────────────────────────────────────
# Confirmed XML structure (from live feed inspection 2026-08-04):
#   <draw-results>
#     <game type="lotto">
#       <draw>
#         <draw-number>3194</draw-number>
#         <draw-date>2026-08-01</draw-date>   ← inside <draw>
#         <draw-machine>...</draw-machine>
#       </draw>                              ← <draw> and <balls> are SIBLINGS
#       <balls>
#         <set>L3</set>
#         <ball>16</ball>...<ball>44</ball>
#         <bonus-ball>29</bonus-ball>         ← INSIDE <balls>
#       </balls>
#       <balls>...</balls>                   ← Round 2 set (we skip)
#       <winners>...</winners>
#     </game>
#   </draw-results>

def parse_nl_xml(xml_text, main_count, extra_field, extra_count=1):
    """
    Parse National Lottery XML. Works for Lotto (6 balls), SFL (5+1), and EuroMillions (5+2).
    main_count  – expected main ball count
    extra_field – dict key for the extra ball ('bonus', 'lifeball', or 'stars')
    extra_count – number of extra balls expected
    """
    try:
        root = ET.fromstring(xml_text)

        # Find <game> element (direct child of root)
        game_el = root if root.tag == "game" else root.find("game")
        if game_el is None:
            game_el = next(root.iter("game"), None)
        if game_el is None:
            print("  [WARN] No <game> element in XML")
            return []

        # draw-date lives inside <draw>, which is a direct child of <game>
        draw_el  = game_el.find("draw")
        date_el  = draw_el.find("draw-date") if draw_el is not None else None
        draw_date = date_el.text.strip() if (date_el is not None and date_el.text) else None

        if not draw_date:
            print("  [WARN] Could not find draw-date in XML")
            return []

        # <balls> elements are siblings of <draw> inside <game>
        results = []
        for balls_el in game_el.findall("balls"):
            all_balls = balls_el.findall("ball")
            numbers   = [int(b.text.strip()) for b in all_balls[:main_count]]

            if extra_count > 1:
                bonus_els = balls_el.findall("bonus-ball")
                if bonus_els:
                    extra = [int(b.text.strip()) for b in bonus_els[:extra_count]]
                else:
                    extra = [int(b.text.strip()) for b in all_balls[main_count:main_count+extra_count]]
            else:
                bonus_el = balls_el.find("bonus-ball")
                extra = int(bonus_el.text.strip()) if bonus_el is not None else None

            if len(numbers) == main_count:
                results.append({
                    "date":    draw_date,
                    "numbers": sorted(numbers),
                    extra_field: extra,
                    "source":  "live",
                })

        # De-duplicate: keep first (Round 1) per date
        seen, unique = set(), []
        for r in results:
            if r["date"] not in seen:
                seen.add(r["date"])
                unique.append(r)
        return unique

    except ET.ParseError as e:
        print(f"  [WARN] XML parse error: {e}")
        return []
    except Exception as e:
        import traceback
        print(f"  [WARN] Unexpected parse error: {e}")
        traceback.print_exc()
        return []

# ── Direct Official Powerball.com Live Fetcher ──────────────────────────────
def fetch_powerball_live():
    url = LOTTERY_ENDPOINTS["powerball"]
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Encoding": "gzip",
    }
    print("  → Fetching live Powerball directly from official website (powerball.com)…")
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read()
            try:
                html = gzip.decompress(raw).decode("utf-8", errors="ignore")
            except Exception:
                html = raw.decode("utf-8", errors="ignore")

        cards = re.split(r'<h5 class=\"card-title\">', html)[1:]
        results = []
        for c in cards:
            date_match = re.search(r'^(.*?)\s*</h5>', c)
            if not date_match: continue
            date_str = date_match.group(1).strip()
            try:
                dt = datetime.strptime(date_str, '%a, %b %d, %Y')
                iso_date = dt.strftime('%Y-%m-%d')
            except Exception:
                continue

            whites = [int(x) for x in re.findall(r'white-balls.*?<div>\s*(\d+)\s*</div>', c, re.DOTALL)]
            pb = [int(x) for x in re.findall(r'powerball item-powerball.*?<div>\s*(\d+)\s*</div>', c, re.DOTALL)]

            if len(whites) >= 5 and pb:
                results.append({
                    "date": iso_date,
                    "numbers": sorted(whites[:5]),
                    "powerball": pb[0],
                    "source": "live"
                })

        if results:
            print(f"    ✓ Parsed {len(results)} official Powerball draw(s) — latest: {results[0]['date']} numbers: {results[0]['numbers']} PB: {results[0]['powerball']}")
            return results, None
        else:
            return None, "No Powerball results parsed"
    except Exception as e:
        print(f"  [ERROR] fetch_powerball_live: {e}")
        return None, str(e)

# ── Fetch live data from National Lottery & Powerball ──────────────────────────
def fetch_results(game_key):
    if game_key == "powerball":
        return fetch_powerball_live()

    url = LOTTERY_ENDPOINTS.get(game_key)
    if not url:
        return None, "Unknown game"

    print(f"  → Fetching live {game_key} from National Lottery…")
    try:
        raw, final_url = fetch_url(url)
        print(f"    ✓ {len(raw)} bytes received from {final_url}")

        cfg = {
            "lotto":        dict(main_count=6, extra_field="bonus"),
            "setforlife":   dict(main_count=5, extra_field="lifeball"),
            "euromillions": dict(main_count=5, extra_field="stars", extra_count=2),
        }
        results = parse_nl_xml(raw, **cfg[game_key]) if game_key in cfg else []

        if results:
            print(f"    ✓ Parsed {len(results)} draw(s) — latest: {results[0]['date']}")
            return results, None
        else:
            return None, "No results parsed from feed"

    except Exception as e:
        print(f"  [ERROR] fetch_results({game_key}): {e}")
        return None, str(e)

# ── TCP server with reusable address ─────────────────────────────────────────
class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True

# ── Request handler ───────────────────────────────────────────────────────────
class LottoHandler(http.server.SimpleHTTPRequestHandler):

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, fmt, *args):
        try:
            if "/api/" in str(args[0] if args else ""):
                print(f"  [API] {fmt % args}")
        except Exception:
            pass

    def do_GET(self):
        if self.path.startswith("/api/results/"):
            game_key = self.path.split("/api/results/")[-1].split("?")[0].strip("/")
            self.handle_api(game_key)
            return
        if self.path == "/api/status":
            self.send_json({"status": "ok", "server": "LottoSense UK", "version": "1.1"})
            return
        super().do_GET()

    def handle_api(self, game_key):
        if game_key not in LOTTERY_ENDPOINTS and game_key != "powerball":
            self.send_json({"error": f"Unknown game: {game_key}"}, status=404)
            return

        if game_key == "powerball":
            cache = load_cache()
            cached = cache.get("powerball", {})
            self.send_json({
                "game": "powerball",
                "results": cached.get("results", []),
                "last_fetched": cached.get("last_fetched"),
                "note": "Powerball live feed coming soon",
                "source": "cache",
                "count": len(cached.get("results", [])),
            })
            return

        cache          = load_cache()
        cached         = cache.get(game_key, {})
        cached_results = cached.get("results", [])
        last_fetched   = cached.get("last_fetched")

        # Refresh if cache is stale (> 12 h old) or never populated
        should_fetch = True
        if last_fetched:
            try:
                last_dt  = datetime.fromisoformat(last_fetched)
                age_hrs  = (datetime.now(timezone.utc) - last_dt).total_seconds() / 3600
                if age_hrs < 12:
                    should_fetch = False
                    print(f"  [CACHE] {game_key} cache is {age_hrs:.1f}h old ({len(cached_results)} draws)")
            except Exception:
                pass

        if should_fetch:
            new_results, err = fetch_results(game_key)
            if new_results:
                new_dates = {r["date"] for r in new_results}
                merged = new_results + [r for r in cached_results if r["date"] not in new_dates]
                merged.sort(key=lambda r: r["date"], reverse=True)
                cache[game_key] = {
                    "results":      merged,
                    "last_fetched": datetime.now(timezone.utc).isoformat(),
                    "count":        len(merged),
                }
                save_cache(cache)
                cached_results = merged
            else:
                print(f"  [WARN] Fetch failed ({err}) — serving stale cache")

        self.send_json({
            "game":         game_key,
            "results":      cached_results,
            "last_fetched": cache.get(game_key, {}).get("last_fetched"),
            "count":        len(cached_results),
            "source":       "live" if (should_fetch and cached_results) else "cache",
        })

    def send_json(self, data, status=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print()
    print("  ╔══════════════════════════════════════════════╗")
    print("  ║        LottoSense UK — Local Server          ║")
    print("  ╚══════════════════════════════════════════════╝")
    print()
    print(f"  ✅  Server at  http://localhost:{PORT}")
    print(f"  📂  Files from {BASE_DIR}")
    print()
    print("  Opening browser…  Press Ctrl+C to stop.")
    print()

    import subprocess, sys
    try:
        subprocess.Popen(["open", f"http://localhost:{PORT}"])
    except Exception:
        pass

    server = ReusableTCPServer(("localhost", PORT), LottoHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n\n  Server stopped. Goodbye!")
        sys.exit(0)
