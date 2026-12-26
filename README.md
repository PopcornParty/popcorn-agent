# Popcorn Agent

A GitHub-connected AI coding workspace with a local agent engine, an Ollama-powered local model, repository inspection tools, and review-only code proposals. The project includes a Windows desktop app, installer pipeline, and a GitHub Codespaces cloud test environment.

## Test it in GitHub Codespaces

Codespaces runs the interface and local engine on a GitHub-hosted development machine. It is useful for checking the UI and GitHub connection, but it cannot run inference on your Windows PC's Ollama model.

1. Open the repository: https://github.com/PopcornParty/popcorn-agent
2. Select **Code → Codespaces → Create codespace on main**.
3. Wait for the environment to finish setup. It installs dependencies and starts the app.
4. Open the forwarded **Popcorn Agent preview** port (5173) in your browser. The port is private to your Codespaces account by default.
5. In **Connections & models**, sign in with the GitHub App and choose a repository. Codespaces can preview the interface, but your Windows PC's GPU is not available inside Codespaces; local model inference must run in the Windows desktop app.

The Codespace may need to be started again if it is stopped. GitHub applies account-specific usage limits and may require an eligible plan; do not enable paid usage unless you understand the cost. Codespaces is a test environment, not permanent public hosting.

## Current capabilities

- Signs in through the official GitHub App Device Flow; the GitHub user access token stays in the engine's memory, not the browser or repository.
- Lists repositories that are both accessible to the signed-in user and included in the GitHub App installation; choose one repository per task.
- Inspects the repository file tree, searches file paths by relevant terms, and reads selected text files. The initial listing is a preview; targeted search can find files outside that preview.
- Runs an Ollama/OpenAI-compatible model tool-call loop so the model can inspect relevant files before answering.
- Each local model request has a two-minute timeout and returns a clear error if Ollama stops responding, rather than leaving a task waiting forever.
- Allows up to 10 bounded model/tool rounds in each of the inspection and implementation phases, giving larger tasks more room without creating an unbounded loop.
- Defaults to the local Ollama endpoint (`http://127.0.0.1:11434/v1`) and Qwen 3.5 4B; no external provider API key is required.
- Lets the model prepare complete file-change proposals for human review.
- Shows current and proposed file contents side by side for review.
- Supports up to 20 proposed files per task, with a 20,000-character per-file limit and a 400,000-character combined limit.
- Previews can bundle proposed sibling CSS, classic JavaScript, CSS imports and supported image files into an isolated HTML document; ES modules and arbitrary local asset formats are not bundled.
- Runtime errors from an isolated preview can be sent back to the agent for repair. The repair workflow supplies the exact uncommitted proposal files through a bounded read-only tool, so the agent can inspect and revise the code that actually failed.
- Runs syntax-only checks on proposed JavaScript and JSON, and blocks unsafe paths, Windows case-insensitive filename collisions, reserved Windows names, file/directory path conflicts, and oversized changes.
- Creates an atomic commit on a new review branch only after explicit in-app approval; never changes or merges the default branch.
- Does not execute repository tests or terminal commands. An HTML preview does run inside a restricted browser iframe; its runtime diagnostics can guide a follow-up repair, but this is not a substitute for testing the full project.

## Windows desktop app

The Windows installer is built by GitHub Actions on pushes to `main`.

1. Open the repository's **Actions** tab.
2. Open the latest successful **Build and package** run.
3. Download the `popcorn-agent-windows-installer` artifact.
4. Extract it and run the setup executable.

Tagged versions (for example, `v0.3.0`) are configured to publish the installer as a GitHub Release.

The installer creates Start menu and optional desktop shortcuts. The app starts its local engine automatically; Node.js and PowerShell are not needed to run the installed app.

## Run locally for development

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

To build the Windows installer on Windows:

```bash
npm install
npm run dist
```

The installer is written to the `release` directory.

## Configure connections

