"""Put the picked big paintings back where each age stood on the sheet, so Iona sees the painted dragon at four
ages laid out like the sheet she picked. painted_sheet.py dragon a1:seed a2:seed a3:seed a4:seed -> looks/<d>/painted.png"""
import json, os, sys
import numpy as np
from PIL import Image, ImageChops

W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
K = 1.5  # output scale vs the 1536x640 sheet
d = sys.argv[1]
out = Image.new("RGB", (round(1536 * K), round(640 * K)), "white")
for job in sys.argv[2:]:
    age, seed = job.split(":")
    A = os.path.join(W, f"{d}-puppet", "ages", age)
    place = json.load(open(os.path.join(A, f"{age}_place.json")))
    x, y, w, h = place["box"]
    pic = Image.open(os.path.join(A, "redo", f"{age}_{seed}.png")).convert("RGB").crop((x, y, x + w, y + h))
    b = place.get("sheet_box") or Image.open(os.path.join(A, "sheet_cut.png")).getbbox()
    if d == "storm" and age == "a1":  # its cut was mirrored over the whole sheet: put it back where it stood
        b = (1536 - b[2], b[1], 1536 - b[0], b[3])
    bw, bh = round((b[2] - b[0]) * K), round((b[3] - b[1]) * K)
    pic = pic.resize((bw, bh), Image.LANCZOS)
    layer = Image.new("RGB", out.size, "white")
    layer.paste(pic, (round(b[0] * K), round(b[1] * K)))
    out = ImageChops.multiply(out, layer)  # white never covers a neighbour
out.save(os.path.join(W, "looks", d, "painted.png"))
print(d, "painted.png", out.size)
