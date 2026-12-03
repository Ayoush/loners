# usage: python3 -I scripts/check-india.py public/data/countries.json  -> asserts India's official extent
import json, sys
cs = json.load(open(sys.argv[1], encoding="utf-8"))
def inside(c, lon, lat):
    def ring(r):
        hit, j = False, len(r) - 1
        for i in range(len(r)):
            (xi, yi), (xj, yj) = r[i], r[j]
            if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: hit = not hit
            j = i
        return hit
    return any(ring(p[0]) and not any(ring(h) for h in p[1:]) for p in c["polys"])
PTS = {"Muzaffarabad": (73.47, 34.37), "Mirpur": (73.75, 33.15), "Gilgit": (74.31, 35.92), "Skardu": (75.63, 35.30),
       "Shaksgam": (76.6, 36.1), "Aksai Chin": (79.2, 35.2), "Siachen": (77.1, 35.4), "Demchok": (79.45, 32.70),
       "Tawang": (91.87, 27.59), "Itanagar": (93.62, 27.08), "Kibithu": (97.0, 28.28), "Srinagar": (74.8, 34.08),
       "Leh": (77.58, 34.16), "Kanyakumari": (77.5, 8.25), "Bhuj": (69.67, 23.25), "Middle Andaman": (92.85, 12.6), "Kalapani": (80.95, 30.22), "Delhi": (77.2, 28.6)}
bad = 0
for n, (x, y) in PTS.items():
    own = [c["name"] for c in cs if inside(c, x, y)]
    if own != ["India"]: bad += 1; print("WRONG", n, own)
print(len(PTS) - bad, "of", len(PTS), "points are in India only")
sys.exit(bad > 0)
