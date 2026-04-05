#!/usr/bin/env node

import * as readline from "node:readline";
import { loadConfig } from "../config/index.js";
import { Router } from "../router/index.js";
import { ChatMessage } from "../types/index.js";

const SYSTEM_PROMPT = `You are Mars, a helpful AI coding assistant powered by multiple AI backends. You help with software engineering tasks including writing code, debugging, explaining concepts, and more.`;

async function main() {
  const config = loadConfig();

  if (config.providers.length === 0) {
    console.error(
      "No API keys configured. Set ANTHROPIC_API_KEY and/or OPENAI_API_KEY in your environment."
    );
    process.exit(1);
  }

  const router = new Router(config.providers, config.routingStrategy);

  console.log("Mars Omni Agents v0.1.0");
  console.log(
    `Providers: ${config.providers.map((p) => p.name).join(", ")} | Strategy: ${config.routingStrategy}`
  );
  console.log('Type "/status" for quota info, "/quit" to exit.\n');

  const history: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }];

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const prompt = () => {
    rl.question("you> ", async (input) => {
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
        console.log("\n--- Quota Status ---");
        for (const s of status) {
          const avail = s.isAvailable ? "available" : "limited";
          console.log(
            `  ${s.provider}: ${s.requestsUsed} reqs, ${s.tokensUsed} tokens [${avail}]`
          );
        }
        console.log("");
        prompt();
        return;
      }

      history.push({ role: "user", content: trimmed });

      try {
        const response = await router.complete({ messages: history });
        console.log(`\n[${response.provider}/${response.model}]`);
        console.log(response.content);
        console.log("");

        history.push({ role: "assistant", content: response.content });
      } catch (err: unknown) {
        const error = err as Error;
        console.error(`\nError: ${error.message}\n`);
      }

      prompt();
    });
  };

  prompt();
}

main();
