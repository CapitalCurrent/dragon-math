"""A finished round's pictures -> the game's public folder (12/25), then the water lines and the pool mask.
    publish_rig.py <dragon> <game_dir>     work/<dragon>-puppet/round/{a1..a4,egg} -> <game_dir>/public/<dragon>/"""
import glob, json, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d, game = sys.argv[1], sys.argv[2]; src = os.path.join(HERE, "work", f"{d}-puppet", "round"); out = os.path.join(game, "public", d)
for a in [x for x in ("a1", "a2", "a3", "a4", "egg", "fire") if os.path.isdir(os.path.join(src, x))]:
    q = os.path.join(out, a); os.makedirs(q, exist_ok=True)
    for f in glob.glob(os.path.join(src, a, "*")):
        n = os.path.basename(f)
        if not n.startswith("_") and n != "glow.webp" and n.endswith((".webp", ".json")): shutil.copyfile(f, os.path.join(q, n))
js = open(os.path.join(game, "src", "puppet", f"{d}.js"), encoding="utf-8").read(); G = re.search(r"GROW = \[(.*?)\n\];", js, re.S).group(1)
rows = [[float(re.match(r"\s*\[([\d.]+)", l).group(1)) for l in b.split("\n") if re.match(r"\s*\[", l) and "swirl" not in l] for b in G.split("n0:")[1:]]
mid = ",".join(f"{r[len(r) // 2]:.3f}" for r in rows); py = sys.executable
subprocess.check_call([py, os.path.join(HERE, "puppet", "water_line.py"), out, d, mid]); subprocess.check_call([py, os.path.join(HERE, "puppet", "puddle_mask.py"), os.path.join(game, "src", "puppet", f"{d}.js"), os.path.join(out, "puddle_mask.webp"), *sys.argv[3:]])
fs = [f for f in glob.glob(os.path.join(out, "**", "*"), recursive=True) if os.path.isfile(f)]; print(len(fs), "files", sum(map(os.path.getsize, fs)) // 1024, "KB")
