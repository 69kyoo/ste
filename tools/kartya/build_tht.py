"""Builds a card with right-angle through-hole parts, its tools and its assembly timeline in Blender.

  python build_tht.py <layout.json> <out-dir>

The layout's "tht" list holds the parts (origin at the centre of the body, pins relative to it),
"labels" the stickers and "flow" the steps in order; every step names the scene that plays it.
Needs `pip install bpy pillow`. Writes card.glb, card.blend and timeline.json.
"""
from types import SimpleNamespace

from kit import *
from kit import math, np  # noqa: F401

Z = TH / 2
THT = {q["ref"]: q for q in LAYOUT["tht"]}
FLOW = LAYOUT["flow"]
if LAYOUT.get("case"):
    import cased
else:
    cased = None


# ---------------------------------------------------------------- through-hole parts, front towards -y
def pins(m, q, z=0, size=0.62, mat_="tin", tail=2.9, skip=()):
    for i, (x, y, dia, _) in enumerate(q["pins"]):
        if i not in skip:
            s = min(size, dia * 0.6)
            m.box(x, y, -tail, s, s, tail + z, mat_)


def minifit(m, q):
    """Two circuits, one above the other, latch ramp on top."""
    w, d, z = q["w"], q["d"], q["z"]
    c, wall = z / 2, 0.75
    m.box(0, 1.5, 0, w, d - 3, z, "black", 0.25)
    for s in (-1, 1):
        m.box(s * (w / 2 - wall / 2), -d / 2 + 4, 0, wall, 8, z, "black")
    for zz in (0, c - wall / 2, z - wall):
        m.box(0, -d / 2 + 4, zz, w, 8, wall, "black")
    for k in range(2):
        m.box(0, -d / 2 + 4.5, k * c + c / 2 - 0.55, 1.1, 7, 1.1, "gold")
        x, y = q["pins"][k][:2]
        zz = k * c + c / 2 - 0.55
        m.box(x, (d / 2 + y) / 2, zz, 1.0, y - d / 2 + 1.0, 1.0, "tin")
        m.box(x, y, -2.9, 1.0, 1.0, zz + 3.6, "tin")
    x0, y0, x1, y1 = q["latch"]
    m.box((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, 1.2, "black", 0.3)


def bracket(m, q):
    """Bent sheet: threaded face at the board edge, two ears with four legs."""
    w, d, z = q["w"], q["d"], q["z"]
    f = -d / 2 + 0.6
    ring_ = [(3.0 * math.cos(a), 3.0 * math.sin(a)) for a in (i * math.pi / 14 for i in range(28))]
    # the face is a plate with a hole, drawn flat and stood up
    one = Mesh()
    edge = []
    for x, y in ring_:
        k = min((w / 2) / max(abs(x), 1e-6), (z / 2) / max(abs(y), 1e-6))
        edge.append((x * k, y * k))
    one.tube(edge, [(x * 0.47, y * 0.47) for x, y in ring_], 0, 1.2, "tin")
    m._add([(x, f - 0.6 + t, y + z / 2) for x, y, t in one.v], [g[::-1] for g in one.f], "tin")
    for s in (-1, 1):
        m.box(s * (w / 2 - 0.5), 0.4, 0.4, 1.0, d - 1.6, 2.6, "tin", 0.1)
        m.prism([(s * (w / 2 - 0.5) - 0.5, -d / 2 + 0.9), (s * (w / 2 - 0.5) + 0.5, -d / 2 + 0.9), (s * (w / 2 - 0.5) + 0.5, -d / 2 + 3), (s * (w / 2 - 0.5) - 0.5, -d / 2 + 3)], 3, z * 0.8, "tin")
    for x, y, dia, _ in q["pins"]:
        m.box(x, y, -2.8, 0.9, dia * 0.55, 3.4, "tin")


def switch(m, q):
    w, d, z = q["w"], q["d"], q["z"]
    x0, y0, x1, y1 = q["plunger"]
    m.box(0, 0.2, 0.4, w * 0.76, d * 0.72, z - 0.8, "black", 0.2)
    m.box(0, d / 2 - 0.4, 0, w, 0.7, z, "steel", 0.1)
    m.box(0, 0.3, z - 0.5, w * 0.8, d * 0.75, 0.5, "steel")
    for s in (-1, 1):
        m.box(s * (w / 2 - 0.3), d * 0.22, 0, 0.6, d * 0.5, z * 0.62, "steel")
    m.cyl(0, y0, z * 0.55, (x1 - x0) / 2, -d * 0.3 - y0, "black", 24, axis="y")


def usb(m, q):
    w, d, z, t = q["w"], q["d"], q["z"], 0.4
    for s in (-1, 1):
        m.box(s * (w / 2 - t / 2), 0, 0.2, t, d, z - 0.2, "steel")
        m.box(s * (w / 2 + 0.3), -d / 2 + 0.3, 0.6, 0.8, 0.5, z - 1.2, "steel")
        for u in (-1, 1):  # contact springs, cut into the roof
            m.box(s * 2.9 + u * 0.75, -d / 2 + 4.2, z, 0.3, 4.6, 0.05, "black")
        m.box(s * 2.9, -d / 2 + 6.5, z, 1.8, 0.3, 0.05, "black")
    m.box(0, 0, 0.2, w, d, t, "steel")
    m.box(0, 0, z - t, w, d, t, "steel")
    m.box(0, d / 2 - 0.5, 0.2, w, 1, z - 0.4, "black")
    m.box(0, 0.6, z * 0.55, w - 2.2, d - 2.4, 1.7, "red", 0.1)
    for i in range(4):
        m.box((-3.5, -1, 1, 3.5)[i], 0.4, z * 0.55 - 0.12, 1.0, d - 4, 0.14, "gold")
    m.box(0, -d / 2 - 0.1, z - 0.2, w * 0.9, 0.5, 0.7, "steel")


def rj45(m, q):
    w, d, z, t = q["w"], q["d"], q["z"], 0.5
    f = -d / 2
    m.box(0, f + 4 + (d - 4) / 2, 0.2, w, d - 4, z - 0.2, "steel", 0.15)
    for s in (-1, 1):
        m.box(s * (w / 2 - t / 2), f + 2.2, 0.2, t, 4.4, z - 0.2, "steel")
        m.box(s * (w / 2 - 1.6), f + 2.2, 0.7, 2.3, 4.2, z - 1.4, "black")
        m.box(s * (w / 2 - 2.0), f - 0.02, z - 3.4, 2.6, 0.5, 1.8, "led_g" if s < 0 else "led_y", 0.1)
        fx = q["flange"][2 if s > 0 else 0]
        p = [(s * w / 2, f + 7.6), (fx, f + 2.4), (fx - s * 0.6, f + 0.4), (fx - s * 0.9, f + 0.6), (fx - s * 0.5, f + 2.5), (s * w / 2, f + 6.6)]
        m.prism(p if s > 0 else p[::-1], 3.2, 10.4, "steel")
        m.box(s * 2.3, f + 4.2, z + 0.25, 2.0, 7.4, 0.25, "steel", 0.08)  # grounding springs on the roof
        m.box(s * 2.3, f + 8.3, z, 2.8, 0.4, 0.04, "black")
    m.box(0, f + 2.2, z - t, w, 4.4, t, "steel")
    m.box(0, f + 2.2, 0.2, w, 4.4, t, "steel")
    m.box(0, f + 2.4, 0.7, w - 1, 4.2, 1.2, "black")
    m.box(0, f + 2.4, z - 2.0, w - 1, 4.2, 1.5, "black")
    for s in (-1, 1):  # stepped keyway of the latch
        m.box(s * 4.6, f + 2.4, 1.9, 3.0, 4.2, 1.6, "black")
    for i in range(8):
        m.box((i - 3.5) * 1.02, f + 3.4, z - 3.2, 0.36, 2.6, 0.3, "gold")
    m.text("RJ45", 0, d * 0.2, z + 0.03, 2.4, "dark_steel")


def leds(m, q):
    """Four lamps in one housing; q.colors runs from left to right as seen from the front."""
    w, d, z = q["w"], q["d"], q["z"]
    m.box(0, 0, 0, w, d, z, "black", 0.15)
    r = (q["lens"][3] - q["lens"][1]) * 1.25
    for i, c in enumerate(q["colors"]):
        x = (i - 1.5) * w / 4
        name = "led_g" if c == "g" else "led_y"
        m.cyl(x, -d / 2 - 0.45, z * 0.58, r, 0.5, name, 24, axis="y")
        m.cyl(x, q["lens"][1], z * 0.58, r * 0.45, -d / 2 - 0.45 - q["lens"][1], name, 24, r, axis="y")
        m.box(x, 0, z, w / 4 - 0.5, 0.15, 0.02, "mold")


def box10(m, q):
    """Shrouded 2x5 header; the key slot faces the board edge."""
    w, d, z = q["w"], q["d"], q["z"]
    x0, y0, x1, y1 = q["inner"]
    m.box(0, 0, 0.3, w, d, 2.2, "black", 0.15)
    m.box(0, (d / 2 + y1) / 2, 2.4, w, d / 2 - y1, z - 2.4, "black")
    for s in (-1, 1):
        m.box(s * (w / 2 + x1) / 2, 0, 2.4, w / 2 - x1, d, z - 2.4, "black")
        m.box(s * (w / 2 + 2.25) / 2, (y0 - d / 2) / 2, 2.4, w / 2 - 2.25, y0 + d / 2, z - 2.4, "black")
    for x, y, *_ in q["pins"]:
        m.box(x, y, -2.9, 0.62, 0.62, 2.9, "tin")
        m.box(x, y, 2.4, 0.62, 0.62, z - 3.6, "gold")


def dshell(w, h, k=1.3, r=1.5):
    """Outline of a D-sub shell, wide side up."""
    pts, out = [(-w / 2 + k, -h / 2), (w / 2 - k, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], []
    for i, p in enumerate(pts):
        a, b, p = np.array(pts[i - 1]), np.array(pts[(i + 1) % 4]), np.array(p)
        u, v = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        out += [tuple(p + (1 - t) ** 2 * u * r + t ** 2 * v * r) for t in (0, 0.25, 0.5, 0.75, 1)]
    return out


def dsub(m, q):
    """Right-angle D-sub, built facing -y and turned by q.face."""
    L, dep, h = q["len"], q["depth"], q["h"]
    sw, sh, tip = q["shell"]
    f, back = -dep / 2, dep / 2  # flange face, rear of the body
    zc = h / 2
    m.box(0, f + 0.5, 0.2, L, 1.0, h - 0.2, "steel", 0.15)
    m.box(0, (f + 1 + back) / 2, 0, q["inner"], back - f - 1, h * 0.86, "black", 0.3)
    def stand(one):  # drawn flat in x,z, extruded towards the front
        m2 = [(x, f - t, z + zc) for x, z, t in one.v]
        for k, name in enumerate(one.mats):
            m._add(m2 if k == 0 else [], [], name)
        base = len(m.v) - len(m2)
        m.f += [tuple(i + base for i in g) for g in one.f]
        m.m += [m.mats.index(one.mats[k]) for k in one.m]
    one, plug = Mesh(), q["kind2"] == "plug"
    one.tube(dshell(sw, sh), dshell(sw - 0.9, sh - 0.9), 0, tip, "steel")
    one.prism(dshell(sw - 0.9, sh - 0.9), 0, 0.7 if plug else tip - 0.5, "black")
    for x, z in q["contacts"]:
        if plug:
            one.cyl(x, z, 0.7, 0.5, tip - 1.6, "gold", 10, 0.4)
        else:
            one.cyl(x, z, tip - 0.5, 0.5, 0.03, "gold", 12)
            one.cyl(x, z, tip - 0.47, 0.3, 0.02, "black", 10)
    stand(one)
    for s in (-1, 1):
        x = s * q["lock"]
        m.cyl(x, f - 4.6, zc, 2.7, 4.6, "steel", 6, axis="y")
        m.cyl(x, f - 4.65, zc, 1.4, 0.06, "black", 16, axis="y")
        m.box(x, (f + q["locks"][0][1]) / 2 + 1, 0, 6.2, q["locks"][0][1] - f + 3.5, 1.0, "steel", 0.1)
        m.box(x, q["locks"][0][1], -3.4, 2.2, 0.9, 3.6, "steel", 0.2)
    for x, y, dia, _ in q["pins"]:
        if y > back - 0.2:
            m.box(x, (back + y) / 2, h * 0.45, 0.6, y - back + 0.6, 0.35, "tin")
            m.box(x, y, -2.9, 0.6, 0.5, h * 0.45 + 3.2, "tin")
        else:
            m.box(x, y, -2.9, 0.6, 0.5, 2.9, "tin")


KINDS = {"minifit": minifit, "bracket": bracket, "switch": switch, "usb": usb, "rj45": rj45, "leds": leds, "box10": box10, "dsub": dsub, **(cased.KINDS if cased else {})}
OWN_PINS = {"minifit", "bracket", "box10", "dsub", "hdr3"}
parts, joints, legs, home, turn = {}, {}, {}, {}, {}
for ref, q in THT.items():
    rot = {(0, -1): 0, (-1, 0): -math.pi / 2, (1, 0): math.pi / 2, (0, 1): math.pi}[tuple(q.get("face", (0, -1)))]
    ca, sa = round(math.cos(rot)), round(math.sin(rot))
    # pins are given on the board; the builders want them seen from the part
    loc = {**q, "pins": [(x * ca + y * sa, -x * sa + y * ca, dia, sq) for x, y, dia, sq in q["pins"]]}
    if "locks" in q:
        loc["locks"] = [(x * ca + y * sa, -x * sa + y * ca) for x, y in q["locks"]]
        loc["lock"] = max(abs(x) for x, _ in loc["locks"])
    m = Mesh()
    KINDS[q["kind"]](m, loc)
    clinched = any(s.get("clinch") == ref for s in FLOW)
    if q["kind"] not in OWN_PINS and not clinched:
        pins(m, loc)
    home[ref], turn[ref] = (q["x"], q["y"], Z), rot
    parts[ref] = m.obj(f"P_{ref}", home[ref], product, (0, 0, rot), smooth=True)
    if clinched:  # the same legs twice: straight, then spread into a V
        for key_, bent in (("straight", 0), ("bent", 1)):
            m = Mesh()
            for x, y, dia, _ in loc["pins"]:
                out = math.copysign(1.1, x) * bent
                m._add([(x + a * 0.3 + (out if c else 0), y + b * 0.3, -3.6 + bent * 0.7 if c else -TH + 0.1) for a in (-1, 1) for b in (-1, 1) for c in (1, 0)],
                       [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], "tin")
                m.box(x, y, -TH, 0.6, 0.6, TH + 0.6, "tin")
            legs[key_] = m.obj(f"Legs_{key_}", parent=parts[ref])
    m = Mesh()
    for x, y, dia in [(x, y, dia) for x, y, dia, _ in loc["pins"]] + [(x, y, 3.4) for x, y in loc.get("locks", ())]:
        r = dia / 2
        m.cyl(x, y, -1.3, r * 0.42, 0.85, "solder", 14, r * 0.6)
        m.cyl(x, y, -0.45, r * 0.6, 0.45, "solder", 14, r * 0.98)
    joints[ref] = m.obj(f"Solder_{ref}", (q["x"], q["y"], -Z), product, (0, 0, rot), smooth=True)


# ---------------------------------------------------------------- labels
def label_mesh(q, seed):
    m, w, h, r = Mesh(), q["w"], q["h"], random.Random(seed)
    m.box(0, 0, 0.02, w, h, 0.1, "paper")
    z, n = 0.125, 12
    if q["text"] == "UKCA":
        m.text("UK", 0, h * 0.2, z, w * 0.52, "ink")
        m.text("CA", 0, -h * 0.2, z, w * 0.52, "ink")
        return m
    if q.get("plain"):
        m.text(q["text"], 0, 0, z, h * 0.42, "ink")
        return m
    side = h * 0.8
    if q.get("bars"):
        x = -w * 0.46
        while x < w * 0.44:
            b = r.choice((0.16, 0.16, 0.32, 0.48))
            m._add([(x, -h * 0.42, z), (x + b, -h * 0.42, z), (x + b, h * 0.02, z), (x, h * 0.02, z)], [(0, 1, 2, 3)], "ink")
            x += b + r.choice((0.16, 0.32))
        m.text(q["text"], 0, h * 0.25, z, h * 0.3, "ink")
        return m
    if q["text"] == "KCC":
        m.text("KC", -w * 0.3, 0, z, h * 0.6, "ink")
        m.text(q.get("line", "KCC"), w * 0.18, 0, z, h * 0.3, "ink")
        return m
    c = side / n
    x0, y0 = -w / 2 + h * 0.1, -side / 2
    for i in range(n):
        for k in range(n):
            if i == 0 or k == 0 or (i == n - 1 and k % 2 == 0) or (k == n - 1 and i % 2 == 0) or (i < n - 1 and k < n - 1 and r.random() < 0.48):
                a, b = x0 + i * c, y0 + k * c
                m._add([(a, b, z), (a + c, b, z), (a + c, b + c, z), (a, b + c, z)], [(0, 1, 2, 3)], "ink")
    lines = q.get("lines", [q["text"]])
    room = w - side - h * 0.3
    for i, t in enumerate(lines):
        m.text(t, w / 2 - room / 2 - h * 0.05, h * (0.18 if len(lines) > 1 else 0) - i * h * 0.38, z, min(h * 0.34, room / len(t) * 1.55), "ink")
    return m


stickers = {}
for i, q in enumerate(LAYOUT.get("labels", [])):
    up = q["side"] == "top"
    parent = rails[q["rail"]] if "rail" in q else product
    o = label_mesh(q, i + 40).obj(f"Label_{q['name']}", (q["x"], q["y"], Z if up else -Z), parent, (0 if up else math.pi, 0, q.get("rot", 0)))
    stickers[q["name"]] = o


# ---------------------------------------------------------------- tools
RAILED = {}  # filled while the steps are laid out
FAR = max(W, 1.5 * PH) * 1.25
first_solder = next(s for s in FLOW if s["kind"] in ("solder", "wave"))
cut_first = not RAIL or [s["kind"] for s in FLOW].index("depanel") < FLOW.index(first_solder)
FH = H if cut_first else PH


def t_pallet(m):
    y = FH / 2
    for s in (-1, 1):
        m.box(0, s * (y + 7), -5, W + 40, 13, 6, "fixture", 0.8)
        m.box(s * (W / 2 + 13), 0, -5, 14, 2 * y + 1, 6, "fixture", 0.8)
        for x in (-W / 2 + 14, W / 2 - 14):
            m.cyl(x, s * (y + 8), 1, 3, 4, "tool_accent", 20)
            m.box(x, s * (y - 0.2), -3.6, 9, 4, 2, "tool", 0.3)


def t_spacer(m):
    for s in (-1, 1):
        m.box(s * (W / 2 + 13), 0, 1, 6, FH * 0.7, 4, "tool", 0.5)
        m.cyl(s * (W / 2 + 13), FH * 0.28, 5, 2, 0.6, "dark_steel", 6)
        m.cyl(s * (W / 2 + 13), -FH * 0.28, 5, 2, 0.6, "dark_steel", 6)


def t_hold(m):
    """Bridge with one foot on every part it presses down."""
    refs = first_solder.get("hold", [])
    xs, ys = [THT[r]["x"] for r in refs], [THT[r]["y"] for r in refs]
    y = sum(ys) / len(ys) + 1
    top_ = max(THT[r]["z"] for r in refs) + 8
    a, b = min(xs) - 9, max(xs) + 9
    m.box((a + b) / 2, y, top_, b - a, 9, 5, "fixture", 0.8)
    for r in refs:
        q = THT[r]
        m.box(q["x"], q["y"], q["z"] + 0.05, q["w"] * 0.8, q["d"] * 0.8, top_ - q["z"], "tool", 0.5)
        m.cyl(q["x"], y, top_ + 5, 2.6, 8, "tool_accent", 24)


def t_fixture(m):
    for s in (-1, 1):
        m.box(0, s * (PH / 2 + 9), -4, W + 46, 18, 5.2, "fixture", 0.8)
        m.box(s * (W / 2 + 12), 0, -4, 22, PH, 5.2, "fixture", 0.8)


def t_tape(m):
    for s in (-1, 1):
        for x in (-W * 0.32, W * 0.32):
            m.box(x, s * (PH / 2 + 1), 1.25, 9, 15, 0.12, "kapton")


def t_cloth(m):
    for i in range(9):
        a = (i - 4) * 2.1
        m.box(a, 0, 0.6 + 0.5 * (i % 2), 2.3, 15, 1.3, "paper", 0.4)
    m.box(0, 0, 1.8, 14, 11, 4, "paper", 1.6)


def t_gun(m):
    """Clinch gun: two jaws that open under the board."""
    m.box(-0.9, 0, -6, 1.2, 2.4, 6, "steel", 0.15)
    m.box(0.9, 0, -6, 1.2, 2.4, 6, "steel", 0.15)
    m.cyl(0, 0, -24, 4.6, 18, "dark_steel", 28, 2.6)
    m.cyl(0, 0, -60, 5.4, 36, "handle", 28)
    m.box(0, 5.5, -38, 3, 5, 12, "tool_accent", 0.8)


def t_gauge(m):
    """0.3 mm feeler gauge, pushed in from the front."""
    m.box(0, -17, -0.15, 6, 34, 0.3, "steel")
    m.box(0, -42, -2.5, 11, 22, 5, "handle", 1.4)
    m.text("0,3", 0, -26, 0.17, 3.2, "black")


def t_cell(m):
    """BR1225, 12.5 mm across."""
    m.cyl(0, 0, 0, 6.05, 0.4, "tin", 48)
    m.cyl(0, 0, 0.4, 6.25, 2.1, "steel", 48)
    m.text("+", 0, 2.6, 2.52, 3.4, "dark_steel")
    m.text("BR1225", 0, -0.9, 2.52, 1.7, "dark_steel")


wanted = [("scan", t_scan), ("pallet", t_pallet), ("nozzle", t_nozzle), ("cutA", t_cutter), ("cutB", t_cutter), ("iron", t_iron)]
kinds = {s["kind"] for s in FLOW}
if first_solder.get("spacer"):
    wanted.append(("spacer", t_spacer))
if first_solder.get("hold"):
    wanted.append(("hold", t_hold))
if any(s.get("fixture") for s in FLOW):
    wanted += [("fixture", t_fixture), ("tape", t_tape)]
if any(s.get("wipe") for s in FLOW):
    wanted.append(("cloth", t_cloth))
if any(s.get("clinch") for s in FLOW):
    wanted.append(("gun", t_gun))
if any(s.get("gauge") for s in FLOW):
    wanted.append(("gauge", t_gauge))
if any(s.get("screw") for s in FLOW):
    wanted.append(("driver", t_driver))
if cased:
    wanted += cased.TOOLS.items()
T = {n: tool("T_" + n, f) for n, f in wanted}
m = Mesh()
m.box(0, 0, -22, 0.3, PH + 20, 44, "fx_scan_sheet")
sheet = m.obj("T_sheet")
extras = {}
if "post" in kinds:
    m = Mesh()
    t_cell(m)
    b = next(p for p in LAYOUT["parts"] if p["type"] == "batt")
    extras["cell"] = m.obj("Cell", (b["x"], b["y"], Z + 0.95), product, smooth=True)
scr = next((s["screw"] for s in FLOW if s.get("screw")), None)
if scr:
    q = THT[scr]
    m = Mesh()  # pan head with a toothed washer, axis along -y
    m.cyl(0, -0.9, 0, 3.0, 0.5, "steel", 12, axis="y")
    m.cyl(0, -2.9, 0, 1.9, 2.0, "steel", 28, 2.75, axis="y")
    m.box(0, -2.93, -0.3, 2.6, 0.1, 0.6, "black")
    m.box(0, -2.93, -1.3, 0.6, 0.1, 2.6, "black")
    m.cyl(0, -0.4, 0, 1.4, 7.9, "steel", 18, 1.2, axis="y")
    for i in range(9):
        m.cyl(0, i * 0.8, 0, 1.25, 0.35, "steel", 18, 1.45, axis="y")
    SCREW = (q["x"], q["y"] - q["d"] / 2 + 0.4, Z + q["z"] / 2)
    extras["screw"] = m.obj("Screw", SCREW, product, smooth=True)
wipe = next((s["wipe"] for s in FLOW if s.get("wipe")), None)
if wipe:
    m, r = Mesh(), random.Random(4)
    for i in range(5):
        m.box((i - 2) * 2.3, r.uniform(-0.3, 0.3), 0, 1.5, 0.5, 0.04, "ink")
        m.box((i - 2) * 2.3 + 0.5, r.uniform(0.6, 1.0), 0, 0.5, 1.6, 0.04, "ink")
    extras["ink"] = m.obj("Ink", (wipe[0], wipe[1], Z), product)


# ---------------------------------------------------------------- the steps
for o in [*T.values(), sheet, *joints.values(), *parts.values()]:
    key(o, 0, sc=HID)
for n, o in stickers.items():
    if not next(q for q in LAYOUT["labels"] if q["name"] == n).get("present"):
        key(o, 0, sc=HID)
for n in ("cell", "screw"):
    if n in extras:
        key(extras[n], 0, sc=HID)
if legs:
    key(legs["straight"], 0, sc=1)
    key(legs["bent"], 0, sc=HID)
key(product, 0, rot=(0, 0, 0))
cur = 0.0
cut = False


def under():
    return round(cur / math.pi) % 2 == 1


def turn_to(t, side, d=1.3):
    """Turns the board over when the wanted side is below; returns the seconds it took."""
    global cur
    if under() == (side == "bottom"):
        return 0
    flip(t, cur, cur + math.pi, d)
    cur += math.pi
    return d


def world(x, y):
    return x, (-y if under() else y)


def sweep(t, d):
    x = W / 2 + 26
    for o in (T["scan"], sheet):
        key(o, t, loc=(-x, 0, 0))
        show(o, t)
        key(o, t + 0.5, loc=(-x, 0, 0))
        key(o, t + 0.5 + d, loc=(x, 0, 0))
        hide(o, t + 0.5 + d)


def drop(o, t, at_, up, high=26, d=1.1):
    """Lets a part come down onto its place, on whichever side points up."""
    s = 1 if up else -1
    key(o, t, loc=(at_[0], at_[1], at_[2] + s * high))
    show(o, t)
    key(o, t + d, loc=at_)


def stick(t, items):
    for i, q in enumerate(items):
        o = stickers[q["name"]]
        a = t + i * 1.5
        drop(o, a, (q["x"], q["y"], Z if q["side"] == "top" else -Z), q["side"] == "top")


def labels_of(sid, side):
    return [q for q in LAYOUT.get("labels", []) if q["step"] == sid and q["side"] == side and not q.get("present")]


def f_label(s):
    top_, bot = labels_of(s["id"], "top"), labels_of(s["id"], "bottom")
    pre = 2.4 if wipe else 0.4
    n = 1.5 * len(top_)
    a, b = pre + n + 0.6, pre + n + 2.2
    fx, fy = top_[0]["x"], top_[0]["y"]
    gx, gy = bot[0]["x"], -bot[0]["y"]
    t = step(s["id"], b + 1.5 * len(bot) + 1.8, [(0, -16, 40, FAR, 0, 0, 0), (1.4, 12, 46, 95, fx, fy, 2), (a, 8, 44, 90, fx, fy, 2), (b + 0.3, -10, 48, 110, gx * 0.6, gy * 0.8, 2), (b + 1.5 * len(bot) + 1.7, 12, 44, FAR * 0.8, 0, 0, 0)])
    if wipe:
        c = T["cloth"]
        key(c, t + 0.4, loc=(wipe[0] - 26, wipe[1], 20))
        show(c, t + 0.4)
        for i, dx in enumerate((-7, 7, -6, 8)):
            key(c, t + 1.0 + i * 0.35, loc=(wipe[0] + dx, wipe[1], Z))
        key(extras["ink"], t + 1.0, sc=(1, 1, 1))
        key(extras["ink"], t + 1.9, sc=(HID, 1, 1))
        key(c, t + 2.7, loc=(wipe[0] + 30, wipe[1], 24))
        hide(c, t + 2.4)
    stick(t + pre, top_)
    turn_to(t + a, "bottom")
    stick(t + b, bot)


def f_aa(s):
    side = s.get("side", "bottom")
    fix = s.get("fixture")
    f = s.get("focus")
    p = next((p for p in LAYOUT["parts"] if p["ref"] == f), None)
    long = 6.5 + (2.6 if fix else 0) + (2.4 if p else 0)
    cams = [(0, 14, 44, FAR, 0, 0, 0), (2.0, -18, 38, FAR * 0.95, 0, 0, 0)]
    if p:
        y = -p["y"] if side == "bottom" else p["y"]
        cams += [(long - 3.4, 10, 56, 58, p["x"], y, 2), (long - 0.1, -8, 62, 48, p["x"], y, 2)]
    else:
        cams.append((long - 0.1, 20, 34, FAR * 0.85, 0, 0, 0))
    t = step(s["id"], long, cams)
    turn_to(t + 0.2, side)
    if fix:
        key(T["fixture"], t + 1.0, loc=(0, 0, -34))
        show(T["fixture"], t + 1.0)
        key(T["fixture"], t + 2.2, loc=(0, 0, 0))
        key(T["tape"], t + 2.4, loc=(0, 0, 22))
        show(T["tape"], t + 2.4)
        key(T["tape"], t + 3.3, loc=(0, 0, 0))
    sweep(t + (3.5 if fix else 1.7), 2.2)
    if fix:
        for n, dz in (("fixture", -34), ("tape", 26)):
            key(T[n], t + long - 0.6, loc=(0, 0, 0))
            key(T[n], t + long + 0.6, loc=(0, 0, dz))
            hide(T[n], t + long + 0.4)


def f_depanel(s):
    global cut
    t = step(s["id"], 8, [(0, 10, 26, FAR, 0, 0, 0), (1.8, -48, 24, FAR * 0.85, -W / 5, 0, 0), (5.8, 42, 26, FAR * 0.9, W / 5, 0, 0), (7.9, 0, 44, FAR * 0.95, 0, 0, 0)])
    turn_to(t + 0.1, "top", 1.0)
    x = W / 2 + 28
    for o, sg in ((T["cutA"], 1), (T["cutB"], -1)):
        y, z = sg * (H / 2 + 0.1), 16
        key(o, t + 0.9, loc=(-x, y, z), rot=(0, 0, 0), mode="LINEAR")
        show(o, t + 0.9)
        key(o, t + 1.6, loc=(-x, y, z), mode="LINEAR")
        key(o, t + 5.3, loc=(x, y, z), rot=(0, 60, 0), mode="LINEAR")
        hide(o, t + 5.3)
    for o, sg in zip(rails, (1, -1)):
        key(o, t + 5.2, loc=(0, 0, 0), rot=(0, 0, 0), sc=1)
        key(o, t + 6.6, loc=(0, sg * 26, -14), rot=(sg * -0.7, 0, 0), sc=1)
        key(o, t + 7.4, loc=(0, sg * 40, -40), rot=(sg * -1.4, 0, 0), sc=HID)
    cut = True


def pallet_in(t):
    key(T["pallet"], t, loc=(0, 0, -40))
    show(T["pallet"], t)
    key(T["pallet"], t + 1.2, loc=(0, 0, 0))


def f_place(s):
    refs = s["refs"]
    each = 1.5
    cl, fr = s.get("clinch"), s.get("frame")
    n = len(refs) * each + 0.6
    long = n + 1.4 + (3.6 if cl else 0) + (1.8 if fr else 0)
    cams = [(0, -8, 32, FAR * 0.9, 0, 0, 6)]
    for i, r in enumerate(refs):
        q = THT[r]
        az = 34 * q.get("face", (0, -1))[0] + (10 if i % 2 else -10)
        cams.append((0.5 + i * each + 0.8, az, 32, max(80, max(q["w"], q["d"]) * 2.1), q["x"] * 0.8, q["y"] * 0.85, 6))
    if cl:
        q = THT[cl]
        cams += [(n + 0.8, -22, -26, 70, q["x"], q["y"], -2), (n + 3.4, 18, -30, 62, q["x"], q["y"], -2)]
    cams.append((long - 0.1, 12, 34, FAR * 0.85, 0, 0, 2))
    t = step(s["id"], long, cams)
    turn_to(t + 0.05, "top", 0.9)
    for i, r in enumerate(refs):
        o, (x, y, z), fx = parts[r], home[r], THT[r].get("face", (0, -1))
        a = t + 0.5 + i * each
        key(o, a - 0.3, loc=(x + fx[0] * 34, y + fx[1] * 34, 46), sc=HID)
        key(o, a, sc=1)
        key(o, a + 0.75, loc=(x, y, 15))
        key(o, a + 1.25, loc=(x, y, z))
    if cl:
        q, g = THT[cl], T["gun"]
        a = t + n + 0.4
        px = sorted(q["pins"], key=lambda p: -p[2])[:2]  # the two retaining lugs
        key(g, a, loc=(q["x"], q["y"], -40))
        show(g, a)
        for i, p in enumerate(px):
            b = a + 0.7 + i * 1.1
            at_ = (q["x"] + p[0], q["y"] + p[1])
            key(g, b, loc=(*at_, -12))
            key(g, b + 0.35, loc=(*at_, -Z - 1.6))
            key(g, b + 0.6, loc=(*at_, -Z - 1.6))
            key(g, b + 0.85, loc=(*at_, -12))
        key(legs["straight"], a + 2.2, sc=1, mode="CONSTANT")
        key(legs["straight"], a + 2.25, sc=HID)
        key(legs["bent"], a + 2.2, sc=HID, mode="CONSTANT")
        key(legs["bent"], a + 2.25, sc=1)
        key(g, a + 3.3, loc=(q["x"], q["y"], -48))
        hide(g, a + 3.0)
    if fr:
        pallet_in(t + long - 1.9)


def f_solder(s):
    refs = [r for r in THT]
    each = max(1.0, min(2.2, 11 / len(refs)))
    t0, n = 3.6, len(refs) * each
    qs = sorted((THT[r] for r in refs), key=lambda q: q["x"])
    a_, b_ = qs[0], qs[-1]
    t = step(s["id"], t0 + n + 2.2, [(0, 14, 28, FAR, 0, 0, 0), (2.2, -14, -30, FAR * 0.95, 0, 0, -6), (t0 + 0.4, -26, -36, 125, a_["x"] * 0.7, a_["y"], -6), (t0 + n - 0.2, 26, -34, 125, b_["x"] * 0.7, b_["y"], -6), (t0 + n + 2.1, 10, 26, FAR, 0, 0, 0)])
    turn_to(t + 0.05, "top", 0.9)
    if not any(x.get("frame") for x in FLOW):
        pallet_in(t + 0.2)
    end = t + t0 + n
    if "spacer" in T:
        key(T["spacer"], t + 0.8, loc=(0, 0, 40))
        show(T["spacer"], t + 0.8)
        key(T["spacer"], t + 1.8, loc=(0, 0, 0))
        key(T["spacer"], end + 0.2, loc=(0, 0, 0))
        key(T["spacer"], end + 1.3, loc=(0, 0, 44))
        hide(T["spacer"], end + 1.1)
    if "hold" in T:
        key(T["hold"], t + 1.4, loc=(0, 0, 44))
        show(T["hold"], t + 1.4)
        key(T["hold"], t + 2.6, loc=(0, 0, Z))
        key(T["hold"], end + 0.2, loc=(0, 0, Z))
        key(T["hold"], end + 1.3, loc=(0, 0, 50))
        hide(T["hold"], end + 1.1)
    key(T["pallet"], end + 0.6, loc=(0, 0, 0))
    key(T["pallet"], end + 1.7, loc=(0, 0, -42))
    hide(T["pallet"], end + 1.5)
    nz = T["nozzle"]
    key(nz, t + 2.4, loc=(a_["x"], a_["y"], -48))
    show(nz, t + 2.4)
    for i, q in enumerate(qs):
        a = t + t0 + i * each
        xs, ys = [p[0] for p in q["pins"]], [p[1] for p in q["pins"]]
        cx_, cy_ = q["x"] + (min(xs) + max(xs)) / 2, q["y"] + (min(ys) + max(ys)) / 2
        wide = max(xs) - min(xs) > max(ys) - min(ys)
        p0 = (q["x"] + min(xs), cy_) if wide else (cx_, q["y"] + min(ys))
        p1 = (q["x"] + max(xs), cy_) if wide else (cx_, q["y"] + max(ys))
        key(nz, a, loc=(*p0, -Z - 1.7))
        key(nz, a + each * 0.62, loc=(*p1, -Z - 1.7))
        o = joints[q["ref"]]
        key(o, a + each * 0.1 - 0.01, sc=HID, mode="CONSTANT")
        key(o, a + each * 0.1, sc=(1, 1, HID))
        key(o, a + each * 0.55, sc=1)
        events["heat"].append([o.name, round(a + each * 0.55, 3)])
    key(nz, end + 0.6, loc=(b_["x"], b_["y"], -52))
    hide(nz, end + 0.4)


def f_post(s):
    b = next(p for p in LAYOUT["parts"] if p["type"] == "batt")
    bot = labels_of(s["id"], "bottom")
    t = step(s["id"], 8.6, [(0, 8, 36, FAR * 0.95, 0, 0, 0), (1.8, -14, 34, 84, b["x"], b["y"], 4), (3.7, 6, 40, 74, b["x"], b["y"], 3), (5.6, -8, 46, 100, bot[0]["x"], -bot[0]["y"], 0), (8.5, 10, 42, 90, bot[0]["x"], -bot[0]["y"], 0)])
    turn_to(t + 0.05, "top", 0.9)
    drop(extras["cell"], t + 1.3, (b["x"], b["y"], Z + 0.95), True, 34, 1.5)
    turn_to(t + 3.9, "bottom")
    stick(t + 5.7, bot)


def f_touch(s):
    refs, g = s["refs"], s.get("gauge")
    t1 = 4.4 if g else 0.4
    n = len(refs) * 1.5
    cams = [(0, 0, 40, FAR * 0.95, 0, 0, 0)]
    if g:
        q = THT[g]
        cams += [(1.4, -20, 14, 62, q["x"], q["y"], 4), (3.9, 14, 12, 54, q["x"], q["y"], 4)]
    a_, b_ = THT[refs[0]], THT[refs[-1]]
    cams += [(t1 + 1.8, -18, 40, 105, a_["x"] * 0.7, -a_["y"], 0), (t1 + 1.6 + n, 18, 38, 105, b_["x"] * 0.7, -b_["y"], 0), (t1 + n + 2.7, 6, 38, FAR * 0.9, 0, 0, 0)]
    t = step(s["id"], t1 + n + 2.8, cams)
    if g:
        turn_to(t + 0.05, "top", 0.9)
        o = T["gauge"]
        y = q["y"] - q["d"] / 2 - 0.2
        key(o, t + 1.0, loc=(q["x"], y - 30, Z + 6))
        show(o, t + 1.0)
        key(o, t + 1.8, loc=(q["x"], y - 5, Z + 0.17))
        for i, dy in enumerate((-0.2, -3, -0.2)):
            key(o, t + 2.4 + i * 0.4, loc=(q["x"], y + dy, Z + 0.17))
        key(o, t + 4.3, loc=(q["x"], y - 34, Z + 8))
        hide(o, t + 4.0)
    turn_to(t + t1, "bottom")
    ir, tilt = T["iron"], (0.45, 0.5, 0)
    key(ir, t + t1 + 1.0, loc=(a_["x"], -a_["y"], 55), rot=tilt)
    show(ir, t + t1 + 1.0)
    for i, r in enumerate(refs):
        q = THT[r]
        p = q["pins"][len(q["pins"]) // 3]
        x, y = q["x"] + p[0], -(q["y"] + p[1])
        a = t + t1 + 1.8 + i * 1.5
        for dt, z in ((0, 13), (0.35, Z + 1.5), (0.95, Z + 1.5), (1.2, 13)):
            key(ir, a + dt, loc=(x, y, z))
        events["heat"].append([f"Solder_{r}", round(a + 0.8, 3)])
    hide(ir, t + t1 + n + 1.9)


def f_inspect(s):
    side = "bottom" if labels_of(s["id"], "bottom") else None
    lead = 0
    long = 9.4
    if side:
        lead = 3.6
        q = labels_of(s["id"], "bottom")[0]
    foc = s.get("refs", [])
    look = 3.2 if foc else 0
    long += lead + look
    cams = [(0, 12, 34, FAR * 0.9, 0, 0, 0)]
    if side:
        cams += [(1.6, -8, 46, 90, q["x"], -q["y"], 0), (3.4, 8, 44, 100, q["x"], -q["y"], 0)]
    cams += [(lead + 1.8, -22, 36, FAR * 0.95, 0, 0, 0), (lead + 5.6, 18, 34, FAR * 0.95, 0, 0, 0)]
    if foc:
        fx, fy = (sum(THT[r][k] for r in foc) / len(foc) for k in ("x", "y"))
        cams += [(lead + 9.4, -10, 42, 125, fx, fy, 4), (long - 0.8, 10, 38, 115, fx, fy, 4)]
    cams.append((long - 0.1, -14, 34, FAR * 0.88, 0, 0, 0))
    t = step(s["id"], long, cams)
    if side:
        turn_to(t + 0.05, "bottom", 0.9)
        stick(t + 1.2, labels_of(s["id"], "bottom"))
    first = "bottom" if under() else "top"
    if foc or s.get("end"):  # the closing look is at the top side
        turn_to(t + lead + 0.05, "bottom", 0.9)
        first = "bottom"
    sweep(t + lead + 0.9, 2.2)
    turn_to(t + lead + 4.2, "top" if first == "bottom" else "bottom")
    sweep(t + lead + 5.6, 2.2)
    if s.get("end"):
        events["power"] = round(t + long - 1.4, 3)


def f_fa(s):
    bot = labels_of(s["id"], "bottom")
    n = 1.5 * len(bot)
    x, y, z = SCREW
    t = step(s["id"], n + 9.2, [(0, 6, 42, FAR * 0.95, 0, 0, 0), (1.6, -8, 48, 95, bot[0]["x"], -bot[0]["y"], 0), (n + 1.8, 8, 46, 95, bot[0]["x"], -bot[0]["y"], 0), (n + 4.0, -26, 18, 78, x, y - 6, 5), (n + 7.6, -12, 14, 66, x, y - 3, 5), (n + 9.1, 8, 34, FAR * 0.85, 0, 0, 0)])
    turn_to(t + 0.05, "bottom", 0.9)
    stick(t + 1.3, bot)
    a = t + n + 2.2
    turn_to(a, "top")
    o, d = extras["screw"], T["driver"]
    key(o, a + 1.2, loc=(x, y - 40, z), sc=HID)
    key(o, a + 1.5, sc=1)
    key(o, a + 2.4, loc=(x, y - 7.4, z), rot=(0, 0, 0), mode="LINEAR")
    key(o, a + 4.6, loc=(x, y, z), rot=(0, 30, 0), mode="LINEAR")
    lie = math.pi / 2  # the driver's tip points along +y
    key(d, a + 1.3, loc=(x, y - 90, z), rot=(lie, 0, 0), mode="LINEAR")
    show(d, a + 1.3)
    key(d, a + 2.4, loc=(x, y - 7.4 - 2.8, z), rot=(lie, 0, 0), mode="LINEAR")
    key(d, a + 4.6, loc=(x, y - 2.8, z), rot=(lie, 30, 0), mode="LINEAR")
    key(d, a + 5.6, loc=(x, y - 95, z), mode="LINEAR")
    hide(d, a + 5.4)


SCENES = {"label": f_label, "aa": f_aa, "depanel": f_depanel, "place": f_place, "solder": f_solder, "post": f_post, "touch": f_touch, "inspect": f_inspect, "fa": f_fa}
if cased:
    SCENES.update(cased.scenes(SimpleNamespace(T=T, parts=parts, joints=joints, THT=THT, FAR=FAR, turn_to=turn_to, drop=drop, sweep=sweep)))
for s in FLOW:
    SCENES[s["kind"]](s)
assert not under(), "the timeline must end with the top side up"
finish({r: [q["x"], q["y"], q["z"]] for r, q in THT.items()})
