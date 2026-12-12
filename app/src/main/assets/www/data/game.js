/* ==========================================================================
   محتوى اللعبة — كل النصوص والأرقام هنا، مش في الكود.
   Placeholder content written by the app builder so v1 could ship before the
   writer's file landed. Replace the values below with the real content; keep
   the same keys and nothing in game.js needs to change.
   ========================================================================== */
window.JY_CONTENT = {
  _placeholder: true,
  _note: "محتوى مؤقت — يُستبدل بملف المحتوى النهائي بنفس الشكل.",

  balance: {
    daySeconds: 75,          // طول اليوم بالثواني
    daysToWin: 3,            // تعيش كام يوم وتفوز
    playerHp: 100,
    hungerMax: 100,
    hungerDrainPerSec: 0.55, // الجوع بينزل لوحده
    starveDamagePerSec: 1.2, // لو الجوع خلص
    moveSpeed: 96,           // بكسل/ثانية
    reach: 40,               // مسافة الجمع
    attackRange: 58,         // مدى الرمح
    attackDamage: 8,
    attackCooldown: 0.75,
    nightStart: 0.62,        // نسبة اليوم اللي يبدأ فيها الليل
    nightWolfSpeed: 1.35
  },

  strings: {
    appName: "نجاة",
    tagline: "اصمد تلات أيام",
    start: "ابدأ",
    day: "اليوم",
    health: "الصحة",
    hunger: "الجوع",
    wood: "خشب",
    stone: "حجر",
    berries: "توت",
    craft: "اصنع",
    attack: "اهجم",
    eat: "كل",
    craftTitle: "الشنطة والصناعة",
    close: "إغلاق",
    made: "صنعت",
    noStock: "خلص",
    tooFar: "قرب الأول",
    notEnough: "مش كفاية",
    winTitle: "عشت تلات أيام",
    winBody: "نجيت لحد الفجر التالت. تقدر تبدأ من جديد.",
    loseTitle: "مات",
    loseBody: "الذئب (أو الجوع) خلص عليك. جرّب تاني.",
    restart: "من جديد",
    wolfNear: "الذئب قرّب",
    hint: "دوس على الشجرة أو الحجر عشان تجمع. اصنع فأس أسرع ورمح تقاتل بيه.",
    hintNight: "الليل جه — الذئب بيلف هنا. خليك حوالين النار.",
    campfire: "نار",
    place: "الغابة",
    gathered: "جمعت",
    ate: "أكلت",
    hit: "ضربة",
    hurt: "عضّة"
  },

  items: [
    {
      id: "axe",
      name: "فأس",
      desc: "بيخليك تجمع الخشب أسرع وتاخد منه أكتر.",
      cost: { wood: 3, stone: 2 },
      effect: { woodBonus: 2, gatherSpeed: 1.6 }
    },
    {
      id: "spear",
      name: "رمح",
      desc: "بيه تقدر تضرب الذئب. من غيره اجرى.",
      cost: { wood: 2, stone: 3 },
      effect: { damage: 8 }
    }
  ],

  resources: [
    {
      id: "tree",
      name: "شجرة",
      gives: "wood",
      amount: 2,
      stock: 4,
      color: "#3f7a4a"
    },
    {
      id: "rock",
      name: "حجر",
      gives: "stone",
      amount: 1,
      stock: 3,
      color: "#8d8d96"
    },
    {
      id: "bush",
      name: "شجيرة توت",
      gives: "berries",
      amount: 2,
      stock: 3,
      color: "#a4506b"
    }
  ],

  foods: [
    { id: "berries", name: "توت", hunger: 18 }
  ],

  enemy: {
    id: "wolf",
    name: "ذئب",
    hp: 30,
    damage: 9,
    speed: 74,
    aggroRange: 130,
    attackRange: 30,
    attackCooldown: 1.3
  },

  places: [
    { id: "forest", name: "الغابة", trees: 14, rocks: 9, bushes: 8 }
  ]
};
