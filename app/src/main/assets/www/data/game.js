/* محتوى اللعبة — ملف JSON: كل النصوص والأرقام هنا، مش في الكود.
   Replace the values; keep the keys. Nothing in game.js needs to change. */
window.JY_CONTENT = {
  "_placeholder": true,
  "_note": "محتوى مؤقت — يُستبدل بملف المحتوى النهائي بنفس الشكل. الملف JSON عادي: عدّل القيم بس وما تغيّرش الأسماء.",
  "balance": {
    "daySeconds": 70,
    "daysToWin": 3,
    "playerHp": 100,
    "hungerMax": 100,
    "hungerDrainPerSec": 0.55,
    "starveDamagePerSec": 1.2,
    "moveSpeed": 96,
    "reach": 40,
    "attackRange": 58,
    "attackDamage": 8,
    "attackCooldown": 0.75,
    "nightStart": 0.58,
    "nightWolfSpeed": 1.12,
    "saveEverySec": 4,
    "fireSafe": 140,
    "spawnSafe": 420,
    "preySpacing": 300
  },
  "strings": {
    "appName": "نجاة",
    "tagline": "اصمد تلات أيام",
    "start": "ابدأ",
    "day": "اليوم",
    "health": "الصحة",
    "hunger": "الجوع",
    "wood": "خشب",
    "stone": "حجر",
    "berries": "توت",
    "craft": "اصنع",
    "attack": "اهجم",
    "eat": "كل",
    "craftTitle": "الشنطة والصناعة",
    "close": "إغلاق",
    "made": "صنعت",
    "noStock": "خلص",
    "tooFar": "قرب الأول",
    "notEnough": "مش كفاية",
    "winTitle": "عشت تلات أيام",
    "winBody": "نجيت لحد الفجر التالت. تقدر تبدأ من جديد.",
    "loseTitle": "مات",
    "loseBody": "الذئب (أو الجوع) خلص عليك. جرّب تاني.",
    "restart": "من جديد",
    "wolfNear": "الذئب قرّب",
    "hint": "دوس على الشجرة أو الحجر عشان تجمع. اصنع فأس أسرع ورمح تقاتل بيه.",
    "hintNight": "الليل جه — الذئب بيلف هنا. خليك حوالين النار.",
    "campfire": "نار",
    "place": "الغابة",
    "gathered": "جمعت",
    "ate": "أكلت",
    "hit": "ضربة",
    "hurt": "عضّة",
    "continueGame": "كمّل من حيث ما وقفت",
    "newRun": "من جديد",
    "objective": "الهدف",
    "upgraded": "طوّرت",
    "built": "بنيت",
    "saveOn": "التقدم بيتحفظ لوحده",
    "goalBeacon": "ابنِ علامة النجاة",
    "beaconWin": "بنيت علامة النجاة وطلعت منها.",
    "needTool": "اصنع الأساسي الأول",
    "goalTitle": "خلصت اللعبة",
    "meat": "لحم",
    "zoneForest": "الغابة",
    "zonePlains": "السهل",
    "zoneHills": "التلال",
    "killed": "قتلت",
    "caught": "قبضت",
    "nightDeep": "الليل طويل ومليان خطر",
    "banditNear": "قطّاع طريق شافك"
  },
  "items": [
    {
      "id": "axe",
      "name": "فأس",
      "desc": "بيخليك تجمع الخشب أسرع وتاخد منه أكتر.",
      "cost": {
        "wood": 3,
        "stone": 2
      },
      "effect": {
        "woodBonus": 2,
        "gatherSpeed": 1.6
      }
    },
    {
      "id": "spear",
      "name": "رمح",
      "desc": "بيه تقدر تضرب الذئب. من غيره اجرى.",
      "cost": {
        "wood": 2,
        "stone": 3
      },
      "effect": {
        "damage": 8
      }
    },
    {
      "id": "axe2",
      "name": "فأس حديدي",
      "desc": "بيقطع ضعف الخشب في نص الوقت.",
      "kind": "upgrade",
      "of": "axe",
      "level": 2,
      "cost": {
        "wood": 8,
        "stone": 6
      },
      "effect": {
        "woodBonus": 4,
        "gatherSpeed": 2.4
      }
    },
    {
      "id": "spear2",
      "name": "رمح مسنون",
      "desc": "ضربته أقوى بكتير، بيخلص الذئب في ضربتين.",
      "kind": "upgrade",
      "of": "spear",
      "level": 2,
      "cost": {
        "wood": 6,
        "stone": 7
      },
      "effect": {
        "damage": 16
      }
    }
  ],
  "resources": [
    {
      "id": "tree",
      "name": "شجرة",
      "gives": "wood",
      "amount": 2,
      "stock": 4,
      "color": "#3f7a4a"
    },
    {
      "id": "rock",
      "name": "حجر",
      "gives": "stone",
      "amount": 1,
      "stock": 3,
      "color": "#8d8d96"
    },
    {
      "id": "bush",
      "name": "شجيرة توت",
      "gives": "berries",
      "amount": 2,
      "stock": 3,
      "color": "#a4506b"
    }
  ],
  "foods": [
    {
      "id": "berries",
      "name": "توت",
      "hunger": 18
    },
    {
      "id": "meat",
      "name": "لحم",
      "hunger": 42
    }
  ],
  "builds": [
    {
      "id": "beacon",
      "name": "علامة النجاة",
      "desc": "خشب وحجر كفاية، وبيه تخلص اللعبة وتكسب.",
      "cost": {
        "wood": 14,
        "stone": 10
      }
    }
  ],
  "objectives": [
    {
      "id": "axe",
      "text": "اصنع فأس"
    },
    {
      "id": "spear",
      "text": "اصنع رمح"
    },
    {
      "id": "axe2",
      "text": "طوّر الفأس"
    },
    {
      "id": "beacon",
      "text": "ابنِ علامة النجاة"
    }
  ],
  "enemies": [
    {
      "id": "wolf",
      "name": "ذئب",
      "kind": "beast",
      "hp": 26,
      "damage": 6,
      "speed": 74,
      "aggroRange": 120,
      "attackRange": 30,
      "attackCooldown": 1.6,
      "loot": {}
    },
    {
      "id": "bandit",
      "name": "قطّاع طريق",
      "kind": "human",
      "hp": 34,
      "damage": 7,
      "speed": 56,
      "aggroRange": 165,
      "attackRange": 34,
      "attackCooldown": 1.5,
      "loot": {
        "wood": 2,
        "stone": 2
      }
    },
    {
      "id": "rabbit",
      "name": "أرنب",
      "kind": "prey",
      "hp": 6,
      "damage": 0,
      "speed": 112,
      "aggroRange": 150,
      "attackRange": 0,
      "attackCooldown": 0,
      "loot": {
        "meat": 1
      }
    }
  ],
  "zones": [
    {
      "id": "forest",
      "name": "الغابة",
      "x": 0,
      "y": 0,
      "w": 1300,
      "h": 900,
      "trees": 13,
      "rocks": 5,
      "bushes": 7,
      "rabbits": 2,
      "bandits": 0,
      "wolves": 1
    },
    {
      "id": "plains",
      "name": "السهل",
      "x": 1300,
      "y": 0,
      "w": 1300,
      "h": 900,
      "trees": 4,
      "rocks": 3,
      "bushes": 11,
      "rabbits": 3,
      "bandits": 1,
      "wolves": 1
    },
    {
      "id": "hills",
      "name": "التلال",
      "x": 0,
      "y": 900,
      "w": 2600,
      "h": 800,
      "trees": 6,
      "rocks": 15,
      "bushes": 4,
      "rabbits": 1,
      "bandits": 2,
      "wolves": 1
    }
  ]
};
