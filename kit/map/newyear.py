#!/usr/bin/env python3
"""新年广场（maps/newyear.json）是用这个脚本算出来的。想挪墙、挪箱子、改坡，改这里再跑一次，别去手改 JSON 里的坐标：
    python3 kit/map/newyear.py [输出文件]      不写就直接换掉 maps/newyear.json；跑完记得 npm run build 和 node kit/map/pack.mjs
会自己查有没有贴在一起会闪的面、地上有没有漏洞。布局参考 CF 里的新年广场，墙和箱子是自己搭的，没有用游戏里的模型和贴图。
"""
import json, math, os, sys

W, L = 80.0, 80.0
HX, HZ = W / 2, L / 2  # 40.0, 40.0

boxes = []
deco = []

def r2(v):
    return round(float(v), 2)

def rect(x0, x1, z0, z1, h, color, y0=0.0, note=''):
    assert x1 > x0 + 0.05 and z1 > z0 + 0.05, f"bad rect {note}: x=[{x0},{x1}] z=[{z0},{z1}]"
    assert h > y0 + 0.15, f"bad height {note}: y0={y0} h={h}"
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    w, d = x1 - x0, z1 - z0
    assert -HX <= cx <= HX and -HZ <= cz <= HZ, f"OOB center {note}: {cx},{cz}"
    b = {"at": [r2(cx), r2(cz)], "size": [r2(w), r2(d)], "color": color}
    if y0 > 0.001:
        b["y"] = [r2(y0), r2(h)]
    else:
        b["h"] = r2(h)
    if note:
        b["note"] = note
    boxes.append(b)
    return b

def ramp(x0, x1, z0, z1, h0, h1, direction, color, y0=0.0, note=''):
    assert x1 > x0 + 0.05 and z1 > z0 + 0.05, f"bad ramp {note}"
    assert h1 > h0 + 0.05, f"bad ramp heights {note}: {h0}->{h1}"
    run = (x1 - x0) if direction in ('+x', '-x') else (z1 - z0)
    slope = (h1 - h0) / run
    assert slope <= 0.62, f"ramp too steep {note}: slope={slope:.2f} ({h0}->{h1} over {run}m)"
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    w, d = x1 - x0, z1 - z0
    b = {"at": [r2(cx), r2(cz)], "size": [r2(w), r2(d)], "h": r2(h1), "h0": r2(h0), "ramp": direction, "color": color}
    if y0 > 0.001:
        b["y0"] = r2(y0)
    if note:
        b["note"] = note
    boxes.append(b)
    return b

def add_deco(x0, x1, z0, z1, y0, y1, color, note=''):
    assert x1 > x0 + 0.05 and z1 > z0 + 0.05 and y1 > y0 + 0.04, f"bad deco {note}"
    assert y0 >= 2.8, f"deco too low {note}: y0={y0}"
    d = {"at": [r2((x0 + x1) / 2), r2((z0 + z1) / 2)], "size": [r2(x1 - x0), r2(z1 - z0)], "y": [r2(y0), r2(y1)], "color": color}
    if note:
        d["note"] = note
    deco.append(d)

def lantern(cx, cz, y_bot, note='红灯笼'):
    add_deco(cx - 0.35, cx + 0.35, cz - 0.35, cz + 0.35, y_bot, y_bot + 0.65, '#d12620', note)
    add_deco(cx - 0.24, cx + 0.24, cz - 0.24, cz + 0.24, y_bot + 0.66, y_bot + 0.80, '#e6b83a', note + ' 金顶')

