import { useEffect, useState } from "react";
import { isOnline, subscribeConnectivity } from "@/src/services/network";

/**
 * Status konektivitas reaktif untuk UI (banner offline, tombol dinonaktifkan).
 * Membungkus `services/network` — screen tidak menyentuh NetInfo langsung.
 */
export function useOnline(): { online: boolean; recheck: () => Promise<boolean> } {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let alive = true;
    void isOnline().then((v) => alive && setOnline(v));
    const unsub = subscribeConnectivity((v) => alive && setOnline(v));
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const recheck = async () => {
    const v = await isOnline();
    setOnline(v);
    return v;
  };

  return { online, recheck };
}
