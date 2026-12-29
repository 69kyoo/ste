"""Shared by the card builders: materials, mesh kit, board artwork, soldered parts, tools and timeline.

Reads the layout named on the command line. Layout units are millimetres, origin at the
board centre, +z is the top side.
"""
import json
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFont

LAYOUT = json.loads(Path(sys.argv[1]).read_text())
OUT = Path(sys.argv[2]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
S = 0.01  # mm -> scene units
FPS = 30
W, H, RAIL, TH = LAYOUT["w"], LAYOUT["h"], LAYOUT["rail"], 1.8
PH = H + 2 * RAIL
LEFT = LAYOUT.get("left", 0)  # extra panel strip on the left
X0 = -W / 2 - LEFT
rnd = random.Random(LAYOUT.get("seed", 7))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


# ---------------------------------------------------------------- materials
MATS = {}


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=1.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    MATS[name] = m
    return m


mat("black", (0.012, 0.013, 0.016), 0, 0.42)
mat("mold", (0.02, 0.021, 0.025), 0, 0.6)
mat("substrate", (0.02, 0.09, 0.06), 0, 0.5)
mat("steel", (0.62, 0.64, 0.68), 1, 0.24)
mat("dark_steel", (0.10, 0.11, 0.13), 1, 0.38)
mat("tin", (0.78, 0.79, 0.8), 1, 0.3)
mat("gold", (1.0, 0.66, 0.22), 1, 0.22)
mat("ceramic", (0.42, 0.29, 0.17), 0, 0.5)
mat("resistor", (0.015, 0.015, 0.02), 0, 0.35)
mat("ferrite", (0.07, 0.07, 0.08), 0.2, 0.55)
mat("sink", tuple(LAYOUT.get("sink", (0.05, 0.12, 0.3))), 0.9, 0.35)
mat("fr4", (0.36, 0.30, 0.13), 0, 0.7)
mat("print", (0.72, 0.74, 0.76), 0, 0.6)
mat("led", (0.9, 0.95, 0.9), 0, 0.3, (0.25, 1.0, 0.55), 1.0)
mat("solder", (0.8, 0.81, 0.83), 1, 0.2)
mat("tantal", (0.62, 0.36, 0.09), 0, 0.45)
mat("brown", (0.16, 0.09, 0.05), 0, 0.5)
mat("green_led", (0.75, 0.9, 0.78), 0, 0.3)
mat("mark", (0.9, 0.92, 0.95), 0, 0.5, (1.0, 0.45, 0.15), 0.6)
mat("tool", (0.75, 0.76, 0.78), 0.9, 0.3)
mat("tool_accent", (0.9, 0.28, 0.05), 0.1, 0.4)
mat("fixture", (0.09, 0.10, 0.12), 0.3, 0.5)
mat("handle", (0.05, 0.2, 0.55), 0.0, 0.4)
mat("cream", (0.3, 0.27, 0.19), 0, 0.7)
mat("red", (0.55, 0.03, 0.04), 0, 0.4)
mat("kapton", (0.75, 0.38, 0.04), 0.1, 0.25)
mat("paper", (0.36, 0.37, 0.38), 0, 0.95)
mat("led_g", (0.03, 0.3, 0.08), 0, 0.3)
mat("led_y", (0.42, 0.2, 0.01), 0, 0.3)
mat("ink", (0.01, 0.01, 0.012), 0, 0.6)
mat("fx_laser", (0, 0, 0), 0, 1, (1.0, 0.12, 0.05), 12)
mat("fx_scan", (0, 0, 0), 0, 1, (0.1, 0.85, 1.0), 6)
mat("fx_scan_sheet", (0, 0, 0), 0, 1, (0.05, 0.6, 0.9), 0.8, 0.16)
mat("fx_hot", (0.8, 0.5, 0.3), 1, 0.15, (1.0, 0.32, 0.05), 5)


# ---------------------------------------------------------------- mesh kit
class Mesh:
    """Collects primitives (in mm) into one object."""

    def __init__(self):
        self.v, self.f, self.m, self.mats = [], [], [], []

    def _add(self, verts, faces, material):
        if material not in self.mats:
            self.mats.append(material)
        o = len(self.v)
        self.v += verts
        self.f += [tuple(i + o for i in f) for f in faces]
        self.m += [self.mats.index(material)] * len(faces)

    def box(self, x, y, z, sx, sy, sz, material, ch=0.0):
        """Box centred on x,y and standing on z; ch chamfers its edges."""
        c, h = (x, y, z + sz / 2), (sx / 2, sy / 2, sz / 2)
        if not ch:
            vs = [(c[0] + a * h[0], c[1] + b * h[1], c[2] + d * h[2])
                  for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
            fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            return self._add(vs, fs, material)
        idx, vs = {}, []
        for a in (-1, 1):
            for b in (-1, 1):
                for d in (-1, 1):
                    for k in range(3):
                        s = (a, b, d)
                        idx[(s, k)] = len(vs)
                        vs.append(tuple(c[i] + s[i] * (h[i] - (0 if i == k else ch)) for i in range(3)))
        fs = []

        for k in range(3):
            a, b = [i for i in range(3) if i != k]
            for s in (-1, 1):
                ring = []
                for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    t = [0, 0, 0]
                    t[k], t[a], t[b] = s, sa, sb
                    ring.append(idx[(tuple(t), k)])
                fs.append(tuple(ring))
            for sa in (-1, 1):
                for sb in (-1, 1):
                    def at(sk, axis):
                        t = [0, 0, 0]
                        t[k], t[a], t[b] = sk, sa, sb
                        return idx[(tuple(t), axis)]
                    fs.append((at(-1, a), at(1, a), at(1, b), at(-1, b)))
        for a in (-1, 1):
            for b in (-1, 1):
                for d in (-1, 1):
                    fs.append(tuple(idx[((a, b, d), k)] for k in range(3)))
        out = []
        for f in fs:
            p = [np.array(vs[i]) for i in f]
            n = np.cross(p[1] - p[0], p[2] - p[0])
            out.append(f if np.dot(n, sum(p) / len(p) - np.array(c)) > 0 else f[::-1])
        self._add(vs, out, material)

    def prism(self, pts, z0, z1, material, side=None):
        n = len(pts)
        vs = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
        self._add(vs, [tuple(range(n))[::-1], tuple(range(n, 2 * n))], material)
        self._add(vs, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], side or material)

    def cyl(self, x, y, z, r, h, material, seg=20, r2=None, axis="z"):
        r2 = r if r2 is None else r2
        vs = []
        for rr, zz in ((r, 0), (r2, h)):
            for i in range(seg):
                a = 2 * math.pi * i / seg
                u, v = rr * math.cos(a), rr * math.sin(a)
                vs.append({"z": (x + u, y + v, z + zz), "x": (x + zz, y + u, z + v),
                           "y": (x + v, y + zz, z + u)}[axis])
        fs = [tuple(range(seg))[::-1], tuple(range(seg, 2 * seg))]
        fs += [(i, (i + 1) % seg, (i + 1) % seg + seg, i + seg) for i in range(seg)]
        self._add(vs, fs, material)

    def tube(self, outer, inner, z0, z1, material):
        """Ring between two outlines with the same point count."""
        n = len(outer)
        vs = [(*p, z0) for p in outer] + [(*p, z1) for p in outer] + [(*p, z0) for p in inner] + [(*p, z1) for p in inner]
        fs = []
        for i in range(n):
            j = (i + 1) % n
            fs += [(i, j, j + n, i + n), (j + 2 * n, i + 2 * n, i + 3 * n, j + 3 * n),
                   (i + n, j + n, j + 3 * n, i + 3 * n), (j, i, i + 2 * n, j + 2 * n)]
        self._add(vs, fs, material)

    def text(self, body, x, y, z, size, material="print"):
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y = body, size, "CENTER", "CENTER"
        cu.resolution_u = 2
        o = bpy.data.objects.new("t", cu)
        scene.collection.objects.link(o)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        self._add([(p.co.x + x, p.co.y + y, z) for p in me.vertices], [tuple(p.vertices) for p in me.polygons], material)
        bpy.data.objects.remove(o)

    def obj(self, name, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), smooth=False, uv=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(c * S for c in p) for p in self.v], [], self.f)
        for m in self.mats:
            me.materials.append(MATS[m])
        me.polygons.foreach_set("material_index", self.m)
        if smooth:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(35))
        if uv:
            layer = me.uv_layers.new(name="UVMap")
            for poly in me.polygons:
                for li in poly.loop_indices:
                    layer.data[li].uv = uv(me.vertices[me.loops[li].vertex_index].co, poly.normal)
        me.update()
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        o.location = [c * S for c in loc]
        o.rotation_euler = rot
        o.parent = parent
        return o


