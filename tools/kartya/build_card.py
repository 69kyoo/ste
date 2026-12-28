"""Builds the card with vertical D-sub connectors, its tools and its assembly timeline in Blender.

  python build_card.py <layout.json> <out-dir>

Needs `pip install bpy pillow`. Writes card.glb, card.blend and timeline.json.
"""
from kit import *
from kit import math, np  # noqa: F401


# SMD socket
m = Mesh()
L, sw, sz = sj["len"], sj.get("w", 7.5), sj.get("z", 8.7)
rows = sj.get("contacts") or [(i - 9.5) * (L - 5) / 20 for i in range(20)]
for s in (-1, 1):  # two walls leave the card slot open
    m.box(0, s * (sw / 4 + 0.45), 0.3, L, sw / 2 - 0.9, sz - 0.3, "black", 0.25)
    m.box(s * (L / 2 - 1), 0, 0.3, 2, 2, sz - 0.3, "black")
    m.cyl(s * (L / 2 - 1.1), 0, sz, 0.75, 0.05, "mold", 16)
m.box(0, 0, 0.3, L, 2, 2.2, "black")
if sj.get("contacts"):
    m.box((rows[6] + rows[7]) / 2, 0, 0.3, 1.0, 2, sz - 0.9, "black")  # polarising key
for x in rows:
    for s in (-1, 1):
        m.box(x, s * (sw / 2 + 0.3), 0, 0.6, 1.5, 0.35, "gold")
        m.box(x, s * 0.72, 2.5, 0.6, 0.3, sz - 2.9, "gold")
on_side(m, f"P_{sj['ref']}", sj["x"], sj["y"], "top", math.pi / 2 if sj.get("rot") else 0)


