/**
 * Metro does not tree-shake `lucide-react-native`'s barrel file, so every icon
 * lands in the web bundle (~2MB). Rewrite named imports to per-icon modules.
 */
const fs = require("fs")
const path = require("path")

let iconMap = null

function loadIconMap() {
  if (iconMap) return iconMap
  iconMap = new Map()
  const barrel = [
    path.join(__dirname, "node_modules/lucide-react-native/dist/esm/lucide-react-native.mjs"),
    path.join(__dirname, "../node_modules/lucide-react-native/dist/esm/lucide-react-native.mjs"),
  ].find((candidate) => fs.existsSync(candidate))
  if (!barrel) return iconMap
  const src = fs.readFileSync(barrel, "utf8")
  for (const line of src.split("\n")) {
    const from = line.match(/from ['"]\.\/icons\/([a-z0-9-]+)\.mjs['"]/)
    if (!from) continue
    for (const name of line.matchAll(/default as ([A-Za-z0-9_]+)/g)) {
      iconMap.set(name[1], from[1])
    }
  }
  return iconMap
}

function toKebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase()
}

module.exports = function lucideDirect({ types: t }) {
  const TYPE_NAMES = new Set(["LucideIcon", "LucideProps", "LucideIconNode", "LucideIconData"])
  return {
    name: "lucide-direct",
    visitor: {
      ImportDeclaration(pathNode) {
        const source = pathNode.node.source.value
        if (source !== "lucide-react-native") return
        const map = loadIconMap()
        const valueSpecifiers = []
        const typeSpecifiers = []
        for (const spec of pathNode.node.specifiers) {
          if (!t.isImportSpecifier(spec)) return
          const imported = spec.imported.name
          if (spec.importKind === "type" || pathNode.node.importKind === "type" || TYPE_NAMES.has(imported)) {
            typeSpecifiers.push(spec)
            continue
          }
          valueSpecifiers.push(spec)
        }
        if (valueSpecifiers.length === 0) return
        const next = valueSpecifiers.map((spec) => {
          const imported = spec.imported.name
          const file = map.get(imported) || toKebab(imported)
          return t.importDeclaration(
            [t.importDefaultSpecifier(spec.local)],
            t.stringLiteral(`lucide-react-native/icons/${file}`),
          )
        })
        if (typeSpecifiers.length > 0) {
          const typeSpecs = typeSpecifiers.map((spec) => t.importSpecifier(spec.local, spec.imported))
          const typeImport = t.importDeclaration(typeSpecs, t.stringLiteral("lucide-react-native"))
          typeImport.importKind = "type"
          next.push(typeImport)
        }
        pathNode.replaceWithMultiple(next)
      },
    },
  }
}
