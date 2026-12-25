export interface Ad {
  /** เปลี่ยนทุกครั้งที่ลงโฆษณาใหม่  คนที่เคยติ๊ก "ไม่แสดงอีก" จะได้เห็นชิ้นใหม่ */
  id: string;
  /** ไฟล์ใน apps/web/public/ads/ หรือ URL เต็ม  สัดส่วนไหนก็ได้ (แนะนำ 3:2 กว้าง 1200px ขึ้นไป) */
  image: string;
  /** คำบรรยายรูป สำหรับ screen reader */
  alt: string;
  title: string;
  text?: string;
  /** ลิงก์ร้าน  ไม่ใส่ = ไม่มีปุ่ม และกดที่รูปไม่ได้ */
  link?: { url: string; label: string };
}

/** โฆษณาที่เด้งหลังเข้าห้อง  ตั้งเป็น null = ปิดโฆษณา */
export const AD: Ad | null = {
  id: 'mock-shop',
  image: '/ads/mock-shop.svg',
  alt: 'ภาพวาดหน้าร้านตัวอย่าง',
  title: 'ร้านตัวอย่าง',
  text: 'ข้อความแนะนำร้านสั้นๆ หนึ่งถึงสองบรรทัด',
  link: { url: 'https://example.com', label: 'ดูร้านนี้' },
};

const KEY = 'retro:adHidden';

export const isAdHidden = (id: string) => localStorage.getItem(KEY) === id;
export const hideAd = (id: string) => localStorage.setItem(KEY, id);
