#!/usr/bin/env python3
"""密林峡谷（maps/forest.json）是用这个脚本算出来的。想挪墙、挪箱子、改坡，改这里再跑一次，别去手改 JSON 里的坐标：
    python3 kit/map/forest.py [输出文件]      不写就直接换掉 maps/forest.json；跑完记得 npm run build 和 node kit/map/pack.mjs
会自己查有没有贴在一起会闪的面、地上有没有漏洞。四层高低：溪谷和山洞 0.2 米，林道和营地 2.4 米，中桥 3.4、古庙 3.6 米，树屋 5.4 米。
"""
import json, math, os, sys

W, L = 88.0, 82.0
HX, HZ = W / 2, L / 2  # 44.0, 41.0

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

def tree(cx, cz, floor_y, height=6.0, trunk=1.05, note='松树'):
    """Engine-native 3-tier leafy canopy tree (solid trunk, automatic WebGL 3-tier foliage)."""
    rect(cx - trunk/2, cx + trunk/2, cz - trunk/2, cz + trunk/2, floor_y + height, 'tree', y0=floor_y, note=note)

def boulder(cx, cz, floor_y, w, d, h, note='苔石巨岩'):
    """Stepped natural mossy forest boulder."""
    rect(cx - w/2, cx + w/2, cz - d/2, cz + d/2, floor_y + h, ROCK2, note=note)
    if w >= 2.0 and d >= 2.0:
        rect(cx - w*0.32, cx + w*0.32, cz - d*0.32, cz + d*0.32, floor_y + h + 0.45, MOSS_ROCK, note=note + ' 苔顶')

def cliff_ridge(x0, x1, z0, z1, note='林道分隔岩脊'):
    """Natural 2-tier mossy forest cliff outcrop (no flat grey monolith!)."""
    # Lower weathered rock shelf
    rect(x0, x1, z0, z1, 6.2, CLIFF2, note=note + ' 基岩')
    # Upper stepped mossy crag (inset cleanly -> 0 Z-fighting!)
    rect(x0 + 0.35, x1 - 0.35, z0 + 1.1, z1 - 1.1, 8.6, CLIFF1, note=note + ' 岩峰')
    # Layered pine/moss foliage crowns on top of the cliff ridge
    add_deco(x0 - 0.25, x1 + 0.25, z0 - 0.2, z1 + 0.2, 6.25, 6.75, MOSS_ROCK, note + ' 岩台苔层')
    add_deco(x0 + 0.15, x1 - 0.15, z0 + 0.7, z1 - 0.7, 8.65, 9.35, LEAF2, note + ' 峰顶松冠')
    add_deco(x0 + 0.55, x1 - 0.55, z0 + 2.2, z1 - 2.2, 9.36, 9.95, LEAF1, note + ' 峰顶高冠')


# ═══════════════════════════════════════════════════════════════
# COLOR PALETTE (Sunlit Woodland Gorge, Cedar Treehouse & Mossy Ruins)
# ═══════════════════════════════════════════════════════════════
STREAM     = '#2d6e68'  # Emerald-teal forest stream
WATER_FOAM = '#6ac4b8'  # Waterfall cascade foam & spray
CAVE_FL    = '#445954'  # Wet mossy cave stone floor
FL_MOSS    = '#6e804b'  # Lush mossy forest ground
FL_TRAIL   = '#8c7455'  # Worn woodland dirt trail
FL_CAMP    = '#7c8557'  # Ranger camp meadow grass
FL_WOOD    = '#9c6c3e'  # Warm cedar bridge & treehouse plank
FL_RAMP    = '#8c6943'  # Timber & dirt slope ramps
FL_STONE   = '#9ca396'  # Ancient mossy temple flagstone

CLIFF1     = '#5b6357'  # Dark canyon cliff rock
CLIFF2     = '#6b7365'  # Weathered woodland cliff
ROCK2      = '#767d70'  # Forest boulder rock
MOSS_ROCK  = '#5b6f4a'  # Moss-covered rock cap
RUIN1      = '#a6aba0'  # Ancient light limestone ruin
RUIN2      = '#8b9287'  # Shaded ruin stone pillar
TIMBER     = '#7d522d'  # Heavy treehouse timber beam & palisade
TIMBER2    = '#613d1f'  # Dark redwood bark / support trunk
TIMBER_LT  = '#ab7846'  # Sunlit cedar roof shingle
CANVAS_G   = '#3e5e44'  # Forest ranger tent green
CANVAS_O   = '#b85c34'  # Warm expedition camp orange
CRATE_MIL  = '#5c6e4b'  # Olive woodland supply crate
CRATE      = 'crate'    # Wooden supply crate
LEAF1      = '#355e32'  # Deep pine canopy foliage
LEAF2      = '#46753e'  # Mid forest leaf cluster
LEAF3      = '#5a8f4d'  # Sunlit top foliage crown
LANTERN_Y  = '#e8bc4f'  # Warm camp lantern glow


