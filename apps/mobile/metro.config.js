// Metro config untuk monorepo pnpm + NativeWind.
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Pantau seluruh workspace agar perubahan paket @anekasnack/* ter-reload.
config.watchFolders = [...(config.watchFolders ?? []), workspaceRoot];

// Resolve dependency dari node_modules app maupun root (node-linker=hoisted).
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Izinkan import file migrasi .sql Drizzle (dipasangkan babel-plugin-inline-import).
config.resolver.sourceExts.push("sql");

module.exports = withNativeWind(config, { input: "./global.css" });
