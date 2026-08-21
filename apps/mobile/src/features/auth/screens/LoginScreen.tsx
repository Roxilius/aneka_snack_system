import { useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
import { Banner } from "@/src/shared/ui/Banner";
import { Text } from "@/src/shared/ui/Text";
import { ThemeToggle } from "@/src/shared/ui/ThemeToggle";
import { useOnline } from "@/src/shared/hooks/use-online";
import { secureStorage, STORAGE_KEYS } from "@/src/services/storage";
import { login } from "../session";

/** Foto brand Login (placeholder remote). Ganti dengan aset lokal `assets/` untuk produksi. */
const HERO_IMAGE =
  "https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=900&h=420&fit=crop&crop=entropy&q=70";

/**
 * Layar Login Sales — arah visual 1a "Sanjai Balado".
 *
 * Keputusan yang sudah disetujui:
 * - **Perilaku offline A**: login WAJIB online sekali (POST /auth/login butuh jaringan).
 *   Tanpa sinyal → banner peringatan + tombol Masuk nonaktif + "Coba lagi sekarang".
 *   Sesudah berhasil, sesi bertahan 30 hari (refresh rotation) sehingga app tetap dipakai
 *   penuh di rute tanpa sinyal.
 * - **Email terakhir diingat** (`STORAGE_KEYS.lastEmail`): Sales hanya mengisi password.
 * - Form ditambatkan ke bawah (area jempol), kontrol 52–56px, satu tangan.
 */
export function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { online, recheck } = useOnline();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remembered, setRemembered] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void secureStorage.get(STORAGE_KEYS.lastEmail).then((v) => {
      if (!v) return;
      setRemembered(v);
      setEmail(v);
    });
  }, []);

  const onSubmit = async () => {
    setError(null);
    setDone(null);
    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }
    if (!(await recheck())) {
      setError("Tidak ada koneksi. Login pertama butuh internet satu kali.");
      return;
    }
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      await secureStorage.set(STORAGE_KEYS.lastEmail, email.trim());
      setDone("Berhasil masuk — menyiapkan data trip…");
      router.replace("/(app)");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Email atau password salah.");
    } finally {
      setLoading(false);
    }
  };

  const gantiEmail = () => {
    setRemembered(null);
    setEmail("");
    setError(null);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {!online ? (
        <View className="px-3.5 pt-2">
          <Banner
            tone="warning"
            title="Tidak ada koneksi"
            message="Login pertama butuh internet satu kali. Cari sinyal, atau minta hotspot di gudang sebelum berangkat."
          />
        </View>
      ) : null}

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingBottom: insets.bottom + 26 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexGrow: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}>
        <Animated.View entering={FadeIn.duration(260)} className="flex-row items-center justify-between pt-6">
          <View className="flex-row items-center gap-2.5">
            <View className="h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Text size="lg" className="font-bold text-primary-foreground">
                AS
              </Text>
            </View>
            <View>
              <Text size="base" className="font-semibold text-foreground">
                Aneka Snack
              </Text>
              <Text size="xs" className="font-medium text-hint">
                Sales · van canvasing
              </Text>
            </View>
          </View>
          <ThemeToggle />
        </Animated.View>

        <Animated.View
          entering={FadeIn.delay(80).duration(360)}
          className="mt-4 overflow-hidden rounded-2xl border border-border bg-muted"
        >
          <Image
            source={{ uri: HERO_IMAGE }}
            style={{ width: "100%", aspectRatio: 16 / 7 }}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(60).duration(320)} className="flex-1 justify-center py-5">
          {remembered ? (
            <>
              <View className="h-[76px] w-[76px] items-center justify-center rounded-2xl border border-border bg-primary-soft">
                <Text size="3xl" className="font-bold text-primary">
                  {remembered.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <Text size="3xl" className="mt-5 font-bold text-foreground">
                Selamat datang kembali.
              </Text>
              <Text size="base" className="mt-2 text-muted-foreground">
                Masukkan password untuk melanjutkan trip Anda.
              </Text>
              <View className="mt-4 flex-row items-center gap-3 rounded-lg border border-border bg-muted px-3.5 py-3">
                <Feather name="mail" size={17} className="text-hint" />
                <Text size="base" className="flex-1 font-medium text-foreground" numberOfLines={1}>
                  {remembered}
                </Text>
                {/* `hitSlop` melebarkan area sentuh ke ≥44×44 tanpa menambah tinggi baris —
                    label "Ganti" sendiri lebih pendek dari ambang sentuh yang aman. */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ganti email"
                  hitSlop={{ top: 14, bottom: 14, left: 16, right: 16 }}
                  onPress={gantiEmail}
                >
                  <Text size="sm" className="font-semibold text-primary">
                    Ganti
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text size="3xl" className="font-bold text-foreground">
                Siap jalan?
              </Text>
              <Text size="base" className="mt-2 text-muted-foreground">
                Masuk sekali sebelum berangkat. Setelah itu aplikasi tetap jalan walau sinyal hilang di rute.
              </Text>
            </>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(320)} className="gap-3.5">
          {error ? <Banner tone="danger" message={error} /> : null}
          {done ? <Banner tone="success" message={done} /> : null}

          {!remembered ? (
            <Input
              label="Email"
              icon="mail"
              value={email}
              onChangeText={setEmail}
              placeholder="sales@anekasnack.com"
              autoCapitalize="none"
              autoComplete="username"
              keyboardType="email-address"
              returnKeyType="next"
            />
          ) : null}

          <Input
            label="Password"
            icon="lock"
            password
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
          />

          <Button
            label="Masuk"
            icon="arrow-right"
            loading={loading}
            disabled={!online}
            onPress={onSubmit}
          />

          {!online ? (
            <Button label="Coba lagi sekarang" variant="outline" size="md" iconLeft="refresh-cw" onPress={recheck} />
          ) : (
            <View className="flex-row items-center justify-center gap-2">
              <Feather name="wifi" size={15} className="text-success" />
              <Text size="xs" className="font-medium text-muted-foreground">
                Terhubung ke server
              </Text>
              <Text size="xs" className="font-mono text-hint">
                · v1.0.0
              </Text>
            </View>
          )}
        </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