# ═══════════════════════════════════════════════════════════════
# 1. FLOOR PLATEAUS, SUNKEN STREAM GORGE, CAVE FLOOR & SMOOTH RAMPS
#    Exact non-overlapping tiling across playable x in [-42, 42], z in [-39, 39]!
# ═══════════════════════════════════════════════════════════════

# --- A. WEST ZONE (x in [-42.0, -18.0]): PINE GROVE FOREST FLOOR (y = 2.40m) ---
rect(-42.0, -34.0, -39.0, 39.0, 2.40, FL_MOSS, note='西侧密林外道地面')
rect(-34.0, -30.2, -39.0, -17.5, 2.40, FL_TRAIL, note='西南树屋入口林道')
rect(-34.0, -30.2, -7.5, 7.5, 2.40, FL_TRAIL, note='树屋桥下林间主道')
rect(-34.0, -30.2, 17.5, 39.0, 2.40, FL_TRAIL, note='西北树屋入口林道')
rect(-30.2, -18.0, -39.0, 39.0, 2.40, FL_MOSS, note='西侧密林与树屋东下通道地面')

# South Treehouse Zigzag Timber Ramp (2.40 -> 3.90 -> 5.40m, slope 0.375)
ramp(-34.0, -30.2, -17.5, -13.5, 2.40, 3.90, '+z', FL_RAMP, note='南上树屋下段木坡')
rect(-34.0, -30.2, -13.5, -11.5, 3.90, FL_WOOD, note='南上树屋中转平台')
ramp(-34.0, -30.2, -11.5, -7.5, 3.90, 5.40, '+z', FL_RAMP, note='南上树屋上段木坡')
# North Treehouse Zigzag Timber Ramp (2.40 -> 3.90 -> 5.40m, slope 0.375)
ramp(-34.0, -30.2, 13.5, 17.5, 2.40, 3.90, '-z', FL_RAMP, note='北上树屋下段木坡')
rect(-34.0, -30.2, 11.5, 13.5, 3.90, FL_WOOD, note='北上树屋中转平台')
ramp(-34.0, -30.2, 7.5, 11.5, 3.90, 5.40, '-z', FL_RAMP, note='北上树屋上段木坡')

# ★★★ TIER 3: WEST GIANT-REDWOOD TREEHOUSE OVERPASS (y = [5.00, 5.40], 2.60m headroom!) ★★★
rect(-34.0, -25.0, -7.5, 7.5, 5.40, FL_WOOD, y0=5.00, note='西侧巨木树屋悬空主平台（桥下净高 2.6 米）')
rect(-25.0, -22.5, -4.5, 4.5, 5.40, FL_WOOD, y0=5.00, note='树屋东侧观景挑台（俯瞰溪谷中桥）')

# --- B. CENTER ZONE (x in [-18.0, +18.0]): CAMPS, APPROACHES, SUNKEN STREAM & MID OVERPASS ---
# South Camp & South Mid Approaches (y = 2.40m)
rect(-18.0, 18.0, -39.0, -13.5, 2.40, FL_CAMP, note='南营地与中南林间草坪')
rect(-18.0, -5.0, -13.5, -9.0, 2.40, FL_MOSS, note='西南溪谷崖岸')
rect(5.0, 18.0, -13.5, -9.0, 2.40, FL_MOSS, note='东南溪谷崖岸')
ramp(-5.0, 5.0, -13.5, -9.0, 2.40, 3.40, '+z', FL_RAMP, note='中桥南侧上桥木坡')

# North Camp & North Mid Approaches (y = 2.40m)
rect(-18.0, 18.0, 13.5, 39.0, 2.40, FL_CAMP, note='北营地与中北林间草坪')
rect(-18.0, -5.0, 9.0, 13.5, 2.40, FL_MOSS, note='西北溪谷崖岸')
rect(5.0, 18.0, 9.0, 13.5, 2.40, FL_MOSS, note='东北溪谷崖岸')
ramp(-5.0, 5.0, 9.0, 13.5, 2.40, 3.40, '-z', FL_RAMP, note='中桥北侧上桥木坡')

