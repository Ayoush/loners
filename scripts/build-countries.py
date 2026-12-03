"""Natural Earth (public domain, India point-of-view edition) -> public/data/countries.json
usage: python3 -I scripts/build-countries.py <ne_10m_admin_0_countries_ind.geojson> <out.json>
Keeps every shape; `un: true` marks the 193 UN members + 2 observers (Vatican, Palestine) = 195 stamps.
Borders are simplified per shared arc so neighbours never gap or overlap."""
import json, sys
from collections import defaultdict

TOL = 0.03  # degrees
feats = json.load(open(sys.argv[1], encoding="utf-8"))["features"]
OBSERVERS = {"VA", "PS"}
# ISO codes of the 193 UN member states
UN = set("""AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN
CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU
IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD
MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS
SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VE VN YE ZM
ZW""".split())
assert len(UN) == 193, len(UN)


def key(p):
    return (round(p[0], 5), round(p[1], 5))


rings = []  # (feature, polygon, ring points)
nbrs = defaultdict(set)
for fi, f in enumerate(feats):
    g = f["geometry"]
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for pi, poly in enumerate(polys):
        for ring in poly:
            pts = [key(p) for p in ring]
            pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
            if pts[0] == pts[-1]:
                pts.pop()
            if len(pts) < 3:
                continue
            rings.append((fi, pi, pts))
            for i, p in enumerate(pts):
                nbrs[p].update((pts[i - 1], pts[(i + 1) % len(pts)]))


def dp(pts):
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        l2, best, bi = dx * dx + dy * dy, 0, -1
        for i in range(a + 1, b):
            x, y = pts[i]
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0
            d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2
            if d > best:
                best, bi = d, i
        if best > TOL * TOL:
            keep.add(bi)
            stack += [(a, bi), (bi, b)]
    return [pts[i] for i in sorted(keep)]


def simplify(pts):
    cut = [i for i, p in enumerate(pts) if len(nbrs[p]) > 2]
    if not cut:  # island / enclave: start from the same place whichever country owns the ring
        i = min(range(len(pts)), key=lambda k: pts[k])
        pts = pts[i:] + pts[:i]
        far = max(range(len(pts)), key=lambda k: (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2)
        cut = [0, far]
    out = []
    for n, a in enumerate(cut):
        b = cut[(n + 1) % len(cut)]
        arc = pts[a : b + 1] if b > a else pts[a:] + pts[: b + 1]
        flip = arc[0] > arc[-1] or (arc[0] == arc[-1] and arc[1] > arc[-2])
        arc = dp(arc[::-1] if flip else arc)
        out += (arc[::-1] if flip else arc)[:-1]
    # a speck smaller than the tolerance keeps its raw shape: no country may vanish
    return out if len(out) >= 4 else pts


polys_of = defaultdict(lambda: defaultdict(list))
for fi, pi, pts in rings:
    nd = 2 if len(pts) > 60 else 3  # tiny islands need the extra digit
    polys_of[fi][pi].append([[round(x, nd), round(y, nd)] for x, y in simplify(pts)])

out, seen = [], set()
for fi, f in enumerate(feats):
    p = f["properties"]
    iso = p.get("ISO_A2_EH") or p.get("ISO_A2")
    un = (iso in UN or iso in OBSERVERS) and iso not in seen
    if un:
        seen.add(iso)
    out.append({"iso": iso if iso != "-99" else p["ADM0_A3"], "name": p["NAME_LONG"], "un": un, "continent": p["CONTINENT"],
                "label": [round(p["LABEL_X"], 2), round(p["LABEL_Y"], 2)], "polys": list(polys_of[fi].values())})
missing = (UN | OBSERVERS) - seen
print("features", len(out), "un", len(seen), "missing", sorted(missing))
assert not missing
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