def paifang(cx, cz, span, axis='x', deck_y=3.20, note='中式牌坊'):
    yb = deck_y + 3.2
    if axis == 'x':
        add_deco(cx - span/2, cx + span/2, cz - 0.45, cz + 0.45, yb, yb + 0.75, '#a62620', note + ' 横梁')
        add_deco(cx - span/2 - 0.5, cx + span/2 + 0.5, cz - 0.75, cz + 0.75, yb + 0.76, yb + 1.25, '#3b424e', note + ' 飞檐')
        add_deco(cx - span*0.32, cx + span*0.32, cz - 0.55, cz + 0.55, yb + 1.26, yb + 1.75, '#d9a634', note + ' 金匾')
    else:
        add_deco(cx - 0.45, cx + 0.45, cz - span/2, cz + span/2, yb, yb + 0.75, '#a62620', note + ' 横梁')
        add_deco(cx - 0.75, cx + 0.75, cz - span/2 - 0.5, cz + span/2 + 0.5, yb + 0.76, yb + 1.25, '#3b424e', note + ' 飞檐')
        add_deco(cx - 0.55, cx + 0.55, cz - span*0.32, cz + span*0.32, yb + 1.26, yb + 1.75, '#d9a634', note + ' 金匾')


# ═══════════════════════════════════════════════════════════════
# COLOR PALETTE (CF 新年广场 Festive Chinese Courtyard & Winter Canal)
# ═══════════════════════════════════════════════════════════════
WATER     = '#3a6c7c'
FL_PLAZA  = '#c8bfb0'
FL_WOOD   = '#b88a56'
FL_SITE   = '#cfc4b2'
FL_RAMP   = '#b49268'

W_BRICK1  = '#cfc5b7'
W_BRICK2  = '#c0b4a3'
W_BRICK3  = '#b3a694'
W_RED     = '#9e2b24'
W_ROOF    = '#3c4350'
W_GOLD    = '#d4a336'

CRATE     = 'crate'
CRATE2    = '#b37538'
CRATE_RED = '#a8362c'
SLAT      = '#a87846'
TRAIN_GRN = '#3b5c4b'
TRAIN_RED = '#7a312b'
TRAIN_DRK = '#343a42'


# ═══════════════════════════════════════════════════════════════
# 1. FLOOR PLATEAUS, SUNKEN WATER CANAL (y=0.20) & SMOOTH RAMPS
# ═══════════════════════════════════════════════════════════════

# --- A. CENTRAL SUNKEN WATER CANAL (y = 0.20m) & FOUR WATER RAMPS (0.20 -> 3.20m) ---
rect(-22.0, 22.0, -8.5, 8.5, 0.20, WATER, note='中央水下河道主水面')
rect(-16.0, 10.5, 8.5, 16.0, 0.20, WATER, note='水下河道北侧水面（含中桥下）')
rect(16.0, 22.0, 8.5, 16.0, 0.20, WATER, note='水下东北角水面')
rect(-22.0, -16.0, -16.0, -8.5, 0.20, WATER, note='水下西南角水面')
rect(-10.5, 16.0, -16.0, -8.5, 0.20, WATER, note='水下河道南侧水面（含中桥下）')

# Four smooth water ramps (0.20 -> 3.20m, slope 0.40)
ramp(-22.0, -16.0, 8.5, 16.0, 0.20, 3.20, '+z', FL_RAMP, note='A 斜坡（水下 -> A 包点）')
ramp(10.5, 16.0, 8.5, 16.0, 0.20, 3.20, '+z', FL_RAMP, note='保卫水下斜坡（水下 -> 保卫中路）')
ramp(-16.0, -10.5, -16.0, -8.5, 0.20, 3.20, '-z', FL_RAMP, note='潜伏水下斜坡（水下 -> 潜伏中路）')
ramp(16.0, 22.0, -16.0, -8.5, 0.20, 3.20, '-z', FL_RAMP, note='B 斜坡（水下 -> B 包点）')

# ★★★ ICONIC WOODEN MID OVERPASS BRIDGE (y = [2.80, 3.20], 2.60m headroom over Water y=0.20!) ★★★
rect(-3.4, 3.4, -16.0, 16.0, 3.20, FL_WOOD, y0=2.80, note='中桥过街木桥（桥下水路净高 2.6 米）')

