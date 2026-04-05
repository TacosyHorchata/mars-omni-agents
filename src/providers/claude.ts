import { spawn } from "node:child_process";
import { TaskRequest, TaskResponse } from "../types/index.js";

/**
 * Executes a task via the Claude Code CLI (`claude -p`).
 * Requires `claude` to be installed and authenticated.
 */
export function runClaude(task: TaskRequest): Promise<TaskResponse> {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const args = [
      "-p", task.prompt,
      "--output-format", "text",
    ];

    if (task.allowedTools?.length) {
      args.push("--allowedTools", task.allowedTools.join(","));
    }

    const child = spawn("claude", args, {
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

    const timeout = task.timeout || 300_000; // 5 min default
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`claude timed out after ${timeout}ms`));
    }, timeout);

    child.on("close", (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - start;

      if (code !== 0 && !stdout.trim()) {
        const errorMsg = stderr.trim() || `claude exited with code ${code}`;
        reject(new Error(errorMsg));
        return;
      }

      resolve({
        content: stdout.trim(),
        provider: "claude",
        exitCode: code ?? 1,
        durationMs,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to spawn claude: ${err.message}`));
    });
  });
}
