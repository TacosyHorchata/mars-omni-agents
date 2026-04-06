#!/usr/bin/env node

import * as readline from "node:readline";
import { loadConfig } from "../config/index.js";
import { Router } from "../router/index.js";

async function main() {
  const config = loadConfig();

  if (config.providers.length === 0) {
    console.error("No providers enabled. Install at least one CLI: claude, codex, gemini, or q.");
    process.exit(1);
  }

  const router = new Router(config.providers, config.routingStrategy);

  console.log("Mars Omni Agents v0.1.0");
  console.log(
    `Providers: ${config.providers.map((p) => p.name).join(", ")} | Strategy: ${config.routingStrategy}`
  );
  console.log('Commands: /status, /parallel, /prefer <provider>, /quit\n');

  let preferredProvider: "claude" | "codex" | "gemini" | "amazonq" | undefined;

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const prompt = () => {
    rl.question("mars> ", async (input) => {
      const trimmed = input.trim();

      if (!trimmed) {
        prompt();
        return;
      }

      if (trimmed === "/quit" || trimmed === "/exit") {
        console.log("Goodbye!");
        rl.close();
        process.exit(0);
      }

      if (trimmed === "/status") {
        const status = router.getStatus();
        console.log("\n--- Provider Status ---");
        for (const s of status) {
          const avail = s.isAvailable ? "available" : "cooldown";
          const cooldown = s.cooldownUntil
            ? ` (until ${new Date(s.cooldownUntil).toLocaleTimeString()})`
            : "";
          console.log(
            `  ${s.provider}: ${s.activeRequests} active, ${s.requestsInWindow} in window [${avail}${cooldown}]`
          );
          if (s.lastError) {
            console.log(`    last error: ${s.lastError}`);
          }
        }
        console.log("");
        prompt();
        return;
      }

      if (trimmed.startsWith("/prefer ")) {
        const prov = trimmed.slice(8).trim();
        const valid = ["claude", "codex", "gemini", "amazonq"];
        if (valid.includes(prov)) {
          preferredProvider = prov as typeof preferredProvider;
          console.log(`Preferred provider set to: ${prov}\n`);
        } else {
          console.log(`Usage: /prefer ${valid.join("|")}\n`);
        }
        prompt();
        return;
      }

      if (trimmed === "/prefer") {
        preferredProvider = undefined;
        console.log("Preferred provider cleared (auto-routing)\n");
        prompt();
        return;
      }

      // /parallel sends same prompt to both CLIs and shows both results
      if (trimmed.startsWith("/parallel ")) {
        const taskPrompt = trimmed.slice(10).trim();
        console.log("\nRunning on all providers in parallel...\n");
        try {
          const tasks = config.providers.map((p) => ({
            prompt: taskPrompt,
            preferredProvider: p.name,
          }));
          const responses = await router.runParallel(tasks);
          for (const r of responses) {
            console.log(`--- ${r.provider} (${r.durationMs}ms) ---`);
            console.log(r.content);
            console.log("");
          }
        } catch (err: unknown) {
          console.error(`Error: ${(err as Error).message}\n`);
        }
        prompt();
        return;
      }

      // Normal single request - route to best provider
      try {
        const start = Date.now();
        console.log("");
        const response = await router.run({
          prompt: trimmed,
          preferredProvider,
        });
        console.log(`[${response.provider} | ${response.durationMs}ms]`);
        console.log(response.content);
        console.log("");
      } catch (err: unknown) {
        console.error(`Error: ${(err as Error).message}\n`);
      }

      prompt();
    });
  };

  prompt();
}

main();
