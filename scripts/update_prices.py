"""Daily petrol price refresh. Run by .github/workflows/prices.yml.

Finds the newest NNPC pump-price article on Legit.ng, reads the lines that look like
"Lagos - N1,149 per litre", and rewrites docs/prices.json. If anything looks wrong
(no article, fewer than 3 states, prices outside 600-2500) the file keeps its old
prices and only the "checked" date moves. This is NOT a live per-station feed.
"""
import json, re, sys, urllib.request, datetime, pathlib

LIST_URL = "https://www.legit.ng/business-economy/energy/"
OUT = pathlib.Path(__file__).resolve().parent.parent / "docs" / "prices.json"
LINE = re.compile(r"([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+)?)\s*[\u2013\u2014-]\s*(?:N|\u20a6)\s*([\d,]{3,6})\s*per litre")

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; petrol-price-check)"})
    return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")

def parse_states(text):
    found = {}
    for name, val in LINE.findall(re.sub(r"<[^>]+>", " ", text)):
        price = int(val.replace(",", ""))
        if 600 <= price <= 2500:
            found.setdefault("Abuja" if name in ("FCT", "Abuja FCT") else name, price)
    return found

def candidate_articles(listing_html):
    """Petrol-price article links, newest first (Legit.ng ids go up over time)."""
    links = set(re.findall(r'href="((?:https://(?:www\.)?legit\.ng)?/business-economy/energy/\d+-[^"]*petrol[^"]*)"', listing_html))
    links = [l if l.startswith("http") else "https://www.legit.ng" + l for l in links]
    return sorted(links, key=lambda u: -int(re.search(r"/(\d+)-", u).group(1)))

def main():
    data = json.loads(OUT.read_text())
    data["checked"] = datetime.date.today().isoformat()
    try:
        for url in candidate_articles(get(LIST_URL))[:10]:
            html = get(url)
            states = parse_states(html)
            if len(states) >= 3:
                m = re.search(r'article:published_time"\s+content="(\d{4}-\d{2}-\d{2})', html)
                data.update(states=states, source_url=url, price_date=m.group(1) if m else data["checked"])
                print("updated from", url, states)
                break
        else:
            print("no usable prices found, keeping old ones")
    except Exception as e:
        print("fetch failed, keeping old prices:", e)
    OUT.write_text(json.dumps(data, indent=2) + "\n")

if __name__ == "__main__":
    main()