# --- B. NORTH HALF DECK (y = 3.20m): A SITE (NW), TRAIN LANE (N), GR SPAWN (NE) ---
rect(-38.0, -16.0, 16.0, 23.8, 3.20, FL_PLAZA, note='A 包点南侧与 A 桥头地面')
rect(-38.0, -35.0, 23.8, 38.0, 3.20, FL_PLAZA, note='A 包点西侧过道地面')
rect(-35.0, -24.0, 35.0, 38.0, 3.20, FL_PLAZA, note='A 包点北侧过道地面')
rect(-22.8, -16.0, 23.8, 38.0, 3.20, FL_PLAZA, note='A 包点东侧与列车地面')
rect(-35.0, -24.0, 25.0, 35.0, 3.60, FL_SITE, note='A 包点高台（3.6 米）')
ramp(-35.0, -24.0, 23.8, 25.0, 3.20, 3.60, '+z', FL_RAMP, note='A 包点南侧缓坡')
ramp(-24.0, -22.8, 25.0, 35.0, 3.20, 3.60, '-x', FL_RAMP, note='A 包点东侧缓坡')
rect(-24.0, -22.8, 23.8, 25.0, 3.20, FL_PLAZA, note='A 高台东南角衔接')
rect(-24.0, -22.8, 35.0, 38.0, 3.20, FL_PLAZA, note='A 高台东北角衔接')

rect(-16.0, 18.0, 16.0, 38.0, 3.20, FL_PLAZA, note='保卫家去 A 道及火车头平台')
rect(18.0, 38.0, 16.0, 38.0, 3.20, FL_PLAZA, note='保卫者复活点广场')

# --- C. SOUTH HALF DECK (y = 3.20m): BL SPAWN (SW), B LONG (S), B SITE (SE) ---
rect(-38.0, -18.0, -38.0, -16.0, 3.20, FL_PLAZA, note='潜伏者复活点广场')
rect(-18.0, 16.0, -38.0, -16.0, 3.20, FL_PLAZA, note='潜伏 B 通及中桥南侧平台')
rect(16.0, 38.0, -23.8, -16.0, 3.20, FL_PLAZA, note='B 包点北侧与 B 桥头地面')
rect(35.0, 38.0, -38.0, -23.8, 3.20, FL_PLAZA, note='B 包点东侧过道地面')
rect(24.0, 35.0, -38.0, -35.0, 3.20, FL_PLAZA, note='B 包点南侧过道地面')
rect(16.0, 22.8, -38.0, -23.8, 3.20, FL_PLAZA, note='B 包点西侧与 B 通口地面')
rect(24.0, 35.0, -35.0, -25.0, 3.60, FL_SITE, note='B 包点高台（3.6 米）')
ramp(24.0, 35.0, -25.0, -23.8, 3.20, 3.60, '-z', FL_RAMP, note='B 包点北侧缓坡')
ramp(22.8, 24.0, -35.0, -25.0, 3.20, 3.60, '+x', FL_RAMP, note='B 包点西侧缓坡')
rect(22.8, 24.0, -25.0, -23.8, 3.20, FL_PLAZA, note='B 高台西北角衔接')
rect(22.8, 24.0, -38.0, -35.0, 3.20, FL_PLAZA, note='B 高台西南角衔接')

# --- D. WEST & EAST OUTER LANES (exact tiling around arch pillars -> 0 Z-fighting!) ---
# West Lane: A Long
rect(-38.0, -28.0, -16.0, -5.8, 3.20, FL_WOOD, note='A 大道南段木板路')
rect(-35.6, -30.4, -5.8, -4.4, 3.20, FL_WOOD, note='A 大道门洞地面')
rect(-38.0, -28.0, -4.4, 16.0, 3.20, FL_WOOD, note='A 大道北段木板路')
rect(-28.0, -22.0, 10.0, 16.0, 3.20, FL_PLAZA, note='A 大道进 A 桥头连廊')
# East Lane: GR to B Back Lane
rect(28.0, 38.0, -16.0, 4.4, 3.20, FL_WOOD, note='保卫去 B 后路南段木板道')
rect(30.4, 35.6, 4.4, 5.8, 3.20, FL_WOOD, note='B 后路门洞地面')
rect(28.0, 38.0, 5.8, 16.0, 3.20, FL_WOOD, note='保卫去 B 后路北段木板道')
rect(22.0, 28.0, -16.0, -10.0, 3.20, FL_PLAZA, note='B 门进 B 桥头连廊')


