"""Dựng người từ MakeHuman (tài nguyên CC0) → assets/human/{human.json,human.bin,*.jpg|png}.

python3 tools/build_human.py --mh <kho makehuman>/makehuman --data <gói npm makehuman-data>/public/data
Chỉ chạy lại khi muốn đổi dáng, tư thế hay quần áo. Hệ toạ độ ra: mét, x đông (phải màn hình), y bắc, z lên; người nhìn về -y.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ap = argparse.ArgumentParser(); ap.add_argument("--mh", required=True); ap.add_argument("--data", required=True); A = ap.parse_args()
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "human"); os.makedirs(OUT, exist_ok=True)
D = A.mh + "/data/"
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def obj(path):
    v, vt, g, cur = [], [], {}, "x"
    for l in open(path):
        p = l.split()
        if not p: continue
        if p[0] == "v": v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt": vt.append([float(x) for x in p[1:3]])
        elif p[0] == "g": cur = p[1]
        elif p[0] == "f":
            c = [q.split("/") for q in p[1:]]; f = [int(q[0]) - 1 for q in c], [int(q[1]) - 1 for q in c]
            if len(f[0]) == 3: f = f[0] + f[0][2:], f[1] + f[1][2:]
            g.setdefault(cur, []).append(f)
    return np.array(v), np.array(vt), {k: (np.array([f[0] for f in x]), np.array([f[1] for f in x])) for k, x in g.items()}
BV, BT, BG = obj(D + "3dobjs/base.obj")
def target(name, w):
    for l in open(D + "targets/" + name + ".target"):
        p = l.split()
        if len(p) == 4 and p[0][0] != "#": BV[int(p[0])] += w * np.array([float(x) for x in p[1:]])
target("macrodetails/asian-male-young", .8); target("macrodetails/caucasian-male-young", .2)
target("macrodetails/universal-male-young-averagemuscle-averageweight", 1.)
target("macrodetails/height/male-young-averagemuscle-averageweight-maxheight", .25)
for n, w in [("expression/units/asian/mouth-corner-puller", .8), ("expression/units/asian/eye-left-slit", .0)]:
    if w and os.path.exists(D + "targets/" + n + ".target"): target(n, w)

# --- xương và trọng số ---
SK = json.load(open(D + "rigs/default.mhskel")); W = json.load(open(D + "rigs/default_weights.mhw"))["weights"]
names = list(SK["bones"]); idx = {n: i for i, n in enumerate(names)}
J = {k: BV[v].mean(0) for k, v in SK["joints"].items()}
head = np.array([J[SK["bones"][n]["head"]] for n in names]); tail = np.array([J[SK["bones"][n]["tail"]] for n in names])
WM = np.zeros((len(BV), len(names)))
for n, l in W.items():
    for i, w in l: WM[i, idx[n]] += w
s = WM.sum(1, keepdims=True); WM[s[:, 0] == 0, idx["root"]] = 1; WM /= np.maximum(WM.sum(1, keepdims=True), 1e-9)
kids = {n: [m for m in names if SK["bones"][m]["parent"] == n] for n in names}
def sub(n): return [n] + [x for k in kids[n] for x in sub(k)]
T = np.tile(np.eye(4), (len(names), 1, 1))
def cur(b, end=False): i = idx[b]; p = tail[i] if end else head[i]; return T[i][:3, :3] @ p + T[i][:3, 3]
def aa(ax, a):
    x, y, z = nrm(np.array(ax, float)); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def rot(b, R):
    p = cur(b); M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p - R @ p
    for n in sub(b): T[idx[n]] = M @ T[idx[n]]
def between(a, b, f=1.):
    a, b = nrm(np.array(a, float)), nrm(np.array(b, float)); ax = np.cross(a, b); n = np.linalg.norm(ax); return np.eye(3) if n < 1e-8 else aa(ax, np.arctan2(n, a @ b) * f)
def aim(b, c, d, f=1.): rot(b, between(cur(c) - cur(b), d, f))
# chân gần nhau hơn
for sd, x in (("L", .055), ("R", -.055)): d = cur("foot." + sd) - cur("upperleg01." + sd); aim("upperleg01." + sd, "foot." + sd, (x, d[1] / abs(d[1]), d[2] / abs(d[1]))); rot("foot." + sd, aa((0, 0, 1), -.0 if sd == "L" else .0))
# tay trái buông
aim("shoulder01.L", "lowerarm01.L", (.17, -1, .0), .30); aim("upperarm01.L", "lowerarm01.L", (.17, -1, -.02)); aim("lowerarm01.L", "wrist.L", (.05, -1, .22))
# tay phải: khuỷu hạ, cẳng tay chếch lên, lòng bàn tay hướng về người xem trước ngực
aim("shoulder01.R", "lowerarm01.R", (-.36, -1, .16), .30); aim("upperarm01.R", "lowerarm01.R", (-.40, -1, .12)); aim("lowerarm01.R", "wrist.R", (.42, .78, .62))
def hand_frame():
    w, m, i5, i2 = cur("wrist.R"), cur("finger3-1.R"), cur("finger5-1.R"), cur("finger2-1.R")
    y = nrm(m - w); x = i2 - i5; x = nrm(x - y * (x @ y)); return np.stack([x, y, np.cross(x, y)], 1)  # x: út → trỏ
goal_y = nrm(np.array([.14, 1, .02])); goal_n = np.array([0, .02, 1.])
def goal(): # pháp tuyến lòng bàn tay về +z của MakeHuman (phía người xem)
    H = hand_frame(); sgn = 1. ; z = nrm(goal_n - goal_y * (goal_n @ goal_y)); x = np.cross(goal_y, z)
    # tay phải, lòng hướng người xem, ngón lên: ngón cái (phía trỏ) nằm bên phải màn hình (+x)
    return np.stack([x, goal_y, np.cross(x, goal_y)], 1)
ax = nrm(cur("wrist.R") - cur("lowerarm01.R")); R = goal() @ hand_frame().T
q = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); tw = 2 * np.arctan2(q @ ax / 2, 1 + np.trace(R)); tw = 2 * np.arctan2(q @ ax, 1 + np.trace(R))
tw = (tw + np.pi) % (2 * np.pi) - np.pi; print("xoắn cẳng tay", round(np.degrees(tw)))
rot("lowerarm01.R", aa(ax, tw * .35)); rot("lowerarm02.R", aa(ax, tw * .45)); rot("wrist.R", goal() @ hand_frame().T)
# ngón tay duỗi, xoè nhẹ
for k, sp in zip(range(2, 6), (.10, .02, -.06, -.16)):
    for j, f in ((1, .75), (2, .8), (3, .8)):
        b = f"finger{k}-{j}.R"; c = cur(b, True) - cur(b); rot(b, between(c, goal_y + np.array([sp, 0, .05 * j]), f))
rot("neck02", aa((1, 0, 0), .03)); rot("head", aa((0, 1, 0), -.04))
def skin(V, w): M = np.einsum("vb,bij->vij", w, T); return np.einsum("vij,vj->vi", M[:, :3, :3], V) + M[:, :3, 3]

# --- các mảnh ---
def three(path):
    d = json.load(open(path)); F, i = d["faces"], 0; f, u = [], []
    while i < len(F): # bitmask của định dạng JSON cũ của three.js
        t = F[i]; i += 1; n = 4 if t & 1 else 3; a = F[i:i + n]; i += n
        if t & 2: i += 1
        b = F[i:i + n] if t & 8 else a
        if t & 8: i += n
        if t & 16: i += 1
        if t & 32: i += n
        if t & 64: i += 1
        if t & 128: i += n
        if n == 3: a, b = a + a[2:], b + b[2:]
        f.append(a); u.append(b)
    r = np.array(d["ref_vIdxs"]); w = np.array(d["weights"]); o = np.array(d["offsets"]).reshape(-1, 3)
    V = np.einsum("vk,vkc->vc", w, BV[r]) + o * SC; ww = np.maximum(w, 0); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9)
    return V, np.array(d["uvs"][0]).reshape(-1, 2), np.array(f), np.array(u), np.einsum("vk,vkb->vb", ww, WM[r])
SC = 1.0
def cc(V, F, U, FU, extra=None):
    """Một bước Catmull-Clark; uv nội suy thẳng."""
    n = len(V); fp = V[F].mean(1); E = np.concatenate([np.stack([F[:, i], F[:, (i + 1) % 4]], 1) for i in range(4)]); fi = np.tile(np.arange(len(F)), 4)
    ok = E[:, 0] != E[:, 1]; key = np.sort(E, 1); K = key[:, 0].astype(np.int64) * n + key[:, 1]; uq, inv = np.unique(K, return_inverse=True); a, b = uq // n, uq % n
    cnt = np.bincount(inv, minlength=len(uq)); sf = np.zeros((len(uq), V.shape[1])); np.add.at(sf, inv, fp[fi]); mid = (V[a] + V[b]) / 2
    ep = np.where((cnt == 2)[:, None], (V[a] + V[b] + sf) / 4, mid)
    val = np.zeros(n); Q = np.zeros_like(V); np.add.at(val, F.ravel(), 1); np.add.at(Q, F.ravel(), np.repeat(fp, 4, 0)); 
    en = np.zeros(n); Rm = np.zeros_like(V)
    good = a != b
    for x in (a[good], b[good]): np.add.at(en, x, 1); np.add.at(Rm, x, mid[good])
    bd = (cnt != 2) & good; bn = np.zeros(n); BR = np.zeros_like(V)
    for x in (a[bd], b[bd]): np.add.at(bn, x, 1); np.add.at(BR, x, mid[bd])
    N = np.maximum(en, 1)[:, None]; Vn = (Q / np.maximum(val, 1)[:, None] + 2 * Rm / N + (N - 3) * V) / N
    Vb = np.where((bn == 2)[:, None], (V * 2 + BR) / 4, V); Vn = np.where((bn > 0)[:, None], Vb, Vn)
    off = n + len(uq); NV = np.concatenate([Vn, ep, fp]); e = inv.reshape(4, -1).T + n; c = off + np.arange(len(F))
    NF = np.concatenate([np.stack([F[:, i], e[:, i], c, e[:, (i + 3) % 4]], 1) for i in range(4)])
    m = len(U); um = np.concatenate([(U[FU[:, i]] + U[FU[:, (i + 1) % 4]]) / 2 for i in range(4)]); uc = U[FU].mean(1); L = len(F)
    ue = m + np.arange(4 * L).reshape(4, L).T; ucx = m + 4 * L + np.arange(L)
    NU = np.concatenate([U, um, uc]); NFU = np.concatenate([np.stack([FU[:, i], ue[:, i], ucx, ue[:, (i + 3) % 4]], 1) for i in range(4)])
    return NV, NF, NU, NFU
parts, buf = {}, []; count = 0
def emit(name, V, F, U, FU, steps=1, at=None):
    global count
    X = V if at is None else np.concatenate([V, at], 1)
    for _ in range(steps): X, F, U, FU = cc(X, F, U, FU)
    P = X[:, :3]; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); tu = np.concatenate([FU[:, [0, 1, 2]], FU[:, [0, 2, 3]]])
    g = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); keep = np.linalg.norm(g, axis=1) > 1e-12; tri, tu, g = tri[keep], tu[keep], g[keep]
    N = np.zeros_like(P); [np.add.at(N, tri[:, k], g) for k in range(3)]; N = nrm(N)
    pair = np.stack([tri.ravel(), tu.ravel()], 1); uq, inv = np.unique(pair, axis=0, return_inverse=True); inv = inv.ravel()
    data = [P[uq[:, 0]], N[uq[:, 0]], U[uq[:, 1]]] + ([X[uq[:, 0], 3:]] if at is not None else [])
    parts[name] = dict(verts=len(uq), tris=len(tri), extra=0 if at is None else at.shape[1], offset=count)
    for d in data: b = d.astype("<f4").tobytes(); buf.append(b); count += len(b)
    b = inv.astype("<u4").tobytes(); parts[name]["index"] = count; buf.append(b); count += len(b)

P = A.data + "/proxies/"
suit = three(P + "clothes/male_casualsuit06/male_casualsuit06.json"); shoes = three(P + "clothes/shoes01/shoes01.json"); hair = three(P + "hair/short01/short01.json")
brow = three(P + "eyebrows/Eyebrows_01/Eyebrows_01.json"); lash = three(P + "eyelashes/Eyelashes_01/Eyelashes_01.json")

BP = skin(BV, WM); SP = skin(suit[0], suit[4]); SH = skin(shoes[0], shoes[4])
lo = SH[:, 1].min(); F0, FU0 = BG["body"]; hi = BP[np.unique(F0)][:, 1].max(); SCALE = 1.70 / (hi - lo)
def world(V): V = V.copy(); V[:, 1] -= lo; V *= SCALE; V[:, 0] -= X0; return np.stack([V[:, 0], -V[:, 2] + .02, V[:, 1]], 1)
X0 = 0.
# thân: chỉ giữ phần lộ ra ngoài áo quần
arm = lambda sd: WM[:, [idx[n] for n in sub("lowerarm01." + sd)]].sum(1)
up = {sd: np.clip(((BV - J[f"upperarm01.{sd}____head"]) @ (J[f"lowerarm01.{sd}____head"] - J[f"upperarm01.{sd}____head"])) / np.sum((J[f"lowerarm01.{sd}____head"] - J[f"upperarm01.{sd}____head"]) ** 2), 0, 1) * (WM[:, [idx[f"upperarm01.{sd}"], idx[f"upperarm02.{sd}"]]].sum(1) > .5) for sd in "LR"}
neck = BV[:, 1] > J["neck01____head"][1] - 1.5
show = neck & (np.abs(BV[:, 0]) < 1.25) | (arm("L") > .2) | (arm("R") > .2) | (up["L"] > .28) | (up["R"] > .28)
k = show[F0].all(1); F1, FU1 = F0[k], FU0[k]
# toạ độ riêng của bàn tay phải để vẽ chỉ tay (tính ở tư thế nghỉ)
w0, m0, i5, i2 = [J[SK["bones"][n]["head"]] for n in ("wrist.R", "finger3-1.R", "finger5-1.R", "finger2-1.R")]
hy = m0 - w0; Lh = np.linalg.norm(hy); hy = hy / Lh; hx = i2 - i5; hx = nrm(hx - hy * (hx @ hy)); hz = np.cross(hx, hy); q = BV - w0
hw = WM[:, [idx[n] for n in sub("wrist.R")]].sum(1)
hc = np.stack([q @ hx / Lh, q @ hy / Lh, hw], 1)
# da đầu dưới tóc: hc.z âm để shader tô sẫm, kẻo lộ viền đỏ ở chân tóc
near_head = np.where(BV[:, 1] > J["head____head"][1])[0]; dist = np.array([np.sqrt(((hair[0] - BV[i]) ** 2).sum(1).min()) for i in near_head])
hc[near_head, 2] = -np.clip((.17 - dist) / .09, 0, 1)
def compact(V, F, at=None):
    u, inv = np.unique(F, return_inverse=True); return V[u], inv.reshape(F.shape), (None if at is None else at[u])
v, f, at = compact(world(BP), F1, hc); emit("body", v, f, BT, FU1, 1, at)
emit("suit", world(SP), suit[2], suit[1], suit[3], 1); emit("shoes", world(SH), shoes[2], shoes[1], shoes[3], 1)
for n, p, st in (("hair", hair, 0), ("brow", brow, 0), ("lash", lash, 0)): emit(n, world(skin(p[0], p[4])), p[2], p[1], p[3], st)
# mắt độ phân giải cao (mhclo)
EV, ET, EG = obj(D + "eyes/high-poly/high-poly.obj"); rows, scl, on = [], [], False
for l in open(D + "eyes/high-poly/high-poly.mhclo"):
    p = l.split()
    if p and p[0].endswith("_scale"): scl.append((p[0][0], int(p[1]), int(p[2]), float(p[3])))
    if on and len(p) == 9: rows.append([float(x) for x in p])
    if p and p[0] == "verts": on = True
rows = np.array(rows); r = rows[:, :3].astype(int); sc = {a: abs(BV[i, "xyz".index(a)] - BV[j, "xyz".index(a)]) / d for a, i, j, d in scl}
eV = np.einsum("vk,vkc->vc", rows[:, 3:6], BV[r]) + rows[:, 6:] * np.array([sc[a] for a in "xyz"]); eW = np.einsum("vk,vkb->vb", np.maximum(rows[:, 3:6], 0), WM[r]); eW /= eW.sum(1, keepdims=True)
f = np.concatenate([x[0] for x in EG.values()]); u = np.concatenate([x[1] for x in EG.values()]); emit("eyes", world(skin(eV, eW)), f, ET, u, 0)
c = lambda b: world(np.array([cur(b)]))[0]
palm = (c("wrist.R") * .45 + c("finger3-1.R") * .55); inside = world(BP)[(hw > .9)]; near = inside[np.linalg.norm(inside[:, [0, 2]] - palm[[0, 2]], axis=1) < .02]; palm[1] = near[:, 1].min()
meta = dict(parts=parts, palm=palm.round(5).tolist(), height=1.70)
open(OUT + "/human.bin", "wb").write(b"".join(buf)); json.dump(meta, open(OUT + "/human.json", "w"), indent=1); print(meta)

# --- ảnh bề mặt ---
def up2(im, k=2): return im.resize((im.width * k, im.height * k), Image.LANCZOS)
im = Image.open(A.data + "/skins/young_asian_male/textures/young_lightskinned_male_diffuse3.png").convert("RGB"); up2(im).save(OUT + "/skin.jpg", quality=92)
s = Image.open(P + "clothes/male_casualsuit06/textures/male_casualsuit06_diffuse.png").convert("RGBA"); a = np.array(s).astype(float); h = a.shape[0]
t = a[: int(h * .42)]; t[..., :3] = np.where((t[..., 3:] > 0) & ((t[..., :3].max(-1) - t[..., :3].min(-1))[..., None] > 14) | (t[..., :3].mean(-1)[..., None] < 185), 208, t[..., :3])  # xoá chữ in trên áo
t[..., :3] = np.clip(t[..., :3].mean(-1, keepdims=True), 204, 210) / 208 * np.array([226, 172, 58]); t[..., 3] = 255; a[: int(h * .42)] = t; bg = np.array([90, 110, 140]);  # áo vàng
a[..., :3] = a[..., :3] * (a[..., 3:] / 255) + bg * (1 - a[..., 3:] / 255); up2(Image.fromarray(a[..., :3].astype("uint8"))).save(OUT + "/suit.jpg", quality=92)
up2(Image.open(P + "clothes/male_casualsuit06/textures/male_casualsuit06_normal.png").convert("RGB")).save(OUT + "/suit_n.jpg", quality=92)
up2(Image.open(P + "clothes/male_casualsuit06/textures/male_casualsuit06_ao.png").convert("L")).save(OUT + "/suit_ao.jpg", quality=88)
Image.open(P + "clothes/shoes01/textures/shoes01_diffuse.png").convert("RGB").save(OUT + "/shoes.jpg", quality=90)
for n, p in (("hair", "hair/short01/textures/short01_diffuse.png"), ("brow", "eyebrows/Eyebrows_01/textures/Eyebrows_01.png"), ("lash", "eyelashes/Eyelashes_01/textures/Eyelashes_01.png")): Image.open(P + p).convert("RGBA").save(OUT + f"/{n}.png", optimize=True)
Image.open(D + "eyes/materials/brown_eye.png").convert("RGBA").resize((512, 512), Image.LANCZOS).save(OUT + "/eye.png")
