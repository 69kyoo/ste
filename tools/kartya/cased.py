"""Parts and scenes of a card that is wave soldered and closed into a plastic enclosure.

build_tht.py loads this file when the layout has a "case". Heights are measured from the
middle of the board; the enclosure's outline and hole spacing come from the work instruction,
its heights are read off the isometric drawings.
"""
from types import SimpleNamespace

from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from kit import *
from kit import math, random  # noqa: F401

Z = TH / 2
CASE = LAYOUT["case"]
mat("case", (0.055, 0.06, 0.068), 0, 0.55)
mat("case_in", (0.028, 0.031, 0.036), 0, 0.7)
mat("terminal", (0.02, 0.2, 0.075), 0, 0.42)
mat("rubber", (0.02, 0.02, 0.022), 0, 0.8)


# ---------------------------------------------------------------- through-hole parts, front towards -y
def tblock(m, q):
    """3.5 mm terminal block: screws on top, wire entries at the front."""
    w, d, z, n = q["w"], q["d"], q["z"], q["n"]
    f = -d / 2
    m.box(0, f + 0.6 + (d - 0.6) / 2, 0.2, w - 0.08, d - 0.6, z - 0.2, "terminal", 0.2)
    m.box(0, f + 0.35, 0.2, w - 0.08, 0.7, 1.5, "terminal")
    m.box(0, f + 0.35, 5.4, w - 0.08, 0.7, z - 5.9, "terminal")
    for i in range(n + 1):
        m.box((i - n / 2) * 3.5 + (0.3 if i == 0 else -0.3 if i == n else 0), f + 0.35, 1.7, 0.5, 0.7, 3.7, "terminal")
    for i in range(n):
        x = (i - (n - 1) / 2) * 3.5
        m.box(x, f + 0.62, 1.8, 2.7, 0.06, 3.5, "tin")
        m.box(x, f + 0.58, 2.2, 2.1, 0.06, 2.5, "black")
        m.cyl(x, 0.3, z, 1.42, 0.03, "black", 24)
        m.cyl(x, 0.3, z + 0.03, 1.15, 0.03, "steel", 24)
        m.box(x, 0.3, z + 0.06, 0.35, 2.1, 0.02, "black")


def usbb(m, q):
    w, d, z, t = q["w"], q["d"], q["z"], 0.4
    f = -d / 2
    for s in (-1, 1):
        m.box(s * (w / 2 - t / 2), 0, 0.2, t, d, z - 0.2, "steel")
        m.box(s * (w / 2 + 0.06), f + 5, z * 0.35, 0.1, 5, 3, "dark_steel")
    m.box(0, 0, z - t, w, d, t, "steel", 0.1)
    m.box(0, 0, 0.2, w, d, t, "steel")
    m.box(0, d / 2 - t / 2, 0.2, w, t, z - 0.2, "steel")
    m.box(0, 1.2, 0.6, w - 0.8, d - 3, z - 1, "black")
    # the insulator round the square mouth, with its two cut corners
    mouth = [(-4.25, 1.6), (4.25, 1.6), (4.25, 7.4), (2.9, 9.1), (-2.9, 9.1), (-4.25, 7.4)]
    a, b = w / 2 - t, z - t
    edge = [(-a, 0.6), (a, 0.6), (a, 7.4), (a, b), (-a, b), (-a, 7.4)]
    one = Mesh()
    one.tube(edge, mouth, 0, 2.6, "ceramic")
    m._add([(x, f + 0.2 + y, zz) for x, zz, y in one.v], [g[::-1] for g in one.f], "print")
    m.box(0, f + 4.2, 3.6, 5.5, 8, 3.1, "print", 0.15)
    for x in (-1.25, 1.25):
        for zz in (3.52, 6.7):
            m.box(x, f + 3.4, zz, 1.1, 5.6, 0.1, "gold")