# ═══════════════════════════════════════════════════════════════
# 2. PERIMETER COURTYARD BUILDINGS & INNER ARCHITECTURAL BLOCKS
# ═══════════════════════════════════════════════════════════════

rect(-40.0, -38.0, -40.0, 40.0, 10.8, W_BRICK2, note='西侧外围古建墙')
rect(38.0, 40.0, -40.0, 40.0, 10.8, W_BRICK2, note='东侧外围古建墙')
rect(-38.0, 38.0, -40.0, -38.0, 10.8, W_BRICK1, note='南侧外围古建墙')
rect(-38.0, 38.0, 38.0, 40.0, 10.8, W_BRICK1, note='北侧外围古建墙')

# Inner Buildings Flanking the Water Canal
rect(-28.0, -22.0, -16.0, 10.0, 9.2, W_BRICK1, note='A 大道与水下河道之间建筑')
rect(22.0, 28.0, -10.0, 16.0, 9.2, W_BRICK1, note='B 后路与水下河道之间建筑')

# Spawn Courtyard Festive Red Screen Walls (cleanly blocks 0s spawn-to-spawn sightlines while leaving wide exits!)
rect(-27.5, -16.5, -26.8, -25.4, 7.2, W_RED, note='潜伏家红漆影壁墙')
rect(16.5, 27.5, 25.4, 26.8, 7.2, W_RED, note='保卫家红漆影壁墙')

# B Long Classic Divider Wall (separates South B Long sniper lane from Mid South Overlook)
rect(-12.5, -3.5, -26.8, -25.4, 7.2, W_BRICK3, note='B 通西侧隔墙')
rect(3.5, 12.5, -26.8, -25.4, 7.2, W_BRICK3, note='B 通东侧隔墙')
rect(-3.5, 3.5, -26.8, -25.4, 7.2, W_RED, y0=6.2, note='B 通中门横梁')

# A Long Choke Arch Pillars
rect(-38.0, -35.6, -5.8, -4.4, 7.8, W_BRICK3, note='A 大道西门柱')
rect(-30.4, -28.0, -5.8, -4.4, 7.8, W_BRICK3, note='A 大道东门柱')
rect(-35.6, -30.4, -5.8, -4.4, 7.8, W_RED, y0=6.4, note='A 大道门楣')

# East B Back Lane Choke Arch Pillars
rect(28.0, 30.4, 4.4, 5.8, 7.8, W_BRICK3, note='B 后路西门柱')
rect(35.6, 38.0, 4.4, 5.8, 7.8, W_BRICK3, note='B 后路东门柱')
rect(30.4, 35.6, 4.4, 5.8, 7.8, W_RED, y0=6.4, note='B 后路门楣')


# ═══════════════════════════════════════════════════════════════
# 3. ICONIC LANDMARKS: MID BRIDGE SLATS, TRAIN LOCOMOTIVE, WATER JUMP CRATES & BOMBSITES
# ═══════════════════════════════════════════════════════════════

# --- Mid Bridge Wooden Side Slats with Classic Sniper Peek Gaps ---
for sx, sname in ((-3.36, '西'), (3.06, '东')):
    rect(sx, sx + 0.30, -15.2, -11.2, 5.25, SLAT, y0=3.20, note=f'中桥{sname}侧南木板')
    rect(sx, sx + 0.30, -3.5, 3.5, 5.25, SLAT, y0=3.20, note=f'中桥{sname}侧中木板')
    rect(sx, sx + 0.30, 11.2, 15.2, 5.25, SLAT, y0=3.20, note=f'中桥{sname}侧北木板')
    rect(sx, sx + 0.30, -11.15, -3.55, 4.15, W_RED, y0=3.20, note=f'中桥{sname}侧南护栏缺口')
    rect(sx, sx + 0.30, 3.55, 11.15, 4.15, W_RED, y0=3.20, note=f'中桥{sname}侧北护栏缺口')

