# Popcorn Agent

A GitHub-connected AI coding workspace with a local agent engine, an OpenAI-compatible model API, repository inspection tools, and review-only code proposals.

## Current capabilities

- Connects to one GitHub repository using a session-only token.
- Inspects the repository file tree and reads text files.
- Runs a model tool-call loop so the model can inspect relevant files before answering.
- Lets the model prepare complete file-change proposals for human review.
- Shows task results and proposed file contents in the workspace.
- Creates an atomic commit on a new review branch only after explicit in-app approval; never changes or merges the default branch.
- Does not execute repository code.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

The command starts both the Vite interface and the local agent engine. Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Configure connections

1. Open **Connections & models**.
2. Enter a GitHub repository in `owner/name` format.
3. Use a fine-grained GitHub token restricted to that repository. **Contents: Read-only** is enough to inspect; **Contents: Read and write** is required only if you later approve creating a review branch.
4. Enter an HTTPS OpenAI-compatible API base URL, model ID, and provider API key.
5. Start a task from the workspace.

The model API base URL should be the provider's API root, usually ending in `/v1`; the engine calls `/chat/completions`.

Credentials stay in browser memory for the current tab and are sent to the local engine only when a task runs. The engine does not write them to disk or log them. Never paste credentials into task prompts or commit them to the repository.

## Important limitations

This is an early local build, not a deployed cloud agent. The model provider must support OpenAI-style chat completions and function/tool calling. Provider quotas, API pricing, GitHub rate limits, and network availability still apply.

The agent can inspect files and prepare proposals. After you expand and review the proposed contents, you can explicitly approve creating a new branch with one atomic commit. The default branch is never changed or merged. The agent still cannot run tests or keep working after the local process stops. Review generated code carefully before using it.

## Architecture

- `src/main.js` — browser UI and task workflow.
- `src/style.css` — responsive dark interface.
- `server.js` — local HTTP engine, GitHub read tools, model tool loop, proposal collection, and approval-gated review-branch commits.
- `vite.config.js` — development proxy from the browser to the local engine.
- `.github/workflows/build.yml` — automated production build check.

## Security notes

Repository contents are untrusted input and are explicitly treated as data rather than instructions. The local server binds to loopback only and rejects cross-origin requests. Use a read-only GitHub token if you only want inspection. Grant Contents: Read and write only if you want the approval-gated branch feature. Do not run untrusted repository code on a machine containing secrets.

## Roadmap

1. Read-only GitHub inspection and model tool loop — implemented.
2. Reviewable proposals and explicit branch commits — implemented.
3. Side-by-side diff review and isolated test/build execution.
4. Cloud deployment, persistent jobs, and project memory.
5. Stronger planning, independent review, and multi-step repair.
