module.exports = function (api) {
  api.cache(true);
  return {
    presets: [["babel-preset-expo", { jsxImportSource: "nativewind" }], "nativewind/babel"],
    plugins: [
      // Bundel file migrasi .sql Drizzle sebagai modul (drizzle-orm/expo-sqlite).
      ["babel-plugin-inline-import", { extensions: [".sql"] }],
      // react-native-worklets/plugin WAJIB plugin terakhir (Reanimated 4).
      "react-native-worklets/plugin",
    ],
  };
};