def led2(m, q):
    """Two green lamps, one above the other, in a right-angle holder."""
    w, d, z = q["w"], q["d"], q["z"]
    f = -d / 2
    m.box(0, 0, 0, w, d, z, "black", 0.25)
    for zz in (z * 0.27, z * 0.73):
        m.cyl(0, f - 0.3, zz, 1.9, 0.4, "black", 28, axis="y")
        m.cyl(0, f - q["tip"] + 1.45, zz, 1.5, q["tip"] - 1.4, "led_g", 28, axis="y")
        r = [(1.5 * math.cos(k * math.pi / 12), 1.5 * math.sin(k * math.pi / 12)) for k in range(7)]
        for (r1, y1), (r2, y2) in zip(r, r[1:]):
            m.cyl(0, f - q["tip"] + 1.45 - y2, zz, max(r2, 0.02), y2 - y1, "led_g", 28, r1, axis="y")


def hdr3(m, q):
    m.box(0, 0, 0.1, 2.5, q["d"], 2.44, "black", 0.2)
    for x, y, *_ in q["pins"]:
        m.box(x, y, -2.9, 0.62, 0.62, 2.54 + 5.84 + 2.9, "gold")


def jumper(q):
    """Mini shunt on the pins 2 and 3, the PULL DN position."""
    a, b = sorted(q["pins"], key=lambda p: p[3])[:2]  # pin 1 has the square pad
    x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    m = Mesh()
    for s in (-1, 1):
        m.box(0, s * 1.27, 0, 2.3, 2.3, 5.95, "handle", 0.2)
        m.box(0, s * 1.27, 5.9, 0.9, 0.9, 0.08, "black")
        m.box(0, s * 1.27, 5.0, 0.62, 0.62, 0.99, "gold")
    m.box(0, 0, 0.3, 2.3, 1.2, 4.6, "handle")
    return m, (x, y, 2.6)


KINDS = {"tblock": tblock, "usbb": usbb, "led2": led2, "hdr3": hdr3}


# ---------------------------------------------------------------- the enclosure
SPLIT, FLOOR = -4.0, -13.6
HX, HY = CASE["l"] / 2 + 0.5, CASE["w"] / 2 + 0.9  # the widest line, where the halves meet
OPEN, IN = 51.0, 35.0  # the recess of the terminals: half length, and the wall behind them


def roof(y, off=0.0):
    return 13 + 9 * (1 - (y / HY) ** 2) - off


def arch(off=0.0, lo=-HY, hi=HY):
    """Outline of the cross-section between two y values, bottom left to bottom right."""
    a, n = [], 28
    for i in range(n + 1):
        y = lo + (hi - lo) * i / n
        a.append((y, roof(y, off)))
    return a


def hood(off=0.0):
    """Cross-section of an end cap: leaning sides, rounded shoulders, arched roof."""
    w = HY - off
    top = [(y, z) for y, z in arch(off, -HY + 1.4 + 2.2 + off, HY - 1.4 - 2.2 - off)]
    y1, z1 = top[0]
    turn = [(-w + 1.35 + 2.25 * (1 - math.cos(a)), z1 - 2.6 + 2.6 * math.sin(a)) for a in (i * math.pi / 16 for i in range(8))]
    left = [(-w, SPLIT), *turn]
    return left + top + [(-y, z) for y, z in left[::-1]]


def loft(m, rings, material, caps=True):
    """Skin over closed outlines [(x, [(y, z)...]), ...] with the same point count."""
    n = len(rings[0][1])
    vs = [(x, y, z) for x, ring in rings for y, z in ring]
    fs = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(rings) - 1) for i in range(n)]
    if caps:
        fs += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(rings[0][1], rings[0][1][1:] + rings[0][1][:1]))
    if area * (rings[-1][0] - rings[0][0]) < 0:
        fs = [f[::-1] for f in fs]
    m._add(vs, fs, material)


def drape(m, pts, dz, material, thick=0.0):
    """Lays a flat outline on the curved roof."""
    ys, xs = [p[1] for p in pts], [p[0] for p in pts]
    n = len(pts)

    def inside(x, y):
        c = False
        for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
        return c
    grid = [(x, y) for x in np.arange(min(xs), max(xs), 3.0) for y in np.arange(min(ys), max(ys), 1.5) if inside(x, y)]
    v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in pts + grid], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-4)
    tri = [tuple(t) for t in f]
    m._add([(p.x, p.y, roof(p.y) + dz) for p in v], tri, material)
    if thick:
        m._add([(x, y, roof(y) + dz - k * thick) for x, y in pts for k in (0, 1)],
               [(2 * i, 2 * i + 1, (2 * i + 3) % (2 * n), (2 * i + 2) % (2 * n)) for i in range(n)], material)


