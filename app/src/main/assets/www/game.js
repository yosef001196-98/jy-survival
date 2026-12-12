/* ==========================================================================
   نجاة — محرك اللعبة. كل النصوص والأرقام في data/game.js، مش هنا.
   ========================================================================== */
(function () {
  "use strict";
  var C = window.JY_CONTENT, S = C.strings, B = C.balance;
  var cv = document.getElementById("cv"), ctx = cv.getContext("2d");
  var $ = function (id) { return document.getElementById(id); };

  var DPR = 1, W = 0, H = 0;
  var ZONES = C.zones || [];
  var WORLD = (function () {
    var w = 1200, h = 900;
    ZONES.forEach(function (z) { w = Math.max(w, z.x + z.w); h = Math.max(h, z.y + z.h); });
    return { w: w, h: h };
  })();
  var timeScale = 1;
  var qs = new URLSearchParams(location.search);
  if (qs.get("t")) timeScale = Math.max(0.25, Math.min(20, parseFloat(qs.get("t")) || 1));

  /* deterministic randomness so the map is the same every run */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(20261212);

  var G = null;

  function zoneAt(x, y) {
    for (var i = 0; i < ZONES.length; i++) {
      var z = ZONES[i];
      if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
    }
    return ZONES[0];
  }
  function enemyDef(id) {
    return (C.enemies || []).filter(function (e) { return e.id === id; })[0];
  }
  function spawnEnemy(def, z) {
    var x, y, tries = 0, safe = B.spawnSafe || 420;
    var sx = ZONES[0].x + ZONES[0].w / 2, sy = ZONES[0].y + ZONES[0].h / 2;
    do {
      x = z.x + 90 + rnd() * (z.w - 180);
      y = z.y + 90 + rnd() * (z.h - 180);
      tries++;
    } while (tries < 60 && Math.hypot(x - sx, y - sy) < safe);
    return { def: def, zoneId: z.id, x: x, y: y, hp: def.hp, hpMax: def.hp, state: "wander",
             wx: x, wy: y, atk: 0, dead: 0, step: 0, facing: 1, hurt: 0, huntT: 30 + rnd() * 12, huntFor: 0 };
  }

  function newGame() {
    var nodes = [], enemies = [];
    var z0 = ZONES[0];
    var spawn = { x: z0.x + z0.w / 2, y: z0.y + z0.h / 2 };
    var res = {};
    C.resources.forEach(function (r) { res[r.id] = r; });
    ZONES.forEach(function (z) {
      [["tree", z.trees], ["rock", z.rocks], ["bush", z.bushes]].forEach(function (pair) {
        var def = res[pair[0]];
        for (var i = 0; i < pair[1]; i++) {
          var x, y, tries = 0;
          do {
            x = z.x + 80 + rnd() * (z.w - 160);
            y = z.y + 80 + rnd() * (z.h - 160);
            tries++;
          } while (tries < 60 && (Math.hypot(x - spawn.x, y - spawn.y) < 170 || near(nodes, x, y, 70)));
          nodes.push({ kind: pair[0], def: def, x: x, y: y, stock: def.stock, max: def.stock,
                       regrow: 0, hit: 0, zone: z.id });
        }
      });
      [["rabbit", z.rabbits || 0], ["bandit", z.bandits || 0], ["wolf", z.wolves || 0]].forEach(function (pair) {
        var def = enemyDef(pair[0]);
        if (!def) return;
        for (var i = 0; i < pair[1]; i++) {
          var e = spawnEnemy(def, z);
          if (pair[0] === "rabbit") {
            /* pick the roomiest of many candidates, so prey never clumps */
            var best = e, bestD = -1, want = B.preySpacing || 300;
            for (var c = 0; c < 240; c++) {
              var cand = spawnEnemy(def, z), dmin = 1e9;
              enemies.forEach(function (o) {
                if (o.def.id === "rabbit") dmin = Math.min(dmin, Math.hypot(o.x - cand.x, o.y - cand.y));
              });
              dmin = Math.min(dmin, Math.hypot(cand.x - spawn.x, cand.y - spawn.y));
              if (dmin > bestD) { bestD = dmin; best = cand; }
              if (bestD >= want) break;
            }
            e = best;
          }
          enemies.push(e);
        }
      });
    });
    return {
      running: false, over: null, t: 0, day: 1, dayT: 0,
      hp: B.playerHp, hpMax: B.playerHp,
      hunger: B.hungerMax, hungerMax: B.hungerMax,
      inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
      tools: { axe: false, spear: false },
      up: { axe: 1, spear: 1 }, built: false, saveT: 0,
      nodes: nodes, enemies: enemies,
      player: { x: spawn.x, y: spawn.y, dir: 1, step: 0, moving: false, swing: 0 },
      cam: { x: spawn.x, y: spawn.y },
      target: null, gather: null, atkCd: 0, shake: 0, flash: 0,
      fx: [], night: 0, fire: { x: spawn.x, y: spawn.y + 74 }
    };
  }
  function near(list, x, y, d) {
    for (var i = 0; i < list.length; i++) if (Math.hypot(list[i].x - x, list[i].y - y) < d) return true;
    return false;
  }

  /* ---------------- content helpers ---------------- */
  function itemById(id) { return C.items.filter(function (i) { return i.id === id; })[0]; }
  function lvl(of) { return (G && G.up && G.up[of]) || 1; }
  function stat(of, key, fallback) {
    var base = itemById(of), v = base && base.effect[key] != null ? base.effect[key] : fallback;
    var up = itemById(of + "2");
    if (lvl(of) >= 2 && up && up.effect[key] != null) v = up.effect[key];
    return v;
  }
  function canAfford(cost) { for (var k in cost) if ((G.inv[k] || 0) < cost[k]) return false; return true; }
  function pay(cost) { for (var k in cost) G.inv[k] -= cost[k]; }

  /* ---------------- audio ---------------- */
  var MUTE = "jymute1", muted = false;
  try { muted = localStorage.getItem(MUTE) === "1"; } catch (e) { }
  var pools = {}, music = null;
  function sfx(name, vol) {
    if (muted) return;
    var p = pools[name];
    if (!p) {
      p = pools[name] = [];
      for (var i = 0; i < 3; i++) { var a = new Audio("sfx/" + name + ".ogg"); a.preload = "auto"; p.push(a); }
    }
    var a = null;
    for (var j = 0; j < p.length; j++) if (p[j].paused || p[j].ended) { a = p[j]; break; }
    if (!a) a = p[0];
    try { a.currentTime = 0; a.volume = vol == null ? 0.55 : vol; a.play().catch(function () { }); } catch (e) { }
  }
  function startMusic() {
    if (music || muted) return;
    try {
      music = new Audio("sfx/ambient.ogg");
      music.loop = true; music.volume = 0.28;
      music.play().catch(function () { music = null; });
    } catch (e) { music = null; }
  }
  function setMuted(v) {
    muted = !!v;
    try { localStorage.setItem(MUTE, muted ? "1" : "0"); } catch (e) { }
    if (muted) { if (music) { try { music.pause(); } catch (e) { } } music = null; }
    else startMusic();
    var b = $("btnMute");
    if (b) {
      b.classList.toggle("off", muted);
      var w = b.querySelector("#muteWave"), x = b.querySelector("#muteX");
      if (w) w.style.display = muted ? "none" : "";
      if (x) x.style.display = muted ? "" : "none";
    }
  }

  /* ---------------- save / resume ---------------- */
  var SAVE = "jysave1";
  function save() {
    if (!G || !G.running) return;
    try {
      localStorage.setItem(SAVE, JSON.stringify({
        v: 1, day: G.day, dayT: G.dayT, hp: G.hp, hunger: G.hunger,
        inv: G.inv, tools: G.tools, up: G.up, built: G.built,
        x: G.player.x, y: G.player.y,
        stocks: G.nodes.map(function (n) { return n.stock; }),
        enemies: G.enemies.map(function (e) { return { x: e.x, y: e.y, hp: e.hp, dead: e.dead > 0 ? 1 : 0 }; })
      }));
    } catch (e) { }
  }
  function saved() {
    try { var raw = localStorage.getItem(SAVE); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) { } }

  function resume() {
    var s = saved();
    if (!s) { start(); return; }
    G = newGame();
    G.day = s.day || 1; G.dayT = s.dayT || 0;
    G.hp = typeof s.hp === "number" ? s.hp : B.playerHp;
    G.hunger = typeof s.hunger === "number" ? s.hunger : B.hungerMax;
    G.inv = { wood: 0, stone: 0, berries: 0, meat: 0 };
    if (s.inv) for (var k in G.inv) if (typeof s.inv[k] === "number") G.inv[k] = s.inv[k];
    G.tools = { axe: !!(s.tools && s.tools.axe), spear: !!(s.tools && s.tools.spear) };
    G.up = { axe: (s.up && s.up.axe) || 1, spear: (s.up && s.up.spear) || 1 };
    G.built = !!s.built;
    if (typeof s.x === "number") { G.player.x = s.x; G.player.y = s.y; G.cam.x = s.x; G.cam.y = s.y; }
    if (Array.isArray(s.stocks)) s.stocks.forEach(function (v, i) { if (G.nodes[i]) G.nodes[i].stock = v; });
    if (Array.isArray(s.enemies)) s.enemies.forEach(function (v, i) {
      var e = G.enemies[i];
      if (!e || typeof v.x !== "number") return;
      e.x = v.x; e.y = v.y; e.wx = v.x; e.wy = v.y;
      e.hp = typeof v.hp === "number" ? v.hp : e.hpMax;
      e.dead = v.dead ? 0.001 : 0;
    });
    G.running = true;
    $("overlay").classList.add("hidden");
    closeSheet(); hud();
    toast(S.hint);
  }

  function objectiveText() {
    if (!G) return "";
    var have = {
      axe: !!G.tools.axe, spear: !!G.tools.spear,
      axe2: lvl("axe") >= 2, spear2: lvl("spear") >= 2, beacon: !!G.built
    };
    for (var i = 0; i < C.objectives.length; i++) if (!have[C.objectives[i].id]) return C.objectives[i].text;
    return "";
  }

  /* ---------------- layout ---------------- */
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener("resize", resize);

  /* ---------------- input: the real touch path ---------------- */
  function worldFromEvent(e) {
    var r = cv.getBoundingClientRect();
    var px = (e.clientX - r.left), py = (e.clientY - r.top);
    return { x: px - W / 2 + G.cam.x, y: py - H / 2 + G.cam.y };
  }
  function onDown(e) {
    if (!G || !G.running) return;
    var p = worldFromEvent(e);
    var best = null, bd = 1e9;
    G.nodes.forEach(function (n) {
      if (n.stock <= 0) return;
      var d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < 34 && d < bd) { bd = d; best = n; }
    });
    if (best) {
      G.target = { node: best };
      G.gather = null;
    } else {
      G.target = { x: p.x, y: p.y };
      G.gather = null;
    }
    e.preventDefault();
  }
  cv.addEventListener("pointerdown", onDown, { passive: false });

  function moveToward(e, tx, ty, sp) {
    var dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    e.x += dx / d * sp; e.y += dy / d * sp;
    if (Math.abs(dx) > 0.5) e.facing = dx > 0 ? 1 : -1;
    e.step += sp * 0.09;
  }
  function wanderEnemy(e, dt, sp) {
    if (Math.hypot(e.wx - e.x, e.wy - e.y) < 24) {
      var p = G.player;
      if (rnd() < 0.5) {
        var a = rnd() * 6.28, r = 90 + rnd() * 160;
        e.wx = Math.max(40, Math.min(WORLD.w - 40, p.x + Math.cos(a) * r));
        e.wy = Math.max(40, Math.min(WORLD.h - 40, p.y + Math.sin(a) * r));
      } else {
        e.wx = 80 + rnd() * (WORLD.w - 160);
        e.wy = 80 + rnd() * (WORLD.h - 160);
      }
    }
    moveToward(e, e.wx, e.wy, sp);
  }
  function nearestFoe(range) {
    var p = G.player, best = null, bd = 1e9;
    G.enemies.forEach(function (e) {
      if (e.dead > 0) return;
      var d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= range && d < bd) { bd = d; best = e; }
    });
    return best;
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    if (!G || !G.running) return;
    if (!$("sheet").classList.contains("hidden")) { hud(); return; }
    G.t += dt;
    G.dayT += dt;
    if (G.dayT >= B.daySeconds) {
      G.dayT -= B.daySeconds; G.day++;
      if (G.day > B.daysToWin) { finish("win"); return; }
      toast(S.day + " " + G.day);
    }
    var p = G.player;
    var phase = G.dayT / B.daySeconds;
    G.night = phase >= B.nightStart ? Math.min(1, (phase - B.nightStart) / 0.16) : 0;

    /* movement */
    var tx = null, ty = null;
    if (G.target) {
      if (G.target.node) { tx = G.target.node.x; ty = G.target.node.y; }
      else { tx = G.target.x; ty = G.target.y; }
    }
    p.moving = false;
    if (tx !== null) {
      var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (d > 2) {
        var sp = B.moveSpeed * dt;
        if (d < sp) { p.x = tx; p.y = ty; } else { p.x += dx / d * sp; p.y += dy / d * sp; }
        if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1;
        p.step += dt * 9; p.moving = true;
      }
      if (!G.target.node && d <= 3) G.target = null;
      if (G.target && G.target.node) {
        var n = G.target.node;
        if (Math.hypot(n.x - p.x, n.y - p.y) <= B.reach) {
          if (n.stock <= 0) { G.target = null; G.gather = null; }
          else {
            if (!G.gather || G.gather.node !== n) G.gather = { node: n, t: 0, dur: 1.15 };
            var speed = G.tools.axe && n.kind === "tree" ? stat("axe", "gatherSpeed", 1) : 1;
            G.gather.t += dt * speed;
            if (G.gather.t >= G.gather.dur) {
              G.gather.t = 0;
              var amount = n.def.amount;
              if (G.tools.axe && n.kind === "tree") amount += stat("axe", "woodBonus", 0);
              G.inv[n.def.gives] = (G.inv[n.def.gives] || 0) + amount;
              n.stock--; n.hit = 1;
              sfx(n.kind === "tree" ? "wood_02" : "item_stone_01", 0.45);
              float(n.x, n.y - 26, "+" + amount + " " + S[n.def.gives], "#c8f0b8");
              if (n.stock <= 0) { n.regrow = 35; G.target = null; G.gather = null; }
            }
          }
        } else { G.gather = null; }
      }
    }
    if (G.atkCd > 0) G.atkCd -= dt;
    G.saveT += dt;
    if (G.saveT >= (B.saveEverySec || 4)) { G.saveT = 0; save(); }

    /* resource regrow */
    G.nodes.forEach(function (n) {
      if (n.hit > 0) n.hit -= dt * 3;
      if (n.stock <= 0) {
        n.regrow -= dt;
        if (n.regrow <= 0) { n.stock = n.max; }
      }
    });

    /* hunger */
    G.hunger = Math.max(0, G.hunger - B.hungerDrainPerSec * dt);
    if (G.hunger <= 0) G.hp -= B.starveDamagePerSec * dt;
    else if (G.hunger > 50 && G.hp < G.hpMax) G.hp = Math.min(G.hpMax, G.hp + 0.45 * dt);

    /* enemies */
    G.enemies.forEach(function (e) {
      if (e.dead > 0) {
        e.dead -= dt;
        if (e.dead <= 0) {
          var z = ZONES.filter(function (q) { return q.id === e.zoneId; })[0] || ZONES[0];
          var fresh = spawnEnemy(e.def, z);
          e.x = fresh.x; e.y = fresh.y; e.wx = fresh.x; e.wy = fresh.y;
          e.hp = e.hpMax; e.state = "wander"; e.atk = 0;
        }
        return;
      }
      var d = e.def, dist = Math.hypot(p.x - e.x, p.y - e.y);
      var fireD = Math.hypot(G.fire.x - e.x, G.fire.y - e.y);
      if (d.kind !== "prey" && fireD < (B.fireSafe || 140)) {
        /* scared of the fire: back off and forget the hunt */
        e.state = "wander"; e.huntFor = 0;
        var fx = e.x - G.fire.x, fy = e.y - G.fire.y, fm = Math.hypot(fx, fy) || 1;
        e.x += fx / fm * d.speed * dt; e.y += fy / fm * d.speed * dt;
        return;
      }
      if (d.kind === "prey") {
        if (dist < d.aggroRange) {
          var ax = e.x - p.x, ay = e.y - p.y, m = Math.hypot(ax, ay) || 1;
          e.x += ax / m * d.speed * dt; e.y += ay / m * d.speed * dt;
          if (Math.abs(ax) > 0.5) e.facing = ax > 0 ? 1 : -1;
          e.step += dt * 14;
        } else wanderEnemy(e, dt, d.speed * 0.3);
      } else {
        var aggro = d.aggroRange * (G.night > 0.4 ? 1.4 : 1);
        if (e.huntFor > 0) e.huntFor -= dt;
        else {
          e.huntT -= dt;
          if (e.huntT <= 0 || G.night > 0.4) { e.huntFor = 14; e.huntT = 26; }
        }
        if (dist < aggro) e.state = "chase";
        else if (e.huntFor > 0) e.state = "hunt";
        else e.state = "wander";
        var sp = d.speed * (G.night > 0.4 ? B.nightWolfSpeed : 1) * dt;
        if (e.state === "chase") moveToward(e, p.x, p.y, sp);
        else if (e.state === "hunt") moveToward(e, p.x, p.y, sp * 0.8);
        else wanderEnemy(e, dt, sp * 0.45);
        if (e.hurt > 0) e.hurt -= dt * 3;
        if (e.atk > 0) e.atk -= dt;
        if (d.damage > 0 && dist <= d.attackRange && e.atk <= 0) {
          e.atk = d.attackCooldown;
          G.hp -= d.damage;
          sfx(d.kind === "human" ? "creature_hurt_01" : "creature_roar_02", 0.5);
          G.shake = 9; G.flash = 0.5;
          float(p.x, p.y - 34, "-" + d.damage, "#ff9a8f");
          toast(d.kind === "human" ? S.banditNear : S.hurt);
        }
      }
      e.x = Math.max(30, Math.min(WORLD.w - 30, e.x));
      e.y = Math.max(30, Math.min(WORLD.h - 30, e.y));
    });

    /* effects */
    for (var i = G.fx.length - 1; i >= 0; i--) {
      var f = G.fx[i]; f.t += dt; f.y -= 26 * dt;
      if (f.t > 1.1) G.fx.splice(i, 1);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 28);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.6);

    /* camera */
    /* keep the player centred, so nothing can sit under the HUD band */
    var cx = p.x, cy = p.y;
    G.cam.x += (cx - G.cam.x) * Math.min(1, dt * 6);
    G.cam.y += (cy - G.cam.y) * Math.min(1, dt * 6);

    if (G.hp <= 0) { G.hp = 0; finish("lose"); return; }
    hud();
  }

  function float(x, y, text, color) {
    G.fx.push({ x: x, y: y, text: text, color: color, t: 0 });
  }

  /* ---------------- actions ---------------- */
  function craft(id) {
    if (!G || !G.running) return false;
    var item = itemById(id);
    if (!item) return false;
    if (item.kind === "upgrade") {
      if (!G.tools[item.of]) { toast(S.needTool); return false; }
      if (lvl(item.of) >= item.level) return false;
    } else if (G.tools[id]) return false;
    if (!canAfford(item.cost)) { toast(S.notEnough); return false; }
    pay(item.cost);
    sfx("metal_02", 0.55);
    if (item.kind === "upgrade") { G.up[item.of] = item.level; toast(S.upgraded + " " + item.name); }
    else { G.tools[id] = true; toast(S.made + " " + item.name); }
    paintSheet(); hud(); save();
    return true;
  }
  function build(id) {
    var b = (C.builds || []).filter(function (x) { return x.id === id; })[0];
    if (!b || !G || !G.running || G.built) return false;
    if (!canAfford(b.cost)) { toast(S.notEnough); return false; }
    pay(b.cost);
    G.built = true;
    sfx("metal_02", 0.7);
    toast(S.built + " " + b.name);
    finish("win", S.beaconWin, S.goalTitle);
    return true;
  }

  function attack() {
    if (!G || !G.running) return false;
    if (!G.tools.spear) { toast(S.notEnough); return false; }
    if (G.atkCd > 0) return false;
    var p = G.player, target = nearestFoe(B.attackRange);
    if (!target) { toast(S.tooFar); return false; }
    G.atkCd = B.attackCooldown;
    p.swing = 0.28;
    sfx("blade_02", 0.5);
    var dmg = stat("spear", "damage", 8);
    target.hp -= dmg; target.hurt = 1; target.state = "chase";
    float(target.x, target.y - 26, "-" + dmg, "#ffd28f");
    if (target.hp <= 0) {
      target.hp = 0;
      sfx("creature_die_01", 0.5);
      target.dead = target.def.kind === "prey" ? 8 : 22;
      var loot = target.def.loot || {}, got = [];
      for (var k in loot) { G.inv[k] = (G.inv[k] || 0) + loot[k]; got.push(loot[k] + " " + (S[k] || k)); }
      toast((target.def.kind === "prey" ? S.caught : S.killed) + " " + target.def.name +
            (got.length ? " · " + got.join(" · ") : ""));
      save();
    }
    hud();
    return true;
  }
  function eat() {
    if (!G || !G.running) return false;
    var food = (C.foods || []).filter(function (f) { return (G.inv[f.id] || 0) > 0; })[0];
    if (!food) { toast(S.notEnough); return false; }
    G.inv[food.id]--;
    G.hunger = Math.min(G.hungerMax, G.hunger + food.hunger);
    sfx("item_misc_02", 0.5);
    toast(S.ate + " " + food.name);
    hud();
    return true;
  }

  /* ---------------- UI glue ---------------- */
  var toastTimer = 0;
  function toast(text) {
    var el = $("toast");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1300);
  }
  function hud() {
    if (!G) return;
    $("hpFill").style.width = Math.max(0, G.hp / G.hpMax * 100) + "%";
    $("hungerFill").style.width = Math.max(0, G.hunger / G.hungerMax * 100) + "%";
    $("dayLabel").textContent = S.day + " " + G.day;
    setRes("resWood", G.inv.wood);
    setRes("resStone", G.inv.stone);
    setRes("resBerries", G.inv.berries);
    setRes("resMeat", G.inv.meat || 0);
    var atk = $("btnAttack"), eat = $("btnEat");
    if ($("objText")) $("objText").textContent = objectiveText();
    var foe = nearestFoe(B.attackRange);
    atk.disabled = !G.tools.spear || !foe;
    eat.disabled = !(C.foods || []).some(function (f) { return (G.inv[f.id] || 0) > 0; });
    atk.classList.toggle("primary", !atk.disabled);
    eat.classList.toggle("primary", !eat.disabled && G.hunger < 55);
    var z = zoneAt(G.player.x, G.player.y);
    var ph = $("phaseLabel");
    if (ph) ph.textContent = (G.night > 0.3 ? "ليل" : "نهار") + " · " + (z ? z.name : "");
  }
  function setRes(id, v) { var el = $(id); if (el) el.querySelector("b").textContent = v; }

  function paintSheet() {
    var list = $("sheetList");
    list.innerHTML = "";
    var rows = [];
    C.items.forEach(function (item) {
      var owned = item.kind === "upgrade" ? lvl(item.of) >= item.level : !!G.tools[item.id];
      rows.push({ item: item, owned: owned, kind: item.kind || "tool" });
    });
    (C.builds || []).forEach(function (b) { rows.push({ item: b, owned: G.built, kind: "build" }); });
    rows.forEach(function (r) {
      var item = r.item;
      var row = document.createElement("div");
      row.className = "item" + (r.owned ? " owned" : "");
      var costHtml = Object.keys(item.cost).map(function (k) {
        var have = G.inv[k] || 0, need = item.cost[k];
        return '<span class="chip' + (have >= need ? " ok" : "") + '">' + need + " " + S[k] + " (" + have + ")</span>";
      }).join("");
      var icon = r.kind === "build" ? "fire" : (item.of === "axe" || item.id === "axe" || item.id === "axe2" ? "craft" : "spear");
      var btnLabel = r.kind === "build" ? S.craft : (item.kind === "upgrade" ? "طوّر" : S.craft);
      row.innerHTML =
        '<div class="item-ic" data-ic="' + icon + '"></div>' +
        '<div class="item-main"><p class="item-name">' + item.name + "</p>" +
        '<p class="item-desc">' + item.desc + "</p>" +
        '<div class="cost">' + costHtml + "</div></div>" +
        (r.owned ? '<span class="owned-tag">' + (r.kind === "build" ? S.built : "موجود") + "</span>"
                 : '<button data-act="' + item.id + '" data-kind="' + r.kind + '"' + (canAfford(item.cost) ? "" : " disabled") + ">" + btnLabel + "</button>");
      var ic = row.querySelector(".item-ic");
      if (ic) ic.innerHTML = window.JY_ICONS[ic.getAttribute("data-ic")] || "";
      list.appendChild(row);
    });
    list.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-kind") === "build") build(b.getAttribute("data-act"));
        else craft(b.getAttribute("data-act"));
      });
    });
  }

  function openSheet() { if (!G || !G.running) return; paintSheet(); $("sheet").classList.remove("hidden"); }
  function closeSheet() { $("sheet").classList.add("hidden"); }

  function finish(kind, body, title) {
    G.running = false; G.over = kind;
    $("ovTitle").textContent = title || (kind === "win" ? S.winTitle : S.loseTitle);
    $("ovBody").textContent = body || (kind === "win" ? S.winBody : S.loseBody);
    $("ovBtn").textContent = S.restart;
    $("ovBtn2").classList.add("hidden");
    $("overlay").classList.remove("hidden");
    $("btnAttack").disabled = true;
    clearSave();
  }
  function start() {
    clearSave();
    G = newGame();
    G.running = true;
    $("overlay").classList.add("hidden");
    closeSheet();
    hud();
    toast(S.hint);
  }

  function showStart() {
    var s = saved();
    $("ovTitle").textContent = S.appName;
    $("ovBody").textContent = s
      ? (S.day + " " + s.day + " · " + S.saveOn)
      : "اصمد في الغابة. اجمع خشب وحجر، اصنع فأس ورمح، طوّر أدواتك، وابنِ علامة النجاة عشان تخلص اللعبة.";
    $("ovBtn").textContent = s ? S.continueGame : S.start;
    $("ovBtn2").textContent = S.newRun;
    $("ovBtn2").classList.toggle("hidden", !s);
    $("overlay").classList.remove("hidden");
  }
  $("ovBtn").addEventListener("click", function () {
    if (G && G.over) { clearSave(); start(); return; }
    if (saved()) resume(); else start();
  });
  $("ovBtn2").addEventListener("click", function () { clearSave(); start(); });
  $("btnCraft").addEventListener("click", openSheet);
  $("sheetClose").addEventListener("click", closeSheet);
  $("sheet").addEventListener("click", function (e) { if (e.target.id === "sheet") closeSheet(); });
  if ($("btnMute")) $("btnMute").addEventListener("click", function (e) { e.stopPropagation(); setMuted(!muted); });
  setMuted(muted);
  document.addEventListener("pointerdown", function () { if (!muted) startMusic(); }, { passive: true });
  $("btnAttack").addEventListener("click", attack);
  $("btnEat").addEventListener("click", eat);
  window.appBack = function () {
    if (!$("sheet").classList.contains("hidden")) { closeSheet(); return true; }
    return false;
  };


  function drawEnemy(e) {
    var d = e.def, hurt = e.hurt > 0;
    if (e.dead > 0) {
      ctx.save();
      ctx.translate(e.x, e.y + 4);
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath(); ctx.ellipse(0, 8, 26, 7, 0, 0, 6.29); ctx.fill();
      ctx.scale(e.facing, 1);
      if (d.kind === "human") {
        ctx.fillStyle = "#5b4a3a";
        ctx.beginPath(); ctx.roundRect(-22, -6, 44, 12, 5); ctx.fill();
        ctx.fillStyle = "#b9856a";
        ctx.beginPath(); ctx.arc(26, 0, 7, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#8a5a3a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(4, -16); ctx.stroke();
      } else if (d.kind === "prey") {
        ctx.fillStyle = "#b9b4ac";
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(14, -2, 6, 5, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(12, -12, 2, 6, 0.4, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(17, -12, 2, 6, 0.2, 0, 6.29); ctx.fill();
      } else {
        ctx.fillStyle = "#7d848c";
        ctx.beginPath(); ctx.ellipse(0, 0, 25, 9, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(24, 2, 10, 7, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.moveTo(29, -2); ctx.lineTo(41, 4); ctx.lineTo(29, 7); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#7d848c"; ctx.lineWidth = 4; ctx.lineCap = "round";
        [[-12, -12], [-4, -14], [6, -13], [13, -11]].forEach(function (l) {
          ctx.beginPath(); ctx.moveTo(l[0], 0); ctx.lineTo(l[0] + 2, l[1]); ctx.stroke();
        });
      }
      ctx.strokeStyle = "#23231f"; ctx.lineWidth = 1.6;
      [[22, -2], [26, 2]].forEach(function (q) {
        ctx.beginPath(); ctx.moveTo(q[0] - 2, q[1] - 2); ctx.lineTo(q[0] + 2, q[1] + 2);
        ctx.moveTo(q[0] + 2, q[1] - 2); ctx.lineTo(q[0] - 2, q[1] + 2); ctx.stroke();
      });
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(0, 13, d.kind === "prey" ? 14 : 26, 6, 0, 0, 6.29); ctx.fill();
    ctx.scale(e.facing, 1);
    var gait = Math.sin(e.step) * 4;

    if (d.kind === "prey") {
      ctx.fillStyle = hurt ? "#efe6dc" : "#c6c0b7";
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(13, -5, 6.5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, -15, 2.2, 7, 0.35, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(16, -14, 2.2, 7, 0.15, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#f4efe8";
      ctx.beginPath(); ctx.arc(-12, -1, 3.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#2a2a2a";
      ctx.beginPath(); ctx.arc(17, -6, 1.5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#b3ada4"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(-4 + gait, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(6 - gait, 12); ctx.stroke();
    } else if (d.kind === "human") {
      /* bandit: wide hat, long coat, red sash, raised club */
      ctx.save();
      ctx.scale(1.15, 1.15);
      ctx.strokeStyle = "#2a2320"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(-5 + gait, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, 8); ctx.lineTo(5 - gait, 16); ctx.stroke();
      /* long coat, shaded with a drawn edge */
      var coatPath = new Path2D();
      coatPath.moveTo(-11, -12); coatPath.lineTo(11, -12); coatPath.lineTo(14, 9); coatPath.lineTo(-14, 9);
      coatPath.closePath();
      if (hurt) { ctx.fillStyle = "#d9c3b6"; ctx.fill(coatPath); }
      else {
        var coatG = ctx.createLinearGradient(-14, -12, 14, 9);
        coatG.addColorStop(0, "#4d4038"); coatG.addColorStop(0.55, "#3c322c"); coatG.addColorStop(1, "#28211d");
        ctx.fillStyle = coatG; ctx.fill(coatPath);
      }
      ctx.strokeStyle = "#171310"; ctx.lineWidth = 2; ctx.stroke(coatPath);
      /* red sash */
      ctx.fillStyle = "#a8412f";
      ctx.fillRect(-13, -2, 26, 4);
      /* shoulders */
      var shPath = new Path2D(); shPath.roundRect(-13, -15, 26, 8, 4);
      ctx.fillStyle = hurt ? "#d9c3b6" : "#574a40"; ctx.fill(shPath);
      ctx.strokeStyle = "#171310"; ctx.lineWidth = 1.8; ctx.stroke(shPath);
      /* head + beard */
      ctx.fillStyle = "#c69a7c";
      ctx.beginPath(); ctx.arc(0, -21, 8, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#4a3a2c";
      ctx.beginPath(); ctx.arc(0, -18, 6.5, 0.2, Math.PI - 0.2); ctx.fill();
      /* wide-brim hat */
      ctx.fillStyle = "#2f2723";
      ctx.beginPath(); ctx.ellipse(0, -25, 16, 5.5, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -30, 8.5, 6.5, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#a8412f";
      ctx.fillRect(-8, -28, 16, 2.4);
      /* eye */
      ctx.fillStyle = "#1d1a17";
      ctx.beginPath(); ctx.arc(3.4, -21, 1.7, 0, 6.29); ctx.fill();
      /* club */
      ctx.strokeStyle = "#8a6a44"; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(24, -22); ctx.stroke();
      ctx.fillStyle = "#6b5232";
      ctx.beginPath(); ctx.ellipse(26, -24, 6, 5, -0.6, 0, 6.29); ctx.fill();
      ctx.restore();
    } else {
      /* wolf: shaded fur, drawn edge, legs running */
      var fur = hurt ? "#e8d8d0" : (G.night > 0.4 ? "#8b939b" : "#9aa2ab");
      var furDark = hurt ? "#c9b6ad" : (G.night > 0.4 ? "#5f666e" : "#6d757e");
      var wink = "#1c2126";
      var blob = function (cx, cy, rx, ry, rot) { var q = new Path2D(); q.ellipse(cx, cy, rx, ry, rot || 0, 0, 6.29); return q; };
      var tri = function (a, b, c) { var q = new Path2D(); q.moveTo(a[0], a[1]); q.lineTo(b[0], b[1]); q.lineTo(c[0], c[1]); q.closePath(); return q; };
      var part = function (path, fill, lw) {
        ctx.fillStyle = fill; ctx.fill(path);
        ctx.strokeStyle = wink; ctx.lineWidth = lw || 2; ctx.lineJoin = "round"; ctx.stroke(path);
      };
      ctx.strokeStyle = furDark; ctx.lineWidth = 6; ctx.lineCap = "round";
      [[-13, gait], [-5, -gait], [8, -gait], [15, gait]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], 3); ctx.lineTo(l[0] + l[1] * 0.6, 15); ctx.stroke();
      });
      /* tail */
      ctx.strokeStyle = wink; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(-19, -3); ctx.quadraticCurveTo(-33, -9, -31, -21); ctx.stroke();
      ctx.strokeStyle = fur; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(-19, -3); ctx.quadraticCurveTo(-33, -9, -31, -21); ctx.stroke();
      /* body */
      part(blob(0, 0, 23, 9.5), fur, 2.2);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, 23, 9.5, 0, 0, 6.29); ctx.clip();
      ctx.fillStyle = "rgba(44,52,60,.30)";
      ctx.beginPath(); ctx.ellipse(0, -9, 25, 7, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.13)";
      ctx.beginPath(); ctx.ellipse(2, 6, 20, 5, 0, 0, 6.29); ctx.fill();
      ctx.restore();
      /* haunch, head, snout, ears */
      part(blob(12, -1, 12, 10), fur, 2.2);
      part(blob(27, -6, 10, 8), fur, 2.2);
      part(tri([31, -12], [43, -3], [31, 1]), fur, 2.2);
      part(tri([19, -12], [21, -26], [28, -12]), furDark, 1.8);
      part(tri([29, -12], [34, -25], [37, -11]), furDark, 1.8);
      ctx.fillStyle = "#20242a";
      ctx.beginPath(); ctx.arc(42, -3, 2.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = G.night > 0.25 ? "#ffd36b" : "#22262b";
      ctx.beginPath(); ctx.arc(29, -9, 2.1, 0, 6.29); ctx.fill();
      if (e.atk > 0 && d.damage > 0) {
        ctx.fillStyle = "#f4f2ec";
        ctx.beginPath(); ctx.moveTo(35, 0); ctx.lineTo(38.5, 0); ctx.lineTo(37, 4.5); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    if (e.hp < e.hpMax) {
      ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.fillRect(e.x - 22, e.y - 46, 44, 5);
      ctx.fillStyle = d.kind === "prey" ? "#c9c3ba" : "#e0655f";
      ctx.fillRect(e.x - 22, e.y - 46, 44 * (e.hp / e.hpMax), 5);
    }
  }

  /* ---------------- render ---------------- */
  var tufts = (function () {
    var r = mulberry32(777), a = [];
    for (var i = 0; i < 260; i++) a.push({ x: r() * WORLD.w, y: r() * WORLD.h, s: 0.6 + r() * 0.9, h: r() });
    return a;
  })();

  /* ground texture, painted once and tiled: grass with speckles and blades */
  var groundTex = (function () {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    var g = c.getContext("2d"), r = mulberry32(4242);
    g.fillStyle = "#2b4a33";
    g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 1400; i++) {
      var x = r() * 256, y = r() * 256, s = 1 + r() * 2.5;
      var rr = Math.floor(28 + r() * 34), gg = Math.floor(66 + r() * 46), bb = Math.floor(38 + r() * 26);
      g.fillStyle = "rgba(" + rr + "," + gg + "," + bb + "," + (0.22 + r() * 0.4).toFixed(2) + ")";
      g.fillRect(x, y, s, s);
    }
    for (var j = 0; j < 320; j++) {
      var bx = r() * 256, by = r() * 256;
      g.strokeStyle = "rgba(" + (58 + Math.floor(r() * 40)) + "," + (108 + Math.floor(r() * 50)) + ",72,.45)";
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (r() * 3 - 1.5), by - 3 - r() * 4); g.stroke();
    }
    return ctx.createPattern(c, "repeat");
  })();

  /* ground detail that differs per zone: ferns in the forest, dry grass in the plains, pebbles in the hills */
  var groundMarks = (function () {
    var r = mulberry32(31337), out = [];
    ZONES.forEach(function (z) {
      var count = Math.round((z.w * z.h) / 14000);
      for (var i = 0; i < count; i++) {
        out.push({ z: z.id, x: z.x + r() * z.w, y: z.y + r() * z.h, s: 0.7 + r() * 0.9, k: r() });
      }
    });
    return out;
  })();

  /* broad patches of lighter and darker grass, so the ground is not one flat field */
  var groundPatches = (function () {
    var r = mulberry32(90210), out = [];
    for (var i = 0; i < 90; i++) {
      out.push({
        x: r() * WORLD.w, y: r() * WORLD.h,
        rx: 90 + r() * 150, ry: 60 + r() * 110,
        light: r() > 0.5, a: 0.03 + r() * 0.045
      });
    }
    return out;
  })();

  function drawGroundPatches(ox, oy) {
    var left = -ox - 260, right = -ox + W + 260, top = -oy - 220, bottom = -oy + H + 220;
    for (var i = 0; i < groundPatches.length; i++) {
      var q = groundPatches[i];
      if (q.x < left || q.x > right || q.y < top || q.y > bottom) continue;
      for (var ring = 3; ring >= 1; ring--) {
        ctx.fillStyle = (q.light ? "rgba(150,210,150," : "rgba(8,26,16,") + (q.a * (1 - (ring - 1) * 0.28)).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, q.rx * ring / 3, q.ry * ring / 3, 0, 0, 6.29);
        ctx.fill();
      }
    }
  }

  function drawGroundMarks(ox, oy) {
    var left = -ox - 40, right = -ox + W + 40, top = -oy - 40, bottom = -oy + H + 40;
    for (var i = 0; i < groundMarks.length; i++) {
      var m = groundMarks[i];
      if (m.x < left || m.x > right || m.y < top || m.y > bottom) continue;
      var x = m.x, y = m.y, sc = m.s;
      if (m.z === "forest") {
        ctx.strokeStyle = "rgba(20,54,32,.50)"; ctx.lineWidth = 1.3 * sc;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x - 3.5 * sc, y - 6 * sc);
        ctx.moveTo(x, y); ctx.lineTo(x + 0.5 * sc, y - 7.5 * sc);
        ctx.moveTo(x, y); ctx.lineTo(x + 4 * sc, y - 5.5 * sc);
        ctx.stroke();
      } else if (m.z === "plains") {
        ctx.strokeStyle = "rgba(158,146,84,.42)"; ctx.lineWidth = 1.2 * sc;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 1.6 * sc, y - 6.5 * sc);
        ctx.moveTo(x - 2.4 * sc, y); ctx.lineTo(x - 2.8 * sc, y - 4.2 * sc);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(122,126,134,.42)";
        ctx.beginPath(); ctx.ellipse(x, y, 2.6 * sc, 1.8 * sc, 0, 0, 6.29); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.10)";
        ctx.beginPath(); ctx.ellipse(x - 0.6 * sc, y - 0.5 * sc, 1.2 * sc, 0.8 * sc, 0, 0, 6.29); ctx.fill();
      }
    }
  }

  function treeLeaves(n) {
    /* each tree gets its own silhouette from its position, so no two read the same */
    if (!n.lobes) {
      var rr = mulberry32(Math.floor(n.x * 17 + n.y * 31) + 7);
      n.lobes = [];
      var count = 5 + Math.floor(rr() * 3);
      for (var i = 0; i < count; i++) {
        var a = (i / count) * 6.283 + (rr() - 0.5) * 0.5;
        var dist = 11 + rr() * 9;
        n.lobes.push({
          x: Math.cos(a) * dist,
          y: -36 + Math.sin(a) * dist * 0.72 - 4,
          r: 9 + rr() * 6,
          lit: rr()
        });
      }
      n.lobes.push({ x: (rr() - 0.5) * 8, y: -44 - rr() * 6, r: 11 + rr() * 5, lit: 1 });
      n.canopyScale = 0.92 + rr() * 0.2;
    }
    var L = n.lobes;
    var i2, q;
    var fillLobes = function (grow) {
      for (i2 = 0; i2 < L.length; i2++) {
        q = L[i2];
        ctx.moveTo(q.x + q.r + grow, q.y);
        ctx.arc(q.x, q.y, q.r + grow, 0, 6.29);
      }
    };
    ctx.save();
    ctx.scale(n.canopyScale, n.canopyScale);
    ctx.fillStyle = "#17301f";
    ctx.beginPath(); fillLobes(2.6); ctx.fill();
    var cg = ctx.createRadialGradient(-13, -56, 5, -2, -34, 52);
    cg.addColorStop(0, "#63b878");
    cg.addColorStop(0.45, (n.def && n.def.color) || "#356f47");
    cg.addColorStop(1, "#1c4429");
    ctx.fillStyle = cg;
    ctx.beginPath(); fillLobes(0); ctx.fill();
    ctx.fillStyle = "rgba(10,34,20,.26)";
    ctx.beginPath();
    for (i2 = 0; i2 < L.length; i2++) {
      q = L[i2];
      if (q.y < -36) continue;
      ctx.moveTo(q.x + q.r * 0.62, q.y + q.r * 0.34);
      ctx.ellipse(q.x, q.y + q.r * 0.34, q.r * 0.62, q.r * 0.42, 0, 0, 6.29);
    }
    ctx.fill();
    ctx.fillStyle = "rgba(198,244,198,.20)";
    ctx.beginPath();
    for (i2 = 0; i2 < L.length; i2++) {
      q = L[i2];
      if (q.lit < 0.4) continue;
      ctx.moveTo(q.x - q.r * 0.16 + q.r * 0.46, q.y - q.r * 0.34);
      ctx.ellipse(q.x - q.r * 0.16, q.y - q.r * 0.34, q.r * 0.46, q.r * 0.3, -0.5, 0, 6.29);
    }
    ctx.fill();
    ctx.fillStyle = "rgba(226,255,226,.14)";
    ctx.beginPath();
    for (i2 = 0; i2 < L.length; i2++) {
      q = L[i2];
      ctx.moveTo(q.x + 1.6, q.y - 3);
      ctx.arc(q.x, q.y - 3, 1.6, 0, 6.29);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawNode(n, canopyOnly) {
    ctx.save();
    ctx.translate(n.x, n.y);
    var s = 1 + (n.hit > 0 ? Math.sin(n.hit * 20) * 0.05 : 0);
    ctx.scale(s, s);
    if (canopyOnly) {
      if (G.night > 0.02) ctx.globalAlpha = Math.max(0.5, 1 - G.night * 0.45);
      ctx.rotate(Math.sin(G.t * 0.9 + n.x * 0.013) * 0.014);
      treeLeaves(n);
      ctx.restore();
      return;
    }
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.beginPath(); ctx.ellipse(0, 12, 22, 8, 0, 0, 6.29); ctx.fill();
    if (n.kind === "tree") {
      if (n.stock > 0) {
        ctx.fillStyle = "#3f2c1e";
        ctx.beginPath(); ctx.roundRect(-6, -22, 12, 38, 3); ctx.fill();
        ctx.strokeStyle = "#241a12"; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = "rgba(255,232,196,.12)";
        ctx.fillRect(-4, -20, 3.5, 34);
        ctx.strokeStyle = "rgba(20,12,8,.25)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(2, 12); ctx.stroke();
        ctx.save();
        ctx.rotate(Math.sin(G.t * 0.9 + n.x * 0.013) * 0.014);
        treeLeaves(n);
        ctx.restore();
      } else {
        ctx.fillStyle = "#3f2c1e";
        ctx.beginPath(); ctx.roundRect(-6, 0, 12, 15, 3); ctx.fill();
        ctx.strokeStyle = "#241a12"; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = "#6b4a2c";
        ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.4, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#241a12"; ctx.lineWidth = 1.4; ctx.stroke();
      }
    } else if (n.kind === "rock") {
      if (n.stock > 0) {
        var rockPath = new Path2D();
        rockPath.moveTo(-20, 10); rockPath.lineTo(-13, -12); rockPath.lineTo(4, -19);
        rockPath.lineTo(18, -7); rockPath.lineTo(16, 10); rockPath.closePath();
        var rg = ctx.createLinearGradient(-16, -18, 14, 12);
        rg.addColorStop(0, "#9a9da4");
        rg.addColorStop(0.45, (n.def && n.def.color) || "#71747c");
        rg.addColorStop(1, "#454951");
        ctx.fillStyle = rg; ctx.fill(rockPath);
        ctx.strokeStyle = "#262a30"; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke(rockPath);
        ctx.fillStyle = "rgba(255,255,255,.18)";
        ctx.beginPath(); ctx.moveTo(-11, -9); ctx.lineTo(3, -16); ctx.lineTo(6, -6); ctx.lineTo(-8, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,.20)";
        ctx.beginPath(); ctx.moveTo(7, -6); ctx.lineTo(17, -6); ctx.lineTo(15, 9); ctx.lineTo(4, 9); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(20,24,28,.35)"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(1, -4); ctx.lineTo(-3, 4); ctx.stroke();
      } else {
        ctx.fillStyle = "#5d5d66";
        ctx.beginPath(); ctx.ellipse(0, 6, 12, 5, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#2b2f35"; ctx.lineWidth = 1.6; ctx.stroke();
      }
    } else {
      var bushEdge = function (r) {
        ctx.beginPath();
        ctx.moveTo(-8 + r, 0); ctx.arc(-8, 0, r, 0, 6.29);
        ctx.moveTo(7 + r, 2); ctx.arc(9, 2, r - 2, 0, 6.29);
        ctx.moveTo(r - 1, -8); ctx.arc(0, -8, r - 1, 0, 6.29);
        ctx.fill();
      };
      ctx.fillStyle = "#15301d";
      bushEdge(15);
      var bgr = ctx.createRadialGradient(-6, -12, 3, 0, -2, 24);
      bgr.addColorStop(0, "#3f7a4c");
      bgr.addColorStop(1, "#1f4a2c");
      ctx.fillStyle = bgr;
      bushEdge(13);
      if (n.stock > 0) {
        [[-8, -2], [6, 0], [-1, -9], [10, -6]].forEach(function (b) {
          ctx.fillStyle = (n.def && n.def.color) || "#a63a4a";
          ctx.beginPath(); ctx.arc(b[0], b[1], 2.8, 0, 6.29); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.5)";
          ctx.beginPath(); ctx.arc(b[0] - 0.9, b[1] - 1, 0.9, 0, 6.29); ctx.fill();
        });
      }
    }
    ctx.restore();
  }

  function render() {
    var cam = G.cam, sh = G.shake;
    var ox = W / 2 - cam.x + (sh ? (Math.random() - 0.5) * sh : 0);
    var oy = H / 2 - cam.y + (sh ? (Math.random() - 0.5) * sh : 0);

    ctx.fillStyle = "#1b2b20";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(ox, oy);

    /* ground */
    ctx.fillStyle = groundTex;
    ctx.fillRect(-ox - 40, -oy - 40, W + 80, H + 80);
    drawGroundPatches(ox, oy);
    drawGroundMarks(ox, oy);
    ctx.fillStyle = "rgba(10,26,16,.16)";
    for (var gi = 0; gi < tufts.length; gi += 1) {
      var t = tufts[gi];
      if (t.h > 0.72) ctx.fillRect(t.x, t.y, 10 * t.s, 6 * t.s);
    }
    ctx.fillStyle = "rgba(255,255,255,.05)";
    tufts.forEach(function (t) {
      ctx.fillRect(t.x, t.y, 3 * t.s, 8 * t.s);
    });
    /* world edge */
    ctx.strokeStyle = "rgba(0,0,0,.35)";
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, WORLD.w, WORLD.h);

    /* campfire */
    var f = G.fire;
    ctx.save();
    ctx.translate(f.x, f.y);
    var flick = 0.8 + Math.sin(G.t * 9) * 0.12 + Math.sin(G.t * 21) * 0.06;
    var gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 96 * flick);
    gl.addColorStop(0, "rgba(255,186,104,.30)");
    gl.addColorStop(0.55, "rgba(255,170,80,.10)");
    gl.addColorStop(1, "rgba(255,170,80,0)");
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(0, 0, 96 * flick, 0, 6.29); ctx.fill();
    /* stone ring around the fire */
    ctx.fillStyle = "#5a5d64";
    ctx.beginPath(); ctx.ellipse(0, 7, 28, 10, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#2e3138";
    [[-24, 6, 6], [-14, 11, 5], [0, 13, 5.5], [14, 11, 5], [24, 6, 6]].forEach(function (q) {
      ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 6.29); ctx.fill();
    });
    /* logs */
    ctx.strokeStyle = "#3a2a1c"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-14, 6); ctx.lineTo(12, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(14, 7); ctx.stroke();
    ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(10, 2); ctx.stroke();
    /* flames: three tongues, drawn not blobbed */
    var tongue = function (dx, h, w, c1, c2, tilt) {
      var fg = ctx.createLinearGradient(0, 4, 0, 4 - h);
      fg.addColorStop(0, c1); fg.addColorStop(1, c2);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(dx - w, 4);
      ctx.quadraticCurveTo(dx - w * 0.5, 4 - h * 0.55, dx + (tilt || 0), 4 - h);
      ctx.quadraticCurveTo(dx + w * 0.6, 4 - h * 0.5, dx + w, 4);
      ctx.closePath();
      ctx.fill();
    };
    tongue(-7, 26 * flick, 6, "#b8531f", "#ffb45c", -3);
    tongue(7, 22 * flick, 5.5, "#b8531f", "#ffb45c", 4);
    tongue(0, 34 * flick, 8, "#d4691f", "#ffd98a", 1);
    tongue(0, 18 * flick, 4.5, "#ffd27a", "#fff3c4", 0);
    /* embers */
    ctx.fillStyle = "rgba(255,196,120," + (0.5 + 0.3 * Math.sin(G.t * 7)).toFixed(2) + ")";
    [[-12, -22], [10, -26], [2, -34]].forEach(function (q) {
      ctx.beginPath(); ctx.arc(q[0], q[1] - (G.t * 12 % 8), 1.4, 0, 6.29); ctx.fill();
    });
    ctx.restore();

    /* resource nodes */
    G.nodes.forEach(function (n) {
      drawNode(n);
      if (G.gather && G.gather.node === n) {
        var pr = Math.min(1, G.gather.t / G.gather.dur);
        ctx.strokeStyle = "#8fd694"; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(n.x, n.y - 62, 13, -Math.PI / 2, -Math.PI / 2 + pr * 6.283);
        ctx.stroke();
      }
      if (G.target && G.target.node === n) {
        ctx.strokeStyle = "rgba(143,214,148,.5)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.x, n.y, 30, 0, 6.29); ctx.stroke();
      }
    });

    ctx.restore();

    /* night falls on the world only: it is painted before the creatures, so the fight always reads */
    var p = G.player;
    if (G.night > 0.02) {
      var a = G.night * 0.55;
      ctx.fillStyle = "rgba(6,12,26," + a.toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
      var px = p.x + ox, py = p.y + oy, fx2 = G.fire.x + ox, fy2 = G.fire.y + oy;
      ctx.globalCompositeOperation = "destination-out";
      var pool = function (x, y, r, k) {
        var g2 = ctx.createRadialGradient(x, y, 4, x, y, r);
        g2.addColorStop(0, "rgba(0,0,0," + (k * G.night).toFixed(3) + ")");
        g2.addColorStop(0.6, "rgba(0,0,0," + (k * 0.55 * G.night).toFixed(3) + ")");
        g2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
      };
      pool(px, py, 300, 0.38);
      pool(fx2, fy2, 380, 0.9);
      G.enemies.forEach(function (e) {
        if (e.dead > 0 || e.state !== "chase") return;
        var ex = e.x + ox, ey = e.y + oy;
        if (Math.hypot(ex - px, ey - py) > 380) return;
        pool(ex, ey, 140, 0.38);
      });
      ctx.globalCompositeOperation = "source-over";
    }

    ctx.save();
    ctx.translate(ox, oy);

    /* creatures and the player, sorted so whoever is lower on the ground draws in front */
    var hudBand = H * 0.185;
    var cast = [];
    G.enemies.forEach(function (e) { if (e.y + oy - 34 < hudBand) return; cast.push(e); });
    cast.push(p);
    /* the player sorts as if he stood slightly lower, so he is not buried under a wolf that is on him */
    cast.sort(function (a, b) { return (a === p ? a.y + 18 : a.y) - (b === p ? b.y + 18 : b.y); });
    cast.forEach(function (o) { if (o === p) drawPlayer(); else drawEnemy(o); });
    /* a tree whose base is in front of the player hides him */
    G.nodes.forEach(function (n) {
      if (n.kind !== "tree" || n.stock <= 0 || n.y <= p.y + 6) return;
      drawNode(n, true);
    });

    /* floaters */
    G.fx.forEach(function (f) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      ctx.fillStyle = f.color;
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    });

    ctx.restore();

    /* vignette */
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,.34)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    /* damage flash */
    if (G.flash > 0) {
      ctx.fillStyle = "rgba(224,101,95," + (G.flash * 0.28).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawPlayer() {
    var p = G.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(0, 12, 15, 6, 0, 0, 6.29); ctx.fill();
    var bob = p.moving ? Math.sin(p.step) * 1.6 : Math.sin(G.t * 2.1) * 0.6;
    if (p.swing > 0) ctx.translate(4 * p.swing, 0);
    ctx.scale(p.dir, 1);
    var ink = "#151f19";
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    /* legs: dark edge under a lighter trouser */
    var lg = p.moving ? Math.sin(p.step) * 4.5 : 0;
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-4 + lg, 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4 - lg, 13); ctx.stroke();
    ctx.strokeStyle = "#33463a"; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-4 + lg, 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4 - lg, 13); ctx.stroke();
    /* back arm swings against the legs */
    var arm = p.moving ? -lg : 0;
    ctx.strokeStyle = ink; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(-7, -6 + bob); ctx.lineTo(-10, 1 + bob + arm); ctx.stroke();
    ctx.strokeStyle = "#2f5c40"; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-7, -6 + bob); ctx.lineTo(-10, 1 + bob + arm); ctx.stroke();
    /* tunic: shaded, with a drawn edge */
    var bp = new Path2D(); bp.roundRect(-9, -12 + bob, 18, 20, 6);
    var bg = ctx.createLinearGradient(-9, -12 + bob, 9, 8 + bob);
    bg.addColorStop(0, "#5aa377"); bg.addColorStop(0.55, "#3f7a55"); bg.addColorStop(1, "#2b543b");
    ctx.fillStyle = bg; ctx.fill(bp);
    ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke(bp);
    ctx.fillStyle = "#3a2c22";
    ctx.fillRect(-8.5, 1 + bob, 17, 3);
    /* head: lit from the fire side, drawn edge */
    var hd = new Path2D(); hd.arc(0, -18 + bob, 8, 0, 6.29);
    var hg = ctx.createRadialGradient(-3, -22 + bob, 1, 0, -18 + bob, 10);
    hg.addColorStop(0, "#f3d9b6"); hg.addColorStop(1, "#d6ab84");
    ctx.fillStyle = hg; ctx.fill(hd);
    ctx.strokeStyle = ink; ctx.lineWidth = 1.8; ctx.stroke(hd);
    var hr = new Path2D(); hr.arc(0, -21 + bob, 8, Math.PI, 0);
    ctx.fillStyle = "#3f3020"; ctx.fill(hr);
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke(hr);
    ctx.fillStyle = "#e8c9a0";
    ctx.beginPath(); ctx.arc(-9, -6 + bob, 3.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.stroke();
    /* held tool */
    if (G.tools.spear) {
      ctx.save();
      ctx.translate(9, -8 + bob);
      ctx.rotate(p.swing > 0 ? -0.9 + p.swing * 2 : -0.35);
      ctx.strokeStyle = "#b08956"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 0); ctx.stroke();
      ctx.fillStyle = "#dfe6ea";
      ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(40, 0); ctx.lineTo(30, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (p.swing > 0) p.swing = Math.max(0, p.swing - 0.05);
    } else if (G.tools.axe) {
      ctx.save();
      ctx.translate(9, -8 + bob);
      ctx.strokeStyle = "#b08956"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(20, -6); ctx.stroke();
      ctx.fillStyle = "#cfd6da";
      ctx.beginPath(); ctx.moveTo(18, -12); ctx.lineTo(27, -8); ctx.lineTo(20, -1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------------- main loop ---------------- */
  var last = 0;
  function loop(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (G && G.running) update(dt * timeScale);
    if (G) render();
    requestAnimationFrame(loop);
  }

  /* read-only snapshot for automated checks */
  window.__state = function () {
    if (!G) return null;
    return {
      running: G.running, over: G.over, day: G.day, dayT: G.dayT, night: G.night,
      hp: G.hp, hunger: G.hunger, inv: JSON.parse(JSON.stringify(G.inv)),
      tools: JSON.parse(JSON.stringify(G.tools)), up: JSON.parse(JSON.stringify(G.up)), built: G.built, objective: objectiveText(),
      player: { x: G.player.x, y: G.player.y },
      zone: (zoneAt(G.player.x, G.player.y) || {}).name || "",
      enemies: G.enemies.map(function (e) {
        return { kind: e.def.kind, id: e.def.id, x: e.x, y: e.y, hp: e.hp, dead: e.dead > 0 };
      }),
      cam: { x: G.cam.x, y: G.cam.y },
      nodes: G.nodes.map(function (n) { return { kind: n.kind, x: n.x, y: n.y, stock: n.stock }; }),
      target: G.target ? (G.target.node ? { node: { x: G.target.node.x, y: G.target.node.y, kind: G.target.node.kind } } : { x: G.target.x, y: G.target.y }) : null,
      gathering: G.gather ? G.gather.t / G.gather.dur : 0
    };
  };

  document.addEventListener("visibilitychange", function () { if (document.hidden) save(); });
  window.addEventListener("pagehide", save);
  resize();
  showStart();
  window.__start = start;
  requestAnimationFrame(loop);
})();
