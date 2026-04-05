# Mars Omni Agents

Unified orchestration layer that routes coding tasks across **Claude Code CLI** and **OpenAI Codex CLI** to maximize your combined subscription quotas.

## Why

Both Claude Code and Codex CLI come with subscription-based quotas (Anthropic Pro/Max and ChatGPT Plus/Pro respectively). Each has its own separate limit. Mars lets you use **both quotas together** — when one hits its limit, tasks automatically route to the other.

## How It Works

Mars spawns `claude -p` and `codex exec` as subprocesses. No API keys needed — it uses your existing CLI authentication for both tools.

```
┌──────────┐     ┌─────────────────┐     ┌──────────────┐
│  mars>   │────▶│  Router         │────▶│ claude -p ... │
│  prompt  │     │  (round-robin / │     └──────────────┘
└──────────┘     │   least-used /  │     ┌──────────────┐
                 │   failover)     │────▶│ codex exec .. │
                 └─────────────────┘     └──────────────┘
                        │
                 ┌──────┴──────┐
                 │ QuotaTracker │
                 │ (rate-limit  │
                 │  detection + │
                 │  cooldowns)  │
                 └─────────────┘
```

## Prerequisites

Both CLIs must be installed and authenticated:

```bash
# Claude Code - https://docs.anthropic.com/en/docs/claude-code
npm install -g @anthropic-ai/claude-code
# Already authenticated if you use it

# OpenAI Codex - https://github.com/openai/codex
npm install -g @openai/codex
codex login
```

## Quick Start

```bash
# Install
npm install

# Run (dev mode)
npm run dev

# Or build and run
npm run build
npm start
```

## Usage

```
mars> Write a Python function to merge two sorted lists

[claude | 4523ms]
Here's a function that merges two sorted lists...

mars> /status

--- Provider Status ---
  claude: 0 active, 1 in window [available]
  codex: 0 active, 0 in window [available]

mars> /parallel Explain what a closure is in JavaScript

--- claude (3201ms) ---
A closure is...

--- codex (2856ms) ---
In JavaScript, a closure...

mars> /prefer codex
Preferred provider set to: codex
```

### Commands

| Command | Description |
|---|---|
| `/status` | Show quota and availability for each provider |
| `/parallel <prompt>` | Run same prompt on all providers simultaneously |
| `/prefer <claude\|codex>` | Prefer a specific provider (still fails over) |
| `/prefer` | Clear preference (auto-route) |
| `/quit` | Exit |

## Configuration

Environment variables:

| Variable | Default | Description |
|---|---|---|
| `MARS_STRATEGY` | `round-robin` | Routing: `round-robin`, `least-used`, `failover` |
| `MARS_CLAUDE_CONCURRENCY` | `1` | Max concurrent Claude requests |
| `MARS_CODEX_CONCURRENCY` | `1` | Max concurrent Codex requests |
| `MARS_DISABLE_CLAUDE` | - | Set to `1` to disable Claude |
| `MARS_DISABLE_CODEX` | - | Set to `1` to disable Codex |

## Architecture

```
src/
├── cli/            # Interactive CLI (readline-based)
├── config/         # Env-based configuration
├── providers/
│   ├── claude.ts   # Spawns `claude -p` subprocess
│   └── codex.ts    # Spawns `codex exec` subprocess
├── quota/
│   └── tracker.ts  # Rate-limit detection + exponential backoff cooldowns
├── router/
│   └── index.ts    # Routes tasks to best available provider
├── types/          # Shared TypeScript types
└── index.ts        # Library exports
```

## Programmatic Usage

```typescript
import { Router, loadConfig } from "mars-omni-agents";

const config = loadConfig();
const router = new Router(config.providers, config.routingStrategy);

// Single task - auto-routed
const result = await router.run({ prompt: "Fix the bug in auth.py" });
console.log(`${result.provider}: ${result.content}`);

// Parallel across all providers
const results = await router.runParallel([
  { prompt: "Review this code for security issues" },
  { prompt: "Write tests for the auth module" },
]);
```
