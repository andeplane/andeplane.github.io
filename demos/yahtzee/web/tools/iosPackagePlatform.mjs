// Capacitor writes `.iOS(.v15)` into the Swift package manifest on every sync.
// The app needs iOS 16.4 (DecompressionStream for the hint data, in a worker),
// the same floor as IPHONEOS_DEPLOYMENT_TARGET in the Xcode project. A string
// keeps that exact version and works with the PackageDescription 5.9 manifest.
// Mirrors demos/broadside/tools/iosPackagePlatform.mjs.
import { readFile, writeFile } from "node:fs/promises";

const path = process.argv[2];
const version = process.argv[3] ?? "16.4";
if (!path) throw new Error("Pass the Capacitor Swift package manifest");
const source = await readFile(path, "utf8");
const platform = /platforms:\s*\[\.iOS\([^\n]+\)\]/;
if (!platform.test(source)) throw new Error("Unexpected Capacitor package platform declaration");
await writeFile(path, source.replace(platform, `platforms: [.iOS("${version}")]`));
