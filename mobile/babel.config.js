module.exports = function (api) {
  api.cache.using(() => require("fs").statSync(require("path").join(__dirname, "babel-plugin-lucide-direct.js")).mtimeMs)
  return {
    presets: [["babel-preset-expo", { jsxImportSource: "nativewind" }], "nativewind/babel"],
    plugins: [require("./babel-plugin-lucide-direct")],
  }
}
