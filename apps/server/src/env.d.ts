import type { Room } from './room.ts';

declare global {
  namespace Cloudflare {
    interface Env {
      Room: DurableObjectNamespace<Room>;
    }
  }
}
export {};
