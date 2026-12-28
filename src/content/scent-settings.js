// Plain text only. Keep all admin overrides inside React text nodes.
const labels = {
  out: ["Out of stock online", "អស់ស្តុកតាមអនឡាញ"],
  check: ["View product", "មើលផលិតផល"],
  order: ["Choose quantity", "ជ្រើសរើសចំនួន"],
  saved: ["Saved scents on this device", "ក្លិនដែលបានរក្សាទុកនៅលើឧបករណ៍នេះ"],
  homecare: ["NOIR Home Care", "ផលិតផលថែទាំគេហដ្ឋាន NOIR"],
  tagline: ["Four fruit scents for your kitchen.", "ក្លិនផ្លែឈើបួនជម្រើសសម្រាប់ផ្ទះបាយរបស់អ្នក។"],
  shopAll: ["Shop the collection", "ជ្រើសទិញផលិតផល"],
  product: ["Dishwashing Liquid", "ទឹកលាងចាន"],
  apple: ["Green Apple", "ប៉ោមបៃតង"],
  lemon: ["Lemon", "ក្រូចឆ្មារលឿង"],
  lychee: ["Lychee", "គូលែន"],
  passion: ["Passion", "ផាសិន"],
  appleDesc: ["The crisp, tart scent of a freshly cut green apple.", "ក្លិនស្រស់បែបជូរអែមដូចប៉ោមបៃតងទើបតែកាត់ថ្មីៗ។"],
  lemonDesc: ["A bright citrus scent with the sharpness of fresh lemon zest.", "ក្លិនក្រូចស្រស់ឈ្ងុយដូចសំបកក្រូចឆ្មារលឿង។"],
  lycheeDesc: ["A soft, sweet lychee scent with a delicate floral note.", "ក្លិនគូលែនផ្អែមស្រាល លាយជាមួយក្លិនផ្កាស្រទន់។"],
  passionDesc: ["The tangy sweetness of ripe passion fruit.", "ក្លិនផាសិនទុំ ផ្អែមលាយជូរតិចៗ។"],
  details: ["View product", "មើលផលិតផល"],
  appleHint: ["Crisp & tart", "ស្រស់ស្រាយ ជូរអែម"],
  lemonHint: ["Bright citrus", "ក្លិនក្រូចស្រស់"],
  lycheeHint: ["Soft & floral", "ស្រទន់បែបផ្កា"],
  passionHint: ["Sweet & tropical", "ផ្អែមបែបត្រូពិច"],
  finder: ["Scent finder", "ជ្រើសរើសក្លិន"],
  prev: ["Previous slide", "រូបភាពមុន"],
  next: ["Next slide", "រូបភាពបន្ទាប់"],
  all: ["All scents", "ក្លិនទាំងអស់"],
  story: ["Our Story", "រឿងរ៉ាវរបស់យើង"],
  storyTitle: ["Home care starts at the sink.", "ការថែទាំគេហដ្ឋានចាប់ផ្ដើមពីអាងលាងចាន។"],
  intro: ["NOIR MTD Co., Ltd. is a home care company based in Phnom Penh, Cambodia.", "NOIR MTD Co., Ltd. ជាក្រុមហ៊ុនផ្គត់ផ្គង់ផលិតផលថែទាំគេហដ្ឋាន ដែលមានមូលដ្ឋាននៅរាជធានីភ្នំពេញ ប្រទេសកម្ពុជា។"],
  storyBody: ["Our first collection brings four fruit scents to a familiar routine. Choose the fresh bite of green apple, bright lemon zest, soft lychee or tropical passion fruit.", "ផលិតផលដំបូងរបស់យើងមានក្លិនផ្លែឈើបួនជម្រើសសម្រាប់ការលាងចានប្រចាំថ្ងៃ គឺប៉ោមបៃតង ក្រូចឆ្មារលឿង គូលែន និងផាសិន។"],
  profile: ["Company profile", "ព័ត៌មានអំពីក្រុមហ៊ុន"],
  pdf: ["PDF · English", "PDF · អង់គ្លេស"],
  trade: ["Wholesale", "លក់ដុំ"],
  tradeTitle: ["Stock NOIR in your store", "ដាក់លក់ផលិតផល NOIR នៅហាងរបស់អ្នក"],
  tradeBody: ["Retailers and distributors can apply for a wholesale account to see trade pricing.", "អ្នកលក់រាយ និងអ្នកចែកចាយអាចស្នើសុំបើកគណនីទិញដុំ ដើម្បីមើលតម្លៃលក់ដុំ។"],
  apply: ["Apply for wholesale", "ស្នើសុំគណនីទិញដុំ"],
  close: ["Close", "បិទ"],
  add: ["Save scent", "រក្សាទុកក្លិន"],
  remove: ["Remove from saved", "ដកចេញពីបញ្ជីដែលបានរក្សាទុក"],
  savedMsg: ["Saved", "បានរក្សាទុក"],
  removedMsg: ["Removed", "បានដកចេញ"],
  view: ["Quick view", "មើលព័ត៌មានលម្អិត"],
  vol: ["500 mL", "៥០០ មីលីលីត្រ"],
  bottle: ["Bottle", "ដប"],
  styled: ["Scent", "ក្លិន"],
  photos: ["Product photos", "រូបថតផលិតផល"],
  campaign: ["Splash", "ទឹកខ្ទាត"],
  format: ["Pump bottle for washing dishes by hand.", "ដបមានក្បាលចុច សម្រាប់លាងចានដោយដៃ។"],
  choose: ["Choose a scent", "ជ្រើសរើសក្លិន"],
  noSaved: ["Tap the heart on a scent to save it here.", "ចុចលើរូបបេះដូង ដើម្បីរក្សាទុកក្លិនដែលអ្នកពេញចិត្តនៅទីនេះ។"],
  browse: ["Browse all scents", "មើលក្លិនទាំងអស់"],
  quizQ: ["What do you like in a scent?", "តើអ្នកចូលចិត្តក្លិនបែបណា?"],
  fresh: ["Fresh and crisp", "ស្រស់ស្រាយ"],
  sweet: ["Soft and sweet", "ផ្អែមស្រទន់"],
  secondQ: ["Which sounds more like you?", "តើមួយណាដែលអ្នកពេញចិត្តជាង?"],
  tart: ["Cool, with a little tartness", "ត្រជាក់ស្រស់ស្រាយ ជូរអែមតិចៗ"],
  citrus: ["Bright and citrusy", "ក្លិនបែបក្រូចស្រស់"],
  floral: ["Delicate and floral", "ស្រាលបែបផ្កា"],
  tropical: ["Juicy and tropical", "ក្លិនផ្លែឈើត្រូពិច"],
  recommendation: ["Your scent match", "ក្លិនដែលស័ក្ដិសមនឹងអ្នក"],
  again: ["Try again", "សាកម្ដងទៀត"],
  back: ["Back", "ត្រឡប់ក្រោយ"],
  store: ["Online store", "ហាងអនឡាញ"],
};