# ★★★ TIER 0: SUNKEN FOREST STREAM GORGE (y = 0.20m) & CREEK RAMPS (0.20 -> 2.40m) ★★★
# SW corner promoted to playable 2.40m Mossy Overlook Cliff Ledge (eliminates dead-end creek pocket!)
rect(-18.0, -12.5, -9.0, -5.0, 2.40, FL_MOSS, note='西南溪岸观景崖台')
# West Creek Bank Ramp climbing out of Stream into West Pine Grove (x=-18..-12.5, z=-5..+5)
ramp(-18.0, -12.5, -5.0, 5.0, 0.20, 2.40, '-x', FL_RAMP, note='西溪谷上林道斜坡')
# NW Stream Bank Open Basin (directly connects east to Mid Stream!)
rect(-18.0, -12.5, 5.0, 9.0, 0.20, STREAM, note='溪谷西北河床')
# South Mid Creek Ramp (x=-12.5..-7.5, z=-9.0..-3.5)
ramp(-12.5, -7.5, -9.0, -3.5, 0.20, 2.40, '-z', FL_RAMP, note='中南下溪谷斜坡')
rect(-12.5, -7.5, -3.5, 9.0, 0.20, STREAM, note='溪谷中西部河床')
# Central Stream Channel passing DIRECTLY UNDERNEATH Mid Timber Overpass Bridge (x=-7.5..+7.5, z=-9..+9)!
rect(-7.5, 7.5, -9.0, 9.0, 0.20, STREAM, note='中桥正下方主溪流河床')
# North Mid Creek Ramp (x=+7.5..+12.5, z=+3.5..+9.0)
rect(7.5, 12.5, -9.0, 3.5, 0.20, STREAM, note='溪谷中东部河床')
ramp(7.5, 12.5, 3.5, 9.0, 0.20, 2.40, '+z', FL_RAMP, note='中北下溪谷斜坡')
# East Stream Basin leading straight into the Waterfall Cave Underpass (x=+12.5..+22.0, z=-9..+9)!
rect(12.5, 22.0, -9.0, 9.0, 0.20, STREAM, note='东溪谷接山洞河床')

# ★★★ TIER 2: CENTRAL TIMBER SUSPENSION OVERPASS BRIDGE (y = [3.00, 3.40], 2.80m headroom!) ★★★
rect(-5.0, 5.0, -9.0, 9.0, 3.40, FL_WOOD, y0=3.00, note='中央溪谷原木立交桥（桥下溪流净高 2.8 米）')

# --- C. EAST ZONE (x in [+18.0, +42.0]): TWO-STORY MOSSY RUIN TEMPLE OVER WATERFALL CAVE ---
rect(18.0, 42.0, -39.0, -16.0, 2.40, FL_MOSS, note='东南密林空地地面')
rect(18.0, 42.0, 16.0, 39.0, 2.40, FL_MOSS, note='东北密林空地地面')
rect(18.0, 24.0, -16.0, -9.0, 2.40, FL_TRAIL, note='中南去东神庙通道')
rect(18.0, 24.0, 9.0, 16.0, 2.40, FL_TRAIL, note='中北去东神庙通道')
rect(30.0, 37.0, -16.0, -13.5, 2.40, FL_TRAIL, note='东神庙南阶前空地')
rect(30.0, 37.0, 13.5, 16.0, 2.40, FL_TRAIL, note='东神庙北阶前空地')
rect(37.0, 42.0, -16.0, 16.0, 2.40, FL_TRAIL, note='最东侧崖边绕后林道')
rect(34.0, 37.0, -13.5, -5.0, 2.40, FL_MOSS, note='东神庙东南角林地')
rect(34.0, 37.0, 5.0, 13.5, 2.40, FL_MOSS, note='东神庙东北角林地')

# ★★★ TIER 0 (EAST): WATERFALL CAVE UNDERPASS FLOOR (y = 0.20m) & DUAL CAVE EXIT RAMPS ★★★
# Clean exact tiling around the East Cave retaining back-walls -> ZERO Z-fighting!
rect(22.0, 33.5, -10.0, 10.0, 0.20, CAVE_FL, note='东侧神庙正下方幽暗山洞地面')
rect(33.5, 34.0, -5.0, 5.0, 0.20, CAVE_FL, note='山洞东壁底廊')
rect(33.5, 34.0, -10.0, -5.0, 3.00, CLIFF2, note='山洞东南岩壁')
rect(33.5, 34.0, 5.0, 10.0, 3.00, CLIFF2, note='山洞东北岩壁')
ramp(24.0, 30.0, -16.0, -10.0, 0.20, 2.40, '-z', FL_RAMP, note='山洞南出口斜坡（0.2 -> 2.4 米）')
ramp(24.0, 30.0, 10.0, 16.0, 0.20, 2.40, '+z', FL_RAMP, note='山洞北出口斜坡（0.2 -> 2.4 米）')

# ★★★ TIER 2 (EAST): MOSSY STONE RUIN TEMPLE DECK (y = [3.00, 3.60], 2.80m headroom!) ★★★
rect(22.0, 34.0, -10.0, 10.0, 3.60, FL_STONE, y0=3.00, note='东侧苔石神庙二层悬空石台（洞内净高 2.8 米）')
# Three Smooth Stone Stair Ramps onto East Temple (2.40 -> 3.60m!)
ramp(34.0, 37.0, -5.0, 5.0, 2.40, 3.60, '-x', FL_STONE, note='东神庙东侧正台阶')
ramp(30.0, 34.0, -13.5, -10.0, 2.40, 3.60, '+z', FL_STONE, note='东神庙南侧石阶')
ramp(30.0, 34.0, 10.0, 13.5, 2.40, 3.60, '-z', FL_STONE, note='东神庙北侧石阶')


