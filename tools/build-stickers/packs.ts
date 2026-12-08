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
    id: 'labels', name: 'ป้ายคำ', icon: 'label/well-done',
    fluent: [],
    labels: [
      ['well-done', 'ทำดีมาก!', '#2F9E44'], ['discuss', 'ไว้คุยกัน', '#1C7ED6'], ['plus-one', '+1', '#7048E8'],
      ['wip', 'WIP', '#E67700'], ['done', 'Done ✅', '#099268'], ['agree', 'เห็นด้วย', '#0C8599'],
      ['help', 'ช่วยด้วย 🆘', '#E03131'], ['awesome', 'สุดยอด', '#D6336C'], ['question', 'สงสัย ❓', '#AE3EC9'],
      ['next-sprint', 'Sprint หน้า', '#4263EB'], ['action', 'Action item', '#C2255C'], ['kudos', 'Kudos 🙌', '#E8590C'],
    ],
  },
];
