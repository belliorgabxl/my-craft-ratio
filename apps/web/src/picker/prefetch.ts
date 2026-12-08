/** โหลด chunk ของ picker ล่วงหน้า (ตอน host ชี้ที่ปุ่ม / ตอนเข้า phase revealed) */
let done = false;
export function prefetchPicker(): void {
  if (done) return;
  done = true;
  void import('./PickerOverlay.tsx');
  if (hasWebGL()) void import('./three/stage.ts');
}

let webgl: boolean | null = null;
export function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}