def empty(name, parent=None):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.parent = parent
    return o


# ---------------------------------------------------------------- board art
PX = LAYOUT.get("px", 3072)
K = PX / (W + LEFT)
MASK = tuple(LAYOUT["mask"])
FONT = ImageFont.load_default(size=int(2.1 * K))


def board_art(side):
    """Colour, metal/rough and trace-glow maps of one side, as seen from that side."""
    sy = 1 if side == "top" else -1
    h = int(PH * K)
    base = Image.new("RGB", (PX, h), MASK)
    metal = Image.new("L", (PX, h), 0)
    glow = Image.new("L", (PX, h), 0)
    d, dm, dg = ImageDraw.Draw(base), ImageDraw.Draw(metal), ImageDraw.Draw(glow)
    r = random.Random(11 if side == "top" else 23)

    def P(x, y):
        return ((x - X0) * K, (PH / 2 - y * sy) * K)

    g = 0.55
    nx, ny = int(W / g), int(H / g)
    busy = np.zeros((ny, nx), bool)
    lighter = tuple(int(c * 1.55 + 9) for c in MASK)
    gold = (236, 184, 92)

    def cell(ix, iy):
        return P(ix * g - W / 2, iy * g - H / 2)

    def route(sx, sy_, dx, dy, n, scale):
        """n parallel traces: straight, 45 degrees, straight."""
        px, py = -dy, dx
        lens = [max(2, int(r.randint(6, 46) * scale)), max(1, int(r.randint(3, 22) * scale)), max(2, int(r.randint(6, 40) * scale))]
        turn = r.choice((-1, 1))
        dirs = [(dx, dy), (dx + turn * px, dy + turn * py), (dx, dy)]
        lines, cells = [], set()
        for i in range(n):
            x, y = sx + px * i, sy_ + py * i
            pts = [(x, y)]
            for (ax, ay), ln in zip(dirs, lens):
                for _ in range(ln):
                    x, y = x + ax, y + ay
                    if not (3 <= x < nx - 3 and 3 <= y < ny - 3) or busy[y, x]:
                        return None
                    cells.add((x, y))
                pts.append((x, y))
            lines.append(pts)
        for x, y in cells:
            busy[y, x] = True
        return lines

    drawn, art = 0, LAYOUT.get("art")  # a supplied drawing replaces the made-up copper and silkscreen
    for attempt in range(0 if art else 26000):
        dx, dy = r.choice(((1, 0), (-1, 0), (0, 1), (0, -1)))
        n = r.choice((1, 1, 2, 3, 4, 6, 8, 12)) if attempt < 9000 else r.choice((1, 1, 2))
        lines = route(r.randrange(nx), r.randrange(ny), dx, dy, n, max(0.12, 1 - attempt / 30000))
        if not lines:
            continue
        drawn += 1
        for pts in lines:
            q = [cell(*p) for p in pts]
            d.line(q, fill=lighter, width=max(2, int(0.24 * K)), joint="curve")
            dg.line(q, fill=255, width=max(2, int(0.2 * K)), joint="curve")
            for e in (q[0], q[-1]):
                rr = 0.27 * K
                for dd, col in ((d, gold), (dm, 255)):
                    dd.ellipse((e[0] - rr, e[1] - rr, e[0] + rr, e[1] + rr), fill=col)
                rr *= 0.45
                d.ellipse((e[0] - rr, e[1] - rr, e[0] + rr, e[1] + rr), fill=(12, 10, 8))

    def ring(x, y, r1, r2, col=gold):
        a, b = P(x, y)
        for dd, c in ((d, col), (dm, 255)):
            dd.ellipse((a - r1 * K, b - r1 * K, a + r1 * K, b + r1 * K), fill=c)
        for dd, c in ((d, (5, 5, 6)), (dm, 0)):
            dd.ellipse((a - r2 * K, b - r2 * K, a + r2 * K, b + r2 * K), fill=c)
        dg.ellipse((a - r1 * K, b - r1 * K, a + r1 * K, b + r1 * K), fill=0)

    silk = (208, 214, 220)

    def outline(x, y, w, hh, label=None):
        if art:
            return
        a, b = P(x - w / 2, y + sy * hh / 2)
        c, e = P(x + w / 2, y - sy * hh / 2)
        d.rectangle((a, b, c, e), outline=silk, width=max(2, int(0.18 * K)))
        if label:
            d.text((a, b - 2.7 * K), label, font=FONT, fill=silk)

    for x, y in LAYOUT["holes"]:
        ring(x, y, 3.1, 1.7)
    for c in LAYOUT.get("conns", []):
        for px, py in conn_pins(c):
            ring(px, py, 0.85, 0.45)
        for px, py in conn_locks(c):
            ring(px, py, 2.1, 1.5)
        if side == "top":
            w, hh = (12.8, 31.5) if c.get("rot") else (31.5, 12.8)
            outline(c["x"], c["y"], w, hh, c["ref"])
    p = LAYOUT.get("press")
    for px, py in press_pins(p) if p else []:
        ring(px, py, 0.5, 0.28)
    for part in LAYOUT["parts"]:
        if part["side"] == side:
            outline(part["x"], part["y"], part["w"] + 1.4, part["h"] + 1.4, part["ref"])
    j = LAYOUT.get("smd")
    if side == "top" and j:
        w, hh = (9.5, j["len"] + 2) if j.get("rot") else (j["len"] + 2, 9.5)
        outline(j["x"], j["y"], w, hh, j["ref"])
        if not art:
            d.text(P(*LAYOUT["title_at"]), LAYOUT["title"], font=ImageFont.load_default(size=int(3.4 * K)), fill=silk)
    # rails: bare edge, tooling holes and the V-cut
    for s in (-1, 1):
        a, b = P(-W / 2, s * H / 2)[1], P(-W / 2, s * PH / 2)[1]
        lo, hi = sorted((a, b))
        d.rectangle((0, lo, PX, hi), fill=tuple(int(c * 0.8) for c in MASK))
        dg.rectangle((0, lo, PX, hi), fill=0)
        d.line((0, a, PX, a), fill=(150, 128, 70), width=int(0.5 * K))
        if art:
            continue
        for x in (-W / 2 + 8, 0, W / 2 - 8):
            ring(x, s * (H + RAIL) / 2, 1.9, 1.4)
        for x in range(int(-W / 2 + 20), int(W / 2 - 12), 24):
            if abs(x) < 4:
                continue
            ring(x, s * (H + RAIL) / 2, 0.8, 0.0)
    if art:
        art = Image.open(Path(sys.argv[1]).parent / art[side]).convert("L").resize((PX, h))
        base.paste(Image.new("RGB", (PX, h), silk), (0, 0), art)
        glow = art
        d, dm, dg = ImageDraw.Draw(base), ImageDraw.Draw(metal), ImageDraw.Draw(glow)
        for x, y, w, hh, ang, s in LAYOUT.get("pads", []):
            if s == side:
                ca, sa = math.cos(ang), math.sin(ang)
                q = [P(x + u * ca - v * sa, y + u * sa + v * ca) for u, v in
                     ((-w / 2, -hh / 2), (w / 2, -hh / 2), (w / 2, hh / 2), (-w / 2, hh / 2))]
                d.polygon(q, fill=(205, 200, 184))
                dm.polygon(q, fill=255)
                dg.polygon(q, fill=0)
        for x, y, s in LAYOUT.get("fids", []):
            if s == side:
                ring(x, y, 0.5, 0)
        for c in LAYOUT.get("conns", []):
            for px, py in conn_pins(c):
                ring(px, py, 0.85, 0.45)
            for px, py in conn_locks(c):
                ring(px, py, 2.2, 1.6)
        for x, y, r1, r2 in LAYOUT.get("plated", []):
            ring(x, y, r1, r2)
        for x, y, r1 in LAYOUT.get("rings", []):
            ring(x, y, r1, r1 * 0.55)
        for x, y, r1, s in LAYOUT.get("dots", []):
            if s == side:
                ring(x, y, r1, 0)
        for q in LAYOUT.get("tht", []):
            for px, py, dia, square in q["pins"]:
                if square:
                    a, b = P(q["x"] + px, q["y"] + py)
                    e = dia / 2 * K
                    for dd, c in ((d, gold), (dm, 255), (dg, 0)):
                        dd.rectangle((a - e, b - e, a + e, b + e), fill=c)
                ring(q["x"] + px, q["y"] + py, dia / 2, dia * 0.28)
        for px, py in press_pins(p) if p else []:
            ring(px, py, 0.5, 0.28)

    rough = np.where(np.asarray(metal) > 0, 60, 105).astype("uint8")
    small = (PX // 2, h // 2)
    orm = Image.merge("RGB", (Image.new("L", (PX, h), 255), Image.fromarray(rough), metal)).resize(small)
    names = {}
    for key, im in (("color", base), ("orm", orm), ("glow", glow.resize(small).convert("RGB"))):
        f = OUT / f"tex_{side}_{key}.png"
        im.save(f)
        names[key] = f
    print(side, "routed bundles:", drawn)
    return names


def conn_local(c, pts):
    if c.get("rot"):
        k = c["rot"] if c["rot"] in (1, -1) else 1
        pts = [(-y * k, x * k) for x, y in pts]
    return [(c["x"] + x, c["y"] + y) for x, y in pts]


DS = {"w": 30.8, "depth": 12.5, "lock": 12.5, "shell": [18.6, 9.6], **LAYOUT.get("dsub", {})}
ROWS = LAYOUT.get("conn_rows")


def pin_grid():
    if "pins" in DS:
        return DS["pins"]
    out = []
    for i, n in enumerate(ROWS):
        y = (i - (len(ROWS) - 1) / 2) * 2.4
        out += [((k - (n - 1) / 2) * 2.5, -y) for k in range(n)]
    return out


def conn_pins(c):
    return conn_local(c, pin_grid())


def conn_locks(c):
    return conn_local(c, [(-DS["lock"], 0), (DS["lock"], 0)])


def press_pins(p):
    a, b = p.get("pitch", (1.8, 1.8))
    return [(p["x"] + (i - 5.5) * a, p["y"] + (k - (p["n"] - 1) / 2) * b) for i in range(12) for k in range(p["n"])]


def board_material(side):
    f = board_art(side)
    m = mat(f"pcb_{side}", (1, 1, 1), 0, 0.5)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]

    def tex(path, data):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(path))
        n.image.pack()
        if data:
            n.image.colorspace_settings.name = "Non-Color"
        return n
    nt.links.new(tex(f["color"], False).outputs[0], b.inputs["Base Color"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex(f["orm"], True).outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs["Green"], b.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], b.inputs["Metallic"])
    nt.links.new(tex(f["glow"], False).outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1


board_material("top")
board_material("bottom")


def board_uv(co, normal):
    v = co.y / S / PH + 0.5
    return ((co.x / S - X0) / (W + LEFT), v if normal.z > -0.5 else 1 - v)


# ---------------------------------------------------------------- the card
product = empty("Product")


def slab(name, pts, loc=(0, 0, 0)):
    m = Mesh()
    n = len(pts)
    top = [(x, y, TH / 2) for x, y in pts]
    bot = [(x, y, -TH / 2) for x, y in pts]
    m._add(top, [tuple(range(n))], "pcb_top")
    m._add(bot, [tuple(range(n))[::-1]], "pcb_bottom")
    m._add(bot + top, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], "fr4")
    return m.obj(name, loc, product, uv=board_uv)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


