#!/usr/bin/env python3
"""沙二（maps/dust.json）是用这个脚本算出来的。想挪墙、挪箱子、改坡，改这里再跑一次，别去手改 JSON 里的坐标：
    python3 kit/map/dust2.py [输出文件]      不写就直接换掉 maps/dust.json；跑完记得 npm run build 和 node kit/map/pack.mjs
会自己查有没有贴在一起会闪的面、地上有没有漏洞。布局参考 CS2 里的 Dust2，墙和箱子是自己搭的，没有用游戏里的模型和贴图。
"""
import json, os, sys

W, L = 105.22, 113.48
HX, HZ = W / 2, L / 2  # 52.61, 56.74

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

def car(cx, cz, floor_y, length, width, along='z', body_col='#49535e', cab_col='#38404a', note=''):
    if along == 'z':
        rect(cx - width/2, cx + width/2, cz - length/2, cz + length/2, floor_y + 1.05, body_col, note=note + ' 车身')
        rect(cx - width*0.44, cx + width*0.44, cz - length*0.26, cz + length*0.22, floor_y + 1.62, cab_col, note=note + ' 车顶')
    else:
        rect(cx - length/2, cx + length/2, cz - width/2, cz + width/2, floor_y + 1.05, body_col, note=note + ' 车身')
        rect(cx - length*0.24, cx + length*0.24, cz - width*0.44, cz + width*0.44, floor_y + 1.62, cab_col, note=note + ' 车顶')

def double_doors(cx, cz, floor_y, span, thick, axis='x', gap=1.9, offset=0.42, wall_h=8.8, door_h=3.1, door_col='#53706a', lintel_col='#c9a673', note=''):
    leaf = (span - gap) / 2
    assert leaf >= 0.6, f"door leaf too small {note}"
    if axis == 'x':
        rect(cx - span/2, cx + span/2, cz - thick/2, cz + thick/2, wall_h, lintel_col, y0=floor_y + door_h, note=note + ' 门楣')
        rect(cx - span/2 + 0.04, cx - gap/2, cz - offset - 0.32, cz - offset + 0.32, floor_y + door_h - 0.02, door_col, note=note + ' 左门')
        rect(cx + gap/2, cx + span/2 - 0.04, cz + offset - 0.32, cz + offset + 0.32, floor_y + door_h - 0.02, door_col, note=note + ' 右门')
    else:
        rect(cx - thick/2, cx + thick/2, cz - span/2, cz + span/2, wall_h, lintel_col, y0=floor_y + door_h, note=note + ' 门楣')
        rect(cx - offset - 0.32, cx - offset + 0.32, cz - span/2 + 0.04, cz - gap/2, floor_y + door_h - 0.02, door_col, note=note + ' 南门')
        rect(cx + offset - 0.32, cx + offset + 0.32, cz + gap/2, cz + span/2 - 0.04, floor_y + door_h - 0.02, door_col, note=note + ' 北门')


# ═══════════════════════════════════════════════════════════════
# COLOR PALETTE (CS2 Dust 2 Sunlit Moroccan Sandstone)
# ═══════════════════════════════════════════════════════════════
FL_SAND   = '#c6ac80'
FL_MID    = '#bda274'
FL_SITE   = '#cfb589'
FL_BSITE  = '#be9e6e'
FL_TUN    = '#9f8662'
FL_RAMP   = '#c2a77b'
FL_PLAT   = '#c8ac7d'

W1 = '#dec294'
W2 = '#d3b27e'
W3 = '#c8a36d'
W4 = '#e2c99e'
W5 = '#bc945f'
ROOF = '#9c7d54'
PARAPET = '#cfa974'
DOOR = '#53706a'
CRATE = 'crate'
CRATE2 = '#b3864d'
BLUE = 'blue'


# ═══════════════════════════════════════════════════════════════
# 1. FLOOR PLATEAUS & SMOOTH RAMPS (Non-overlapping exact tiling!)
# ═══════════════════════════════════════════════════════════════

# --- A. T Spawn Plateau (y = 4.80m), T Ramp, Suicide & Outside Long ---
rect(-45.5, 16.0, -54.8, -42.5, 4.80, FL_SITE, note='T 出生点高台')
ramp(-45.5, -28.0, -42.5, -34.5, 3.40, 4.80, '-z', FL_RAMP, note='T 斜坡')
rect(-49.5, -28.0, -34.5, -7.5, 3.40, FL_SAND, note='B 洞外广场地面')
ramp(-28.0, -20.0, -42.5, -37.5, 3.80, 4.80, '-z', FL_RAMP, note='T 出生点西侧缓坡')
ramp(-28.0, -20.0, -37.5, -34.5, 3.40, 3.80, '-z', FL_RAMP, note='T 坡衔接缓坡')
rect(-28.0, -20.0, -34.5, -29.0, 3.40, FL_SAND, note='T 坡底转角地面')