1. Install the Popcorn Agent GitHub App on your account and choose the repositories it may access.
2. Open **Connections & models** and choose **Connect GitHub**.
3. Enter the one-time device code only at GitHub's official device sign-in page. The app never asks for your GitHub password or a personal access token.
4. Choose a repository from the list.
5. Install Ollama for Windows from https://ollama.com/download/windows.
6. Open Popcorn Agent and go to **Connections & models**.
7. Click **Download selected model** and wait for the download to finish (about 3.3–4 GB).
8. Keep Ollama running, connect a repository, and start a task from the workspace.

The default model API base URL is Ollama's local OpenAI-compatible endpoint, `http://127.0.0.1:11434/v1`; the engine calls `/chat/completions`. This build intentionally accepts only the local Ollama service; remote model providers are not currently supported.

The GitHub user access token is held in the engine process memory and is not sent to the browser, written to disk, or included in task prompts. It expires; reconnect when asked. In Codespaces, the engine runs on GitHub's cloud development machine, so the token is held in that Codespace process memory—not on your PC. In the installed desktop app, the engine runs locally. Local Ollama does not require an API key. The app sends a placeholder token only for OpenAI-compatible endpoint compatibility. Never paste credentials into task prompts or commit them to the repository.

## Important limitations

This is an early build, not a fully autonomous cloud agent. The configured model must support OpenAI-style chat completions and function/tool calling. Local inference has no per-token provider charge, but uses your PC's memory, GPU and electricity. Model downloads require internet and disk space. Codespaces does not have access to the GPU in your Windows PC; run the desktop app locally for local inference. Remote model providers may have quotas or costs.

The agent can inspect files and prepare proposals. After you expand and review the proposed contents, you can explicitly approve creating a new branch with one atomic commit. The default branch is never changed or merged. The agent does not yet run repository tests, execute terminal commands, edit arbitrary local folders, or keep working after the app closes. GitHub access is limited to the repositories selected in the GitHub App installation and the permissions granted there. Review generated code carefully before using it.

## Architecture

- `src/main.js` — renderer UI and task workflow.
- `src/style.css` — responsive dark interface.
- `desktop/main.mjs` — Electron desktop shell and local static-file server.
- `server.js` — local HTTP engine, GitHub read tools, model tool loop, proposal collection, and approval-gated review-branch commits.
- `repository-search.js` — bounded, ranked repository path search helper.
- `agent-limits.js` — shared, tested tool-round safety limit.
- `model-client.js` — timeout-protected Ollama chat-completions client.
- `sandbox-preview.js` — restrictive Content Security Policy wrapper and bounded proposed-asset bundler for isolated HTML previews.
- `vite.config.js` — development proxy, including the secure Codespaces preview route.
- `.devcontainer/devcontainer.json` — GitHub Codespaces environment.
- `.github/workflows/build.yml` — automated checks and Windows installer packaging.

## Security notes

Repository contents are untrusted input and are explicitly treated as data rather than instructions. The local engine binds to loopback only and validates requests from the local Vite origin or a matching GitHub Codespaces preview origin. The desktop renderer runs with context isolation, sandboxing, and Node integration disabled. The GitHub App requests only repository Metadata (read) and Contents (read/write). Keep the installation restricted to repositories you actually want the agent to access. The GitHub user access token is kept in engine memory; Codespaces runs that engine in GitHub's cloud, while the desktop app runs it locally. Do not run untrusted repository code on a machine containing secrets.

## Roadmap

1. Read-only GitHub inspection and model tool loop — implemented.
2. Reviewable proposals and explicit branch commits — implemented.
3. Windows desktop shell and installer pipeline — in progress.
4. GitHub Codespaces browser testing — configured; user must create a Codespace.
5. GitHub App Device Flow sign-in and installed-repository picker — implemented; pending end-to-end user verification.
5. Isolated test/build execution in a restricted runner.
6. Local workspace access, persistent jobs, stronger planning, independent review, and multi-step repair.