slab("PCB", LAYOUT.get("outline") or rect(-W / 2, -H / 2, W / 2, H / 2))
rails = [slab("Rail_A", LAYOUT.get("rail_a") or rect(X0, H / 2 + 0.15, W / 2, PH / 2)),
         slab("Rail_B", rect(X0, -PH / 2, W / 2, -H / 2 - 0.15))] if RAIL else []
# a panel without rails: the bare neighbours are the same card
neighbours = [slab(f"Next_{n}", LAYOUT["outline"], (0, s * (H + 0.4), 0)) for n, s in (("A", 1), ("B", -1))] if LAYOUT.get("panel") else []
if LAYOUT.get("side_strip"):
    rails.append(slab("Rail_C", LAYOUT["side_strip"]))
drill = LAYOUT.get("drill", []) + [[x, y, 2 * r2] for x, y, _, r2 in LAYOUT.get("plated", [])]
if drill:
    m = Mesh()
    for x, y, dia in drill:
        m.cyl(x, y, -5, dia / 2, 10, "fr4", 28)
    cutter, pcb = m.obj("cutter"), bpy.data.objects["PCB"]
    mod = pcb.modifiers.new("drill", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    bpy.context.view_layer.update()
    pcb.data = bpy.data.meshes.new_from_object(pcb.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    pcb.modifiers.clear()
    bpy.data.objects.remove(cutter)

taken = []


def reserve(x, y, w, h, side):
    taken.append((side, x - w / 2, y - h / 2, x + w / 2, y + h / 2))


def is_free(x, y, w, h, side):
    if abs(x) + w / 2 > W / 2 - 1.5 or abs(y) + h / 2 > H / 2 - 1.5:
        return False
    return not any(s == side and x - w / 2 < c and x + w / 2 > a and y - h / 2 < d and y + h / 2 > b
                   for s, a, b, c, d in taken)


def on_side(mesh, name, x, y, side, rot=0.0):
    """Places a part built standing on z=0 on either side of the board."""
    if side == "top":
        return mesh.obj(name, (x, y, TH / 2), product, (0, 0, rot))
    return mesh.obj(name, (x, y, -TH / 2), product, (math.pi, 0, rot))


def bga(p):
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0.35, w, h, 0.8, "substrate", 0.1)
    m.box(0, 0, 1.15, w * 0.9, h * 0.9, 1.1, "mold", 0.25)
    m.box(0, 0, 0, w * 0.9, h * 0.9, 0.35, "tin")
    if p.get("sink"):
        m.box(0, 0, 2.25, w, h, 1.6, "sink", 0.3)
        n = int(w / 2.6)
        for i in range(n):
            m.box((i - (n - 1) / 2) * 2.6, 0, 3.85, 1.0, h, 7.0, "sink", 0.15)
    else:
        m.text(p.get("text", p["ref"]), 0, h * 0.12, 2.27, min(w, h) * 0.17)
        if "text" in p:
            m.text(p["ref"], 0, -h * 0.14, 2.27, min(w, h) * 0.1)
        m.cyl(-w * 0.36, h * 0.36, 2.25, min(w, h) * 0.025, 0.03, "print", 12)
    return m


def qfp(p):
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0.2, w - 2.4, h - 2.4, 1.4, "mold", 0.2)
    for along, across, flip in ((w, h, False), (h, w, True)):
        n = int((along - 4) / 0.8)
        for i in range(n):
            a = (i - (n - 1) / 2) * 0.8
            for s in (-1, 1):
                b = s * (across / 2 - 0.7)
                m.box(b if flip else a, a if flip else b, 0, 1.4 if flip else 0.38, 0.38 if flip else 1.4, 0.45, "tin")
    m.text(p.get("text", p["ref"]), 0, 0, 1.62, w * 0.13)
    return m