# Mid Bridge center cover crate (classic 1.35m crouch-cover box on bridge deck y0 = 3.20!)
rect(-1.2, 1.2, -1.2, 1.2, 4.55, CRATE, y0=3.20, note='中桥中心掩体木箱')

# Grounded crimson Paifang columns flanking both Mid Bridge heads (outside x=±3.4 bridge edge!)
for cx in (-4.1, 4.1):
    for cz in (-16.4, 16.4):
        rect(cx - 0.35, cx + 0.35, cz - 0.35, cz + 0.35, 6.45, W_RED, note='中桥牌坊红木立柱')

# Low canal edge curbs along North & South Mid overhangs
rect(-9.6, -4.5, 15.5, 15.96, 4.25, W_RED, note='北岸中桥西侧矮栏')
rect(4.5, 9.6, 15.5, 15.96, 4.25, W_RED, note='北岸中桥东侧矮栏')
rect(-9.6, -4.5, -15.96, -15.5, 4.25, W_RED, note='南岸中桥西侧矮栏')
rect(4.5, 9.6, -15.96, -15.5, 4.25, W_RED, note='南岸中桥东侧矮栏')

# --- Iconic GR Spawn Steam Train Locomotive (保卫家火车头!) ---
rect(5.5, 16.8, 30.0, 34.4, 4.15, TRAIN_DRK, note='保卫家火车头底盘')
rect(5.7, 12.2, 30.2, 34.2, 6.25, TRAIN_GRN, note='火车头锅炉车体')
rect(12.2, 16.6, 30.1, 34.3, 6.95, TRAIN_RED, note='火车头驾驶室')
rect(6.8, 8.2, 31.5, 32.9, 7.55, TRAIN_DRK, note='火车头烟囱')
# 3DM Classic GR Opening Sniper Crate Stack (peeks Mid Bridge slat gap -> BL B-Entrance!)
rect(5.2, 7.6, 25.0, 27.4, 5.40, CRATE, note='火车头组合高箱')
rect(3.4, 5.1, 25.2, 27.2, 4.45, CRATE2, note='火车头组合矮箱')

# --- A Site Freight Carriage & Bombsite Cover ---
rect(-22.2, -16.2, 32.2, 36.4, 4.10, TRAIN_DRK, note='A 包点火车车厢底盘')
rect(-22.0, -16.4, 32.4, 36.2, 6.40, TRAIN_RED, note='A 包点红褐色火车车厢')
rect(-32.2, -29.8, 28.8, 31.2, 5.80, CRATE, note='A 包点中心高箱')
rect(-32.2, -30.2, 26.8, 28.6, 4.90, CRATE2, note='A 包点垫脚矮箱')
rect(-27.6, -25.4, 31.4, 33.6, 5.80, CRATE_RED, note='A 包点新年红箱')
rect(-27.6, -25.6, 26.2, 28.2, 4.90, CRATE, note='A 包点斜坡掩体箱')
rect(-19.2, -16.8, 17.4, 19.6, 4.55, CRATE, note='A 桥头架点木箱')
rect(-13.8, -11.4, 21.8, 24.0, 5.40, CRATE2, note='A 道口掩体高箱')
rect(-36.8, -34.2, 4.2, 6.8, 5.40, CRATE, note='A 大道双层高箱')
rect(-36.8, -34.6, 2.2, 4.0, 4.45, CRATE2, note='A 大道垫脚箱')
rect(-31.4, -29.0, -13.2, -10.8, 4.55, CRATE, note='A 大道近点掩体箱')
rect(-36.8, -34.6, -18.5, -16.2, 4.55, CRATE_RED, note='潜伏出 A 大转角箱')