# Suicide corridor
ramp(0.0, 9.0, -42.5, -37.0, 3.80, 4.80, '-z', FL_RAMP, note='T 出生点下自杀道缓坡')
rect(-9.0, 0.0, -41.4, -36.5, 3.80, FL_MID, note='自杀道起点平台')
rect(0.0, 9.0, -37.0, -36.5, 3.80, FL_MID, note='自杀道转角衔接')
ramp(-9.0, -2.5, -36.5, -21.0, 3.40, 3.80, '-z', FL_RAMP, note='自杀道斜坡')

# Outside Long (T Spawn East 4.80 -> ramp -> 2.40 courtyard)
rect(9.0, 16.0, -42.5, -38.0, 4.80, FL_SITE, note='A 大门外起坡高台')
ramp(9.0, 27.5, -38.0, -30.0, 2.40, 4.80, '-z', FL_RAMP, note='A 大门外斜坡')
rect(9.0, 27.5, -30.0, -20.5, 2.40, FL_SAND, note='A 大门外广场地面')
ramp(4.0, 9.0, -20.5, -14.5, 2.40, 3.40, '-x', FL_RAMP, note='中路顶部去 A 门外斜坡')
rect(9.0, 17.5, -20.5, -14.5, 2.40, FL_SAND, note='A 门外西侧通道地面')

# --- B. Top Mid, Mid Slope, Lower Mid, Catwalk & Short Stairs ---
rect(-16.0, 0.0, -21.0, -10.0, 3.40, FL_MID, note='中路顶部地面')
rect(0.0, 4.0, -21.0, -12.5, 3.40, FL_MID, note='中路顶部东侧地面')
rect(-16.0, -10.0, -10.0, -7.5, 3.40, FL_MID, note='中路顶部西北角地面')
ramp(-10.0, 0.0, -10.0, 6.0, 1.80, 3.40, '-z', FL_RAMP, note='中路大斜坡')
rect(-10.0, 0.0, 6.0, 16.5, 1.80, FL_MID, note='中路下段地面')
# Threshold directly inside Mid Double Doors (strictly between the door pillars x=-7.8..-3.2!)
rect(-7.8, -3.2, 16.5, 18.0, 1.80, FL_MID, note='中门门槛地面')

# Catwalk & Short Stairs
ramp(0.0, 4.2, -12.5, -10.0, 3.00, 3.40, '-z', FL_RAMP, note='中路顶部上猫道缓坡')
rect(0.0, 4.2, -10.0, 12.5, 3.00, FL_PLAT, note='猫道中段')
rect(0.0, 5.0, 12.5, 17.5, 3.00, FL_PLAT, note='A 小楼梯底平台')
ramp(5.0, 10.5, 12.5, 17.5, 3.00, 4.60, '+x', FL_RAMP, note='A 小楼梯斜坡')
rect(10.5, 18.5, 12.5, 17.5, 4.60, FL_SITE, note='A 小楼梯顶转角平台')
rect(12.5, 18.5, 17.5, 25.5, 4.60, FL_SITE, note='A 小上段通道地面')

# ★★★ ICONIC A SHORT OVERPASS BRIDGE (y = 4.20..4.60, spanning OVER CT Spawn y=1.60!) ★★★
rect(12.5, 18.5, 25.5, 36.5, 4.60, FL_SITE, y0=4.20, note='A 小过街天桥桥面（桥下 CT 出生点净高 2.6 米）')

# --- C. Upper & Lower B Tunnels, B Site, B Back Plat & B Mid Slope ---
rect(-41.5, -35.5, -7.5, -0.5, 3.40, FL_TUN, note='B 洞入口地面')
rect(-50.5, -24.5, -0.5, 11.5, 3.40, FL_TUN, note='上洞大厅地面')
rect(-48.2, -43.2, 11.5, 20.5, 3.40, FL_TUN, note='上洞出 B 点通道地面')
ramp(-24.5, -18.0, 5.5, 11.5, 1.80, 3.40, '-x', FL_TUN, note='B 洞楼梯斜坡')
rect(-18.0, -10.0, 5.5, 13.5, 1.80, FL_TUN, note='下洞地面')

