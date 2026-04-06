# Mars Omni Agents

Unified orchestration layer that routes coding tasks across **4 AI coding CLIs** to maximize your combined subscription quotas.

## Why

Each AI coding CLI comes with its own subscription quota. Instead of being bottlenecked by one provider's limit, Mars routes tasks across all of them — when one hits its limit, tasks automatically failover to the next.

## Supported Providers

| CLI | Command | Auth | Quota | Cost |
|---|---|---|---|---|
| **Claude Code** | `claude -p "..."` | Anthropic account | Pro/Max plan | $20-$200/mo |
| **Gemini CLI** | `gemini -p "..."` | Google account (OAuth) | **1,000 req/day free** | $0 |
| **Amazon Q** | `q chat -n -p "..."` | AWS Builder ID | Free tier included | $0 |
| **Codex CLI** | `codex exec "..."` | ChatGPT account | Plus/Pro plan | $20-$200/mo |

## How It Works

Mars spawns each CLI as a subprocess in headless mode. No API keys needed — it uses your existing CLI authentication.

```
┌──────────┐     ┌─────────────────┐     ┌──────────────────────┐
│  mars>   │────▶│     Router      │────▶│ claude -p "..."      │
│  prompt  │     │  (round-robin / │     ├──────────────────────┤
└──────────┘     │   least-used /  │────▶│ gemini -p "..."      │
                 │   failover)     │     ├──────────────────────┤
                 └────────┬────────┘     │ q chat -n -p "..."   │
                          │              ├──────────────────────┤
                   ┌──────┴──────┐       │ codex exec "..."     │
                   │ QuotaTracker │      └──────────────────────┘
                   │ (rate-limit  │
                   │  detection + │
                   │  auto-       │
                   │  failover)   │
                   └─────────────┘
```

## Prerequisites

Install and authenticate the CLIs you want to use:

```bash
# Claude Code (requires Anthropic Pro/Max subscription)
npm install -g @anthropic-ai/claude-code

# Gemini CLI (free with any Google account)
npm install -g @google/gemini-cli

# Amazon Q Developer (free with AWS Builder ID)
# See: https://aws.amazon.com/q/developer/

# Codex CLI (requires ChatGPT Plus/Pro subscription)
npm install -g @openai/codex
codex login
```

You don't need all 4 — Mars works with whichever CLIs you have installed.

## Quick Start

```bash
npm install
npm run dev
```

## Usage

```
mars> Write a Python function to merge two sorted lists

[claude | 4523ms]
Here's a function that merges two sorted lists...

mars> /status

--- Provider Status ---
  claude:  0 active, 1 in window [available]
  gemini:  0 active, 0 in window [available]
  amazonq: 0 active, 0 in window [available]
  codex:   0 active, 0 in window [available]

mars> /parallel Explain closures in JavaScript

--- claude (3201ms) ---
A closure is...

--- gemini (2102ms) ---
In JavaScript, closures...

--- amazonq (2856ms) ---
A closure captures...

--- codex (3100ms) ---
Closures are functions that...

mars> /prefer gemini
Preferred provider set to: gemini
```

### Commands

| Command | Description |
|---|---|
| `/status` | Show quota and availability for each provider |
| `/parallel <prompt>` | Run same prompt on all providers simultaneously |
| `/prefer <provider>` | Prefer a specific provider (still fails over) |
| `/prefer` | Clear preference (auto-route) |
| `/quit` | Exit |

## Configuration

Environment variables:

| Variable | Default | Description |
|---|---|---|
| `MARS_STRATEGY` | `round-robin` | Routing: `round-robin`, `least-used`, `failover` |
| `MARS_CLAUDE_CONCURRENCY` | `1` | Max concurrent Claude requests |
| `MARS_CODEX_CONCURRENCY` | `1` | Max concurrent Codex requests |
| `MARS_GEMINI_CONCURRENCY` | `1` | Max concurrent Gemini requests |
| `MARS_AMAZONQ_CONCURRENCY` | `1` | Max concurrent Amazon Q requests |
| `MARS_DISABLE_CLAUDE` | - | Set to `1` to disable |
| `MARS_DISABLE_CODEX` | - | Set to `1` to disable |
| `MARS_DISABLE_GEMINI` | - | Set to `1` to disable |
| `MARS_DISABLE_AMAZONQ` | - | Set to `1` to disable |

## Architecture

```
src/
├── cli/              # Interactive CLI (readline)
├── config/           # Env-based configuration
├── providers/
│   ├── claude.ts     # Spawns `claude -p` subprocess
│   ├── codex.ts      # Spawns `codex exec` subprocess
│   ├── gemini.ts     # Spawns `gemini -p` subprocess
│   └── amazonq.ts    # Spawns `q chat -n` subprocess
├── quota/
│   └── tracker.ts    # Rate-limit detection + exponential backoff
├── router/
│   └── index.ts      # Routes tasks to best available provider
├── types/
└── index.ts          # Library exports
```

## Programmatic Usage

```typescript
import { Router, loadConfig } from "mars-omni-agents";

const config = loadConfig();
const router = new Router(config.providers, config.routingStrategy);

// Single task - auto-routed to best available provider
const result = await router.run({ prompt: "Fix the bug in auth.py" });
console.log(`${result.provider}: ${result.content}`);

// Parallel across all providers
const results = await router.runParallel([
  { prompt: "Review this code for security issues" },
  { prompt: "Write tests for the auth module" },
  { prompt: "Refactor the database layer" },
  { prompt: "Update the API documentation" },
]);
```