def oval(k=1.0, x=12.0, y=17.5, a=21.5, b=8.5):
    return [(x + k * a * math.cos(t), y + k * b * math.sin(t)) for t in (i * math.pi / 24 for i in range(48))]


def waves():
    """The raised field with three lobes, straight on its far side."""
    pts, y0 = [(41.0, -2.0)], -2.0
    corners = [(41.0, 0.0), (9.0, 10.0), (-23.0, 17.5), (-OPEN, 15.0)]
    for (xa, da), (xb, db) in zip(corners, corners[1:]):
        for i in range(1, 13):
            t = i / 12
            pts.append((xa + (xb - xa) * t, y0 - (da + (db - da) * t) - 7.0 * math.sin(math.pi * t) ** 0.8 * (1 if xb > -OPEN else 0.55)))
    return pts + [(-OPEN, y0)]


def cut(o, m):
    """Removes the volume of a mesh from an object."""
    c = m.obj("cutter")
    mod = o.modifiers.new("cut", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", c
    bpy.context.view_layer.update()
    o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    bpy.data.objects.remove(c)


def shell_top():
    m, t = Mesh(), 2.0
    # both end caps: the hood itself, then the rounded end
    band = hood() + hood(t)[::-1]
    for s in (-1, 1):
        loft(m, [(s * OPEN, band), (s * (HX - 2), band)], "case")
        # the cheeks that close the caps towards the terminals
        for k in (-1, 1):
            side = [p for p in hood() if p[0] * k >= IN - 1.5]
            side = side + [(k * (IN - 1.5), SPLIT)] if k < 0 else [(k * (IN - 1.5), SPLIT)] + side
            loft(m, [(s * OPEN, side), (s * (OPEN + 1.6), side)], "case")
    loft(m, [(HX - 2, hood()), (HX - 1.1, hood(0.12)), (HX - 0.4, hood(0.6)), (HX, hood(1.5))], "case")
    # the middle: arched roof with a wall behind each row of terminals
    mid = arch(0, -IN, IN) + arch(1.8, -IN, IN)[::-1]
    loft(m, [(-OPEN, mid), (OPEN, mid)], "case")
    for k in (-1, 1):
        m.box(0, k * (IN - 0.9), Z + 0.6, 2 * OPEN, 1.8, roof(IN) - Z - 1.2, "case")
    for x, y in CASE["posts"]:
        m.cyl(x, y, Z, 3.4, roof(y) - Z - 1.5, "case_in", 24)
    drape(m, waves(), 0.55, "case", 0.7)
    drape(m, oval(1.07), 0.04, "case_in")
    o = m.obj("Case_Top", parent=product, smooth=True)
    # the USB end is a piece of its own, because it is cut through
    m = Mesh()
    loft(m, [(-HX + 2, hood()), (-HX + 1.1, hood(0.12)), (-HX + 0.4, hood(0.6)), (-HX, hood(1.5))], "case")
    end = m.obj("Case_End", parent=o, smooth=True)
    u, led = (next(q for q in LAYOUT["tht"] if q["kind"] == k) for k in ("usbb", "led2"))
    c = Mesh()
    c.box(-HX, u["y"], Z - 0.3, 8, u["d"] + 1.0, u["z"] + 0.9, "case_in")
    cut(end, c)
    for zz in (0.27, 0.73):
        c = Mesh()
        c.cyl(-HX - 4, led["y"], Z + led["z"] * zz, 1.85, 8, "case_in", 32, axis="x")
        cut(end, c)
    return o


def plate(hx, hy, r=3.0):
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for i in range(7):
            a = (a0 + i / 6) * math.pi / 2
            pts.append((sx * (hx - r) + r * math.cos(a), sy * (hy - r) + r * math.sin(a)))
    return pts


def shell_bottom():
    m = Mesh()
    lo, hi, inn = plate(CASE["l"] / 2, CASE["w"] / 2), plate(HX, HY), plate(HX - 2, HY - 2, 2)
    low_in = plate(CASE["l"] / 2 - 2, CASE["w"] / 2 - 2, 2)
    n = len(lo)
    rings = [[(*p, z) for p in ring] for ring, z in ((lo, FLOOR), (hi, SPLIT - 0.12), (inn, SPLIT - 0.12), (low_in, FLOOR + 2))]
    vs = [p for ring in rings for p in ring]
    fs = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(3) for i in range(n)]
    m._add(vs, fs + [tuple(range(n))[::-1], tuple(range(3 * n, 4 * n))], "case")
    for x, y in CASE["posts"]:
        m.cyl(x, y, FLOOR + 2, 4.6, 5, "case", 28, 4.0)
        m.cyl(x, y, FLOOR + 7, 3.2, -Z - FLOOR - 7, "case", 28)
    for x, y in CASE["feet"]:  # shallow corner fields for the feet, with the screw holes in them
        e = 7.3
        m._add([(x - e, y - e, FLOOR - 0.02), (x + e, y - e, FLOOR - 0.02), (x + e, y + e, FLOOR - 0.02), (x - e, y + e, FLOOR - 0.02)], [(3, 2, 1, 0)], "case_in")
    for x, y in CASE["posts"]:
        m.cyl(x, y, FLOOR - 0.05, 3.0, 0.03, "case", 28)
        m.cyl(x, y, FLOOR - 0.07, 1.6, 0.03, "black", 20)
    return m.obj("Case_Bottom", parent=product, smooth=True)