# --- B Site Landmarks: Sneaky Corner, Crates & B Long Sniper Alley ---
rect(29.8, 32.2, -31.2, -28.8, 5.80, CRATE, note='B 包点中心高箱')
rect(30.2, 32.2, -28.6, -26.8, 4.90, CRATE2, note='B 包点垫脚矮箱')
rect(25.4, 27.6, -33.6, -31.4, 5.80, CRATE_RED, note='B 包点新年红箱')
rect(25.6, 27.6, -28.2, -26.2, 4.90, CRATE, note='B 包点靠水箱')
rect(33.2, 37.95, -20.8, -19.8, 6.20, W_BRICK3, note='B 包点阴点隔墙')
rect(35.4, 37.6, -23.0, -21.0, 4.55, CRATE2, note='B 包点阴点木箱')
rect(16.8, 19.2, -19.6, -17.4, 4.55, CRATE, note='B 桥头架枪木箱')
rect(11.4, 13.8, -24.0, -21.8, 5.40, CRATE2, note='B 道口高箱')
rect(3.0, 5.6, -34.8, -32.2, 5.40, CRATE, note='B 通高箱')
rect(5.8, 7.6, -34.6, -32.6, 4.45, CRATE2, note='B 通垫脚箱')
rect(-10.8, -8.4, -32.4, -30.2, 4.55, CRATE, note='B 通近点掩体箱')
rect(-7.4, -5.2, -24.4, -22.2, 4.55, CRATE, note='潜伏家去 B 平台架中桥箱')
rect(34.6, 36.8, -5.2, -2.8, 5.40, CRATE, note='B 后路双层高箱')
rect(29.0, 31.4, 11.4, 13.8, 4.55, CRATE2, note='保卫出 B 后路掩体箱')
rect(34.6, 36.8, 17.5, 19.8, 4.55, CRATE_RED, note='保卫家东侧新年红箱')

# --- Sunken Water Canal Cover, Bridge Piers & Solo-Jump Water Crates ---
rect(-12.2, -9.6, 0.2, 2.8, 2.40, CRATE, note='水下西侧大木箱')
rect(-9.4, -7.8, 0.6, 2.4, 1.45, CRATE2, note='水下西侧矮箱')
rect(9.6, 12.2, -2.8, -0.2, 2.40, CRATE, note='水下东侧大木箱')
rect(7.8, 9.4, -2.4, -0.6, 1.45, CRATE2, note='水下东侧矮箱')
rect(-3.4, -2.5, -1.2, 1.2, 2.80, W_BRICK3, note='中桥西桥墩')
rect(2.5, 3.4, -1.2, 1.2, 2.80, W_BRICK3, note='中桥东桥墩')
# Solo-jump water crate stacks (0.20 -> 1.35 -> 2.30 -> 3.20m)
rect(-9.4, -7.6, 13.6, 15.4, 1.35, CRATE, note='北岸水箱跳点低箱')
rect(-7.4, -5.6, 14.0, 15.8, 2.30, CRATE2, note='北岸水箱跳点高箱')
rect(7.6, 9.4, -15.4, -13.6, 1.35, CRATE, note='南岸水箱跳点低箱')
rect(5.6, 7.4, -15.8, -14.0, 2.30, CRATE2, note='南岸水箱跳点高箱')
rect(-32.2, -29.8, -26.8, -24.6, 4.55, CRATE, note='潜伏家木箱')
rect(29.8, 32.2, 24.6, 26.8, 4.55, CRATE, note='保卫家木箱')


# ═══════════════════════════════════════════════════════════════
# 4. CHINESE NEW YEAR FESTIVE ARCHITECTURE (deco, y >= 2.8m)
# ═══════════════════════════════════════════════════════════════

paifang(0.0, 16.4, span=9.2, axis='x', deck_y=3.20, note='中桥北牌坊')
paifang(0.0, -16.4, span=9.2, axis='x', deck_y=3.20, note='中桥南牌坊')
paifang(-33.0, -5.1, span=9.6, axis='x', deck_y=3.20, note='A 大道牌坊')
paifang(33.0, 5.1, span=9.6, axis='x', deck_y=3.20, note='B 后路牌坊')

