# Mars Omni Agents

Unified orchestration layer to connect multiple AI coding agents — Claude Code, OpenAI Codex, and others — under a single workflow.

## Why

Each agent provider gives you a separate quota. Instead of being bottlenecked by one, route tasks across all of them in parallel. More agents = more throughput = faster shipping.

## Features

- **Multi-provider routing**: Automatically routes requests to Claude, Codex (OpenAI), or Gemini
- **Quota tracking**: Monitors usage per provider with sliding-window rate limiting
- **Smart failover**: When one provider hits its limit, seamlessly falls back to another
- **Routing strategies**: `least-used`, `round-robin`, or `failover` modes
- **Cooldown management**: Auto-recovers from rate limits with configurable cooldowns

## Quick Start

```bash
# Install dependencies
npm install

# Configure API keys
cp .env.example .env
# Edit .env with your keys

# Run the CLI
npm run dev

# Or build and run
npm run build
npm start
```

## Configuration

Set environment variables (or use a `.env` file):

| Variable | Description | Required |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API key | At least one |
| `OPENAI_API_KEY` | OpenAI/Codex API key | At least one |
| `GOOGLE_API_KEY` | Gemini API key | Optional |
| `ROUTING_STRATEGY` | `least-used` / `round-robin` / `failover` | No (default: `least-used`) |
| `CLAUDE_MODEL` | Claude model to use | No |
| `CODEX_MODEL` | OpenAI model to use | No |

## Architecture

```
src/
├── cli/          # Interactive CLI interface
├── config/       # Environment-based configuration
├── providers/    # Provider adapters (Claude, Codex, Gemini)
│   ├── claude.ts
│   └── codex.ts
├── quota/        # Quota tracking with sliding windows
├── router/       # Smart request routing
├── types/        # Shared TypeScript types
└── index.ts      # Library exports
```

## Programmatic Usage

```typescript
import { Router, loadConfig } from "mars-omni-agents";

const config = loadConfig();
const router = new Router(config.providers, config.routingStrategy);

const response = await router.complete({
  messages: [{ role: "user", content: "Write a function to sort an array" }],
});

console.log(response.content);     // The AI response
console.log(response.provider);    // Which provider handled it
console.log(response.tokensUsed);  // Token usage
```

## Goal

- Connect and orchestrate multiple AI agent backends (Claude, Codex, Gemini, etc.)
- Distribute work across agents to maximize combined quota utilization
- Single interface, multiple brains