def screw():
    """#4 x 3/4 in pan head, tip towards +z."""
    m = Mesh()
    m.cyl(0, 0, -1.9, 2.0, 1.9, "steel", 28, 2.75)
    m.box(0, 0, -1.93, 2.6, 0.6, 0.1, "black")
    m.box(0, 0, -1.93, 0.6, 2.6, 0.1, "black")
    m.cyl(0, 0, 0, 1.1, 17.5, "steel", 16, 1.0)
    m.cyl(0, 0, 17.5, 1.0, 1.5, "steel", 16, 0.1)
    for i in range(13):
        m.cyl(0, 0, 1.2 + i * 1.25, 1.0, 0.4, "steel", 16, 1.42)
    return m


def foot():
    m, a, b = Mesh(), CASE["foot"] / 2, CASE["foot"] / 2 - 1.8
    vs = [(s * a, t * a, 0) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(s * a, t * a, -2.0) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(s * b, t * b, -5.0) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m._add(vs, [(0, 1, 2, 3)] + [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)] + [(i + 4, i + 8, (i + 1) % 4 + 8, (i + 1) % 4 + 4) for i in range(4)] + [(11, 10, 9, 8)], "rubber")
    return m


def id_label():
    _, _, w, h = CASE["id"]
    m, r = Mesh(), random.Random(5)
    m.box(0, 0, 0.02, w, h, 0.1, "paper")
    m.text("USB-DIO32HS", 0, h * 0.3, 0.13, 3.0, "ink")
    m.text("157995B-01L", 0, h * 0.08, 0.13, 2.1, "ink")
    m.text("UKCA", w * 0.32, -h * 0.28, 0.13, 2.6, "ink")
    x = -w * 0.43
    while x < w * 0.12:
        b = r.choice((0.2, 0.2, 0.4, 0.6))
        m.box(x + b / 2, -h * 0.28, 0.12, b, h * 0.26, 0.01, "ink")
        x += b + r.choice((0.2, 0.4))
    return m


def strip(text):
    """Terminal label, built lying; its front looks towards +z."""
    m, w, h = Mesh(), 2 * OPEN - 3, 7.4
    m.box(0, 0, 0, w, h, 0.12, "paper")
    m.text(text, -w / 2 + 8, 0, 0.13, 3.4, "ink")
    return m


def overlay(parent):
    m, y0 = Mesh(), 17.5
    drape(m, oval(), 0.22, "paper", 0.2)
    k = len(m.v)
    m.text("USB-DIO32HS", 12, y0, 0, 4.6, "ink")
    m.v[k:] = [(x, y, roof(y) + 0.26) for x, y, _ in m.v[k:]]  # the print follows the slope of the roof
    return m.obj("Overlay", parent=parent)