const SCENT_TEXT = Object.fromEntries(
  Object.entries(labels).map(([name, [en, km]]) => [
    `home.scents.${name}`,
    {
      section: "Scent collection",
      type: en.length > 80 ? "textarea" : "text",
      label: name.replace(/([A-Z])/g, " $1").replace(/^./, ch => ch.toUpperCase()),
      translatable: true, en, km,
    },
  ])
);

const assets = "/noir-home/assets/";
const SCENT_NAMES = { apple: "Green Apple", lemon: "Lemon", lychee: "Lychee", passion: "Passion" };

// Pictures. An empty per-scent photo or splash keeps the built-in illustration.
const SCENT_IMAGES = {
  "home.scents.hero_image": { section: "Scent collection", label: "Welcome picture", type: "image", en: assets + "splash.webp", help: "Wide picture on the first slide. About 1944 × 809 px works best." },
  "home.scents.story_image": { section: "Scent collection", label: "Our story picture", type: "image", en: assets + "green-apple-kitchen.jpg", help: "Square picture beside Our story." },
  "home.scents.trade_image": { section: "Scent collection", label: "Wholesale banner picture", type: "image", en: assets + "fruit.jpg", help: "Wide background picture behind the wholesale banner." },
  ...Object.fromEntries(Object.entries(SCENT_NAMES).flatMap(([key, name]) => [
    [`home.scents.${key}_photo`, { section: "Scent collection", label: `${name}: scent picture`, type: "image", en: "", help: "Square picture on the product tile and the Scent tab. Leave empty to use the built-in illustration." }],
    [`home.scents.${key}_splash`, { section: "Scent collection", label: `${name}: splash picture`, type: "image", en: "", help: "4:3 picture on the welcome slide, the tile hover and the Splash tab. Leave empty to use the built-in illustration." }],
    [`home.scents.${key}_bottle`, { section: "Scent collection", label: `${name}: bottle picture`, type: "image", en: assets + key + ".jpg", help: "Square bottle photo on the Bottle tab." }],
  ])),
};

export const SCENT_SETTINGS = {
  ...SCENT_TEXT,
  "home.scents.collection_title": {
    section: "Scent collection", label: "Collection heading", type: "text", translatable: true,
    en: "The Collection", km: "ផលិតផលរបស់យើង",
    help: "In English the last word is shown in italics.",
  },
  ...SCENT_IMAGES,
};
