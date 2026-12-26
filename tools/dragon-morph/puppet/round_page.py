"""One playable page for a puppet dragon: round_page.html + the engine bundle + every picture packed into pack.js.
    round_page.py <dragon> <engine.js> <cave.webp> <out_dir>      pictures from work/<dragon>-puppet/page/<dragon>/"""
import base64, glob, json, os, re, shutil, sys
d, eng, cave, out = sys.argv[1:5]; HERE = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(os.path.dirname(eng), d); os.makedirs(out, exist_ok=True)
pk, js = {"cave.webp": cave}, {}
for f in glob.glob(os.path.join(src, "**", "*"), recursive=True):
    k = os.path.relpath(f, src).replace("\\", "/")
    if f.endswith(".webp") and "eye_shut_glow" not in k: pk[k] = f
    elif f.endswith(".json"): js[k] = json.load(open(f, encoding="utf-8"))
uri = {k: "data:image/webp;base64," + base64.b64encode(open(f, "rb").read()).decode() for k, f in pk.items()}
open(os.path.join(out, "pack.js"), "w", encoding="utf-8").write(f"window.PACK={json.dumps(uri, separators=(',', ':'))};window.PACKJ={json.dumps(js, separators=(',', ':'))};\n")
s = open(eng, encoding="utf-8").read(); s, a = re.subn(r"`\$\{base\}/([^`]*?\.webp)\$\{q\}`", r"PACK[`\1`]", s); s, b = re.subn(r"\"\$\{base\}/puddle_mask\.webp\$\{q\}\"", '"${PACK[\'puddle_mask.webp\']}"', s)
s, c = re.subn(r"loadImage\(`\$\{base\}/\$\{s\}\$\{q\}`\)", "loadImage(PACK[s])", s); s, e = re.subn(r"const json = p => fetch\(.*?\n", "const json = p => Promise.resolve(PACKJ[p]);\n", s)
open(os.path.join(out, "engine.js"), "w", encoding="utf-8").write(s); shutil.copyfile(os.path.join(HERE, "round_page.html"), os.path.join(out, "index.html"))
print("swaps", a, b, c, e, "| left", len(re.findall(r"\$\{base\}/", s)), "|", {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in os.listdir(out)})