# ═══════════════════════════════════════════════════════════════
# 2. CANYON CLIFF PERIMETER, SCULPTED RIDGE DIVIDERS & RANGER CAMPS
# ═══════════════════════════════════════════════════════════════

# Outer Canyon Cliff Walls (h = 11.0 > fence = 10.6 -> lush mossy cliff skyline!)
rect(-44.0, -42.0, -41.0, 41.0, 11.0, CLIFF1, note='西侧森林峡谷绝壁')
rect(42.0, 44.0, -41.0, 41.0, 11.0, CLIFF1, note='东侧森林峡谷绝壁')
rect(-42.0, 42.0, -41.0, -39.0, 11.0, CLIFF2, note='南侧森林峡谷绝壁')
rect(-42.0, 42.0, 39.0, 41.0, 11.0, CLIFF2, note='北侧森林峡谷绝壁')

# Four Sculpted 2-Tier Mossy Cliff Outcrops defining the 3 Lanes + Cross-Connectors (inset from X=±18 -> 0 Z-fighting!)
cliff_ridge(-21.1, -18.1, -24.0, -14.0, '西南林道分隔岩脊')
cliff_ridge(-21.1, -18.1, 14.0, 24.0, '西北林道分隔岩脊')
cliff_ridge(18.1, 21.1, -24.0, -14.0, '东南神庙分隔岩脊')
cliff_ridge(18.1, 21.1, 14.0, 24.0, '东北神庙分隔岩脊')

# South & North Ranger Camp Palisades with Watchtower Corner Posts (3 wide exits per base, 0 spawn LOS!)
# South Camp Palisade
rect(-11.4, -2.6, -25.1, -23.9, 6.2, TIMBER, note='南营地西段木栅墙')
rect(2.6, 11.4, -25.1, -23.9, 6.2, TIMBER, note='南营地东段木栅墙')
rect(-12.6, -11.4, -25.4, -23.6, 7.2, TIMBER2, note='南营地西哨塔立柱')
rect(11.4, 12.6, -25.4, -23.6, 7.2, TIMBER2, note='南营地东哨塔立柱')
rect(-2.6, 2.6, -25.1, -23.9, 6.4, TIMBER2, y0=5.1, note='南营地正门木门楣')
rect(-3.4, 3.4, -29.2, -28.0, 5.5, TIMBER2, note='南营地入口防直架原木墙')
# North Camp Palisade
rect(-11.4, -2.6, 23.9, 25.1, 6.2, TIMBER, note='北营地西段木栅墙')
rect(2.6, 11.4, 23.9, 25.1, 6.2, TIMBER, note='北营地东段木栅墙')
rect(-12.6, -11.4, 23.6, 25.4, 7.2, TIMBER2, note='北营地西哨塔立柱')
rect(11.4, 12.6, 23.6, 25.4, 7.2, TIMBER2, note='北营地东哨塔立柱')
rect(-2.6, 2.6, 23.9, 25.1, 6.4, TIMBER2, y0=5.1, note='北营地正门木门楣')
rect(-3.4, 3.4, 28.0, 29.2, 5.5, TIMBER2, note='北营地入口防直架原木墙')


# ═══════════════════════════════════════════════════════════════
# 3. 3D STRUCTURAL SUPPORTS, COVER, BOULDERS, TREES & SOLO JUMP SPOTS
# ═══════════════════════════════════════════════════════════════

# --- A. WEST TREEHOUSE OVERPASS SUPPORTS, ROOF POSTS, COVER & SYMMETRIC SOLO-JUMP STACKS ---
# 4 Giant Ancient Redwood Support Trunks (y = 0..5.00m supporting the Treehouse Deck)
for tx in (-33.8, -26.4):
    for tz in (-7.3, 5.9):
        rect(tx, tx + 1.4, tz, tz + 1.4, 5.00, TIMBER2, note='树屋巨木承重树干')
# 4 Upper Timber Pavilion Roof Posts sitting cleanly on the Treehouse Deck (y = [5.40, 8.60])
for tx in (-33.7, -26.0):
    for tz in (-7.2, 6.5):
        rect(tx, tx + 0.7, tz, tz + 0.7, 8.60, TIMBER2, y0=5.40, note='树屋顶棚承重木柱')