for z_l in (-11.0, -5.5, 0.0, 5.5, 11.0):
    lantern(-3.2, z_l, 5.8, '中桥西灯笼')
    lantern(3.2, z_l, 5.8, '中桥东灯笼')
for z_l in (-12.0, 2.0, 12.0):
    lantern(-33.0, z_l, 7.2, 'A 大道红灯笼')
    lantern(33.0, -z_l, 7.2, 'B 后路红灯笼')
for x_l in (-10.0, 0.0, 10.0):
    lantern(x_l, -31.5, 7.2, 'B 通红灯笼')
    lantern(x_l, 22.0, 7.2, '保卫大道红灯笼')
lantern(-29.5, 30.0, 7.6, 'A 包点大红灯笼')
lantern(29.5, -30.0, 7.6, 'B 包点大红灯笼')

add_deco(-37.8, -28.2, -16.2, -15.6, 7.6, 8.5, '#c22922', 'A 大口春节红横幅')
add_deco(28.2, 37.8, 15.6, 16.2, 7.6, 8.5, '#c22922', 'B 后路春节红横幅')
add_deco(-16.0, 16.0, -31.8, -31.2, 8.2, 8.6, '#8f251f', 'B 通灯笼挂梁')
add_deco(-16.0, 16.0, 21.8, 22.4, 8.2, 8.6, '#8f251f', '保卫大道灯笼挂梁')
add_deco(-22.0, -21.7, -7.0, 5.0, 4.4, 7.4, '#b82a23', '水下西墙新年广告牌')
add_deco(-21.95, -21.65, -5.5, 3.5, 5.0, 6.8, '#e3b43b', '水下西墙金色福字框')
add_deco(21.7, 22.0, -5.0, 7.0, 4.4, 7.4, '#b82a23', '水下东墙新年广告牌')
add_deco(21.65, 21.95, -3.5, 5.5, 5.0, 6.8, '#e3b43b', '水下东墙金色福字框')

add_deco(-28.6, -21.4, -16.6, 10.6, 9.25, 9.85, W_ROOF, '西内建筑飞檐')
add_deco(-27.2, -22.8, -12.0, 6.0, 9.86, 11.1, W_RED, '西内建筑二层亭阁')
add_deco(-27.8, -22.2, -12.6, 6.6, 11.11, 11.7, W_ROOF, '西内建筑阁楼顶')
add_deco(21.4, 28.6, -10.6, 16.6, 9.25, 9.85, W_ROOF, '东内建筑飞檐')
add_deco(22.8, 27.2, -6.0, 12.0, 9.86, 11.1, W_RED, '东内建筑二层亭阁')
add_deco(22.2, 27.8, -6.6, 12.6, 11.11, 11.7, W_ROOF, '东内建筑阁楼顶')

add_deco(-38.0, -36.8, -38.0, 38.0, 9.6, 10.2, W_ROOF, '西墙挑檐')
add_deco(36.8, 38.0, -38.0, 38.0, 9.6, 10.2, W_ROOF, '东墙挑檐')
add_deco(-38.0, 38.0, -38.0, -36.8, 9.6, 10.2, W_ROOF, '南墙挑檐')
add_deco(-38.0, 38.0, 36.8, 38.0, 9.6, 10.2, W_ROOF, '北墙挑檐')
add_deco(-36.0, -18.0, 38.2, 39.8, 10.85, 12.5, W_RED, 'A 点北侧新年楼阁')
add_deco(-36.8, -17.2, 37.8, 40.0, 12.51, 13.1, W_ROOF, 'A 点楼阁飞檐')
add_deco(18.0, 36.0, -39.8, -38.2, 10.85, 12.5, W_RED, 'B 点南侧新年楼阁')
add_deco(17.2, 36.8, -40.0, -37.8, 12.51, 13.1, W_ROOF, 'B 点楼阁飞檐')


