import { spawn } from "node:child_process";
import { TaskRequest, TaskResponse } from "../types/index.js";

/**
 * Executes a task via the Google Gemini CLI (`gemini -p`).
 * Requires `gemini` to be installed and authenticated (Google account OAuth).
 * Free tier: 1,000 req/day with personal Google account.
 */
export function runGemini(task: TaskRequest): Promise<TaskResponse> {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const args = [
      "-p", task.prompt,
      "--output-format", "text",
      "--approval-mode=yolo",
      "-s",
    ];

    const child = spawn("gemini", args, {
      cwd: task.workingDir || process.cwd(),
      env: { ...process.env },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    const timeout = task.timeout || 300_000;
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`gemini timed out after ${timeout}ms`));
    }, timeout);

    child.on("close", (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - start;

      if (code !== 0 && !stdout.trim()) {
        const errorMsg = stderr.trim() || `gemini exited with code ${code}`;
        reject(new Error(errorMsg));
        return;
      }

      resolve({
        content: stdout.trim(),
        provider: "gemini",
        exitCode: code ?? 1,
        durationMs,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to spawn gemini: ${err.message}`));
    });
  });
}
