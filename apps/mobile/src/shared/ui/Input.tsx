import { forwardRef, useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";

/**
 * Input rnr-style dengan label, ikon depan, dan aksi kanan opsional
 * (mis. tombol lihat/sembunyikan password). Tinggi 52px = target sentuh aman.
 */
interface InputProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Feather.glyphMap;
  error?: string | null;
  containerClassName?: string;
  /** Aktifkan tombol mata; komponen mengurus state `secureTextEntry` sendiri. */
  password?: boolean;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  { label, icon, error, password, containerClassName, className, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);

  return (
    <View className={cn("gap-1.5", containerClassName)}>
      {label ? <Text className="font-semibold text-sm text-foreground">{label}</Text> : null}
      <View
        className={cn(
          "h-13 flex-row items-center rounded-md border bg-card px-4",
          focused ? "border-primary" : "border-input",
          error && "border-danger",
        )}
        style={{ height: 52 }}
      >
        {icon ? <Feather name={icon} size={18} className="mr-3 text-decor" /> : null}
        <TextInput
          ref={ref}
          className={cn("flex-1 text-base text-foreground", className)}
          placeholderClassName="text-decor"
          secureTextEntry={password ? !reveal : props.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          {...props}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={reveal ? "Sembunyikan password" : "Tampilkan password"}
            hitSlop={10}
            onPress={() => setReveal((v) => !v)}
            className="ml-2 h-10 w-11 items-center justify-center rounded-sm bg-muted"
          >
            <Feather name={reveal ? "eye-off" : "eye"} size={19} className="text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="text-xs text-danger-strong">{error}</Text> : null}
    </View>
  );
});
