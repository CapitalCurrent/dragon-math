"""Step 2.5: the picked painting -> rig/pic.png + rig/pic_nobg.png (BiRefNet, CPU, one at a time).
    nobg.py dragon:age:seed [dragon:age:seed ...]"""
import importlib.util, os, shutil, sys, time
spec = importlib.util.spec_from_file_location("ccgen", r"F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py")
cg = importlib.util.module_from_spec(spec); spec.loader.exec_module(cg)
W = r"F:\Software Builds\math-facts\tools\dragon-morph\work"
for job in sys.argv[1:]:
    d, age, seed = job.split(":")
    A = os.path.join(W, f"{d}-puppet", "ages", age)
    rig = os.path.join(A, "rig"); os.makedirs(rig, exist_ok=True)
    pic = os.path.join(rig, "pic.png")
    shutil.copyfile(os.path.join(A, "redo", f"{age}_{seed}.png"), pic)
    open(os.path.join(rig, "PICKED.txt"), "w").write(f"{age}_{seed}.png (picked 2026-12-25)\n")
    t = time.time(); cg.remove_bg(pic, "birefnet-general"); print(f"{d} {age}: {time.time() - t:.0f}s", flush=True)
