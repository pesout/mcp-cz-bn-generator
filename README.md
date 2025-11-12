# MCP pro generování českých rodných čísel

Minimalní MCP server v Node.js, který **generuje české rodné číslo** (*Birth number / BN*) podle data narození a pohlaví. Pokud tyto údaje chybí, zvolí se náhodně.

---

## Požadavky

- Node.js 18+
- NPM

---

## Instalace

```bash
cd mcp-cz-bn-generator
npm i
```

### Claude Code (CLI)

```bash
claude mcp add --transport stdio cz-bn -- \
  "/your/node/installation/path" \
  "/absolute/path/to/mcp-cz-bn-generator/server.mjs"

claude mcp list
```

### OpenAI Codex (CLI)

```bash
codex mcp add mcp-cz-bn-generator -- node "/absolute/path/to/mcp-cz-bn-generator/server.mjs"

codex mcp list
```

### Cursor

Upravte `.cursor/mcp.json`.

```json
{
  "mcpServers": {
    "mcp-cz-bn-generator": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-cz-bn-generator/server.mjs"]
    }
  }
}
```

## Příklady promptů

- *"Generate Czech birth number for someone born on 17.6.1998"*
- *"Generate random Czech birth number"*
- *"Generate a birth number for someone born before 1950"*