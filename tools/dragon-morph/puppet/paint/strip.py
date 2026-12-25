import glob, os, sys
from PIL import Image, ImageDraw
W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
d, age = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "a1")
A = os.path.join(W, f"{d}-puppet", "ages", age)
files = [os.path.join(A, f"{age}_white.png")] + sorted(glob.glob(os.path.join(A, "redo", f"{age}_5*.png")))
ims = [Image.open(f).convert("RGB") for f in files]
h = 440
ims = [im.resize((round(im.width * h / im.height), h)) for im in ims]
out = Image.new("RGB", (sum(i.width for i in ims) + 8 * len(ims), h + 20), "white")
x = 0; dr = ImageDraw.Draw(out)
for f, im in zip(files, ims):
    out.paste(im, (x, 20)); dr.text((x + 4, 4), os.path.basename(f), fill=(0, 0, 0)); x += im.width + 8
out.save(os.path.join(W, "looks", f"_strip_{d}_{age}.png"))
print(len(files) - 1, "candidates")