# Treehouse Upper Deck Cover & Parapets (y0 = 5.40m)
rect(-30.8, -28.2, -1.8, 1.8, 6.85, TIMBER, y0=5.40, note='树屋中心掩体木堡')
rect(-33.95, -33.45, -5.5, 5.5, 6.45, TIMBER, y0=5.40, note='树屋西侧木护栏')
rect(-25.55, -25.05, -6.2, -4.6, 6.45, TIMBER, y0=5.40, note='树屋东南护栏')
rect(-25.55, -25.05, 4.6, 6.2, 6.45, TIMBER, y0=5.40, note='树屋东北护栏')
rect(-22.95, -22.55, -2.8, 2.8, 6.35, TIMBER, y0=5.40, note='树屋东观景台矮护栏')
# Symmetric SE & NE Solo-Jump Supply Stacks onto Treehouse Balcony (2.40 -> 3.45 -> 4.45 -> 5.40m, all jumps <= 1.05m!)
rect(-24.4, -22.8, -7.2, -5.6, 3.45, CRATE, note='树屋东南攀爬跳箱1')
rect(-24.4, -22.8, -5.5, -4.55, 4.45, CRATE_MIL, note='树屋东南攀爬跳箱2')
rect(-24.4, -22.8, 5.6, 7.2, 3.45, CRATE, note='树屋东北攀爬跳箱1')
rect(-24.4, -22.8, 4.55, 5.5, 4.45, CRATE_MIL, note='树屋东北攀爬跳箱2')
# Forest Floor Cover UNDERNEATH & AROUND the Treehouse
boulder(-29.5, 0.0, 2.40, 2.4, 2.4, 1.35, '树屋下苔石掩体')
rect(-39.6, -37.2, -2.0, 1.8, 3.85, TIMBER, note='西侧外道倒木掩体')
boulder(-38.0, -14.5, 2.40, 2.6, 2.2, 1.50, '西南林道巨岩')
boulder(-38.0, 14.5, 2.40, 2.6, 2.2, 1.50, '西北林道巨岩')
rect(-27.2, -24.8, -22.0, -19.6, 4.55, CRATE_MIL, note='西南林口军绿木箱')
rect(-27.2, -24.8, 19.6, 22.0, 4.55, CRATE_MIL, note='西北林口军绿木箱')

# --- B. CENTRAL TIMBER SUSPENSION BRIDGE COVER, GROUNDED ARCH POSTS & STREAM BOULDERS ---
# Stone Bridge Piers supporting Mid Bridge (8.2m clear center stream!)
rect(-4.9, -4.1, -1.1, 1.1, 3.00, RUIN2, note='中桥西石桥墩')
rect(4.1, 4.9, -1.1, 1.1, 3.00, RUIN2, note='中桥东石桥墩')
# 6 Grounded Vertical Arch Posts supporting the 3 Overhead Timber Lantern Beams (y = [3.40, 6.80]!)
for bz in (-8.55, 0.0, 8.55):
    rect(-4.95, -4.55, bz - 0.22, bz + 0.22, 6.80, TIMBER2, y0=3.40, note='中桥西门架立柱')
    rect(4.55, 4.95, bz - 0.22, bz + 0.22, 6.80, TIMBER2, y0=3.40, note='中桥东门架立柱')
# Bridge Upper Deck Cover & Split Guardrails (clean gap from arch posts -> 0 Z-fighting!)
rect(-2.4, -0.4, -3.2, -1.4, 4.75, TIMBER, y0=3.40, note='中桥西南原木掩体')
rect(0.4, 2.4, 1.4, 3.2, 4.75, TIMBER, y0=3.40, note='中桥东北原木掩体')
rect(-0.8, 0.8, -0.8, 0.8, 5.55, TIMBER2, y0=3.40, note='中桥中心瞭望木柱箱')
for sx in (-4.95, 4.55):
    rect(sx, sx + 0.40, -8.25, -3.6, 4.40, TIMBER, y0=3.40, note='中桥南侧木护栏')
    rect(sx, sx + 0.40, 3.6, 8.25, 4.40, TIMBER, y0=3.40, note='中桥北侧木护栏')
# Sunken Stream Gorge Cover + 2 Tactical Solo-Jump River Boulder Steps (0.20 -> 1.35 -> 2.40m!)
boulder(-9.5, 4.0, 0.20, 2.4, 2.4, 1.65, '溪谷西侧河中巨石')
boulder(9.5, -4.0, 0.20, 2.4, 2.4, 1.65, '溪谷东侧河中巨石')
rect(15.2, 17.6, -1.5, 1.5, 2.25, CRATE, note='东溪口河道木箱')
# Tactical solo-jump mossy rocks tucked against South-East & North-West cliff banks!
rect(9.4, 11.4, -8.8, -7.2, 1.35, MOSS_ROCK, note='东南溪岸单人跳石（0.2->1.35->2.4米）')
rect(-11.4, -9.4, 7.2, 8.8, 1.35, MOSS_ROCK, note='西北溪岸单人跳石（0.2->1.35->2.4米）')
# Mid Overlook Cover Crates (South & North banks + SW Overlook Ledge!)
rect(-16.2, -14.0, -7.8, -5.8, 3.80, CRATE_MIL, note='西南崖台架溪木箱')
rect(-12.0, -9.6, -13.0, -10.8, 3.75, CRATE, note='南崖岸架溪木箱')
rect(9.6, 12.0, 10.8, 13.0, 3.75, CRATE, note='北崖岸架溪木箱')
rect(8.5, 11.2, -17.5, -15.2, 4.55, CRATE_MIL, note='中南林间高箱')
rect(-11.2, -8.5, 15.2, 17.5, 4.55, CRATE_MIL, note='中北林间高箱')

