import { spawn } from "node:child_process";
import { TaskRequest, TaskResponse } from "../types/index.js";

/**
 * Executes a task via Amazon Q Developer CLI (`q chat -n`).
 * Requires `q` to be installed and authenticated (AWS Builder ID or IAM).
 * Free tier available with AWS Builder ID.
 */
export function runAmazonQ(task: TaskRequest): Promise<TaskResponse> {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const args = [
      "chat",
      "-n",
      "--trust-tools",
      "-p", task.prompt,
    ];

    const child = spawn("q", args, {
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
      reject(new Error(`amazonq timed out after ${timeout}ms`));
    }, timeout);

    child.on("close", (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - start;

      if (code !== 0 && !stdout.trim()) {
        const errorMsg = stderr.trim() || `q exited with code ${code}`;
        reject(new Error(errorMsg));
        return;
      }

      resolve({
        content: stdout.trim(),
        provider: "amazonq",
        exitCode: code ?? 1,
        durationMs,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to spawn q: ${err.message}`));
    });
  });
}