def coil(p):
    m, w = Mesh(), p["w"]
    m.box(0, 0, 0, w, p["h"], w * 0.45, "ferrite", w * 0.08)
    m.box(0, 0, 0, w * 1.06, p["h"] * 0.4, 0.6, "tin")
    m.text(p.get("text", "2R2"), 0, 0, w * 0.45 + 0.02, w * 0.3)
    return m


def cap(p):
    m, r = Mesh(), p["w"] / 2
    m.box(0, 0, 0, p["w"], p["w"], 1.0, "black", 0.3)
    m.cyl(0, 0, 1.0, r * 0.94, p["w"] * 0.85, "steel", 28)
    m.cyl(0, 0, 1.0 + p["w"] * 0.85, r * 0.86, 0.12, "tin", 28)
    m.box(-r * 0.5, 0, 1.13 + p["w"] * 0.85, r * 0.5, r * 1.1, 0.02, "black")
    return m


def sled(p):
    m = Mesh()
    m.box(0, 0, 0, p["w"], p["h"], 0.7, "tin", 0.1)
    m.box(0, 0, 0.7, p["w"] * 0.7, p["h"] * 0.8, 0.6, "led", 0.15)
    return m


def tant(p):
    """Moulded polarised capacitor; pol points to the marked end."""
    m, w, h, z = Mesh(), p["w"], p["h"], p.get("z", 2.8)
    px, py = p["pol"]
    m.box(0, 0, 0.1, w * (0.93 if px else 1), h * (0.93 if py else 1), z, "tantal", 0.25)
    m.box(px * w * 0.33, py * h * 0.33, z + 0.1, w * (0.1 if px else 0.96), h * (0.1 if py else 0.96), 0.02, "brown")
    for s in (-1, 1):
        m.box(px * s * (w / 2 - 0.5), py * s * (h / 2 - 0.5), 0, 1.0 if px else w * 0.55, 1.0 if py else h * 0.55, z * 0.5, "tin")
    return m


