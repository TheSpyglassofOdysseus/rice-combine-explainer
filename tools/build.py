"""Inline src/combine.js into the viewer template.

Writes dist/Rice_Combine_Explainer.html and index.html (the GitHub Pages copy at the repo root).
Run from the repo root: python3 tools/build.py
"""
s = open("src/viewer.tpl.html").read().replace("/*__COMBINE__*/", open("src/combine.js").read())
for out in ("dist/Rice_Combine_Explainer.html", "index.html"):
    open(out, "w").write(s)
print(len(s))