# Bombsite B main floor (tiled cleanly around Back Plat so ZERO coplanar overlap!)
rect(-50.5, -28.5, 20.5, 34.0, 3.40, FL_BSITE, note='B 包点南侧主地面')
rect(-42.0, -28.5, 34.0, 45.5, 3.40, FL_BSITE, note='B 包点中心主地面')
rect(-30.0, -28.5, 45.5, 52.0, 3.40, FL_BSITE, note='B 包点窗内东北地面')
# B Back Plat (raised 3.80m along West & North edges)
rect(-50.5, -43.5, 34.0, 52.0, 3.80, FL_PLAT, note='B 包点西侧高台')
rect(-43.5, -30.0, 47.0, 52.0, 3.80, FL_PLAT, note='B 包点后高台')
ramp(-43.5, -42.0, 34.0, 47.0, 3.40, 3.80, '-x', FL_RAMP, note='B 西高台缓坡')
ramp(-42.0, -30.0, 45.5, 47.0, 3.40, 3.80, '+z', FL_RAMP, note='B 后高台缓坡')

# B Doors threshold (x=-28.5..-27.3, z=29.2..34.2) + B Doors / B Window outside landing (x=-27.3..-24.5!)
rect(-28.5, -27.3, 29.2, 34.2, 3.40, FL_SAND, note='B 门门槛地面')
rect(-27.3, -24.5, 25.5, 45.0, 3.40, FL_SAND, note='B 门与 B 窗外平台')
ramp(-24.5, -16.0, 25.5, 45.0, 1.80, 3.40, '-x', FL_RAMP, note='B 门外斜坡')

# --- D. CT Mid & CT Spawn (passing cleanly UNDER A Short Overpass!) ---
rect(-16.0, -1.5, 18.0, 45.0, 1.80, FL_MID, note='CT 中路地面')
ramp(-1.5, 0.0, 25.5, 45.0, 1.60, 1.80, '-x', FL_MID, note='CT 中路到 CT 出生点缓坡')
rect(0.0, 20.5, 25.5, 40.5, 1.60, FL_MID, note='CT 出生点及 A 小桥下通道地面')
ramp(20.5, 22.5, 25.5, 36.5, 1.60, 2.00, '+x', FL_RAMP, note='CT 出 A 过点缓坡')

# --- E. Long A Doors (Bedroom), Long A, SUNKEN A Pit (y=0.00!), A Cross, Unified A Ramp & Bombsite A ---
# Bedroom floor + exact doorway thresholds (zero overlap with door pillars!)
rect(18.8, 27.5, -19.2, -7.8, 2.40, FL_SAND, note='A 大门房间内部地面')
rect(20.4, 25.2, -20.5, -19.2, 2.40, FL_SAND, note='A 第一道门门槛地面')
rect(20.6, 25.4, -7.8, -6.5, 2.40, FL_SAND, note='A 第二道门门槛地面')
# Long Corner & Outside Blue
rect(18.5, 36.8, -6.5, 4.5, 2.40, FL_SAND, note='A 大门外与蓝箱地面')
rect(36.8, 48.5, -3.5, 4.5, 2.40, FL_SAND, note='A 大坑口地面')
rect(35.0, 38.0, -19.5, -3.5, 2.40, FL_SAND, note='A 大坑西侧台沿')
# ★★★ SUNKEN A PIT (y = 0.00m ground at x=38.0..48.5, z=-19.5..-9.0!) + PIT RAMP (0.00 -> 2.40m) ★★★
ramp(38.0, 48.5, -9.0, -3.5, 0.00, 2.40, '+z', FL_RAMP, note='A 大坑斜坡（0.0 -> 2.4 米）')

# Long A Straightaway past Car -> Cross -> Unified A Ramp -> A Site & Goose
rect(31.5, 48.5, 4.5, 26.5, 2.40, FL_SAND, note='A 大主干道地面')
ramp(31.5, 48.5, 26.5, 28.5, 2.00, 2.40, '-z', FL_RAMP, note='A 大到过点缓坡')
rect(22.5, 31.5, 25.5, 28.5, 2.00, FL_SAND, note='A 大房屋北侧过点地面')
rect(22.5, 48.5, 28.5, 35.0, 2.00, FL_SAND, note='A 大过点地面')
rect(22.5, 34.0, 35.0, 36.5, 2.00, FL_SAND, note='A 平台下电梯外侧地面')
ramp(34.0, 48.5, 35.0, 43.5, 2.00, 4.60, '+z', FL_RAMP, note='A 斜坡主坡（2.0 -> 4.6 米）')
rect(12.5, 34.0, 36.5, 50.5, 4.60, FL_SITE, note='A 包点及 A 小衔接主平台（4.6 米）')
rect(34.0, 48.5, 43.5, 53.0, 4.60, FL_SITE, note='A 包点东侧与鹅位平台（Goose）')