# ═══════════════════════════════════════════════════════════════
# 5. SPAWN POINTS & BOMBSITE MARKS (0 spawn-to-spawn sightlines!)
# ═══════════════════════════════════════════════════════════════
spawns = [
    [-32.5, -31.5, 3.2],
    [-28.5, -32.0, 3.2],
    [-24.5, -32.0, 3.2],
    [-34.5, -34.5, 3.2],
    [-30.0, -35.0, 3.2],
    [-25.5, -35.0, 3.2],
    [-23.0, -35.5, 3.2],
    [-34.5, -28.0, 3.2],
]

spawns2 = [
    [32.5, 31.5, 3.2],
    [28.5, 32.0, 3.2],
    [24.5, 32.0, 3.2],
    [34.5, 34.5, 3.2],
    [30.0, 35.0, 3.2],
    [25.5, 35.0, 3.2],
    [23.0, 35.5, 3.2],
    [34.5, 28.0, 3.2],
]

# 1v1 Duel spawns:
# duel on South Mid Overlook facing straight North across Mid Bridge & Water Canal!
# duel2 tucked behind East Water Crate in the Sunken Water Canal (only ~26m, 0 sightline, fast 3D Mid+Water fights!)
duel  = [-1.0, -20.5, 3.2]
duel2 = [13.5, 1.5, 0.2]

marks = [
    ["A", -29.5, 30.0, 5.0, 3.6],
    ["B", 29.5, -30.0, 5.0, 3.6],
]


# ═══════════════════════════════════════════════════════════════
# 6. AUTOMATED GEOMETRY SELF-CHECKS (Z-fighting & Floor Holes)
# ═══════════════════════════════════════════════════════════════
def bbox(b):
    x, z = b["at"]
    w, d = b["size"]
    y0 = b["y"][0] if "y" in b else b.get("y0", 0.0)
    y1 = b["y"][1] if "y" in b else b["h"]
    return (x - w/2, x + w/2, z - d/2, z + d/2, y0, y1)

def ov(a0, a1, b0, b1):
    return min(a1, b1) - max(a0, b0)

zfight = []
for i in range(len(boxes)):
    ax0, ax1, az0, az1, ay0, ay1 = bbox(boxes[i])
    for j in range(i + 1, len(boxes)):
        bx0, bx1, bz0, bz1, by0, by1 = bbox(boxes[j])
        if ov(ay0, ay1, by0, by1) <= 0.02:
            continue
        for ax, bx in ((ax0, bx0), (ax1, bx1)):
            if abs(ax - bx) < 0.015 and ov(az0, az1, bz0, bz1) > 0.05:
                zfight.append((f"X={ax:.2f}", boxes[i].get("note", i), boxes[j].get("note", j)))
        for az, bz in ((az0, bz0), (az1, bz1)):
            if abs(az - bz) < 0.015 and ov(ax0, ax1, bx0, bx1) > 0.05:
                zfight.append((f"Z={az:.2f}", boxes[i].get("note", i), boxes[j].get("note", j)))

holes = []
for gx in range(-39, 40):
    for gz in range(-39, 40):
        covered = False
        for b in boxes:
            x0, x1, z0, z1, y0, y1 = bbox(b)
            if x0 - 0.01 <= gx <= x1 + 0.01 and z0 - 0.01 <= gz <= z1 + 0.01 and y0 <= 0.01:
                covered = True
                break
        if not covered:
            holes.append((gx, gz))

print(f"Self-check: {len(zfight)} coplanar same-side face overlaps, {len(holes)} unintended y=0 floor holes")
for item in zfight[:12]:
    print("  ZFIGHT?", item)
if holes:
    print("  HOLES:", holes[:20])

data = {
    "format": "apex-map-1",
    "name": "新年广场",
    "about": "照 CF 新年广场布局：中桥立交、水下河道、A 大火车与 B 通对狙",
    "size": [W, L],
    "fence": 10.5,
    "mirror": "none",
    "marks": marks,
    "spawns": spawns,
    "spawns2": spawns2,
    "duel": duel,
    "duel2": duel2,
    "boxes": boxes,
    "deco": deco,
}

out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'maps', 'newyear.json')
raw = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(raw)

print(f"Wrote {out_path} ({len(boxes)} boxes, {len(deco)} deco, {len(raw)} bytes)")
