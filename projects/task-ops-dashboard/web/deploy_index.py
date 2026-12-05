#!/usr/bin/env python3
"""PUT index.html 到 task-ops-dashboard D1 assets（/api/admin/asset）。用法：deploy_index.py <html 檔>。回滾：deploy_index.py backup_20261203/index.html。不印 token。"""
import json,sys,urllib.request
ENV={}
for l in open("/path/to/local/secrets",encoding="utf-8"):
    l=l.strip()
    if l and not l.startswith("#") and "=" in l: k,v=l.split("=",1); ENV[k]=v
body=open(sys.argv[1],encoding="utf-8").read()
req=urllib.request.Request(ENV["TODO_API_BASE"].rstrip("/")+"/admin/asset",data=json.dumps({"path":"index.html","content_type":"text/html; charset=utf-8","body":body,"b64":False},ensure_ascii=False).encode(),method="PUT",
  headers={"Authorization":"Bearer "+ENV["TODO_API_TOKEN"],"Content-Type":"application/json","User-Agent":"ops-kb-todo-sync/1"})
with urllib.request.urlopen(req,timeout=90) as r: print(r.status, r.read().decode()[:300])