# ═══════════════════════════════════════════════════════════════
# 2. MAJOR BUILDINGS, PERIMETER BLOCKS & SEALED SOLID TUNNEL ROOFS
# ═══════════════════════════════════════════════════════════════

# --- Outer Perimeter Buildings (h >= 11.0 > fence 10.8 -> clean sandstone skyline) ---
rect(-52.61, 16.0, -56.74, -54.8, 11.2, W3, note='T 出生点后墙建筑')
rect(-52.61, -45.5, -54.8, -34.5, 11.0, W2, note='T 出生点西侧建筑')
rect(16.0, 52.61, -56.74, -38.0, 11.2, W1, note='东南角大建筑')
rect(27.5, 52.61, -38.0, -19.5, 11.0, W2, note='A 大门外及大坑南侧建筑')
rect(48.5, 52.61, -19.5, 56.74, 11.2, W4, note='A 大与 A 点东侧连排建筑')
rect(12.0, 48.5, 53.0, 56.74, 11.2, W1, note='A 包点与鹅位北侧建筑')
rect(12.0, 34.0, 50.5, 53.0, 10.6, W2, note='A 包点后方墙体')
rect(-52.61, 12.0, 52.0, 56.74, 11.2, W3, note='B 包点与 CT 北侧大建筑')
rect(-52.61, -50.5, -34.5, 52.0, 11.2, W2, note='西侧外围建筑墙')
rect(-50.5, -49.5, -34.5, -7.5, 9.6, W3, note='B 洞外西侧墙')

# --- T Spawn / Suicide / Top Mid / Outside Long Divider Buildings ---
# CS2 T-Spawn Mid-blocking wall (strictly x=-9.0..0.0, z=-42.5..-41.4, seamlessly meeting T-Mid house at x=-9.0!)
rect(-9.0, 0.0, -42.5, -41.4, 7.4, W4, note='CS2 T 出生点防中门直架矮高墙')
# Building separating T Ramp / Outside B from Suicide & Top Mid (starts flush at z=-42.5 -> 0 holes!)
rect(-20.0, -9.0, -42.5, -21.0, 9.4, W2, note='T 斜坡与自杀道中间建筑')
rect(-28.0, -20.0, -29.0, -7.5, 9.4, W3, note='B 洞外与中路顶部中间建筑')
rect(-20.0, -16.0, -21.0, -7.5, 9.4, W3, note='中路顶部西侧建筑')
# Mid Island building
rect(-2.5, 9.0, -36.5, -20.5, 9.2, W1, note='中路小岛建筑')
# Central East building between Top Mid/Catwalk and Long Doors/Blue (split cleanly to meet x=18.5 at z=-6.5..12.5!)
rect(4.2, 17.5, -14.5, -6.5, 9.6, W2, note='猫道与 A 门房之间南段建筑')
rect(4.2, 18.5, -6.5, 12.5, 9.6, W2, note='猫道与 A 大蓝箱之间大建筑')
# Big iconic Dust 2 building between A Short and Long A
rect(18.5, 31.5, 4.5, 25.5, 9.8, W1, note='A 小与 A 大之间标志性大房子')
# Lower A Short / CT Mid divider building
rect(-1.0, 12.5, 17.5, 25.5, 9.4, W4, note='A 小楼梯与 CT 中路之间建筑')
# CT Back / B-to-CT north wall housing (cleanly x=-27.3..10.0, z=45.0..52.0 — 0 overlap, full B Window clearance!)
rect(-27.3, 10.0, 45.0, 52.0, 9.8, W2, note='CT 后方与 B 窗外北侧建筑')
rect(0.0, 10.0, 40.5, 45.0, 9.4, W3, note='CT 出生点北侧凹槽建筑')
rect(10.0, 12.5, 36.5, 52.0, 9.8, W3, note='CT 出生点与 A 包点分隔高墙')

# --- B Tunnels Walls & SEALED SOLID CEILINGS ---
rect(-50.5, -41.5, -7.5, -0.5, 9.2, W2, note='B 洞口西侧墙')
rect(-35.5, -21.0, -7.5, -0.5, 9.2, W1, note='B 洞口东侧墙')
rect(-21.0, -10.0, -7.5, 5.5, 9.2, W3, note='中路与上下洞之间建筑')
rect(-50.5, -48.2, 11.5, 20.5, 9.2, W2, note='B 洞出口西墙')
rect(-43.2, -26.0, 11.5, 20.5, 9.2, W1, note='B 洞出口东侧与上洞北墙')
# Building between Lower Tunnels / Mid Doors and B Mid Slope (extends cleanly to x=-27.3 at z=20.5..25.5!)
rect(-26.0, -10.0, 13.5, 20.5, 9.4, W2, note='下洞北侧大建筑')
rect(-27.3, -10.0, 20.5, 25.5, 9.4, W2, note='B 门斜坡南侧大建筑')
rect(-24.5, -21.0, -0.5, 5.5, 9.2, W3, note='洞内楼梯南侧实墙')
rect(-26.0, -18.0, 11.5, 13.5, 9.2, W3, note='洞内楼梯北侧实墙')