# --- C. EAST TWO-STORY RUIN TEMPLE & WATERFALL CAVE INTERIOR ---
# Cave Underpass Support Pillars & Cover (y = 0.20..3.00m underneath the Temple!)
rect(27.2, 28.8, -4.8, -3.2, 3.00, RUIN2, note='山洞南石承重柱')
rect(27.2, 28.8, 3.2, 4.8, 3.00, RUIN2, note='山洞北石承重柱')
boulder(25.2, 0.0, 0.20, 2.0, 2.2, 1.40, '山洞内苔石掩体')
rect(30.8, 32.8, -1.2, 1.2, 1.55, CRATE, note='山洞深处补给箱')
# Temple Upper Deck Landmarks (y0 = 3.60m)
for px in (23.2, 31.6):
    for pz in (-8.4, 7.0):
        rect(px, px + 1.4, pz, pz + 1.4, 7.80, RUIN1, y0=3.60, note='苔石神庙古石柱')
rect(26.8, 29.2, -2.2, 2.2, 4.95, RUIN1, y0=3.60, note='神庙中心古石祭坛')
rect(27.2, 28.8, -1.0, 1.0, 5.75, MOSS_ROCK, y0=4.95, note='祭坛中央苔石碑')
rect(22.05, 22.85, -7.0, -2.2, 4.70, RUIN2, y0=3.60, note='神庙西缘南矮墙')
rect(22.05, 22.85, 2.2, 7.0, 4.70, RUIN2, y0=3.60, note='神庙西缘北矮墙')
# Far-East Cliff Trail & East Courtyard Cover
boulder(39.2, 0.0, 2.40, 2.2, 2.8, 1.65, '东崖绕后道巨石')
rect(37.6, 40.0, -11.5, -9.2, 3.85, CRATE_MIL, note='东南崖道掩体箱')
rect(37.6, 40.0, 9.2, 11.5, 3.85, CRATE_MIL, note='东北崖道掩体箱')
boulder(26.5, -22.5, 2.40, 2.8, 2.4, 1.65, '东南空地巨岩')
boulder(26.5, 22.5, 2.40, 2.8, 2.4, 1.65, '东北空地巨岩')

# --- D. RANGER CAMPS (Expedition Tents & Woodland Supply Cover) ---
rect(-16.5, -13.5, -35.0, -31.0, 4.55, CANVAS_G, note='南营地西军绿帐篷')
rect(13.5, 16.5, -35.0, -31.0, 4.55, CANVAS_O, note='南营地东橙色补给棚')
rect(-16.5, -13.5, 31.0, 35.0, 4.55, CANVAS_O, note='北营地西橙色补给棚')
rect(13.5, 16.5, 31.0, 35.0, 4.55, CANVAS_G, note='北营地东军绿帐篷')

# --- E. 20 LUSH ENGINE-NATIVE PINE & REDWOOD TREES (Automatic 3-tier WebGL leafy canopies!) ---
# West Pine Grove
tree(-39.2, -28.0, 2.40, height=6.4, trunk=1.1, note='西南古松')
tree(-39.2, -7.0,  2.40, height=6.6, trunk=1.1, note='西林中南古松')
tree(-39.2, 7.0,   2.40, height=6.6, trunk=1.1, note='西林中北古松')
tree(-39.2, 28.0,  2.40, height=6.4, trunk=1.1, note='西北古松')
tree(-23.5, -32.5, 2.40, height=6.0, trunk=1.0, note='南营地西松树')
tree(-23.5, 32.5,  2.40, height=6.0, trunk=1.0, note='北营地西松树')
tree(-27.0, -13.5, 2.40, height=5.8, trunk=1.0, note='树屋南林松树')
tree(-27.0, 13.5,  2.40, height=5.8, trunk=1.0, note='树屋北林松树')
# Center Gorge Bank Trees
tree(-16.4, -20.5, 2.40, height=6.2, trunk=1.0, note='中南林间松树')
tree(16.4,  -20.5, 2.40, height=6.2, trunk=1.0, note='东南林间松树')
tree(-16.4, 20.5,  2.40, height=6.2, trunk=1.0, note='中北林间松树')
tree(16.4,  20.5,  2.40, height=6.2, trunk=1.0, note='东北林间松树')
# East Ruin Courtyard & Cliff Trees
tree(39.2, -28.5,  2.40, height=6.4, trunk=1.1, note='东南崖边古松')
tree(39.2, 28.5,   2.40, height=6.4, trunk=1.1, note='东北崖边古松')
tree(23.5, -33.0,  2.40, height=6.0, trunk=1.0, note='南营地东松树')
tree(23.5, 33.0,   2.40, height=6.0, trunk=1.0, note='北营地东松树')
tree(39.4, -18.5,  2.40, height=6.2, trunk=1.0, note='东神庙南古松')
tree(39.4, 18.5,   2.40, height=6.2, trunk=1.0, note='东神庙北古松')
tree(32.5, -28.0,  2.40, height=5.8, trunk=1.0, note='东南空地松树')
tree(32.5, 28.0,   2.40, height=5.8, trunk=1.0, note='东北空地松树')