# D-sub connectors with uncut leads
def dshape(w, h, r=0.0, n=0):
    k = DS.get("slope", 1.6)
    pts = [(-w / 2 + k, -h / 2), (w / 2 - k, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    out = []
    for i, p in enumerate(pts):  # rounded corners
        a, b = np.array(pts[i - 1]), np.array(pts[(i + 1) % 4])
        p = np.array(p)
        u, v = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        for t in (0, 0.25, 0.5, 0.75, 1):
            q = p + (1 - t) ** 2 * u * 1.7 + t ** 2 * v * 1.7
            out.append(tuple(q))
    return out


LEAD, CUT = 7.5, 3.4  # below the seating plane: full length, length after the cut
conns, tips, joints = [], [], []
for c in LAYOUT["conns"]:
    rot = (c["rot"] if c.get("rot") in (1, -1) else 1) * math.pi / 2 if c.get("rot") else 0
    m = Mesh()
    sw, sh = DS["shell"]
    m.box(0, 0, 0, DS["w"], DS["depth"] - 0.9, 3.6, "black", 0.5)
    m.box(0, 0, 3.6, DS["w"], DS["depth"], 0.8, "steel", 0.2)
    m.tube(dshape(sw, sh), dshape(sw - 0.8, sh - 0.8), 4.4, 10.8, "steel")
    m.prism(dshape(sw - 0.8, sh - 0.8), 4.4, 5.6, "black")
    for px, py in pin_grid():
        m.cyl(px, py, 5.6, 0.5, 4.3, "gold", 10, 0.42)
        m.box(px, py, -CUT, 0.6, 0.6, CUT, "tin")
    for s in (-1, 1):
        m.cyl(s * DS["lock"], 0, 4.4, 2.6, 4.6, "steel", 6)
        m.cyl(s * DS["lock"], 0, 9.0, 1.5, 0.05, "black", 16)
        m.box(s * DS["lock"], 0, -3.2, 2.2, 1.0, 3.2, "steel", 0.2)
    conns.append(m.obj(f"P_{c['ref']}", (c["x"], c["y"], TH / 2), product, (0, 0, rot), smooth=True))
    m = Mesh()
    for px, py in pin_grid():
        m.box(px, py, -LEAD, 0.6, 0.6, LEAD - CUT, "tin")
    tips.append(m.obj(f"Tips_{c['ref']}", (c["x"], c["y"], TH / 2), product, (0, 0, rot)))
    m = Mesh()
    for px, py in pin_grid():
        m.cyl(px, py, -1.5, 0.42, 1.0, "solder", 14, 0.62)
        m.cyl(px, py, -0.5, 0.62, 0.5, "solder", 14, 1.05)
    for s in (-1, 1):
        m.cyl(s * DS["lock"], 0, -1.4, 1.0, 0.9, "solder", 20, 1.45)
        m.cyl(s * DS["lock"], 0, -0.5, 1.45, 0.5, "solder", 20, 2.2)
    joints.append(m.obj(f"Solder_{c['ref']}", (c["x"], c["y"], -TH / 2), product, (0, 0, rot), smooth=True))

# press-fit receptacle; opens towards the nearest board end
m = Mesh()
body = pr.get("body")
wy = body["half"] * 2 if body else pr["n"] * 1.8 + 1.5
if body:
    # housing measured from the pin field: back, grid face, funnel mouth, guide side
    bk, fr, tip, hw, g1, top_ = (body[k] for k in ("back", "front", "tip", "half", "guide", "z"))
    side_ = pr.get("guide", 1)
    n_, step_ = pr["n"], pr["pitch"][1]
    m.box((bk + fr - 2.4) / 2, 0, 0, fr - 2.4 - bk, wy, top_, "black", 0.5)
    for i in range(n_ + 1):
        m.box(fr - 1.2, (i - n_ / 2) * step_, 0, 2.4, 0.42, top_, "black")
    rows_ = 12
    for k in range(rows_ + 1):
        m.box(fr - 1.2, 0, k * (top_ - 0.4) / rows_, 2.4, n_ * step_, 0.4, "black")
    for i in range(n_):
        for k in range(rows_):
            m.box(fr - 2.2, (i - (n_ - 1) / 2) * step_, (k + 0.45) * (top_ - 0.4) / rows_, 0.5, 0.7, 0.4, "gold")
    for y in (-hw * 0.42, hw * 0.42):  # keying ribs on both faces
        for q in (-1.3, 1.3):
            m.box((bk + fr) / 2 + 3, y + q, top_ - 0.05, fr - bk - 6.5, 0.9, 0.75, "black", 0.15)
            m.box((9.6 + fr) / 2, y + q, -0.7, fr - 9.9, 0.9, 0.8, "black", 0.15)
    gc, gw = side_ * (hw + g1) / 2, g1 - hw
    m.box((bk + 6) / 2, gc, 0, 6 - bk, gw, top_ * 0.82, "black", 0.4)
    # flared guide funnel, open to the front
    a_, b_ = gw / 2, gw / 2 + 1.1
    for yy in (-1, 1):
        q = [(6, gc + yy * a_), (tip, gc + yy * b_), (tip, gc + yy * (b_ - 0.9)), (6, gc + yy * (a_ - 0.9))]
        m.prism(q if yy < 0 else q[::-1], 0.9, top_ * 0.82 - 0.9, "black")
    q = [(5.9, gc - a_), (tip, gc - b_), (tip, gc + b_), (5.9, gc + a_)]
    m.prism(q, 0, 0.9, "black")
    m.prism(q, top_ * 0.82 - 0.9, top_ * 0.82, "black")
    top_z = top_ + 0.7
else:
    d_ = 26.0
    m.box(0, 0, 0, d_, wy, 17, "black", 0.6)
    for i in range(pr["n"]):
        y = (i - (pr["n"] - 1) / 2) * 1.8
        m.box(d_ / 2 - 1.5, y, 1.5, 3.4, 0.35, 14, "mold")
        for k in range(9):
            m.box(d_ / 2 + 0.02, y + 0.7, 2.2 + k * 1.5, 0.3, 0.55, 0.7, "gold")
        m.box(-2, y, 17, d_ - 8, 0.8, 0.35, "mold")
    gy = pr.get("guide", 1) * (wy / 2 + 3.4)
    m.box(0, gy, 0, d_, 6.6, 13, "dark_steel", 0.7)
    m.cyl(d_ / 2, gy, 6.5, 2.4, 5, "steel", 20, 1.2, axis="x")
    m.cyl(-3, gy, 13, 2.9, 0.05, "black", 20)
    top_z = 17.4
for px, py in press_pins({**pr, "x": 0, "y": 0}):
    m.box(px, py, -3.2, 0.42, 0.42, 3.2, "gold")
face = 1 if pr["x"] > 0 else -1
prs = 1 if pr["side"] == "top" else -1
PZ = prs * TH / 2
press = m.obj(f"P_{pr['ref']}", (pr["x"], pr["y"], PZ), product,
              ((0 if prs > 0 else math.pi), 0, 0 if face > 0 else math.pi))
through = bool(pr.get("screw"))  # fixed through the board from the opposite side
SCREW = tuple(pr["screw"]) if through else (pr["x"] - 3 * face, pr["y"] + gy * face * prs)
ss = -prs if through else prs
SZ, SEAT = ss * TH / 2, 0 if through else 13
m = Mesh()
m.cyl(0, 0, 0, 2.5, 1.7, "steel", 24, 1.7)
m.box(0, 0, 1.68, 2.6, 0.55, 0.1, "black")
m.box(0, 0, 1.68, 0.55, 2.6, 0.1, "black")
m.cyl(0, 0, -7.5, 0.5, 7.5, "steel", 14, 1.1)
for i in range(8):
    m.cyl(0, 0, -7 + i * 0.85, 1.05, 0.35, "steel", 14, 1.25)
screw = m.obj("Screw", (*SCREW, SZ + ss * SEAT), product, (0 if ss > 0 else math.pi, 0, 0), smooth=True)

# laser mark, drawn row by row
marks = []
N = 14
for row in range(N):
    m = Mesh()
    for col in range(N):
        on = col == 0 or row == N - 1 or (row == 0 and col % 2 == 0) or (col == N - 1 and row % 2) or rnd.random() < 0.5
        if on:
            m.box(col * 0.62, 0, 0, 0.56, 0.56, 0.04, "mark")
    marks.append(m.obj(f"Mark_{row:02d}", (mk["x"], mk["y"] - row * 0.62, TH / 2), product))


# ---------------------------------------------------------------- tools
rot_c = bool(LAYOUT["conns"][0].get("rot"))
cx = [c["x"] for c in LAYOUT["conns"]]
cy0 = LAYOUT["conns"][0]["y"]
c_half = 16 if rot_c else 7
span = max(cx) - min(cx) + 40
mid = (max(cx) + min(cx)) / 2


def t_plate(m):
    d1 = c_half * 2 + 8
    m.box(0, d1 / 2 - 2, 0, span, 4, 2.4, "fixture", 0.3)
    m.box(0, -d1 / 2 + 2, 0, span, 4, 2.4, "fixture", 0.3)
    edges = [-span / 2] + [x - mid for x in cx] + [span / 2]
    w = (10 if rot_c else 22)
    xs = [x - mid for x in cx]
    bars = [(-span / 2, xs[0] - w / 2)] + [(a + w / 2, b - w / 2) for a, b in zip(xs, xs[1:])] + [(xs[-1] + w / 2, span / 2)]
    for a, b in bars:
        if b > a:
            m.box((a + b) / 2, 0, 0, b - a, d1 - 8, 2.4, "fixture")


def t_pallet(m):
    y = PH / 2
    for s in (-1, 1):
        m.box(0, s * (y + 4), -5, W + 26, 14, 6, "fixture", 0.8)
        m.box(s * (W / 2 + 6), 0, -5, 14, 2 * y - 6, 6, "fixture", 0.8)
        for x in (-W / 2 + 14, W / 2 - 14):
            m.cyl(x, s * (y + 5), 1, 3, 4, "tool_accent", 20)


def t_hold(m):
    m.box(0, 0, 9, span - 4, 10, 5, "fixture", 0.8)
    for x in cx:
        m.box(x - mid, 0, 0, 10 if rot_c else 24, 24 if rot_c else 10, 9, "tool", 0.8)
    for s in (-1, 1):
        m.cyl(s * (span / 2 - 14), 0, 14, 3.4, 12, "tool_accent", 24)


def t_ram(m):
    m.box(0, 0, 0, 24, wy, 9, "tool", 0.8)
    m.box(0, 0, 9, 34, wy + 10, 9, "dark_steel", 1)
    m.cyl(0, 0, 18, 8, 50, "steel", 40)
    m.box(0, 0, 18, 26, 26, 6, "tool_accent", 1)


def t_anvil(m):
    m.box(0, 0, -7, 26, wy + 12, 7, "tool", 0.8)
    m.box(0, 0, -15, 40, wy + 22, 8, "dark_steel", 1)


T = {n: tool("T_" + n, f) for n, f in (
    ("laser", t_laser), ("scan", t_scan), ("plate", t_plate), ("blade", t_blade), ("pallet", t_pallet),
    ("hold", t_hold), ("nozzle", t_nozzle), ("cutA", t_cutter), ("cutB", t_cutter), ("iron", t_iron),
    ("ram", t_ram), ("anvil", t_anvil), ("driver", t_driver))}
m = Mesh()
m.cyl(0, 0, -1, 0.12, 1, "fx_laser", 8)
beam = m.obj("T_beam")
m = Mesh()
m.box(0, 0, -22, 0.3, PH + 20, 44, "fx_scan_sheet")
sheet = m.obj("T_sheet")
TOOLS = [*T.values(), beam, sheet]


# ---------------------------------------------------------------- timeline
for o in TOOLS:
    key(o, 0, sc=HID)
key(product, 0, rot=(0, 0, 0))
for o in conns + tips:
    key(o, 0, sc=HID)
for o in joints + [press, screw]:
    key(o, 0, sc=HID)
for o in marks:
    key(o, 0, sc=(HID, 1, 1))


def sweep(t, d, z=0):
    x = W / 2 + 26
    for o in (T["scan"], sheet):
        key(o, t, loc=(-x, 0, z))
        show(o, t)
        key(o, t + 0.5, loc=(-x, 0, z))
        key(o, t + 0.5 + d, loc=(x, 0, z))
        hide(o, t + 0.5 + d)


FAR = W * 1.25
# 1 laser mark
t = step("mark", 7, [(0, -20, 38, FAR, 0, 0, 0), (1.6, 12, 30, 135, mk["x"] + 8, mk["y"], 10), (6.9, 28, 40, 100, mk["x"] + 5, mk["y"], 4)])
lx, ly = mk["x"] + 4, mk["y"] - 4
key(T["laser"], t, loc=(lx, ly, 95))
show(T["laser"], t + 0.2)
key(T["laser"], t + 0.2, loc=(lx, ly, 95))
key(T["laser"], t + 1.4, loc=(lx, ly, 42))
for i, o in enumerate(marks):
    a = t + 1.7 + i * 0.24
    key(o, a, sc=(HID, 1, 1), mode="LINEAR")
    key(o, a + 0.22, sc=(1, 1, 1), mode="LINEAR")
    y = mk["y"] - i * 0.62
    key(beam, a, loc=(mk["x"], y, 42), sc=(1, 1, 41), mode="LINEAR")
    key(beam, a + 0.22, loc=(mk["x"] + 8.4, y, 42), sc=(1, 1, 41), mode="LINEAR")
key(beam, t + 1.65, sc=HID)
key(beam, t + 1.75 + N * 0.24, sc=HID)
key(T["laser"], t + 5.4, loc=(lx, ly, 42))
key(T["laser"], t + 6.4, loc=(lx, ly, 100))
hide(T["laser"], t + 6.2)

# 2 SMD socket inspection
t = step("smd", 6, [(0, 28, 42, 110, mk["x"] / 2, 0, 0), (1.4, -28, 36, 92, sj["x"], sj["y"], 3), (5.9, 24, 26, 78, sj["x"], sj["y"], 3)])
sweep(t + 0.6, 3.6)

# 3 trimming the leads, away from the board so that the offcuts fall clear
off_y, off_z = PH / 2 + 34 - cy0, 26
t = step("trim", 8.5, [(0, 24, 30, FAR * 0.8, 0, 20, 8), (1.6, -24, 12, 150, mid, off_y + cy0, off_z), (8.4, 20, 6, 170, mid, off_y + cy0, off_z)])
for i, (c, o, tip) in enumerate(zip(LAYOUT["conns"], conns, tips)):
    home, stage = (c["x"], c["y"], TH / 2), (c["x"], c["y"] + off_y, off_z)
    a = t + 0.2 + i * 0.12
    for q in (o, tip):
        key(q, a, loc=(stage[0], stage[1], stage[2] + 30))
        show(q, a)
        key(q, a + 0.9, loc=stage)
    hit = t + 2.9 + (c["x"] - mid + span / 2) / span * 3.6
    key(tip, hit, loc=stage, sc=1)
    key(tip, hit + 0.55, loc=(stage[0], stage[1], stage[2] - 16), sc=1)
    key(tip, hit + 0.8, sc=HID)
plate_z = off_z - CUT + 0.4
key(T["plate"], t + 1.4, loc=(mid, cy0 + off_y, plate_z - 14))
show(T["plate"], t + 1.4)
key(T["plate"], t + 2.2, loc=(mid, cy0 + off_y, plate_z))
hide(T["plate"], t + 7.6)
bz = plate_z - 1.1
key(T["blade"], t + 2.0, loc=(mid - span / 2 - 24, cy0 + off_y, bz), rot=(0, 0, 0), mode="LINEAR")
show(T["blade"], t + 2.0)
key(T["blade"], t + 2.7, loc=(mid - span / 2 - 24, cy0 + off_y, bz), mode="LINEAR")
key(T["blade"], t + 7.0, loc=(mid + span / 2 + 24, cy0 + off_y, bz), rot=(0, 0, -50), mode="LINEAR")
hide(T["blade"], t + 7.0)

# 4 placement
t = step("place", 7, [(0, -8, 26, FAR * 0.85, 0, 30, 8), (2.6, -26, 36, 200, mid, cy0 + 8, 16), (6.9, 14, 34, 190, mid * 0.6, cy0 * 0.6, 2)])
for i, (c, o) in enumerate(zip(LAYOUT["conns"], conns)):
    a = t + 0.4 + i * 4.2 / len(conns)
    key(o, a, loc=(c["x"], c["y"] + off_y, off_z))
    key(o, a + 0.7, loc=(c["x"], c["y"] + off_y * 0.25, 36))
    key(o, a + 1.15, loc=(c["x"], c["y"], 14))
    key(o, a + 1.5, loc=(c["x"], c["y"], TH / 2))

# 5 selective soldering, seen from below
t = step("solder", 12, [(0, 14, 24, FAR, 0, 0, 0), (2.4, -14, -30, FAR * 0.95, 0, 0, -6), (4.5, -30, -34, 135, min(cx) + 10, cy0, -6), (9.8, 26, -32, 135, max(cx) - 10, cy0, -6), (11.9, 10, 20, FAR, 0, 0, 0)])
key(T["pallet"], t + 0.2, loc=(0, 0, -40))
show(T["pallet"], t + 0.2)
key(T["pallet"], t + 1.5, loc=(0, 0, -2))
key(T["pallet"], t + 10.3, loc=(0, 0, -2))
key(T["pallet"], t + 11.4, loc=(0, 0, -40))
hide(T["pallet"], t + 11.2)
key(T["hold"], t + 1.0, loc=(mid, cy0, 48))
show(T["hold"], t + 1.0)
key(T["hold"], t + 2.2, loc=(mid, cy0, TH / 2 + 10.9))
key(T["hold"], t + 10.0, loc=(mid, cy0, TH / 2 + 10.9))
key(T["hold"], t + 11.2, loc=(mid, cy0, 55))
hide(T["hold"], t + 11)
key(T["nozzle"], t + 2.4, loc=(cx[0], cy0 - 10, -45))
show(T["nozzle"], t + 2.4)
slot = 6.4 / len(conns)
for i, (c, o) in enumerate(zip(LAYOUT["conns"], joints)):
    a, reach = t + 3.4 + i * slot, 10
    p0, p1 = ((c["x"], c["y"] - reach), (c["x"], c["y"] + reach)) if c.get("rot") else ((c["x"] - reach, c["y"]), (c["x"] + reach, c["y"]))
    key(T["nozzle"], a, loc=(*p0, -TH / 2 - 1.6))
    key(T["nozzle"], a + slot * 0.6, loc=(*p1, -TH / 2 - 1.6))
    key(o, a + slot * 0.1, sc=(1, 1, HID))
    key(o, a + slot * 0.099, sc=HID, mode="CONSTANT")
    key(o, a + slot * 0.5, sc=1)
    events["heat"].append([f"Solder_{c['ref']}", round(a + slot * 0.5, 3)])
key(T["nozzle"], t + 10.4, loc=(cx[-1], cy0, -50))
hide(T["nozzle"], t + 10.2)

# 6 cutting the panel rails off
t = step("depanel", 8, [(0, 10, 26, FAR, 0, 0, 0), (1.8, -48, 24, 175, -W / 5, 0, 0), (5.8, 42, 26, 190, W / 5, 0, 0), (7.9, 0, 48, FAR * 0.95, 0, 0, 0)])
for o, s in ((T["cutA"], 1), (T["cutB"], -1)):
    y = s * H / 2
    x = W / 2 + 26
    key(o, t + 0.5, loc=(-x, y, 14), rot=(0, 0, 0), mode="LINEAR")
    show(o, t + 0.5)
    key(o, t + 1.5, loc=(-x, y, 14), mode="LINEAR")
    key(o, t + 5.3, loc=(x, y, 14), rot=(0, 60, 0), mode="LINEAR")
    hide(o, t + 5.3)
if len(rails) > 2:
    key(rails[2], t + 5.2, loc=(0, 0, 0), sc=1)
    key(rails[2], t + 6.6, loc=(-26, 0, -14), rot=(0, 0.5, 0), sc=1)
    key(rails[2], t + 7.4, loc=(-40, 0, -40), rot=(0, 1.0, 0), sc=HID)
for o, s in zip(rails, (1, -1)):
    key(o, t + 5.2, loc=(0, 0, 0), rot=(0, 0, 0), sc=1)
    key(o, t + 6.6, loc=(0, s * 26, -14), rot=(s * -0.7, 0, 0), sc=1)
    key(o, t + 7.4, loc=(0, s * 40, -40), rot=(s * -1.4, 0, 0), sc=HID)

# 7 touch-up
under = LAYOUT.get("touch", "bottom") == "bottom"
t = step("touch", 8.5, [(0, 0, 44, FAR * 0.95, 0, 0, 0), (2.4, -26, 32, 105, cx[1], (-1 if under else 1) * cy0, 3), (7.6, 24, 30, 115, cx[-2], (-1 if under else 1) * cy0, 3), (8.4, 8, 36, FAR * 0.9, 0, 0, 0)])
if under:
    flip(t + 0.2, 0, math.pi)
tilt = (0.45, 0.5, 0)
key(T["iron"], t + 1.6, loc=(cx[0], 0, 50), rot=tilt)
show(T["iron"], t + 1.6)
sgy = -1 if under else 1
picks = [LAYOUT["conns"][i] for i in sorted({0, len(cx) // 3, 2 * len(cx) // 3, len(cx) - 1})]
for i, c in enumerate(picks):
    a = t + 2.4 + i * 1.3
    px, py = conn_pins(c)[1 + i % 3]
    if not under:
        py = c["y"] - c_half - 1
    key(T["iron"], a, loc=(px, sgy * py, 12))
    key(T["iron"], a + 0.3, loc=(px, sgy * py, TH / 2 + (1.6 if under else 0.6)))
    key(T["iron"], a + 0.85, loc=(px, sgy * py, TH / 2 + (1.6 if under else 0.6)))
    key(T["iron"], a + 1.05, loc=(px, sgy * py, 12))
    if under:
        events["heat"].append([f"Solder_{c['ref']}", round(a + 0.7, 3)])
hide(T["iron"], t + 7.7)
cur = math.pi if under else 0.0

# 8 press-fit and screw
want = 0.0 if prs > 0 else math.pi
wy_ = prs * pr["y"]
swy = ss * SCREW[1]
D = 1.5 if through else 0
t = step("press", 12 + D, [(0, 8, 36, FAR * 0.9, 0, 0, 0), (2.2, 40 * face, 20, 130, pr["x"], wy_, 14), (6.4, 22 * face, 14, 125, pr["x"], wy_, 12), (8.4 + D, 32 * face, 34, 88, SCREW[0], swy, SEAT + 3), (11.9 + D, 12 * face, 30, 170, pr["x"] * 0.6, wy_ * 0.6, 2)])
if want != cur:
    flip(t + 0.1, cur, want)
key(press, t + 1.0, loc=(pr["x"], pr["y"], PZ + prs * 55), sc=HID)
key(press, t + 1.4, sc=1)
key(press, t + 2.6, loc=(pr["x"], pr["y"], PZ + prs * 3.4))
key(press, t + 4.2, loc=(pr["x"], pr["y"], PZ + prs * 3.4))
key(press, t + 5.6, loc=(pr["x"], pr["y"], PZ))
key(T["anvil"], t + 1.4, loc=(pr["x"], wy_, -40))
show(T["anvil"], t + 1.4)
key(T["anvil"], t + 2.8, loc=(pr["x"], wy_, -TH / 2 - 3.3))
key(T["anvil"], t + 6.2, loc=(pr["x"], wy_, -TH / 2 - 3.3))
key(T["anvil"], t + 7.2, loc=(pr["x"], wy_, -45))
hide(T["anvil"], t + 7.0)
rz = TH / 2 + top_z
key(T["ram"], t + 2.6, loc=(pr["x"], wy_, 85))
show(T["ram"], t + 2.6)
key(T["ram"], t + 4.2, loc=(pr["x"], wy_, rz + 3.4))
key(T["ram"], t + 5.6, loc=(pr["x"], wy_, rz))
key(T["ram"], t + 6.1, loc=(pr["x"], wy_, rz))
key(T["ram"], t + 7.4, loc=(pr["x"], wy_, 95))
hide(T["ram"], t + 7.2)
cur = want
if through:
    flip(t + 7.2, cur, cur - math.pi)
    cur -= math.pi
u = t + D
key(screw, u + 7.2, loc=(*SCREW, SZ + ss * (SEAT + 35)), sc=HID)
key(screw, u + 7.5, sc=1)
base_r = 0 if ss > 0 else math.pi
key(screw, u + 8.3, loc=(*SCREW, SZ + ss * (SEAT + 7.6)), rot=(base_r, 0, 0), mode="LINEAR")
key(screw, u + 10.4, loc=(*SCREW, SZ + ss * SEAT), rot=(base_r, 0, -30 * ss), mode="LINEAR")
dz = TH / 2 + 1.7 + SEAT
key(T["driver"], u + 7.4, loc=(SCREW[0], swy, SEAT + 72), rot=(0, 0, 0), mode="LINEAR")
show(T["driver"], u + 7.4)
key(T["driver"], u + 8.3, loc=(SCREW[0], swy, dz + 7.6), rot=(0, 0, 0), mode="LINEAR")
key(T["driver"], u + 10.4, loc=(SCREW[0], swy, dz), rot=(0, 0, -30), mode="LINEAR")
key(T["driver"], u + 11.3, loc=(SCREW[0], swy, SEAT + 77), mode="LINEAR")
hide(T["driver"], u + 11.1)

# 9 and 10 inspection of both sides
t = step("middle", 9, [(0, 12, 30, FAR * 0.9, 0, 0, 0), (1.5, -24, 34, FAR * 0.95, 0, 0, 0), (8.9, 22, 34, FAR * 0.95, 0, 0, 0)])
sweep(t + 0.2, 2.4)
flip(t + 3.6, cur, cur + math.pi)
sweep(t + 5.0, 2.4)
cur += math.pi
t = step("final", 11, [(0, 22, 34, FAR * 0.95, 0, 0, 0), (3, -30, 22, FAR * 0.9, 0, 0, 0), (7.4, 20, 30, FAR * 0.9, 0, 0, 0), (10.9, -18, 34, FAR * 0.85, 0, 0, 0)])
sweep(t + 0.2, 2.2)
end = 2 * math.pi if cur <= 2 * math.pi else 4 * math.pi
flip(t + 3.4, cur, end, 1.6)
sweep(t + 5.2, 2.2)
events["power"] = round(t + 8.2, 3)

anchors = {}
for c in LAYOUT["conns"]:
    anchors[c["ref"]] = [c["x"], c["y"], 13]
finish(anchors)