# Sealed solid B Tunnel ceilings (non-overlapping x/z extents!)
rect(-41.5, -35.5, -7.5, -0.5, 7.2, ROOF, y0=6.4, note='B 洞入口实心洞顶')
rect(-50.5, -24.5, -0.5, 11.5, 7.2, ROOF, y0=6.4, note='上洞实心屋顶')
rect(-48.2, -43.2, 11.5, 20.5, 7.2, ROOF, y0=6.4, note='B 洞出口实心洞顶')
rect(-24.5, -18.0, 5.5, 11.5, 7.2, ROOF, y0=6.4, note='B 洞楼梯上方实心顶')
rect(-18.0, -17.4, 5.5, 11.5, 7.2, ROOF, y0=5.8, note='上下洞顶密封封板')
rect(-18.0, -10.0, 5.5, 13.5, 5.8, ROOF, y0=5.0, note='下洞实心洞顶（净高 3.2 米）')
rect(-18.0, -10.0, 11.5, 13.5, 9.2, W3, y0=5.8, note='下洞北侧上墙')
rect(-11.0, -10.0, 5.5, 11.5, 9.2, W3, y0=5.8, note='下洞出中路门楣上墙')

# --- B Site East Wall (B Doors & B Window / Hole) ---
rect(-28.5, -27.3, 20.5, 29.2, 8.8, PARAPET, note='B 门南侧墙')
double_doors(-27.9, 31.7, 3.40, span=5.0, thick=1.2, axis='z', gap=2.1, offset=0.38, wall_h=8.8, door_h=3.1, door_col=DOOR, lintel_col=PARAPET, note='B 双开门')
rect(-28.5, -27.3, 34.2, 41.2, 8.8, PARAPET, note='B 门与 B 窗之间墙')
rect(-28.5, -27.3, 41.2, 45.0, 4.55, PARAPET, note='B 窗台（可单人跳过）')
rect(-28.5, -27.3, 41.2, 45.0, 8.8, PARAPET, y0=6.80, note='B 窗上方实心墙')
rect(-28.5, -27.3, 45.0, 52.0, 8.8, PARAPET, note='B 窗北侧墙')

# --- Mid Double Doors ---
rect(-10.0, -7.8, 16.5, 18.0, 8.8, PARAPET, note='中门西墙柱')
rect(-3.2, -1.0, 16.5, 18.0, 8.8, PARAPET, note='中门东墙柱')
double_doors(-5.5, 17.25, 1.80, span=4.6, thick=1.5, axis='x', gap=1.75, offset=0.45, wall_h=8.8, door_h=3.1, door_col=DOOR, lintel_col=PARAPET, note='中路双开门')

# --- Long A Doors / Bedroom ---
rect(27.5, 35.0, -19.5, -6.5, 9.2, W2, note='A 门房与 A 大坑之间建筑')
rect(17.5, 18.8, -20.5, -6.5, 8.8, W3, note='A 门房西墙')
rect(18.8, 20.4, -20.5, -19.2, 8.8, PARAPET, note='A 第一道门西柱')
rect(25.2, 27.5, -20.5, -19.2, 8.8, PARAPET, note='A 第一道门东柱')
double_doors(22.8, -19.85, 2.40, span=4.8, thick=1.3, axis='x', gap=2.2, offset=0.35, wall_h=8.8, door_h=3.1, door_col=DOOR, lintel_col=PARAPET, note='A 大第一道双开门')
rect(18.8, 20.6, -7.8, -6.5, 8.8, PARAPET, note='A 第二道门西柱')
rect(25.4, 27.5, -7.8, -6.5, 8.8, PARAPET, note='A 第二道门东柱')
double_doors(23.0, -7.15, 2.40, span=4.8, thick=1.3, axis='x', gap=2.2, offset=0.38, wall_h=8.8, door_h=3.1, door_col=DOOR, lintel_col=PARAPET, note='A 大第二道双开门')
rect(18.8, 27.5, -19.2, -7.8, 6.4, ROOF, y0=5.8, note='A 大门房间实心屋顶')


