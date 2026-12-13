/** รายการสติ๊กเกอร์ — ชื่อ = ชื่อโฟลเดอร์ใน microsoft/fluentui-emoji (MIT) */
export interface PackDef {
  id: string;
  name: string;
  icon: string;
  fluent: Array<[slug: string, fluentName: string, tags: string]>;
  labels?: Array<[slug: string, text: string, color: string]>;
}

export const PACKS: PackDef[] = [
  {
    id: 'yearend', name: 'ส่งท้ายปี', icon: 'fireworks',
    fluent: [
      ['fireworks', 'Fireworks', 'พลุ ปีใหม่ new year'], ['gift', 'Wrapped gift', 'ของขวัญ gift'],
      ['cheers', 'Clinking glasses', 'ชน แก้ว cheers'], ['snowman', 'Snowman', 'หิมะ snowman'],
      ['tree', 'Christmas tree', 'คริสต์มาส ต้นไม้'], ['ang-pao', 'Red envelope', 'อั่งเปา ซอง'],
      ['champagne', 'Bottle with popping cork', 'แชมเปญ ฉลอง'], ['sparkles', 'Sparkles', 'ประกาย วิ้ง'],
      ['midnight', 'Mantelpiece clock', 'เที่ยงคืน นาฬิกา เคาต์ดาวน์'], ['calendar', 'Spiral calendar', 'ปฏิทิน calendar'],
      ['party-popper', 'Party popper', 'ปาร์ตี้ ฉลอง'], ['confetti', 'Confetti ball', 'ฉลอง confetti'],
      ['sparkler', 'Sparkler', 'ไฟเย็น'], ['glowing-star', 'Glowing star', 'ดาว star'],
      ['balloon', 'Balloon', 'ลูกโป่ง'], ['ribbon', 'Ribbon', 'โบว์'], ['snowflake', 'Snowflake', 'หิมะ เกล็ด'],
      ['bell', 'Bell', 'ระฆัง กระดิ่ง'], ['trophy', 'Trophy', 'ถ้วย รางวัล ภูมิใจ'], ['dart', 'Bullseye', 'เป้าหมาย goal'],
    ],
    labels: [
      ['happy-new-year', 'Happy New Year 🎉', '#C08A1E'], ['better-next-year', 'ปีหน้าปังกว่าเดิม', '#D6336C'],
      ['thanks-all-year', 'ขอบคุณที่อยู่ด้วยกันทั้งปี', '#7048E8'], ['hello-2027', '2027 มาเลย!', '#0C8599'],
    ],
  },
  {
    id: 'retro', name: 'Retro', icon: 'fire',
    fluent: [
      ['fire', 'Fire', 'ปัง hot fire'], ['bug', 'Bug', 'บั๊ก bug'], ['extinguisher', 'Fire extinguisher', 'ดับไฟ'],
      ['idea', 'Light bulb', 'ไอเดีย idea'], ['thanks', 'Folded hands', 'ขอบคุณ thanks'], ['warning', 'Warning', 'ระวัง'],
      ['rocket', 'Rocket', 'shipped ปล่อย'], ['blocker', 'Brick', 'blocker ติด'], ['late', 'Alarm clock', 'ไม่ทัน deadline'],
      ['hundred', 'Hundred points', '100 เต็ม'], ['done', 'Check mark button', 'เสร็จ done'], ['no', 'Cross mark', 'ไม่ no'],
      ['thinking', 'Thinking face', 'คิด สงสัย'], ['tools', 'Hammer and wrench', 'แก้ fix'], ['up', 'Chart increasing', 'ดีขึ้น up'],
      ['down', 'Chart decreasing', 'แย่ลง down'], ['slow', 'Turtle', 'ช้า slow'], ['fast', 'High voltage', 'เร็ว ไว'],
      ['construction', 'Construction', 'กำลังทำ wip'], ['magnifier', 'Magnifying glass tilted left', 'สืบ ตรวจ'],
    ],
  },
  {
    id: 'reactions', name: 'Reactions', icon: 'heart',
    fluent: [
      ['heart', 'Red heart', 'รัก heart'], ['thumbs-up', 'Thumbs up', 'ดี like'], ['lol', 'Face with tears of joy', 'ขำ ฮา'],
      ['wow', 'Face with open mouth', 'ว้าว wow'], ['clap', 'Clapping hands', 'ปรบมือ'], ['cry', 'Crying face', 'เศร้า ร้องไห้'],
      ['love', 'Smiling face with heart-eyes', 'ชอบ love'], ['party', 'Partying face', 'ปาร์ตี้'], ['star-struck', 'Star-struck', 'ตื่นเต้น'],
      ['scream', 'Face screaming in fear', 'กลัว ตกใจ'], ['mind-blown', 'Exploding head', 'งง ระเบิด'], ['cool', 'Smiling face with sunglasses', 'เท่ cool'],
      ['hug', 'Hugging face', 'กอด'], ['please', 'Pleading face', 'ขอร้อง'], ['hooray', 'Raising hands', 'เย้'],
      ['melting', 'Melting face', 'ละลาย เหนื่อย'], ['salute', 'Saluting face', 'รับทราบ'], ['touched', 'Face holding back tears', 'ซึ้ง'],
      ['grin', 'Grinning squinting face', 'ยิ้ม'], ['sleepy', 'Sleeping face', 'ง่วง นอน'],
    ],
  },
  {
    id: 'animals', name: 'สัตว์น่ารัก', icon: 'cat',
    fluent: [
      ['cat', 'Cat face', 'แมว cat'], ['dog', 'Dog face', 'หมา dog'], ['dino', 'T-rex', 'ไดโนเสาร์'], ['panda', 'Panda', 'แพนด้า'],
      ['penguin', 'Penguin', 'เพนกวิน'], ['rabbit', 'Rabbit face', 'กระต่าย'], ['fox', 'Fox', 'จิ้งจอก'], ['koala', 'Koala', 'โคอาล่า'],
      ['hamster', 'Hamster', 'แฮมสเตอร์'], ['bear', 'Bear', 'หมี'], ['unicorn', 'Unicorn', 'ยูนิคอร์น'], ['frog', 'Frog', 'กบ'],
      ['owl', 'Owl', 'นกฮูก'], ['chick', 'Hatching chick', 'ลูกเจี๊ยบ'], ['sloth', 'Sloth', 'สลอธ ขี้เกียจ'], ['otter', 'Otter', 'นาก'],
      ['octopus', 'Octopus', 'ปลาหมึก'], ['dolphin', 'Dolphin', 'โลมา'], ['hedgehog', 'Hedgehog', 'เม่น'], ['butterfly', 'Butterfly', 'ผีเสื้อ'],
    ],
  },
  {
    id: 'thai', name: 'ไทยๆ', icon: 'bubble-tea',
    fluent: [
      ['bubble-tea', 'Bubble tea', 'ชานม ไข่มุก'], ['elephant', 'Elephant', 'ช้าง'], ['tuk-tuk', 'Auto rickshaw', 'ตุ๊กตุ๊ก'],
      ['mango', 'Mango', 'มะม่วง'], ['sticky-rice', 'Cooked rice', 'ข้าว ข้าวเหนียว'], ['hibiscus', 'Hibiscus', 'ดอกไม้ พวงมาลัย'],
      ['lotus', 'Lotus', 'บัว'], ['noodles', 'Steaming bowl', 'ก๋วยเตี๋ยว'], ['shaved-ice', 'Shaved ice', 'น้ำแข็งใส'],
      ['pineapple', 'Pineapple', 'สับปะรด'], ['coconut', 'Coconut', 'มะพร้าว'], ['palm', 'Palm tree', 'ทะเล ต้นมะพร้าว'],
      ['water-gun', 'Water pistol', 'สงกรานต์ ปืนฉีดน้ำ'], ['sun', 'Sun', 'ร้อน แดด'], ['chili', 'Hot pepper', 'เผ็ด พริก'],
      ['lantern', 'Red paper lantern', 'โคม'], ['wave', 'Water wave', 'น้ำ คลื่น'], ['durian', 'Kiwi fruit', 'ผลไม้'],
      ['coffee', 'Hot beverage', 'กาแฟ'], ['banana', 'Banana', 'กล้วย'],
    ],
  },
  {
    id: 'work', name: 'ทำงาน', icon: 'laptop',
    fluent: [
      ['laptop', 'Laptop', 'คอม โค้ด laptop'], ['desktop', 'Desktop computer', 'คอม จอ'], ['memo', 'Memo', 'จด โน้ต memo'],
      ['clipboard', 'Clipboard', 'เช็กลิสต์ checklist'], ['pushpin', 'Pushpin', 'ปักหมุด สำคัญ pin'], ['paperclip', 'Paperclip', 'แนบ คลิป'],
      ['bar-chart', 'Bar chart', 'กราฟ ตัวเลข metric'], ['briefcase', 'Briefcase', 'งาน ทำงาน'], ['money-bag', 'Money bag', 'เงิน งบ budget'],
      ['hourglass', 'Hourglass not done', 'รอ wait'], ['stopwatch', 'Stopwatch', 'เวลา จับเวลา'], ['megaphone', 'Megaphone', 'ประกาศ announce'],
      ['speech', 'Speech balloon', 'คุย พูด'], ['handshake', 'Handshake', 'ร่วมมือ ตกลง deal'], ['muscle', 'Flexed biceps', 'สู้ แข็งแรง'],
      ['brain', 'Brain', 'คิด สมอง'], ['eyes', 'Eyes', 'ดู มอง review'], ['key', 'Key', 'กุญแจ สำคัญ key'],
      ['lock', 'Locked', 'ล็อก ปลอดภัย security'], ['package', 'Package', 'ส่งของ release'], ['gear', 'Gear', 'ตั้งค่า ระบบ config'],
      ['link', 'Link', 'ลิงก์ เชื่อม'], ['robot', 'Robot', 'บอท ai automation'], ['books', 'Books', 'เรียนรู้ อ่าน docs'],
    ],
  },
  {
    id: 'food', name: 'ของกิน', icon: 'pizza',
    fluent: [
      ['pizza', 'Pizza', 'พิซซ่า'], ['burger', 'Hamburger', 'เบอร์เกอร์'], ['fries', 'French fries', 'เฟรนช์ฟรายส์'],
      ['sushi', 'Sushi', 'ซูชิ'], ['donut', 'Doughnut', 'โดนัท'], ['cake', 'Birthday cake', 'เค้ก วันเกิด'],
      ['shortcake', 'Shortcake', 'เค้ก ขนม'], ['ice-cream', 'Soft ice cream', 'ไอติม'], ['cookie', 'Cookie', 'คุกกี้'],
      ['popcorn', 'Popcorn', 'ป๊อปคอร์น ดูหนัง'], ['taco', 'Taco', 'ทาโก้'], ['hot-dog', 'Hot dog', 'ฮอตดอก'],
      ['watermelon', 'Watermelon', 'แตงโม'], ['strawberry', 'Strawberry', 'สตรอว์เบอร์รี'], ['avocado', 'Avocado', 'อะโวคาโด'],
      ['candy', 'Candy', 'ลูกอม ขนม'], ['lollipop', 'Lollipop', 'อมยิ้ม'], ['chocolate', 'Chocolate bar', 'ช็อกโกแลต'],
      ['beer', 'Beer mug', 'เบียร์ ฉลอง'], ['cocktail', 'Tropical drink', 'น้ำผลไม้ ค็อกเทล'],
    ],
  },
  {
    id: 'nature', name: 'ฟ้า & ธรรมชาติ', icon: 'rainbow',
    fluent: [
      ['rainbow', 'Rainbow', 'สายรุ้ง'], ['cloud', 'Cloud', 'เมฆ'], ['rain', 'Cloud with rain', 'ฝน'],
      ['storm', 'Cloud with lightning and rain', 'พายุ ฟ้าผ่า'], ['sun-cloud', 'Sun behind cloud', 'มีเมฆ'], ['tornado', 'Tornado', 'พายุหมุน วุ่นวาย'],
      ['umbrella', 'Umbrella with rain drops', 'ร่ม'], ['cherry-blossom', 'Cherry blossom', 'ซากุระ ดอกไม้'], ['sunflower', 'Sunflower', 'ทานตะวัน'],
      ['clover', 'Four leaf clover', 'โชคดี lucky'], ['cactus', 'Cactus', 'กระบองเพชร'], ['seedling', 'Seedling', 'ต้นกล้า เติบโต grow'],
      ['maple', 'Maple leaf', 'ใบไม้'], ['moon', 'Crescent moon', 'พระจันทร์ กลางคืน'], ['star', 'Star', 'ดาว'],
      ['comet', 'Comet', 'ดาวหาง'], ['globe', 'Globe showing asia-australia', 'โลก global'], ['volcano', 'Volcano', 'ภูเขาไฟ ระเบิด'],
      ['mushroom', 'Mushroom', 'เห็ด'], ['ocean', 'Water wave', 'ทะเล คลื่น'],
    ],
  },
  {
    id: 'fun', name: 'ของเล่น & สนุก', icon: 'game-die',
    fluent: [
      ['ghost', 'Ghost', 'ผี'], ['alien', 'Alien', 'เอเลี่ยน'], ['clown', 'Clown face', 'ตัวตลก'], ['poop', 'Pile of poo', 'อึ'],
      ['crown', 'Crown', 'มงกุฎ ราชา king'], ['gem', 'Gem stone', 'เพชร ล้ำค่า'], ['magic', 'Magic wand', 'เวทมนตร์ magic'],
      ['crystal-ball', 'Crystal ball', 'ทำนาย ลูกแก้ว'], ['game-die', 'Game die', 'ลูกเต๋า สุ่ม'], ['game', 'Video game', 'เกม game'],
      ['puzzle', 'Puzzle piece', 'จิ๊กซอว์ ชิ้นส่วน'], ['teddy', 'Teddy bear', 'ตุ๊กตาหมี'], ['frisbee', 'Flying disc', 'จานร่อน'],
      ['kite', 'Kite', 'ว่าว'], ['soccer', 'Soccer ball', 'ฟุตบอล'], ['basketball', 'Basketball', 'บาส'],
      ['medal', '1st place medal', 'เหรียญ ที่หนึ่ง winner'], ['boxing', 'Boxing glove', 'ชก สู้'], ['yo-yo', 'Yo-yo', 'โยโย่ ขึ้นลง'],
      ['slot', 'Slot machine', 'ดวง เสี่ยงโชค'],
    ],
  },
  {
    id: 'hands', name: 'มือ & ท่าทาง', icon: 'ok',
    fluent: [
      ['ok', 'Ok hand', 'โอเค ok'], ['victory', 'Victory hand', 'ชูสองนิ้ว peace'], ['wave', 'Waving hand', 'สวัสดี บาย hi'],
      ['love-you', 'Love-you gesture', 'รัก love'], ['call-me', 'Call me hand', 'โทร call'], ['crossed', 'Crossed fingers', 'ขอให้ผ่าน ลุ้น'],
      ['thumbs-down', 'Thumbs down', 'ไม่ชอบ dislike'], ['fist', 'Raised fist', 'สู้ๆ'], ['pinched', 'Pinched fingers', 'อิตาลี เป๊ะ'],
      ['writing', 'Writing hand', 'เขียน จด'], ['point-up', 'Index pointing up', 'ข้างบน ชี้'], ['point-right', 'Backhand index pointing right', 'ชี้ ขวา'],
      ['point-left', 'Backhand index pointing left', 'ชี้ ซ้าย'], ['heart-hands', 'Heart hands', 'มือหัวใจ รัก'], ['palms-up', 'Palms up together', 'ขอ ยื่น'],
      ['open-hands', 'Open hands', 'ต้อนรับ'], ['raised-hand', 'Raised hand', 'ยกมือ ถาม'], ['fist-bump', 'Oncoming fist', 'ชนกำปั้น'],
      ['vulcan', 'Vulcan salute', 'สป็อก'], ['nail-polish', 'Nail polish', 'ชิลๆ สวย'],
    ],
  },
  {
    id: 'symbols', name: 'หัวใจ & สัญลักษณ์', icon: 'sparkling-heart',
    fluent: [
      ['sparkling-heart', 'Sparkling heart', 'หัวใจ วิ้ง'], ['growing-heart', 'Growing heart', 'หัวใจ'], ['two-hearts', 'Two hearts', 'หัวใจ คู่'],
      ['heart-fire', 'Heart on fire', 'หัวใจ ไฟ หลงใหล'], ['broken-heart', 'Broken heart', 'อกหัก เศร้า'], ['orange-heart', 'Orange heart', 'หัวใจ ส้ม'],
      ['yellow-heart', 'Yellow heart', 'หัวใจ เหลือง'], ['green-heart', 'Green heart', 'หัวใจ เขียว'], ['blue-heart', 'Blue heart', 'หัวใจ ฟ้า'],
      ['purple-heart', 'Purple heart', 'หัวใจ ม่วง'], ['exclamation', 'Red exclamation mark', 'ตกใจ สำคัญ !'], ['question-mark', 'Red question mark', 'สงสัย คำถาม ?'],
      ['collision', 'Collision', 'ปัง ชน boom'], ['dizzy', 'Dizzy', 'มึน หมุน'], ['zzz', 'Zzz', 'ง่วง หลับ'],
      ['notes', 'Musical notes', 'เพลง ดนตรี music'], ['new', 'New button', 'ใหม่ new'], ['free', 'Free button', 'ฟรี free'],
      ['sos', 'Sos button', 'ช่วยด้วย sos'], ['cool-button', 'Cool button', 'เจ๋ง cool'], ['hundred-up', 'Chart increasing with yen', 'เติบโต growth'],
      ['recycle', 'Recycling symbol', 'วนซ้ำ refactor'], ['infinity', 'Infinity', 'ไม่สิ้นสุด'], ['stop-sign', 'Stop sign', 'หยุด stop'],
    ],
  },
  {
    id: 'labels', name: 'ป้ายคำ', icon: 'label/well-done',
    fluent: [],
    labels: [
      ['well-done', 'ทำดีมาก!', '#2F9E44'], ['discuss', 'ไว้คุยกัน', '#1C7ED6'], ['plus-one', '+1', '#7048E8'],
      ['wip', 'WIP', '#E67700'], ['done', 'Done ✅', '#099268'], ['agree', 'เห็นด้วย', '#0C8599'],
      ['help', 'ช่วยด้วย 🆘', '#E03131'], ['awesome', 'สุดยอด', '#D6336C'], ['question', 'สงสัย ❓', '#AE3EC9'],
      ['next-sprint', 'Sprint หน้า', '#4263EB'], ['action', 'Action item', '#C2255C'], ['kudos', 'Kudos 🙌', '#E8590C'],
      ['thank-you', 'ขอบคุณนะ 🙏', '#D6336C'], ['love-it', 'ชอบมาก 💖', '#E64980'], ['blocker', 'Blocker 🧱', '#E03131'],
      ['risk', 'ความเสี่ยง ⚠️', '#E67700'], ['idea', 'ไอเดียดี 💡', '#F08C00'], ['learned', 'ได้เรียนรู้ 📚', '#1971C2'],
      ['keep', 'ทำต่อไป 👍', '#2F9E44'], ['stop', 'เลิกทำ ✋', '#C92A2A'], ['try', 'ลองดู 🧪', '#7048E8'],
      ['me-too', 'ฉันด้วย 🙋', '#0C8599'], ['owner', 'ใครรับ? 👀', '#5F3DC4'], ['ship-it', 'Ship it! 🚀', '#1C7ED6'],
      ['tech-debt', 'Tech debt 💸', '#862E9C'], ['quick-win', 'Quick win ⚡', '#E8590C'], ['proud', 'ภูมิใจ 🏆', '#C08A1E'],
      ['team-power', 'ทีมเวิร์ก 🤝', '#099268'],
    ],
  },
];