def so(p):
    """Gull-wing package, n leads on two sides along axis ax."""
    m, w, h, n = Mesh(), p["w"], p["h"], p["n"]
    along, across = (h, w) if p["ax"] == "x" else (w, h)
    z, pitch = min(1.5, across * 0.3), along * 0.94 / n
    for s in (-1, 1):
        cnt = p.get("n2", n) if s > 0 else n
        for i in range(cnt):
            a = (i - (cnt - 1) / 2) * along * 0.94 / max(cnt, n if cnt == n else cnt)
            b, t = s * across * 0.41, min(0.42, pitch * 0.55)
            m.box(*((b, a) if p["ax"] == "x" else (a, b)), 0, *((across * 0.18, t) if p["ax"] == "x" else (t, across * 0.18)), z * 0.45, "tin")
    m.box(0, 0, 0.1, *((across * 0.68, along) if p["ax"] == "x" else (along, across * 0.68)), z, "mold", 0.08)
    if min(w, h) > 2.4:
        m.text(p["ref"], 0, 0, z + 0.12, min(w, h) * 0.2)
    return m


def qfn(p):
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0.05, w, h, 0.9, "mold", 0.08)
    for i in range(6):
        a = (i - 2.5) * w * 0.13
        for s in (-1, 1):
            m.box(a, s * h / 2, 0, w * 0.06, 0.16, 0.4, "tin")
            m.box(s * w / 2, a, 0, 0.16, h * 0.06, 0.4, "tin")
    m.text(p["ref"], 0, 0, 0.97, w * 0.2)
    m.cyl(-w * 0.36, h * 0.36, 0.95, w * 0.04, 0.02, "print", 10)
    return m


def block(p):
    m, z = Mesh(), p.get("z", 1.0)
    m.box(0, 0, 0.05, p["w"], p["h"], z, "mold", 0.08)
    if min(p["w"], p["h"]) > 2.2:
        m.text(p["ref"], 0, 0, z + 0.07, min(p["w"], p["h"]) * 0.22)
    return m


def header(p):
    """Two-row pin header, n columns along x; shroud adds a box wall."""
    m, w, h, n = Mesh(), p["w"], p["h"], p["n"]
    pitch, row = p["pitch"], p["row"]
    if p.get("shroud"):
        m.box(0, 0, 0.2, w, h, 1.2, "black")
        for s in (-1, 1):
            m.box(0, s * (h / 2 - 0.4), 1.4, w, 0.8, 4.2, "black")
            m.box(s * (w / 2 - 0.4), 0, 1.4, 0.8, h, 4.2, "black")
    else:
        m.box(0, 0, 0.4, w, h, 2.5, "black", 0.2)
    q = pitch * 0.25
    for i in range(n):
        x = (i - (n - 1) / 2) * pitch
        for s in (-1, 1):
            m.box(x, s * pitch / 2, 1.0, q, q, p.get("z", 8.0), "gold")
            m.box(x, s * row, 0, q, pitch * 0.9, 0.4, "gold")
    return m


def coax(p):
    m, w = Mesh(), p["w"]
    for s in (-1, 1):
        m.box(0, s * w * 0.33, 0, w, w * 0.33, 0.6, "gold")
    m.box(0, 0, 0.3, w * 0.88, w * 0.88, 1.5, "gold", 0.2)
    m.cyl(0, 0, 1.8, w * 0.27, 4.2, "gold", 32)
    m.cyl(0, 0, 6.0, w * 0.21, 0.04, "print", 32)
    m.cyl(0, 0, 6.0, w * 0.05, 0.4, "gold", 12)
    return m


def tact(p):
    m, w, h = Mesh(), p["w"], p["h"]
    c, r = min(w, h), p.get("r", 0.27)
    for s in (-1, 1):
        m.box(s * w * 0.42, 0, 0, w * 0.16, c * 0.6, 0.4, "tin")
    m.box(0, 0, 0.1, w * 0.8, h * 0.96, 1.6, "steel", 0.2)
    m.cyl(0, 0, 1.7, c * r, p.get("z", 0.9), "black", 28)
    return m


def xtal(p):
    m = Mesh()
    m.box(0, 0, 0, p["w"], p["h"], 0.4, "ceramic")
    m.box(0, 0, 0.4, p["w"] * 0.94, p["h"] * 0.92, 0.8, "steel", 0.15)
    m.text(p["ref"], 0, 0, 1.22, p["h"] * 0.35, "black")
    return m


def ferrite(p):
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0.05, w, h * 0.7, 2.4, "ferrite", 0.2)
    for s in (-1, 1):
        m.box(0, s * h * 0.4, 0, w * 0.96, h * 0.2, 2.5, "tin", 0.1)
    return m


def signal(p):
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0, w, h, 0.35, "print")
    m.box(0, 0, 0.35, w * 0.9, h * 0.6, 0.4, "led", 0.05)
    return m


