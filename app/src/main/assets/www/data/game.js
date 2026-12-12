/* محتوى اللعبة — ملف JSON: كل النصوص والأرقام هنا، مش في الكود.
   Replace the values; keep the keys. Nothing in game.js needs to change. */
window.JY_CONTENT = {
  "_placeholder": true,
  "_note": "محتوى مؤقت — يُستبدل بملف المحتوى النهائي بنفس الشكل. الملف JSON عادي: عدّل القيم بس وما تغيّرش الأسماء.",
  "balance": {
    "daySeconds": 60,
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
    "nightStart": 0.62,
    "nightWolfSpeed": 1.35,
    "saveEverySec": 4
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
    "beaconWin": "بنيت علامة النجاة وطلعت منها. خلصت اللعبة.",
    "needTool": "اصنع الأساسي الأول",
    "goalTitle": "خلصت اللعبة"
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
    }
  ],
  "enemy": {
    "id": "wolf",
    "name": "ذئب",
    "hp": 26,
    "damage": 7,
    "speed": 74,
    "aggroRange": 130,
    "attackRange": 30,
    "attackCooldown": 1.6
  },
  "places": [
    {
      "id": "forest",
      "name": "الغابة",
      "trees": 14,
      "rocks": 9,
      "bushes": 8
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
  ]
};
