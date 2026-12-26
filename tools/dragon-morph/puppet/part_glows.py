"""White glow twins, one per part, for the frost-swirl age change.

The old single glow.webp was her silhouette at rest. Once the parts grow (longer wings, smaller head,
taller body) it no longer matched her shape. A glow twin per part rides with its part, so the white-out
always fits her exactly.

    part_glows.py <rig_dir> [<rig_dir> ...]

Writes <part>_glow.webp beside each part (a soft white silhouette, padded so the blur is not cut off) and
adds rig.json "glow_boxes": {part: {x, y, w, h}} in painting px.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

PAD = 10
WHITE = (236, 250, 255)     # Frost; a rig.json "glow" colour wins (Ember: warm gold)


def glow_twin(rig_dir):
    rig_path = os.path.join(rig_dir, "rig.json")
    rig = json.load(open(rig_path))
    boxes = {}
    for name, b in rig["parts"].items():
        if name == "glow":
            continue
        im = np.array(Image.open(os.path.join(rig_dir, name + ".webp")).convert("RGBA"))
        a = np.zeros((im.shape[0] + 2 * PAD, im.shape[1] + 2 * PAD), np.float32)
        a[PAD:-PAD, PAD:-PAD] = im[:, :, 3] / 255.0
        g = cv2.GaussianBlur(cv2.dilate(a, np.ones((5, 5), np.uint8)), (0, 0), 3)
        out = np.zeros((*a.shape, 4), np.uint8)
        out[:, :, :3] = rig.get("glow", WHITE)
        out[:, :, 3] = np.clip(g * 255, 0, 255).astype(np.uint8)
        Image.fromarray(out).save(os.path.join(rig_dir, name + "_glow.webp"), "WEBP", quality=80, method=6)
        boxes[name] = {"x": b["x"] - PAD, "y": b["y"] - PAD, "w": b["w"] + 2 * PAD, "h": b["h"] + 2 * PAD}
    rig["glow_boxes"] = boxes
    json.dump(rig, open(rig_path, "w"), separators=(",", ":"))
    return boxes


if __name__ == "__main__":
    for d in sys.argv[1:]:
        bx = glow_twin(d)
        size = sum(os.path.getsize(os.path.join(d, n + "_glow.webp")) for n in bx)
        print(d, len(bx), "glow twins,", size // 1024, "KB")
