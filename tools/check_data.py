#!/usr/bin/env python3
"""Validate the game content file before it is packaged.

Checks the shape game.js depends on, so a content edit that breaks a key
fails the build here instead of showing a blank screen on the phone.
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "app/src/main/assets/www/data/game.js"

errors = []
text = DATA.read_text(encoding="utf-8")
m = re.search(r"window\.JY_CONTENT\s*=\s*(\{.*\})\s*;?\s*$", text, re.S)
if not m:
    print("FAIL: window.JY_CONTENT = { ... } not found in", DATA)
    sys.exit(1)
try:
    c = json.loads(m.group(1))
except json.JSONDecodeError as e:
    print("FAIL: content is not valid JSON:", e)
    sys.exit(1)

def need(path, kind):
    cur = c
    for part in path.split("."):
        if not isinstance(cur, dict) or part not in cur:
            errors.append("missing %s" % path)
            return None
        cur = cur[part]
    if kind and not isinstance(cur, kind):
        errors.append("%s should be %s" % (path, kind.__name__))
        return None
    return cur

need("strings", dict)
need("balance", dict)
for k in ("daySeconds", "daysToWin", "playerHp", "hungerMax", "hungerDrainPerSec",
          "moveSpeed", "reach", "attackRange", "nightStart"):
    need("balance." + k, (int, float))

for key in ("day", "wood", "stone", "berries", "craft", "attack", "eat",
            "winTitle", "loseTitle", "restart"):
    need("strings." + key, str)

items = need("items", list) or []
if len(items) < 2:
    errors.append("need at least 2 craftable items")
for it in items:
    for k in ("id", "name", "desc", "cost"):
        if k not in it:
            errors.append("item %r missing %s" % (it.get("id"), k))
    if not isinstance(it.get("cost"), dict) or not it.get("cost"):
        errors.append("item %r cost must be a non-empty map" % it.get("id"))

res = need("resources", list) or []
if not res:
    errors.append("resources list is empty")
for r in res:
    for k in ("id", "name", "gives", "amount", "stock"):
        if k not in r:
            errors.append("resource %r missing %s" % (r.get("id"), k))

en = need("enemies", list) or []
if not en:
    errors.append("enemies list is empty")
for e in en:
    for k in ("id", "name", "kind", "hp", "speed"):
        if k not in e:
            errors.append("enemy %r missing %s" % (e.get("id"), k))

for b in (c.get("builds") or []):
    for k in ("id", "name", "desc", "cost"):
        if k not in b:
            errors.append("build %r missing %s" % (b.get("id"), k))

objs = need("objectives", list) or []
if not objs:
    errors.append("objectives list is empty")
for o in objs:
    if "id" not in o or "text" not in o:
        errors.append("objective %r needs id and text" % (o.get("id"),))

zones = need("zones", list) or []
if not zones:
    errors.append("zones list is empty")
for z in zones:
    for k in ("id", "name", "x", "y", "w", "h", "trees", "rocks", "bushes", "bandits", "rabbits"):
        if k not in z:
            errors.append("zone %r missing %s" % (z.get("id"), k))

if errors:
    print("FAIL: content problems:")
    for err in errors:
        print("  -", err)
    sys.exit(1)

print("content ok: %d items, %d resources, %d enemies, %d zone(s)"
      % (len(items), len(res), len(en), len(zones)))
if c.get("_placeholder"):
    print("note: placeholder content (data/game.js still marked _placeholder)")