# ═══════════════════════════════════════════════════════════════
# 4. ARCHITECTURAL FOREST DECO (y >= 2.8m — Sculpted Canopies, Roofs, Lanterns, Waterfalls!)
# ═══════════════════════════════════════════════════════════════

# --- A. WEST TREEHOUSE STEPPED CEDAR PAVILION ROOF & SCULPTED GIANT REDWOOD CROWN ---
# Tiered Pitched Cedar Pavilion Roof (sitting right on the 4 upper posts at y=8.60!)
add_deco(-34.6, -24.6, -7.8, 7.8, 8.60, 9.05, TIMBER, '树屋下层木屋檐')
add_deco(-33.4, -25.8, -6.2, 6.2, 9.06, 9.50, TIMBER_LT, '树屋中层杉木坡顶')
add_deco(-32.0, -27.2, -4.4, 4.4, 9.51, 9.95, TIMBER2, '树屋顶脊木梁')
# Sculpted 3-Tier Organic Giant Redwood Foliage Crown (natural staggered boughs, NO flat square slab!)
add_deco(-36.2, -25.5, -8.8, -1.8, 9.8, 10.7, LEAF1, '巨木南侧低冠')
add_deco(-35.8, -24.8, 1.5, 8.8, 9.9, 10.8, LEAF1, '巨木北侧低冠')
add_deco(-34.8, -23.6, -5.8, 5.8, 10.7, 11.5, LEAF2, '巨木中层主树冠')
add_deco(-33.0, -26.2, -4.0, 4.2, 11.5, 12.2, LEAF3, '巨木顶层向阳冠')
add_deco(-31.2, -28.0, -2.0, 2.2, 12.2, 12.8, LEAF2, '巨木冠尖')

# --- B. MID TIMBER SUSPENSION BRIDGE ARCH BEAMS & WARM CAMP LANTERNS ---
for bz in (-8.55, 0.0, 8.55):
    add_deco(-5.3, 5.3, bz - 0.30, bz + 0.30, 6.80, 7.30, TIMBER, '中桥原木门架横梁')
    add_deco(-5.0, 5.0, bz - 0.18, bz + 0.18, 7.31, 7.55, TIMBER_LT, '中桥横梁木脊')
    add_deco(-4.50, -3.95, bz - 0.25, bz + 0.25, 6.05, 6.75, LANTERN_Y, '中桥西挂灯')
    add_deco(3.95, 4.50, bz - 0.25, bz + 0.25, 6.05, 6.75, LANTERN_Y, '中桥东挂灯')

# --- C. EAST MOSSY RUIN TEMPLE LINTELS, HANGING VINES & WATERFALL CASCADE ---
add_deco(23.0, 33.2, -8.5, -6.9, 7.82, 8.72, RUIN1, '东神庙南侧古石过梁')
add_deco(23.0, 33.2, 6.9, 8.5, 7.82, 8.72, RUIN1, '东神庙北侧古石过梁')
add_deco(23.1, 24.7, -7.0, 7.0, 7.82, 8.62, RUIN2, '东神庙西侧古石过梁')
add_deco(31.5, 33.1, -7.0, -1.8, 7.82, 8.62, RUIN2, '东神庙东南断梁')
add_deco(31.5, 33.1, 1.8, 7.0, 7.82, 8.62, RUIN2, '东神庙东北断梁')
add_deco(24.5, 31.8, -8.6, -6.8, 8.73, 9.25, LEAF1, '神庙南石梁垂苔')
add_deco(24.5, 31.8, 6.8, 8.6, 8.73, 9.25, LEAF2, '神庙北石梁垂苔')
add_deco(23.0, 24.8, -4.5, 4.5, 8.63, 9.10, LEAF3, '神庙西梁古藤')
# Cascading Cliff Waterfall & Mist feeding the East Stream / Waterfall Cave!
add_deco(41.2, 42.0, -4.2, 4.2, 2.85, 10.6, STREAM, '东绝壁林间瀑布主水帘')
add_deco(40.9, 41.4, -2.8, 2.8, 2.85, 9.6, WATER_FOAM, '东绝壁瀑布飞沫')
add_deco(40.6, 42.0, -5.0, 5.0, 10.4, 11.1, WATER_FOAM, '瀑布顶跌水白浪')
# Glowing Cave Entrance Lanterns framing South & North Cave Portals
for cz in (-10.2, 10.2):
    add_deco(24.1, 24.6, cz - 0.25, cz + 0.25, 2.85, 3.45, LANTERN_Y, '山洞口西挂灯')
    add_deco(29.4, 29.9, cz - 0.25, cz + 0.25, 2.85, 3.45, LANTERN_Y, '山洞口东挂灯')

