s=open("src/viewer.tpl.html").read().replace('/*__COMBINE__*/', open("src/combine.js").read())
open("dist/Rice_Combine_Explainer.html","w").write(s); print(len(s))
