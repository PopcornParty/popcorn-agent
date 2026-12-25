# Popcorn Agent

An extensible, cloud-deployable AI coding workspace built around GitHub repositories and OpenAI-compatible model APIs.

## Honest limits

The application does not impose an arbitrary chat/task counter, but it cannot remove model-provider quotas, API billing, hosting limits, GitHub rate limits, or execution-time limits. Free model access is provider-dependent and may change. There is no claim of unlimited or Grok-equivalent intelligence.

## Current status

This repository contains the first usable frontend foundation. The GitHub connector and model gateway are deliberately not presented as connected until credentials and a server-side deployment are configured.

## Run locally

    npm install
    npm run dev

Open the local URL printed by Vite.

## Planned architecture

- Browser UI for tasks, repository context, diffs, and activity.
- Server-side model gateway for interchangeable providers.
- GitHub integration using narrowly scoped credentials.
- Isolated job runner for tests and builds.
- Persistent task state and project memory.
- Reviewable changes before pushing to a repository.

## Security

Never put provider secrets or GitHub tokens in committed files, URLs, screenshots, or public repositories. The first release uses session-only credential storage in the browser and does not persist tokens. Do not run untrusted repository code on a machine containing secrets.

## Roadmap

1. Frontend workspace and settings.
2. GitHub repository connection and read-only project inspection.
3. Model gateway and structured tool loop.
4. Patch generation, diff review, and branch commits.
5. Sandboxed test execution and persistent jobs.
6. Multi-agent planning, coding, and review.