# --- D. RANGER CAMP WATCHTOWER GATEHOUSE ROOFS & GATE LANTERNS ---
for sign, label in ((-1, '南'), (1, '北')):
    z0, z1 = (-25.8, -23.2) if sign < 0 else (23.2, 25.8)
    add_deco(-5.2, 5.2, z0, z1, 6.45, 7.15, TIMBER, f'{label}营地木门屋檐')
    add_deco(-4.2, 4.2, z0 + 0.4, z1 - 0.4, 7.16, 7.80, CANVAS_G, f'{label}营地门楼顶棚')
    # Watchtower caps atop the East & West palisade corner towers
    for wx in (-12.0, 12.0):
        add_deco(wx - 1.0, wx + 1.0, z0 + 0.1, z1 - 0.1, 7.22, 7.85, TIMBER_LT, f'{label}营地哨塔顶')
    # Warm lanterns flanking the camp main gate
    lz = -23.75 if sign < 0 else 23.75
    add_deco(-2.4, -1.9, lz - 0.2, lz + 0.2, 4.45, 5.05, LANTERN_Y, f'{label}营地门灯')
    add_deco(1.9, 2.4, lz - 0.2, lz + 0.2, 4.45, 5.05, LANTERN_Y, f'{label}营地门灯')

# --- E. CANYON RIM MOSSY FOREST LEDGES & LAYERED SKYLINE ---
add_deco(-43.8, -41.5, -39.0, 39.0, 10.6, 11.6, LEAF1, '西绝壁顶松林冠')
add_deco(41.5, 43.8, -39.0, -5.2, 10.6, 11.6, LEAF1, '东绝壁南松林冠')
add_deco(41.5, 43.8, 5.2, 39.0, 10.6, 11.6, LEAF1, '东绝壁北松林冠')
add_deco(-42.0, 42.0, -40.8, -38.5, 10.6, 11.6, LEAF2, '南绝壁顶松林冠')
add_deco(-42.0, 42.0, 38.5, 40.8, 10.6, 11.6, LEAF2, '北绝壁顶松林冠')
# Extra woodland canopy tufts along the outer cliff rim for rich forest silhouette!
for gz in (-30.0, -14.0, 14.0, 30.0):
    add_deco(-42.5, -40.5, gz - 3.5, gz + 3.5, 11.2, 12.3, LEAF3, '西崖顶高松冠')
    add_deco(40.5, 42.5, gz - 3.5, gz + 3.5, 11.2, 12.3, LEAF3, '东崖顶高松冠')


# ═══════════════════════════════════════════════════════════════
# 5. BALANCED 5v5 SPAWN POINTS & OBJECTIVE MARKS (Explicit 3D heights!)
# ═══════════════════════════════════════════════════════════════
# Team A = South Ranger Camp (y = 2.40m, 8 spawns, all z < 0!)
# spawns[0] at [-14.2, -26.5, 2.4] frames a sunlit pine-grove vista looking straight North toward Mid Gorge & Treehouse!
spawns = [
    [-14.2, -26.5, 2.4],
    [6.5,   -33.0, 2.4],
    [-6.5,  -33.0, 2.4],
    [11.0,  -34.5, 2.4],
    [0.0,   -34.5, 2.4],
    [-11.0, -34.5, 2.4],
    [4.5,   -36.5, 2.4],
    [-4.5,  -36.5, 2.4],
]

# Team B = North Ranger Camp (y = 2.40m, 8 spawns, all z > 0, 0 sightlines to Team A!)
spawns2 = [
    [14.2,  26.5, 2.4],
    [-6.5,  33.0, 2.4],
    [6.5,   33.0, 2.4],
    [-11.0, 34.5, 2.4],
    [0.0,   34.5, 2.4],
    [11.0,  34.5, 2.4],
    [-4.5,  36.5, 2.4],
    [4.5,   36.5, 2.4],
]

# 1v1 Duel spawns:
# duel at South Bridge approach facing straight North across the grounded Timber Suspension Bridge & Lantern Arches!
# duel2 tucked behind East Stream boulder / Cave mouth (~24m away, 0 spawn sightline, rich multi-tier 1v1!)
duel  = [-1.0, -15.5, 2.4]
duel2 = [14.5, 5.5, 0.2]

# Objective marks: A = West Treehouse Canopy (y=5.4), B = East Mossy Ruin Temple (y=3.6)
marks = [
    ["A", -29.5, 4.2, 4.5, 5.4],
    ["B", 28.0, 5.2, 4.5, 3.6],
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
for gx in range(-43, 44):
    for gz in range(-40, 41):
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
    "name": "密林峡谷",
    "about": "三路立体森林战图：西树屋高台、中溪谷立交桥、东古庙配地下山洞",
    "size": [W, L],
    "fence": 10.6,
    "mirror": "none",
    "marks": marks,
    "spawns": spawns,
    "spawns2": spawns2,
    "duel": duel,
    "duel2": duel2,
    "boxes": boxes,
    "deco": deco,
}

out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'maps', 'forest.json')
raw = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(raw)

print(f"Wrote {out_path} ({len(boxes)} boxes, {len(deco)} deco, {len(raw)} bytes)")