# ═══════════════════════════════════════════════════════════════
# 3. PARAPETS, RAILINGS & ICONIC COVER / LANDMARKS
# ═══════════════════════════════════════════════════════════════

# --- A Short Overpass Parapets & CS2 Solo Boost Box ---
rect(12.53, 13.10, 25.54, 36.46, 5.65, PARAPET, y0=4.60, note='A 小天桥西侧护栏')
rect(17.90, 18.47, 25.54, 31.00, 5.65, PARAPET, y0=4.60, note='A 小天桥东侧护栏')
rect(19.50, 33.40, 36.54, 37.24, 5.55, PARAPET, note='A 包点南侧小头位矮墙')
# CS2 Solo Boost Crate Stack at Elevator
rect(19.0, 20.6, 33.4, 35.0, 2.75, CRATE, note='CS2 CT 出生点单人上 A 小低箱')
rect(18.7, 20.3, 31.6, 33.2, 3.70, CRATE, note='CS2 CT 出生点单人上 A 小高箱')

# --- Catwalk Parapet & CS2 XBOX ---
rect(-0.98, -0.02, -8.5, 9.3, 4.10, PARAPET, note='猫道与中路之间矮墙')
rect(-0.98, -0.02, 12.5, 17.46, 6.20, W3, note='猫道转角护墙')
rect(-3.4, -0.02, 9.4, 12.2, 3.00, CRATE, note='CS2 中路 XBOX（单人可跳上猫道）')

# --- A Site Iconic Crates ---
rect(30.2, 32.4, 41.4, 43.6, 6.80, CRATE, note='A 包点默认高箱')
rect(30.2, 32.4, 39.2, 41.2, 5.90, CRATE2, note='A 包点矮箱')
rect(32.5, 34.4, 41.6, 43.4, 5.90, CRATE, note='A 包点三箱阶梯')
rect(23.8, 25.8, 44.2, 46.2, 6.75, CRATE2, note='A 包点后侧掩体箱')
rect(20.0, 22.0, 48.0, 50.0, 5.95, CRATE, note='A 包点角落箱')
rect(24.0, 27.2, 34.0, 35.8, 3.30, CRATE, note='A 斜坡底掩体箱')

# --- Long A: Blue Container, Pit, Car, Bedroom ---
rect(24.2, 31.2, 1.3, 4.3, 5.00, BLUE, note='A 大蓝箱（Blue Container）')
rect(36.95, 37.95, -19.45, -10.5, 3.35, PARAPET, note='A 大坑西侧矮护栏')
rect(46.0, 48.2, -18.8, -16.8, 1.35, CRATE2, note='A 大坑内掩体箱')
rect(31.8, 33.5, 6.5, 8.2, 3.70, CRATE2, note='A 大拐角掩体箱')
car(46.5, 22.5, 2.40, length=5.2, width=2.5, along='z', body_col='#6e3c35', cab_col='#4a2a26', note='A 大红棕色轿车')
rect(23.6, 26.8, -13.0, -10.8, 3.75, CRATE, note='A 大门房间木箱')
car(23.2, -26.2, 2.40, length=5.0, width=2.4, along='z', body_col='#49535e', cab_col='#38404a', note='A 大门外轿车')
rect(9.3, 11.2, -28.0, -24.2, 3.85, CRATE, note='小岛东侧箱子')

# --- Mid, Top Mid, Suicide & T Spawn ---
rect(-14.2, -13.2, -15.8, -14.8, 8.60, 'tree', y0=3.40, note='中路顶部棕榈树')
rect(-12.2, -9.6, -12.4, -10.2, 4.75, CRATE, note='中路顶部掩体箱')
rect(-9.2, -7.4, -19.8, -17.8, 4.75, CRATE2, note='自杀道口箱子')
rect(-4.6, -2.7, -30.5, -26.5, 4.85, CRATE, note='自杀道东侧木箱')
car(-22.2, -45.2, 4.80, length=5.2, width=2.4, along='z', body_col='#525c66', cab_col='#3b434c', note='T 出生点轿车')
car(-43.2, -49.0, 4.80, length=4.8, width=2.3, along='x', body_col='#6d4b3b', cab_col='#4a3429', note='T 西侧废车')
rect(-39.5, -36.5, -33.2, -30.6, 5.55, CRATE, note='T 斜坡高箱')
rect(-36.4, -34.5, -33.2, -31.2, 4.75, CRATE2, note='T 斜坡矮箱')
rect(-28.8, -28.05, -42.4, -35.0, 5.75, PARAPET, note='T 斜坡东侧矮墙')
rect(-47.5, -46.5, -19.0, -18.0, 8.40, 'tree', y0=3.40, note='B 洞外棕榈树')
rect(-31.0, -28.4, -14.5, -12.0, 4.75, CRATE, note='B 洞外广场木箱')

