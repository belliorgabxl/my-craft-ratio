import { usePathname } from './lib/router.ts';
import { Home } from './pages/Home.tsx';
import { RoomPage } from './pages/RoomPage.tsx';

export function App() {
  const path = usePathname();
  const m = path.match(/^\/r\/([A-Za-z0-9_-]+)\/?$/);
  if (m) return <RoomPage key={m[1]} roomId={m[1]!} />;
  return <Home />;
}