def enclosure():
    top, bottom = shell_top(), shell_bottom()
    zc = 12.7
    strips = {text: strip(text).obj(f"Strip_{text}", (0, k * (IN + 0.05), zc), top, (math.pi / 2, 0, 0 if k < 0 else math.pi))
              for text, k in (("P1D0", -1), ("P0D0", 1))}
    return SimpleNamespace(
        top=top, bottom=bottom, zc=zc, strips=strips, oval=overlay(top),
        ident=id_label().obj("Label_ID", (CASE["id"][0], CASE["id"][1], FLOOR - 0.02), bottom, (math.pi, 0, 0)),
        screws=[screw().obj(f"P_CSAVAR{i + 1}", (x, y, FLOOR - 0.08), product, smooth=True) for i, (x, y) in enumerate(CASE["posts"])],
        feet=[foot().obj(f"P_TALP{i + 1}", (x, y, FLOOR - 0.03), product) for i, (x, y) in enumerate(CASE["feet"])])


BOX = enclosure()


# ---------------------------------------------------------------- tools
def t_clamp_rows(m):
    """Pressing bars over the two rows of terminals."""
    for s in (-1, 1):
        m.box(0, s * 39.6, 8.6, 104, 5.5, 3, "tool", 0.4)
        m.box(0, s * 39.6, 11.6, 110, 9, 5, "fixture", 0.8)
        for x in (-40, 40):
            m.cyl(x, s * 39.6, 16.6, 2.6, 6, "tool_accent", 24)


def t_clamp_pins(m):
    """Plate with one foot on each of the four pin headers."""
    qs = [q for q in LAYOUT["tht"] if q["kind"] == "hdr3"]
    for q in qs:
        m.box(q["x"], q["y"], 8.5, 5, 9, 9, "tool", 0.5)
    for y in {round(q["y"]) for q in qs}:
        m.box(8.5, y, 17.5, 66, 11, 4, "fixture", 0.8)
    for x in (-9, 26):
        m.box(x, 0, 17.6, 9, 48, 3.8, "fixture", 0.8)
    m.cyl(8.5, 24, 21.5, 3, 7, "tool_accent", 24)
    m.cyl(8.5, -24, 21.5, 3, 7, "tool_accent", 24)


def t_bath(m):
    """Solder pot with a standing wave across the travel."""
    top = -Z - 1.15
    m.box(0, 0, -44, 74, 128, 24, "dark_steel", 1.2)
    m.box(0, 0, -20.2, 68, 122, 0.6, "solder")
    for s in (-1, 1):
        m.box(s * 13, 0, -22, 2.5, 108, 10, "steel", 0.4)
        m.box(0, s * 54, -22, 28, 2.5, 13, "steel", 0.4)
    prof = [(-13, -13)] + [(-13 + 26 * i / 20, -12 + (top + 12) * math.sin(math.pi * i / 20) ** 0.55) for i in range(1, 20)] + [(13, -13)]
    n = len(prof)
    vs = [(x, y, z) for y in (-52, 52) for x, z in prof]
    m._add(vs, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], "solder")


def t_arrow(m):
    """Direction of travel: the USB end goes first."""
    m.prism([(-34, 0), (-20, 9), (-20, 3.2), (30, 3.2), (30, -3.2), (-20, -3.2), (-20, -9)][::-1], 0, 0.5, "fx_scan")


TOOLS = {"clampJ": t_clamp_rows, "clampW": t_clamp_pins, "bath": t_bath, "arrow": t_arrow, "driver": t_driver}


