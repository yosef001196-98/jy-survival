/* ==========================================================================
   نجاة — محرك اللعبة. كل النصوص والأرقام في data/game.js، مش هنا.
   ========================================================================== */
(function () {
  "use strict";
  var C = window.JY_CONTENT, S = C.strings, B = C.balance;
  var cv = document.getElementById("cv"), ctx = cv.getContext("2d");
  var $ = function (id) { return document.getElementById(id); };

  var DPR = 1, W = 0, H = 0;
  var WORLD = { w: 1500, h: 1050 };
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

  function newGame() {
    var place = C.places[0];
    var nodes = [], spawn = { x: WORLD.w / 2, y: WORLD.h / 2 };
    var defs = [];
    var res = {};
    C.resources.forEach(function (r) { res[r.id] = r; });
    (place.trees ? [{ id: "tree", n: place.trees }] : []).forEach(function (x) { defs.push(x); });
    defs = [
      { id: "tree", n: place.trees },
      { id: "rock", n: place.rocks },
      { id: "bush", n: place.bushes }
    ];
    defs.forEach(function (d) {
      var def = res[d.id];
      for (var i = 0; i < d.n; i++) {
        var x, y, tries = 0;
        do {
          x = 90 + rnd() * (WORLD.w - 180);
          y = 90 + rnd() * (WORLD.h - 180);
          tries++;
        } while (tries < 60 && (Math.hypot(x - spawn.x, y - spawn.y) < 170 || near(nodes, x, y, 74)));
        nodes.push({
          kind: d.id, def: def, x: x, y: y,
          stock: def.stock, max: def.stock, regrow: 0, hit: 0,
          seed: rnd() * 6.28
        });
      }
    });
    return {
      running: false, over: null, t: 0, day: 1, dayT: 0,
      hp: B.playerHp, hpMax: B.playerHp,
      hunger: B.hungerMax, hungerMax: B.hungerMax,
      inv: { wood: 0, stone: 0, berries: 0 },
      tools: { axe: false, spear: false },
      up: { axe: 1, spear: 1 }, built: false, saveT: 0,
      nodes: nodes,
      player: { x: spawn.x, y: spawn.y, dir: 1, step: 0, moving: false, swing: 0 },
      wolf: { x: spawn.x + 560, y: spawn.y - 380, hp: C.enemy.hp, hpMax: C.enemy.hp,
              state: "wander", wx: spawn.x + 560, wy: spawn.y - 380, atk: 0, dead: 0, huntT: 30, huntFor: 0,
              step: 0, facing: 1, hurt: 0 },
      cam: { x: spawn.x, y: spawn.y },
      target: null, gather: null, atkCd: 0, shake: 0, flash: 0,
      fx: [], night: 0, fire: { x: spawn.x, y: spawn.y + 34 }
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
        wolf: { x: G.wolf.x, y: G.wolf.y, hp: G.wolf.hp }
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
    G.inv = { wood: 0, stone: 0, berries: 0 };
    if (s.inv) for (var k in G.inv) if (typeof s.inv[k] === "number") G.inv[k] = s.inv[k];
    G.tools = { axe: !!(s.tools && s.tools.axe), spear: !!(s.tools && s.tools.spear) };
    G.up = { axe: (s.up && s.up.axe) || 1, spear: (s.up && s.up.spear) || 1 };
    G.built = !!s.built;
    if (typeof s.x === "number") { G.player.x = s.x; G.player.y = s.y; G.cam.x = s.x; G.cam.y = s.y; }
    if (Array.isArray(s.stocks)) s.stocks.forEach(function (v, i) { if (G.nodes[i]) G.nodes[i].stock = v; });
    if (s.wolf) { G.wolf.x = s.wolf.x; G.wolf.y = s.wolf.y; G.wolf.hp = s.wolf.hp; G.wolf.wx = s.wolf.x; G.wolf.wy = s.wolf.y; }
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

  /* ---------------- update ---------------- */
  function update(dt) {
    if (!G || !G.running) return;
    G.t += dt;
    G.dayT += dt;
    if (G.dayT >= B.daySeconds) {
      G.dayT -= B.daySeconds; G.day++;
      if (G.day > B.daysToWin) { finish("win"); return; }
      toast(S.day + " " + G.day);
    }
    var p = G.player, w = G.wolf;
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

    /* wolf */
    if (w.dead > 0) {
      w.dead -= dt;
      if (w.dead <= 0) {
        w.hp = w.hpMax; w.state = "wander";
        var ang = rnd() * 6.28, rad = 460 + rnd() * 120;
        w.x = Math.max(60, Math.min(WORLD.w - 60, p.x + Math.cos(ang) * rad));
        w.y = Math.max(60, Math.min(WORLD.h - 60, p.y + Math.sin(ang) * rad));
        w.wx = w.x; w.wy = w.y;
      }
    } else {
      var dist = Math.hypot(p.x - w.x, p.y - w.y);
      var aggro = C.enemy.aggroRange * (G.night > 0.4 ? 1.4 : 1);
      /* the wolf hunts on its own timer, and always at night */
      if (w.huntFor > 0) w.huntFor -= dt;
      else {
        w.huntT -= dt;
        if (w.huntT <= 0 || G.night > 0.4) { w.huntFor = 14; w.huntT = 28; }
      }
      if (dist < aggro) w.state = "chase";
      else if (w.huntFor > 0) w.state = "hunt";
      else if (dist > aggro * 1.6) w.state = "wander";
      var wsp = C.enemy.speed * (G.night > 0.4 ? B.nightWolfSpeed : 1) * dt;
      var mx = 0, my = 0;
      if (w.state === "chase") { mx = p.x - w.x; my = p.y - w.y; }
      else if (w.state === "hunt") { mx = p.x - w.x; my = p.y - w.y; wsp *= 0.8; }
      else {
        if (Math.hypot(w.wx - w.x, w.wy - w.y) < 24) {
          if (rnd() < 0.55) {
            /* drift toward the player so the wolf is a real threat */
            var ang2 = rnd() * 6.28, rad2 = 90 + rnd() * 150;
            w.wx = Math.max(50, Math.min(WORLD.w - 50, p.x + Math.cos(ang2) * rad2));
            w.wy = Math.max(50, Math.min(WORLD.h - 50, p.y + Math.sin(ang2) * rad2));
          } else {
            w.wx = 80 + rnd() * (WORLD.w - 160); w.wy = 80 + rnd() * (WORLD.h - 160);
          }
        }
        mx = w.wx - w.x; my = w.wy - w.y;
        wsp *= 0.45;
      }
      var md = Math.hypot(mx, my) || 1;
      w.x += mx / md * wsp; w.y += my / md * wsp;
      w.x = Math.max(40, Math.min(WORLD.w - 40, w.x));
      w.y = Math.max(40, Math.min(WORLD.h - 40, w.y));
      if (Math.abs(mx) > 0.5) w.facing = mx > 0 ? 1 : -1;
      w.step += dt * (w.state === "chase" ? 11 : (w.state === "hunt" ? 8 : 6));
      if (w.hurt > 0) w.hurt -= dt * 3;
      if (w.atk > 0) w.atk -= dt;
      if (dist <= C.enemy.attackRange && w.atk <= 0) {
        w.atk = C.enemy.attackCooldown;
        G.hp -= C.enemy.damage;
        G.shake = 9; G.flash = 0.5;
        float(p.x, p.y - 34, "-" + C.enemy.damage, "#ff9a8f");
        toast(S.hurt);
      }
    }

    /* effects */
    for (var i = G.fx.length - 1; i >= 0; i--) {
      var f = G.fx[i]; f.t += dt; f.y -= 26 * dt;
      if (f.t > 1.1) G.fx.splice(i, 1);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 28);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.6);

    /* camera */
    var cx = W >= WORLD.w ? WORLD.w / 2 : Math.max(W / 2, Math.min(WORLD.w - W / 2, p.x));
    var cy = H >= WORLD.h ? WORLD.h / 2 : Math.max(H / 2, Math.min(WORLD.h - H / 2, p.y));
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
    toast(S.built + " " + b.name);
    finish("win", S.beaconWin, S.goalTitle);
    return true;
  }

  function attack() {
    if (!G || !G.running) return false;
    if (!G.tools.spear) { toast(S.notEnough); return false; }
    if (G.atkCd > 0) return false;
    var p = G.player, w = G.wolf;
    if (w.dead > 0) return false;
    var d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > B.attackRange) { toast(S.tooFar); return false; }
    G.atkCd = B.attackCooldown;
    p.swing = 0.28;
    var dmg = stat("spear", "damage", 8);
    w.hp -= dmg; w.hurt = 1; w.state = "chase";
    float(w.x, w.y - 26, "-" + dmg, "#ffd28f");
    if (w.hp <= 0) { w.dead = 22; w.hp = 0; toast(S.hit + " " + C.enemy.name); }
    hud();
    return true;
  }
  function eat() {
    if (!G || !G.running) return false;
    if ((G.inv.berries || 0) <= 0) { toast(S.notEnough); return false; }
    G.inv.berries--;
    G.hunger = Math.min(G.hungerMax, G.hunger + C.foods[0].hunger);
    toast(S.ate + " " + S.berries);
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
    $("phaseLabel").textContent = G.night > 0.3 ? S.hintNight.split(" — ")[0] : "نهار";
    setRes("resWood", G.inv.wood);
    setRes("resStone", G.inv.stone);
    setRes("resBerries", G.inv.berries);
    var atk = $("btnAttack"), eat = $("btnEat");
    if ($("objText")) $("objText").textContent = objectiveText();
    var near = Math.hypot(G.wolf.x - G.player.x, G.wolf.y - G.player.y) <= B.attackRange;
    atk.disabled = !G.tools.spear || G.wolf.dead > 0;
    eat.disabled = (G.inv.berries || 0) <= 0;
    atk.classList.toggle("primary", !atk.disabled && near);
    eat.classList.toggle("primary", !eat.disabled && G.hunger < 55);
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
  $("btnAttack").addEventListener("click", attack);
  $("btnEat").addEventListener("click", eat);
  window.appBack = function () {
    if (!$("sheet").classList.contains("hidden")) { closeSheet(); return true; }
    return false;
  };

  /* ---------------- render ---------------- */
  var tufts = (function () {
    var r = mulberry32(777), a = [];
    for (var i = 0; i < 260; i++) a.push({ x: r() * WORLD.w, y: r() * WORLD.h, s: 0.6 + r() * 0.9, h: r() });
    return a;
  })();

  function render() {
    var cam = G.cam, sh = G.shake;
    var ox = W / 2 - cam.x + (sh ? (Math.random() - 0.5) * sh : 0);
    var oy = H / 2 - cam.y + (sh ? (Math.random() - 0.5) * sh : 0);

    ctx.fillStyle = "#1b2b20";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(ox, oy);

    /* ground */
    ctx.fillStyle = "#2b4a33";
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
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
    ctx.fillStyle = "#4a3a2a";
    ctx.beginPath(); ctx.ellipse(0, 6, 26, 9, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#c8863c";
    ctx.beginPath(); ctx.ellipse(0, 2, 9 * flick, 15 * flick, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#f2c66b";
    ctx.beginPath(); ctx.ellipse(0, 4, 5 * flick, 9 * flick, 0, 0, 6.29); ctx.fill();
    ctx.restore();

    /* resource nodes */
    G.nodes.forEach(function (n) {
      ctx.save();
      ctx.translate(n.x, n.y);
      var s = 1 + (n.hit > 0 ? Math.sin(n.hit * 20) * 0.05 : 0);
      ctx.scale(s, s);
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath(); ctx.ellipse(0, 10, 22, 8, 0, 0, 6.29); ctx.fill();
      if (n.kind === "tree") {
        if (n.stock > 0) {
          ctx.fillStyle = "#4a3626";
          ctx.fillRect(-5, -6, 10, 20);
          ctx.fillStyle = n.def.color;
          ctx.beginPath(); ctx.arc(-12, -20, 16, 0, 6.29); ctx.fill();
          ctx.beginPath(); ctx.arc(12, -20, 16, 0, 6.29); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -34, 18, 0, 6.29); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.10)";
          ctx.beginPath(); ctx.arc(-4, -38, 8, 0, 6.29); ctx.fill();
        } else {
          ctx.fillStyle = "#4a3626";
          ctx.fillRect(-5, 2, 10, 12);
        }
      } else if (n.kind === "rock") {
        if (n.stock > 0) {
          ctx.fillStyle = n.def.color;
          ctx.beginPath();
          ctx.moveTo(-20, 10); ctx.lineTo(-12, -12); ctx.lineTo(4, -18);
          ctx.lineTo(18, -6); ctx.lineTo(16, 10); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.14)";
          ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(2, -14); ctx.lineTo(6, -6); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = "#5d5d66";
          ctx.beginPath(); ctx.ellipse(0, 6, 12, 5, 0, 0, 6.29); ctx.fill();
        }
      } else {
        ctx.fillStyle = "#2f5d3a";
        ctx.beginPath(); ctx.arc(-8, 0, 13, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(9, 2, 11, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -8, 12, 0, 6.29); ctx.fill();
        if (n.stock > 0) {
          ctx.fillStyle = n.def.color;
          [[-8, -2], [6, 0], [-1, -9], [10, -6]].forEach(function (b) {
            ctx.beginPath(); ctx.arc(b[0], b[1], 2.6, 0, 6.29); ctx.fill();
          });
        }
      }
      ctx.restore();

      if (G.gather && G.gather.node === n) {
        var pr = Math.min(1, G.gather.t / G.gather.dur);
        ctx.strokeStyle = "#8fd694"; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(n.x, n.y - 46, 13, -Math.PI / 2, -Math.PI / 2 + pr * 6.283);
        ctx.stroke();
      }
      if (G.target && G.target.node === n) {
        ctx.strokeStyle = "rgba(143,214,148,.5)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.x, n.y, 30, 0, 6.29); ctx.stroke();
      }
    });

    /* wolf */
    var w = G.wolf;
    if (w.dead <= 0) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.fillStyle = "rgba(0,0,0,.3)";
      ctx.beginPath(); ctx.ellipse(0, 13, 27, 7, 0, 0, 6.29); ctx.fill();
      ctx.scale(w.facing, 1);
      var hurt = w.hurt > 0;
      var fur = hurt ? "#e8d8d0" : (G.night > 0.4 ? "#848a92" : "#939aa2");
      var dark = hurt ? "#c9b6ad" : (G.night > 0.4 ? "#6a7078" : "#787f88");
      var gait = Math.sin(w.step) * 4;
      /* legs */
      ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.lineCap = "round";
      [[-14, gait], [-6, -gait], [7, -gait], [14, gait]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], 4); ctx.lineTo(l[0] + l[1] * 0.5, 15); ctx.stroke();
      });
      /* bushy tail */
      ctx.strokeStyle = fur; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-22, -3); ctx.quadraticCurveTo(-34, -10, -31, -22); ctx.stroke();
      ctx.fillStyle = fur;
      ctx.beginPath(); ctx.ellipse(-31, -24, 7, 9, 0.4, 0, 6.29); ctx.fill();
      /* lean body */
      ctx.beginPath(); ctx.ellipse(0, 0, 23, 9, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, -2, 12, 10, 0, 0, 6.29); ctx.fill();
      /* head */
      ctx.beginPath(); ctx.ellipse(27, -6, 10, 8, 0, 0, 6.29); ctx.fill();
      /* long snout */
      ctx.beginPath();
      ctx.moveTo(31, -12); ctx.lineTo(43, -3); ctx.lineTo(31, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2a2a2a";
      ctx.beginPath(); ctx.arc(42, -3, 2.4, 0, 6.29); ctx.fill();
      /* pointed ears */
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(21, -26); ctx.lineTo(28, -12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(29, -12); ctx.lineTo(34, -25); ctx.lineTo(37, -11); ctx.closePath(); ctx.fill();
      /* eyes */
      ctx.fillStyle = G.night > 0.25 ? "#ffd36b" : "#23231f";
      ctx.beginPath(); ctx.arc(29, -9, 2.1, 0, 6.29); ctx.fill();
      ctx.restore();
      if (w.hp < w.hpMax) {
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(w.x - 22, w.y - 46, 44, 5);
        ctx.fillStyle = "#e0655f";
        ctx.fillRect(w.x - 22, w.y - 46, 44 * (w.hp / w.hpMax), 5);
      }
    } else {
      /* dead wolf: lying on its side, legs up, eyes closed */
      ctx.save();
      ctx.translate(w.x, w.y + 4);
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath(); ctx.ellipse(0, 8, 30, 7, 0, 0, 6.29); ctx.fill();
      ctx.scale(w.facing, 1);
      ctx.fillStyle = "#7d848c";
      ctx.beginPath(); ctx.ellipse(0, 0, 25, 9, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(24, 2, 10, 7, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.moveTo(29, -2); ctx.lineTo(41, 4); ctx.lineTo(29, 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7d848c"; ctx.lineWidth = 4; ctx.lineCap = "round";
      [[-12, -12], [-4, -14], [6, -13], [13, -11]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], 0); ctx.lineTo(l[0] + 2, l[1]); ctx.stroke();
      });
      ctx.strokeStyle = "#23231f"; ctx.lineWidth = 1.6;
      [[25, -2], [29, 2]].forEach(function (p2) {
        ctx.beginPath(); ctx.moveTo(p2[0] - 2, p2[1] - 2); ctx.lineTo(p2[0] + 2, p2[1] + 2);
        ctx.moveTo(p2[0] + 2, p2[1] - 2); ctx.lineTo(p2[0] - 2, p2[1] + 2); ctx.stroke();
      });
      ctx.restore();
    }

    /* player */
    var p = G.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(0, 12, 15, 6, 0, 0, 6.29); ctx.fill();
    var bob = p.moving ? Math.sin(p.step) * 1.6 : 0;
    ctx.scale(p.dir, 1);
    ctx.strokeStyle = "#2f3b34"; ctx.lineWidth = 4; ctx.lineCap = "round";
    var lg = p.moving ? Math.sin(p.step) * 4 : 0;
    ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-4 + lg, 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4 - lg, 13); ctx.stroke();
    ctx.fillStyle = "#3f7a55";
    ctx.beginPath(); ctx.roundRect(-9, -12 + bob, 18, 20, 6); ctx.fill();
    ctx.fillStyle = "#e8c9a0";
    ctx.beginPath(); ctx.arc(0, -18 + bob, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#4a3a2a";
    ctx.beginPath(); ctx.arc(0, -21 + bob, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e8c9a0";
    ctx.beginPath(); ctx.arc(-9, -6 + bob, 3.4, 0, 6.29); ctx.fill();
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

    /* night */
    if (G.night > 0.02) {
      var a = G.night * 0.52;
      ctx.fillStyle = "rgba(6,12,26," + a.toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
      var px = p.x + ox, py = p.y + oy, fx2 = G.fire.x + ox, fy2 = G.fire.y + oy;
      ctx.globalCompositeOperation = "destination-out";
      var lg1 = ctx.createRadialGradient(px, py, 14, px, py, 300);
      lg1.addColorStop(0, "rgba(0,0,0," + (0.92 * G.night).toFixed(3) + ")");
      lg1.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg1;
      ctx.beginPath(); ctx.arc(px, py, 300, 0, 6.29); ctx.fill();
      var lg2 = ctx.createRadialGradient(fx2, fy2, 10, fx2, fy2, 380);
      lg2.addColorStop(0, "rgba(0,0,0," + (0.95 * G.night).toFixed(3) + ")");
      lg2.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg2;
      ctx.beginPath(); ctx.arc(fx2, fy2, 380, 0, 6.29); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
    /* damage flash */
    if (G.flash > 0) {
      ctx.fillStyle = "rgba(224,101,95," + (G.flash * 0.28).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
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
      wolf: { x: G.wolf.x, y: G.wolf.y, hp: G.wolf.hp, state: G.wolf.state, dead: G.wolf.dead > 0 },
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