def ic(p):
    """Any leaded or leadless package; leads as drawn, relative to the centre."""
    m, (bw, bh), z = Mesh(), p["body"], p.get("z", 1.0)
    for x, y, w, h in p["leads"]:
        m.box(x, y, 0, w * 0.86, h * 0.9, 0.16, "tin")
        # the shoulder rises where the lead meets the body
        out_x, out_y = abs(x) + w / 2 > bw / 2 + 0.25, abs(y) + h / 2 > bh / 2 + 0.25
        if out_x or out_y:
            sx = x if not out_x else math.copysign(bw / 2 + 0.1, x)
            sy = y if not out_y else math.copysign(bh / 2 + 0.1, y)
            m.box(sx, sy, 0, w * 0.86 if not out_x else 0.3, h * 0.86 if not out_y else 0.3, z * 0.5, "tin")
    m.box(0, 0, 0.06, bw, bh, z, "mold", min(0.12, z * 0.15))
    if min(bw, bh) > 1.4:
        size = min(bw, bh) * 0.24
        m.text(p["ref"], 0, 0, z + 0.07, min(size, max(bw, bh) / len(p["ref"]) * 1.1))
        m.cyl(-bw * 0.4, bh * 0.38, z + 0.05, min(bw, bh) * 0.04, 0.02, "print", 10)
    return m


def rnet(p):
    """Resistor array: black top, one terminal per lead."""
    m, (bw, bh) = Mesh(), p["body"]
    m.box(0, 0, 0.05, bw, bh, 0.45, "ceramic")
    m.box(0, 0, 0.5, bw * 0.96, bh * 0.94, 0.05, "resistor")
    for x, y, w, h in p["leads"]:
        m.box(x, y, 0, w * 0.8, h * 0.85, 0.5, "tin")
    return m


def rcoil(p):
    m, w, z = Mesh(), min(p["w"], p["h"]), p.get("z", 3.0)
    m.box(0, 0, 0, p["w"] * 0.96, p["h"] * 0.96, 0.6, "tin")
    m.cyl(0, 0, 0.6, w * 0.46, z - 0.9, "ferrite", 36)
    m.cyl(0, 0, z - 0.3, w * 0.42, 0.3, "ferrite", 36, w * 0.38)
    m.text(p["ref"], 0, 0, z + 0.02, w * 0.24)
    return m


def xfmr(p):
    m, (bw, bh), z = Mesh(), p["body"], p.get("z", 6.0)
    m.box(0, 0, 0.3, bw, bh, z * 0.3, "black", 0.3)
    m.box(0, 0, z * 0.3 + 0.3, bw * 0.98, bh * 0.72, z * 0.7, "ferrite", 0.4)
    m.box(0, 0, z * 0.42, bw * 0.55, bh * 0.94, z * 0.34, "kapton", 0.3)
    for s in (-1, 1):
        for i in range(3):
            m.box(s * p["w"] * 0.45, (i - 1) * p["h"] * 0.38, 0, p["w"] * 0.1, p["h"] * 0.13, 0.5, "tin")
    m.text(p["ref"], 0, 0, z + 0.32, bh * 0.24)
    return m


def osc(p):
    """Metal-lid oscillator with the printed code that decides its orientation."""
    m, w, h = Mesh(), p["w"], p["h"]
    m.box(0, 0, 0, w, h, 0.4, "ceramic")
    m.box(0, 0, 0.4, w * 0.92, h * 0.9, 0.75, "gold", 0.12)
    for i, line in enumerate(p.get("text", [p["ref"]])):
        m.text(line, w * 0.04, h * (0.16 - i * 0.36), 1.17, h * 0.27, "black")
    m.cyl(-w * 0.36, -h * 0.22, 1.15, h * 0.05, 0.02, "black", 12)
    return m


def diode(p):
    """Moulded diode; pol points to the banded end."""
    m, w, h, z = Mesh(), p["w"], p["h"], p.get("z", 1.1)
    px, py = p["pol"]
    m.box(0, 0, 0.1, w * (0.72 if px else 0.9), h * (0.72 if py else 0.9), z, "mold", 0.12)
    m.box(px * w * 0.25, py * h * 0.25, z + 0.1, w * (0.08 if px else 0.88), h * (0.08 if py else 0.88), 0.02, "print")
    for s in (-1, 1):
        m.box(px * s * w * 0.41, py * s * h * 0.41, 0, w * (0.18 if px else 0.6), h * (0.18 if py else 0.6), z * 0.35, "tin")
    return m


def big(body):
    def make(p):
        m = Mesh()
        chip(m, 0, 0, p["w"], p["h"], body)
        return m
    return make


