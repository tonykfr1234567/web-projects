import re,sys
src=open('backup_20261203/index.html').read()
css=open('src/fx.css').read(); js=open('src/fx.js').read()
t=src
# 移除舊的卡片 tilt 與粒子網背景（由新 FX 取代）
a=t.index('// ---- 卡片 tilt＋glow（只在滑鼠裝置）----')
b=t.index('$("#btnManual").addEventListener("click"')
removed=t[a:b]
assert removed.count('})();')==2, removed.count('})();')
t=t[:a]+'// ---- 卡片 tilt／粒子網背景：2026-12-03 起改由 FX 模組（#fx2026）負責 ----\n'+t[b:]
i=t.rindex('</style>',0,t.index('</head>'))
t=t[:i]+css+'\n'+t[i:]
j=t.rindex('</body>')
t=t[:j]+'<script id="fx2026">\n'+js+'\n</script>\n'+t[j:]
open('index.fx.html','w').write(t)
print(len(src),len(t))
