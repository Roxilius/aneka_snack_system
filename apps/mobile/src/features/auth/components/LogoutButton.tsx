import { Button } from "@/src/shared/ui/Button";
import { logout } from "../session";

/**
 * Tombol keluar milik feature auth. Dipasang oleh lapisan app (shell/tab layout),
 * BUKAN diimpor feature lain — aturan "features tidak impor features".
 */
export function LogoutButton() {
  return (
    <Button
      label="Keluar"
      variant="ghost"
      size="sm"
      icon="log-out"
      className="px-3"
      onPress={() => void logout()}
    />
  );
}