def choke(p):
    """Wide power inductor with four terminals."""
    m, w, h, z = Mesh(), p["w"], p["h"], p.get("z", 5.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.box(sx * w * 0.32, sy * h * 0.42, 0, w * 0.34, h * 0.16, 0.7, "tin")
    m.box(0, 0, 0.2, w * 1.35, h * 0.8, z, "ferrite", 0.5)
    m.text(p["ref"], 0, 0, z + 0.22, w * 0.3)
    return m


def fuse(p):
    m, w, h = Mesh(), p["w"], p["h"]
    t = min(w, h) * 0.9
    m.box(0, 0, 0.05, w * 0.98, h * 0.7, t, "cream", 0.1)
    for s in (-1, 1):
        m.box(0, s * h * 0.4, 0, w, h * 0.2, t * 1.06, "tin", 0.08)
    m.text(p["ref"], 0, 0, t + 0.07, w * 0.3, "black")
    return m


def batt(p):
    """Holder of a 12.5 mm coin cell; the cell itself is a separate object."""
    m, w, h, r = Mesh(), p["bw"], p["bh"], 6.45
    rim = [(max(-w / 2, min(w / 2, 9.6 * math.cos(a))), max(-h / 2, min(h / 2, 9.6 * math.sin(a)))) for a in (i * math.pi / 24 for i in range(48))]
    m.prism(rim, 0.2, 0.7, "cream")
    arc = [(r * math.cos(a), r * math.sin(a)) for a in (math.radians(d) for d in range(-68, 69, 8))]
    for s in (-1, 1):
        side = arc + [(arc[-1][0], h / 2), (8.0, h * 0.42), (w / 2, h * 0.26), (w / 2, -h * 0.26), (8.0, -h * 0.42), (arc[0][0], -h / 2)]
        q = [(s * x, y) for x, y in side]
        m.prism(q[::-1] if s > 0 else q, 0.2, 3.1, "cream")
        m.box(s * (p["w"] / 2 - 1.3), 0, 0, 2.6, p["h"], 0.3, "tin")
        m.box(s * (w / 2 - 0.6), 0, 0.2, 1.4, p["h"] * 0.8, 3.1, "tin", 0.1)
        m.box(s * 7.0, 0, 3.05, 2.6, 2.4, 0.25, "tin")
    m.box(0, 0, 0.7, 5, 2.2, 0.15, "tin")
    return m


def grid(p):
    """Mezzanine socket with six rows of contacts."""
    m, w, h, z = Mesh(), p["w"], p["h"], p.get("z", 6.5)
    x0, x1, y0, y1 = p["cells"]
    if p["side"] == "bottom":
        y0, y1 = -y1, -y0
    m.box(0, 0, 0.3, w, h, z - 1.2, "black", 0.2)
    for s in (-1, 1):
        m.box(0, s * (h / 2 - 0.4), z - 0.9, w, 0.8, 1.2, "black", 0.1)
        m.box(s * (w / 2 - 0.4), 0, z - 0.9, 0.8, h, 1.2, "black", 0.1)
    m.box(x0 - 3.2, 0, z - 0.9, 1.6, h * 0.55, 0.9, "black")
    m.box(x1 + 3.4, 0, z - 0.9, 3.0, h * 0.55, 0.9, "black")
    for i in range(40):
        for k in range(6):
            m.box(x0 + (x1 - x0) * i / 39, y0 + (y1 - y0) * k / 5, z - 0.95, 0.42, 0.75, 0.5, "gold")
    return m


def lamp(p):
    m = Mesh()
    chip(m, 0, 0, p["w"], p["h"], "print")
    m.box(0, 0, min(p["w"], p["h"]) * 0.5, p["w"] * 0.6, p["h"] * 0.45, 0.3, "led", 0.1)
    return m


def chip(m, x, y, w, h, body):
    """Two-terminal part; the terminals sit on the long axis."""
    t = min(w, h) * (0.5 if body != "resistor" else 0.38)
    if w >= h:
        m.box(x, y, 0, w * 0.6, h * 0.96, t, body)
        for s in (-1, 1):
            m.box(x + s * w * 0.4, y, 0, w * 0.2, h, t * 1.06, "tin")
    else:
        m.box(x, y, 0, w * 0.96, h * 0.6, t, body)
        for s in (-1, 1):
            m.box(x, y + s * h * 0.4, 0, w, h * 0.2, t * 1.06, "tin")


MAKERS = {"ic": ic, "rnet": rnet, "rcoil": rcoil, "xfmr": xfmr, "osc": osc, "diode": diode, "cer": big("ceramic"), "bead": big("ferrite"), "res": big("resistor"),
          "choke": choke, "fuse": fuse, "batt": batt, "grid": grid, "lamp": lamp, "tant": tant, "so": so, "qfn": qfn, "block": block, "header": header, "coax": coax, "tact": tact, "xtal": xtal,
          "ferrite": ferrite, "signal": signal, "bga": bga, "qfp": qfp, "coil": coil, "cap": cap, "led": sled}
for part in LAYOUT["parts"]:
    if part["side"] == "bottom" and "pol" in part:
        part["pol"][1] *= -1  # built face up, then turned over
    if part["side"] == "bottom" and "leads" in part:
        part["leads"] = [[x, -y, w, h] for x, y, w, h in part["leads"]]
    o = on_side(MAKERS[part["type"]](part), f"P_{part['ref']}", part["x"], part["y"], part["side"])
    reserve(part["x"], part["y"], part["w"] + 2, part["h"] + 2, part["side"])
for x, y in LAYOUT["holes"]:
    for s in ("top", "bottom"):
        reserve(x, y, 7.5, 7.5, s)
for c in LAYOUT.get("conns", []):
    w, h = (13.5, 32) if c.get("rot") else (32, 13.5)
    reserve(c["x"], c["y"], w, h, "top")
    reserve(c["x"], c["y"], w * 0.95, h * 0.8, "bottom")
pr, mk, sj = LAYOUT.get("press"), LAYOUT.get("mark"), LAYOUT.get("smd")
for s in ("top", "bottom") if pr else ():
    reserve(pr["x"], pr["y"], 28, pr["n"] * 1.8 + 8, s)
if mk:
    reserve(mk["x"] + 4, mk["y"] - 4, 11, 11, "top")
if sj:
    reserve(sj["x"], sj["y"], *((11, sj["len"] + 3) if sj.get("rot") else (sj["len"] + 3, 11)), "top")


for side in ("top", "bottom"):
    m = Mesh()
    if "chips" in LAYOUT:
        for x, y, w, h, ang, s, *kind in LAYOUT["chips"]:
            if s != side:
                continue
            one = Mesh()
            chip(one, 0, 0, w, h, kind[0] if kind and kind[0] else "resistor" if (x * 3.1 + y * 5.3) % 1 < 0.45 else "ceramic")
            ang, y = (ang, y) if side == "top" else (-ang, -y)
            ca, sa = math.cos(ang), math.sin(ang)
            one.v = [(x + u * ca - v * sa, y + u * sa + v * ca, z) for u, v, z in one.v]
            for k, name in enumerate(one.mats):
                m._add(one.v if k == 0 else [], [], name)
            base_i = len(m.v) - len(one.v)
            m.f += [tuple(i + base_i for i in f) for f in one.f]
            m.m += [m.mats.index(one.mats[k]) for k in one.m]
    elif "smalls" in LAYOUT:
        for x, y, w, h, s in LAYOUT["smalls"]:
            if s == side:
                chip(m, x, y if side == "top" else -y, w, h, "ceramic" if (w * 7 + h * 3) % 1 < 0.5 else "resistor")
    else:
        hubs = [p for p in LAYOUT["parts"] if p["side"] == side]
        placed = 0
        for _ in range(9000):
            hub = rnd.choice(hubs)
            a, dist = rnd.uniform(0, 2 * math.pi), abs(rnd.gauss(0, 13)) + hub["w"] / 2
            x = round((hub["x"] + math.cos(a) * dist) / 1.3) * 1.3
            y = round((hub["y"] + math.sin(a) * dist) / 1.3) * 1.3
            w, h = rnd.choice(((2.0, 1.2), (1.6, 0.8), (1.6, 0.8), (3.2, 1.6), (1.0, 0.6)))
            if rnd.random() < 0.5:
                w, h = h, w
            if is_free(x, y, w + 0.7, h + 0.7, side):
                reserve(x, y, w + 0.5, h + 0.5, side)
                chip(m, x, y if side == "top" else -y, w, h, rnd.choice(("ceramic", "ceramic", "resistor")))
                placed += 1
            if placed >= LAYOUT["small_count"]:
                break
        print(side, "small parts:", placed)
    on_side(m, f"Smalls_{side}", 0, 0, side)

# ---------------------------------------------------------------- tools
def tool(name, build):
    m = Mesh()
    build(m)
    return m.obj(name, smooth=True)


def t_laser(m):
    m.cyl(0, 0, 0, 2, 5, "steel", 24, 5)
    m.cyl(0, 0, 5, 6.5, 8, "dark_steel", 32)
    m.box(0, 0, 13, 20, 20, 26, "tool", 1.4)
    m.box(0, -10.1, 20, 14, 0.6, 9, "fixture", 0.2)
    m.box(0, 0, 39, 9, 9, 8, "tool_accent", 0.8)


def t_scan(m):
    y = PH / 2 + 14
    for s in (-1, 1):
        m.box(0, s * y, -28, 5, 4, 56, "tool", 0.8)
        m.box(0, 0, s * 28 - 2, 5, 2 * y + 4, 4, "tool", 0.8)
        m.box(0, 0, s * 25.4 - 0.4, 1.1, 2 * y - 8, 0.8, "fx_scan")
        m.box(0, s * (y - 2.4), -24, 1.1, 0.8, 48, "fx_scan")


def t_blade(m):
    m.cyl(0, 0, 0, 24, 0.7, "steel", 72)
    m.cyl(0, 0, -2.5, 7, 2.5, "dark_steel", 32)
    for i in range(6):
        a = i * math.pi / 3
        m.cyl(math.cos(a) * 14, math.sin(a) * 14, 0.7, 2.2, 0.05, "black", 16)
    for i in range(48):
        a = i * math.pi / 24
        m.box(math.cos(a) * 24, math.sin(a) * 24, 0, 1.8, 1.8, 0.7, "steel")


def t_nozzle(m):
    m.cyl(0, 0, -30, 9, 16, "dark_steel", 32, 6.5)
    m.cyl(0, 0, -14, 6.5, 13, "steel", 32, 4.2)
    m.cyl(0, 0, -1.2, 3.8, 1.0, "fx_hot", 28, 3.2)
    m.cyl(0, 0, -0.2, 3.2, 0.8, "fx_hot", 28, 1.8)


def t_cutter(m):
    """Circular blade standing on its edge, axis along y."""
    m.cyl(0, -0.4, 0, 17, 0.8, "steel", 72, axis="y")
    m.cyl(0, -2.4, 0, 5, 4.8, "dark_steel", 32, axis="y")
    for i in range(5):
        a = i * 2 * math.pi / 5
        m.cyl(math.cos(a) * 10.5, -0.45, math.sin(a) * 10.5, 2, 0.9, "black", 16, axis="y")


def t_iron(m):
    m.cyl(0, 0, 0, 0.35, 6, "fx_hot", 16, 1.2)
    m.cyl(0, 0, 6, 1.5, 20, "steel", 20, 2.2)
    m.cyl(0, 0, 26, 5.5, 2, "dark_steel", 28)
    m.cyl(0, 0, 28, 4, 42, "handle", 28, 5)
    m.cyl(0, 0, 70, 2, 16, "black", 16)


def t_driver(m):
    m.cyl(0, 0, 0, 0.8, 26, "steel", 6)
    m.cyl(0, 0, 26, 3, 6, "dark_steel", 24, 5)
    m.cyl(0, 0, 32, 5.6, 34, "handle", 8)
    m.cyl(0, 0, 66, 5.6, 5, "tool_accent", 24, 3.6)


# ---------------------------------------------------------------- timeline
def key(o, t, loc=None, rot=None, sc=None, mode="BEZIER"):
    f = t * FPS + 1
    for path, val in (("location", loc and [c * S for c in loc]), ("rotation_euler", rot),
                      ("scale", None if sc is None else ((sc,) * 3 if not isinstance(sc, tuple) else sc))):
        if val is not None:
            setattr(o, path, val)
            o.keyframe_insert(path, frame=f)
            KEYS.append((o, path, f, mode))


KEYS = []
HID = 0.0001
steps, events = [], {"solder": [], "heat": []}


def show(o, t, d=0.35):
    key(o, t, sc=HID)
    key(o, t + d, sc=1)


def hide(o, t, d=0.35):
    key(o, t, sc=1)
    key(o, t + d, sc=HID)


def step(sid, length, cams):
    """cams: (seconds into the step, azimuth, elevation, distance, target x, y, z)."""
    t0 = steps[-1]["end"] if steps else 0.0
    steps.append({"id": sid, "start": t0, "end": round(t0 + length, 3),
                  "cam": [[round(t0 + c[0], 3), *c[1:]] for c in cams]})
    return t0


def flip(t, a, b, d=1.3):
    key(product, t, rot=(a, 0, 0))
    key(product, t + d, rot=(b, 0, 0))


def finish(anchors):
    """Curves, markers and the exported files."""
    for o, path, f, mode in KEYS:
        act = o.animation_data.action
        for fc in act.layers[0].strips[0].channelbag(o.animation_data.action_slot).fcurves:
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if abs(kp.co.x - f) < 0.01:
                        kp.interpolation = mode
                        kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"

    total = steps[-1]["end"]
    scene.frame_start, scene.frame_end = 1, int(total * FPS) + 1
    for s in steps:
        scene.timeline_markers.new(s["id"], frame=int(s["start"] * FPS) + 1)

    (OUT / "timeline.json").write_text(json.dumps({"total": total, "steps": steps, "events": events, "size": [W, PH], "anchors": anchors}))
    scene.frame_set(scene.frame_end)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "card.blend"), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "card.glb"), export_format="GLB", export_yup=True, export_animations=True,
        export_animation_mode="SCENE", export_force_sampling=True, export_frame_range=True,
        export_optimize_animation_size=True, export_image_format="WEBP", export_image_quality=82)
    tris = sum(len(p.vertices) - 2 for o in scene.objects if o.type == "MESH" for p in o.data.polygons)
    print("objects", len(scene.objects), "tris", tris, "glb MB", round((OUT / "card.glb").stat().st_size / 1e6, 2), "seconds", total)