# ---------------------------------------------------------------- scenes
def scenes(c):
    """c carries what build_tht.py has set up: parts, joints, tools and its helpers."""
    T, parts, joints, THT, FAR = c.T, c.parts, c.joints, c.THT, c.FAR
    tapes, jumpers = [], {}
    for i, (x, y, w, h) in enumerate(LAYOUT["tapes"]):
        m = Mesh()
        m.box(0, 0, 0.05, w, h, 0.14, "kapton")
        tapes.append((m.obj(f"Tape_{i + 1}", (x, y, -Z), product, (math.pi, 0, 0)), (x, y, -Z)))
    for q in LAYOUT["tht"]:
        if q["kind"] == "hdr3":
            m, at = jumper(q)
            jumpers[q["ref"]] = (m.obj(f"Jumper_{q['ref']}", at, parts[q["ref"]], smooth=True), at)
    for o in [BOX.top, BOX.bottom, BOX.oval, *BOX.strips.values(), BOX.ident, *BOX.screws, *BOX.feet, *(o for o, _ in tapes), *(o for o, _ in jumpers.values())]:
        key(o, 0, sc=HID)

    def f_bu(s):
        """The enclosure's top half gets its three labels, before the card is there."""
        up = 62
        t = step(s["id"], 11.4, [(0, 8, 40, FAR, 0, 0, 0), (1.5, -22, 34, FAR * 0.95, 0, 0, up + 8), (3.8, -8, 48, 112, 8, 10, up + 16), (5.2, -14, 24, 125, 0, -20, up + 10), (7.0, 10, 22, 125, 0, -20, up + 10), (8.6, 165, 30, 135, 0, 20, up + 10), (11.3, 190, 28, 135, 0, 20, up + 10)])
        c.turn_to(t + 0.05, "top", 0.9)
        key(BOX.top, t + 0.2, loc=(0, 0, up + 40))
        show(BOX.top, t + 0.2)
        key(BOX.top, t + 1.4, loc=(0, 0, up))
        c.drop(BOX.oval, t + 2.2, (0, 0, 0), True, 30, 1.2)
        for text, a, k in (("P1D0", t + 5.0, -1), ("P0D0", t + 8.6, 1)):
            o, y = BOX.strips[text], k * (IN + 0.05)
            key(o, a, loc=(0, y + k * 34, BOX.zc + 4))
            show(o, a)
            key(o, a + 0.9, loc=(0, y + k * 6, BOX.zc))
            key(o, a + 1.4, loc=(0, y, BOX.zc))

    def shell_away(t):
        key(BOX.top, t, loc=(0, 0, 62))
        key(BOX.top, t + 1.1, loc=(0, 0, 130))
        hide(BOX.top, t + 0.8)

    def f_split(s):
        t = step(s["id"], 8, [(0, 8, 32, FAR * 1.25, 0, 0, 0), (1.8, -40, 26, FAR, -W / 5, 0, 0), (5.8, 38, 28, FAR * 1.05, W / 5, 0, 0), (7.9, 0, 44, FAR * 0.95, 0, 0, 0)])
        shell_away(t)
        c.turn_to(t + 0.1, "top", 1.0)
        x = W / 2 + 28
        for o, sg in ((T["cutA"], 1), (T["cutB"], -1)):
            y, z = sg * (H / 2 + 0.2), 16
            key(o, t + 1.1, loc=(-x, y, z), rot=(0, 0, 0), mode="LINEAR")
            show(o, t + 1.1)
            key(o, t + 1.7, loc=(-x, y, z), mode="LINEAR")
            key(o, t + 5.3, loc=(x, y, z), rot=(0, 60, 0), mode="LINEAR")
            hide(o, t + 5.3)
        for o, sg in zip(neighbours, (1, -1)):
            y = sg * (H + 0.4)
            key(o, t + 5.3, loc=(0, y, 0), sc=1)
            key(o, t + 6.8, loc=(0, y + sg * 46, 0), sc=1)
            key(o, t + 7.6, loc=(0, y + sg * 70, -10), sc=HID)

    def f_tape(s):
        n = len(tapes)
        cams = [(0, 0, 44, FAR * 0.95, 0, 0, 0)] + [(1.9 + i * 1.6, (-10, 10, 0)[i % 3], 46, 118 if w > 40 else 80, x * 0.6, -y * 0.8, 0) for i, (x, y, w, _) in enumerate(LAYOUT["tapes"])] + [(1.6 + n * 1.6 + 1.0, 8, 46, FAR * 0.85, 0, 0, 0)]
        t = step(s["id"], 1.6 + n * 1.6 + 1.1, cams)
        c.turn_to(t + 0.05, "bottom")
        for i, (o, at) in enumerate(tapes):
            c.drop(o, t + 1.5 + i * 1.6, at, False, 24, 1.1)

    def f_wave(s):
        """The framed card travels over the wave with its USB end in front."""
        far, a, d = 118, 4.6, 7.0
        t = step(s["id"], a + d + 2.2, [(0, 8, 32, FAR, 0, 0, 2), (2.6, -18, 30, FAR, 0, 0, 6), (4.4, 16, 24, FAR * 1.35, 30, 0, 0), (a + d * 0.35, 12, 16, 160, 6, -20, -4), (a + d * 0.75, -14, 12, 160, -6, -20, -4), (a + d + 2.1, -6, 34, FAR, 0, 0, 0)])
        c.turn_to(t + 0.05, "top", 0.9)
        pal = T["pallet"]
        key(pal, t + 0.4, loc=(0, 0, -40))
        show(pal, t + 0.4)
        key(pal, t + 1.4, loc=(0, 0, 0))
        clamps = (("clampJ", 1.3), ("clampW", 2.1))
        for n, dt in clamps:
            key(T[n], t + dt, loc=(0, 0, 44))
            show(T[n], t + dt)
            key(T[n], t + dt + 1.0, loc=(0, 0, Z))
        moving = [(product, 0), (pal, 0), (T["clampJ"], Z), (T["clampW"], Z)]
        for o, z in moving:
            key(o, t + 3.3, loc=(0, 0, z), mode="BEZIER")
            key(o, t + a, loc=(far, 0, z), mode="LINEAR")
            key(o, t + a + d, loc=(-far, 0, z), mode="BEZIER")
            key(o, t + a + d + 1.5, loc=(0, 0, z))
        for n, z0 in (("bath", -30), ("arrow", 0)):
            z1 = 0 if n == "bath" else 40
            key(T[n], t + 3.2, loc=(0, 0, z0 + z1))
            show(T[n], t + 3.3)
            key(T[n], t + 4.3, loc=(0, 0, z1))
            key(T[n], t + a + d, loc=(0, 0, z1))
            key(T[n], t + a + d + 0.9, loc=(0, 0, z0 * 2 + z1))
            hide(T[n], t + a + d + 0.3)
        for r, o in joints.items():
            at = t + a + d * (far + THT[r]["x"]) / (2 * far)
            key(o, at - 0.16, sc=HID, mode="CONSTANT")
            key(o, at - 0.15, sc=(1, 1, HID))
            key(o, at + 0.15, sc=1)
            events["heat"].append([o.name, round(at + 0.15, 3)])
        for n, z in (("clampW", Z), ("clampJ", Z), ("pallet", 0)):
            hide(T[n], t + a + d + 1.7)

    def f_jumpers(s):
        a = 6.6
        t = step(s["id"], a + 7.6, [(0, 8, 40, FAR, 0, 0, 0), (2.2, -14, 44, FAR * 0.9, 0, 0, 0), (4.4, 10, 46, FAR * 0.85, 0, 0, 0), (a + 0.4, 0, 40, FAR * 0.9, 0, 0, 0), (a + 2.2, -14, 36, 88, -14, 22, 6), (a + 3.4, 8, 36, 88, 31, 22, 6), (a + 4.8, 14, 36, 88, 31, -23, 6), (a + 6.2, -8, 36, 88, -14, -23, 6), (a + 7.5, 6, 42, FAR * 0.85, 0, 0, 0)])
        c.turn_to(t + 0.05, "bottom")
        c.sweep(t + 1.0, 2.0)
        for i, (o, at) in enumerate(tapes):
            b = t + 3.9 + i * 0.7
            key(o, b, loc=at, rot=(math.pi, 0, 0))
            key(o, b + 0.9, loc=(at[0] + 20, at[1], at[2] - 26), rot=(math.pi, 0.7, 0))
            hide(o, b + 0.7)
        c.turn_to(t + a - 0.4, "top")
        for i, r in enumerate(("W4", "W3", "W5", "W6")):
            o, at = jumpers[r]
            c.drop(o, t + a + 1.0 + i * 1.35, at, True, 20, 1.0)

    def f_look(s):
        refs = s["refs"]
        n = len(refs) * 1.7
        t = step(s["id"], n + 2.6, [(0, 6, 42, FAR * 0.9, 0, 0, 0)] + [(1.4 + i * 1.7, (-10, 10)[i % 2], 48, 66, THT[r]["x"], THT[r]["y"], 5) for i, r in enumerate(refs)] + [(n + 2.5, 0, 52, FAR * 0.85, 0, 0, 0)])
        c.turn_to(t + 0.05, "top", 0.9)

    def f_box(s):
        up, b, e = 62, 4.6, 9.6
        n = len(BOX.screws)
        cams = [(0, 4, 42, FAR, 0, 0, 0), (1.9, -14, 40, 112, 0, 0, up + 8), (3.6, 6, 44, 105, 0, 0, up + 8), (b + 0.4, -26, 20, FAR * 1.3, 0, 0, -14), (b + 2.4, -14, 22, FAR * 1.3, 0, 0, -30), (b + 4.4, 10, 26, FAR * 1.1, 0, 0, -30)]
        cams += [(e + 0.7 + i * 1.7, (-16, 14)[i % 2], 36, 110, x * 0.6, -y * 0.6, 16) for i, (x, y) in enumerate(CASE["posts"])]
        t = step(s["id"], e + n * 1.7 + 1.2, cams + [(e + n * 1.7 + 1.1, 8, 44, FAR * 0.95, 0, 0, 6)])
        c.turn_to(t + 0.05, "bottom")
        tray, top = BOX.bottom, BOX.top
        key(tray, t + 0.6, loc=(0, 0, -up - 40))
        show(tray, t + 0.6)
        key(tray, t + 1.6, loc=(0, 0, -up))
        x, y = CASE["id"][:2]
        c.drop(BOX.ident, t + 1.8, (x, y, FLOOR - 0.02), False, 26, 1.3)
        # the shell waits upside down, the card is lowered into it, then the lid follows
        key(product, t + b - 0.8, loc=(0, 0, 0))
        key(top, t + b - 1.4, loc=(0, 0, 100))
        key(top, t + b - 1.35, sc=HID)
        key(top, t + b - 1.0, sc=1)
        key(top, t + b - 0.8, loc=(0, 0, up))
        key(top, t + b + 0.6, loc=(0, 0, up))
        key(product, t + b + 0.6, loc=(0, 0, 0))
        key(top, t + b + 2.2, loc=(0, 0, 0))
        key(product, t + b + 2.2, loc=(0, 0, -up))
        key(tray, t + b + 2.4, loc=(0, 0, -up))
        key(tray, t + b + 3.8, loc=(0, 0, 0))
        key(product, t + b + 3.9, loc=(0, 0, -up))
        key(product, t + b + 5.0, loc=(0, 0, 0))
        dr = T["driver"]
        for i, ((x, y), o) in enumerate(zip(CASE["posts"], BOX.screws)):
            a, z = t + e + 0.2 + i * 1.7, FLOOR - 0.08
            key(o, a, loc=(x, y, z - 40), rot=(0, 0, 0))
            show(o, a, 0.25)
            key(o, a + 0.6, loc=(x, y, z - 17), mode="LINEAR")
            key(o, a + 1.4, loc=(x, y, z), rot=(0, 0, -14), mode="LINEAR")
            top_ = -z + 1.9  # the driver works in the room, where the bottom looks up
            key(dr, a, loc=(x, -y, top_ + 62), rot=(0, 0, 0), mode="LINEAR")
            key(dr, a + 0.6, loc=(x, -y, top_ + 17), mode="LINEAR")
            key(dr, a + 1.4, loc=(x, -y, top_), rot=(0, 0, 14), mode="LINEAR")
            if i == 0:
                show(dr, a, 0.25)
        key(dr, t + e + n * 1.7 + 0.5, loc=(x, -y, 100))
        hide(dr, t + e + n * 1.7 + 0.3)

    def f_feet(s):
        n = len(BOX.feet)
        t = step(s["id"], 1.0 + n * 1.2 + 1.4, [(0, 8, 44, FAR * 0.95, 0, 0, 6), (1.2, -16, 36, 135, -10, 0, 12), (n * 1.2 + 0.8, 16, 36, 135, 10, 0, 12), (n * 1.2 + 2.3, 0, 46, FAR * 0.9, 0, 0, 6)])
        c.turn_to(t + 0.05, "bottom", 0.9)
        for i, ((x, y), o) in enumerate(zip(CASE["feet"], BOX.feet)):
            c.drop(o, t + 1.0 + i * 1.2, (x, y, FLOOR - 0.03), False, 26, 1.0)

    return {"bu": f_bu, "split": f_split, "tape": f_tape, "wave": f_wave, "jumpers": f_jumpers, "look": f_look, "box": f_box, "feet": f_feet}