# --- CT Spawn & CT Mid ---
rect(-10.5, -3.5, 38.6, 41.6, 3.15, '#4c5947', note='CT 军用卡车车身')
rect(-5.8, -3.6, 38.8, 41.4, 3.95, '#3b4637', note='CT 军用卡车驾驶室')
rect(0.8, 3.4, 34.5, 37.2, 2.95, CRATE, note='CT 出生点矮箱')
rect(6.2, 9.0, 36.6, 39.4, 3.85, CRATE2, note='CT 出生点双层高箱')
rect(-14.5, -12.0, 26.2, 28.2, 3.10, CRATE, note='CT 中路西侧箱')
rect(-26.8, -24.6, 26.2, 28.2, 4.70, CRATE, note='B 门外掩体箱')
rect(-27.2, -25.4, 41.6, 43.6, 4.20, CRATE2, note='B 窗外脚手架垫箱（CT可单人跳进B窗）')

# --- Upper & Lower B Tunnels ---
rect(-49.8, -46.8, 7.6, 10.8, 5.55, CRATE2, note='上洞西角高箱')
rect(-35.2, -32.2, 4.6, 6.8, 4.75, CRATE, note='上洞中柱掩体箱')
rect(-28.4, -25.6, 0.2, 2.4, 4.75, CRATE, note='上洞东侧掩体箱')
rect(-16.2, -14.0, 6.0, 8.0, 3.15, CRATE, note='下洞掩体箱')

# --- Bombsite B ---
car(-36.4, 23.0, 3.40, length=4.8, width=2.5, along='x', body_col='#49535e', cab_col='#38404a', note='B 包点轿车')
rect(-30.6, -28.55, 22.8, 23.8, 5.70, PARAPET, note='B 点小黑屋隔墙')
rect(-43.4, -40.8, 35.2, 38.0, 5.65, CRATE2, note='B 包点大箱')
rect(-43.4, -41.7, 33.4, 35.0, 4.70, CRATE, note='B 大箱垫脚箱')
rect(-38.6, -35.8, 43.2, 45.4, 4.75, CRATE, note='B 包点默认木箱')
rect(-38.6, -36.4, 40.4, 42.6, 5.55, CRATE2, note='B 包点双层箱')
rect(-35.4, -33.4, 38.6, 40.4, 4.70, CRATE, note='B 包点近门箱')
rect(-49.6, -47.2, 47.0, 49.4, 5.15, CRATE, note='B 后高台木箱')
rect(-46.8, -44.6, 49.6, 51.6, 6.00, CRATE2, note='B 后角落双层箱')
rect(-32.4, -30.2, 48.8, 51.0, 5.15, CRATE, note='B 窗内后点箱')


# ═══════════════════════════════════════════════════════════════
# 4. ARCHITECTURAL DECO (y >= 2.8m)
# ═══════════════════════════════════════════════════════════════

for z_beam in (-17.5, -14.0, -10.5):
    add_deco(-15.8, 3.8, z_beam - 0.25, z_beam + 0.25, 8.2, 8.55, '#6e4e30', '中路顶部遮阳木梁')
add_deco(-15.9, -13.5, -19.5, -11.0, 6.6, 6.85, '#9e4736', '中路顶部布篷')
add_deco(-9.0, -2.5, -22.5, -21.0, 7.2, 9.2, W2, '自杀道拱门')
add_deco(0.0, 4.2, -10.0, -8.8, 6.8, 8.8, W1, '猫道入口拱门')
add_deco(12.5, 18.5, 19.5, 21.0, 8.0, 9.6, W4, 'A 小拱门横梁')
for z_beam in (27.5, 31.0, 34.5):
    add_deco(12.5, 18.5, z_beam - 0.2, z_beam + 0.2, 8.2, 8.5, '#6e4e30', 'A 小天桥木梁')
add_deco(0.0, 1.4, 25.5, 40.5, 5.8, 9.0, W2, 'CT 出生点入口拱梁')
add_deco(40.5, 48.4, 50.8, 52.9, 8.2, 8.6, '#7a5434', '鹅位遮阳檐')
add_deco(18.5, 34.0, 49.5, 50.45, 8.8, 9.2, '#b07b4a', 'A 包点北墙挑檐')
add_deco(31.55, 33.0, 6.0, 23.0, 7.8, 8.2, '#b07b4a', 'A 大西侧建筑挑檐')
add_deco(47.0, 48.45, -18.0, 28.0, 8.2, 8.6, '#b07b4a', 'A 大东侧建筑挑檐')
for z_beam in (24.0, 29.5, 35.0, 41.0, 46.5):
    add_deco(-50.4, -43.5, z_beam - 0.22, z_beam + 0.22, 8.2, 8.5, '#6e4e30', 'B 包点高台木梁')
