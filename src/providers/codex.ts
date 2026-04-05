import { spawn } from "node:child_process";
import { TaskRequest, TaskResponse } from "../types/index.js";

/**
 * Executes a task via the OpenAI Codex CLI (`codex exec`).
 * Requires `codex` to be installed and authenticated (`codex login`).
 */
export function runCodex(task: TaskRequest): Promise<TaskResponse> {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const args = [
      "exec",
      task.prompt,
      "--full-auto",
    ];

    if (task.workingDir) {
      args.push("--cd", task.workingDir);
    }

    const child = spawn("codex", args, {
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
      reject(new Error(`codex timed out after ${timeout}ms`));
    }, timeout);

    child.on("close", (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - start;

      if (code !== 0 && !stdout.trim()) {
        const errorMsg = stderr.trim() || `codex exited with code ${code}`;
        reject(new Error(errorMsg));
        return;
      }

      resolve({
        content: stdout.trim(),
        provider: "codex",
        exitCode: code ?? 1,
        durationMs,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to spawn codex: ${err.message}`));
    });
  });
}