add_deco(-49.5, -44.0, 20.55, 23.5, 7.6, 7.9, '#9e4736', 'B 洞口红布篷')
add_deco(19.5, 29.5, 8.0, 21.0, 9.85, 11.6, W4, 'A 大房子二层塔楼')
add_deco(22.0, 27.0, 11.0, 17.5, 11.65, 12.9, '#c2925e', 'A 大房子屋顶阁楼')
add_deco(-24.0, -12.0, 15.0, 23.5, 9.45, 11.2, W3, '中门西侧二层楼')
add_deco(-21.0, -15.0, 17.0, 21.5, 11.25, 12.4, '#b88856', '中门西侧屋顶水塔')
add_deco(-18.5, -10.5, -39.5, -24.0, 9.45, 11.2, W4, 'T 出生点前方塔楼')
add_deco(0.5, 7.5, -34.0, -23.0, 9.25, 10.9, W2, '中路小岛二层')
add_deco(20.0, 46.0, -54.0, -41.0, 11.25, 13.0, W3, '东南远景建筑顶')
add_deco(-44.0, -28.0, 52.5, 56.2, 11.25, 13.0, W4, 'B 包点后方高楼')
add_deco(22.0, 42.0, 53.2, 56.2, 11.25, 13.2, W2, 'A 包点后方高楼')
add_deco(-20.0, 10.0, -54.2, -52.8, 8.6, 9.1, '#7a5434', 'T 出生点后檐')
add_deco(-42.5, -34.5, -8.2, -7.55, 6.8, 8.2, W4, 'B 洞口外门框')
add_deco(-9.2, 0.2, -42.6, -41.3, 7.45, 7.85, '#b07b4a', 'T 出生点中门高墙顶檐')


# ═══════════════════════════════════════════════════════════════
# 5. SPAWN POINTS & BOMBSITE MARKS
# ═══════════════════════════════════════════════════════════════
spawns = [
    [3.5, -47.0, 4.8],
    [-12.0, -47.5, 4.8],
    [-7.5, -47.5, 4.8],
    [-3.0, -47.5, 4.8],
    [-16.5, -47.5, 4.8],
    [-19.5, -51.0, 4.8],
    [-9.5, -51.5, 4.8],
    [8.0, -46.5, 4.8],
]

spawns2 = [
    [5.0, 31.0, 1.6],
    [9.5, 31.0, 1.6],
    [14.5, 31.0, 1.6],
    [16.0, 28.5, 1.6],
    [5.5, 35.0, 1.6],
    [10.5, 35.0, 1.6],
    [1.5, 30.5, 1.6],
    [-2.5, 33.0, 1.8],
]

duel  = [-5.8, -13.5, 3.4]
duel2 = [-12.5, 10.5, 1.8]

marks = [
    ["A", 27.5, 42.0, 5.0, 4.6],
    ["B", -35.5, 42.5, 5.0, 3.4],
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
for gx in range(-51, 52):
    for gz in range(-55, 56):
        if 38.0 <= gx <= 48.5 and -19.5 <= gz <= -9.0:
            continue
        covered = False
        for b in boxes:
            x0, x1, z0, z1, y0, y1 = bbox(b)
            if x0 - 0.01 <= gx <= x1 + 0.01 and z0 - 0.01 <= gz <= z1 + 0.01 and y0 <= 0.01:
                covered = True
                break
        if not covered:
            holes.append((gx, gz))

print(f"自查：贴在一起会闪的面 {len(zfight)} 处，地上的漏洞 {len(holes)} 处")
for item in zfight[:12]:
    print("  会闪：", item)
if holes:
    print("  漏洞：", holes[:20])

data = {
    "format": "apex-map-1",
    "name": "沙二",
    "about": "照 Dust2 的路线：A 大、A 小、中路、B 洞，两个包点",
    "size": [W, L],
    "fence": 10.8,
    "mirror": "none",
    "marks": marks,
    "spawns": spawns,
    "spawns2": spawns2,
    "duel": duel,
    "duel2": duel2,
    "boxes": boxes,
    "deco": deco,
}

out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'maps', 'dust.json')
raw = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(raw)

print(f"写好了 {out_path}：{len(boxes)} 个箱子，{len(deco)} 个装饰")
