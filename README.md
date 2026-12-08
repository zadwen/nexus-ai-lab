<div align="center">
  <img src="dist/icon.svg" width="72" height="72" alt="Nexus AI Lab logo">
  <h1>Nexus AI Lab</h1>
  <p><strong>Different minds. One shared goal.</strong></p>
  <p>A personal workspace where AI models collaborate, review one another, and turn ideas into actionable tasks.</p>
  <p><a href="https://nexus-ai-lab-anas.levelfoal16.chatgpt.site">Open the live app</a> · <a href="#quick-start">Quick start</a> · <a href="#how-collaboration-works">How it works</a> · <a href="CONTRIBUTING.md">Contributing</a></p>
</div>

The hosted app is private and requires sign-in with the owner's ChatGPT account. Local development works independently of hosted sign-in.

## Features

- **Choose your AI team:** ChatGPT/OpenAI, Claude, DeepSeek, Gemini, Grok, and Mistral model families through OpenRouter's live catalog.
- **Share context:** one prompt, earlier conversation turns, and optional text or code attachments.
- **Collaborate in parallel:** independent contributions followed by a shared answer from your lead model.
- **Hold a roundtable:** each model builds on earlier contributions.
- **Add peer review:** let models challenge and improve everyone's work before synthesis.
- **Manage next steps:** editable tasks, AI collaborators, priorities, and a To do / In progress / Done board.
- **Keep your work:** saved conversations, workspace search, Markdown session exports, and JSON workspace exports.
- **Stay in control:** configurable model roles, a chosen lead, cancellation, and visible per-model errors.

## Quick start

Use Node.js 22 or newer and a modern browser. No dependencies or build step are required.

```sh
git clone https://github.com/zadwen/nexus-ai-lab.git
cd nexus-ai-lab
npm run dev
```

Open **http://127.0.0.1:4173**.

1. Select **Connect models** and enter an [OpenRouter API key](https://openrouter.ai/settings/keys).
2. Open **AI team**, choose models and roles, and select a lead.
3. Choose Collaborate, Roundtable, or Solo, write a prompt, and select **Let's work**.
4. Review the shared answer and manage proposed tasks on the **Task board**.

You can explore the labeled example session and use the task board without a key. Live replies require API access and available credits. Chat subscriptions do not include this API usage. See [OpenRouter model pricing](https://openrouter.ai/models).

## How collaboration works

| Mode | Workflow | Requests per prompt |
| --- | --- | --- |
| Collaborate · Fast | Parallel contributions, then synthesis | N + 1 |
| Collaborate · Deep review | Parallel contributions, parallel peer reviews, then synthesis | 2N + 1 |
| Roundtable · Fast | Sequential contributions with shared context, then synthesis | N + 1 |
| Roundtable · Deep review | Sequential contributions, parallel peer reviews, then synthesis | 2N + 1 |
| Solo | Direct answer from the lead | 1 |

N is the number of selected models. Failed requests can still affect usage depending on the provider. Model failures are shown separately; successful contributions are kept. The app does not fabricate a final answer when every contributor fails.

```mermaid
flowchart LR
  U[Your prompt and context] --> A[ChatGPT contribution]
  U --> B[Claude contribution]
  U --> C[DeepSeek contribution]
  A --> R[Optional peer review]
  B --> R
  C --> R
  R --> S[Lead synthesis]
  S --> F[Shared answer]
  S --> T[Proposed tasks]
  T --> Y[You review and manage the work]
```

An AI assignee is a collaborator for drafting and reasoning. **Work on this with AI** prepares a prompt and moves the task to In progress; you send the prompt and decide when the work is done.

## Data and API keys

| Data | Where it goes |
| --- | --- |
| OpenRouter key | This tab's memory; sent directly to OpenRouter over HTTPS; never saved to local storage or source |
| Conversations, tasks, and model settings | This browser's local storage, specific to the current origin and device |
| Prompts and selected history | OpenRouter and the selected model providers when you run a prompt |
| Attached text files | Included in the next message to the selected models |
| Exports | Downloaded to your device; no automatic cloud backup or import flow |

Refreshing disconnects the API key. Hosted and localhost workspaces have separate storage. Clearing site data removes saved work; export anything you want to keep.

Supported attachments are text or code files of at most 100 KB: `.txt`, `.md`, `.csv`, `.json`, `.js`, `.ts`, `.py`, `.html`, `.css`, or `.log`.

## Project structure

```text
dist/
  index.html       App shell and metadata
  app.js           UI, sessions, tasks, connection, and persistence
  engine.js        Model requests, collaboration, reviews, and synthesis
  styles.css       Responsive desktop and mobile styles
  icon.svg         Logo and favicon
tests/
  engine.test.mjs  Orchestration, errors, cancellation, and parsing tests
.github/
  workflows/ci.yml Automated checks for pushes and pull requests
preview.mjs        Local HTTP server on 127.0.0.1:4173
package.json       Commands and project metadata
```

## Development and checks

```sh
npm run dev      # Start the local preview
npm run check    # Check JavaScript syntax
npm test         # Run the nine orchestration tests
```

Tests use mock completions and do not spend API credits. They cover parallel work, roundtable context, peer reviews, partial and total failures, cancellation, solo mode, task parsing, and API billing errors. Live responses require manual verification with your own key.

GitHub Actions runs syntax checks and tests on Node.js 22 and 24. No dependency installation or API secrets are needed for CI. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow.

## Deployment

Serve `dist/` as the site root with a static HTTPS host that supports JavaScript modules. Keep the relative asset paths. `.openai/hosting.json` records the existing ChatGPT Sites project identity; it is not an API key. Create a separate hosting project when deploying your own copy.

The browser calls OpenRouter directly; no backend, database, or server API key is needed. The private access policy of the hosted app is configured separately by ChatGPT Sites.

## Current scope

Models can reason, draft, and write code here. They do not have live browsing, shell access, code execution, external app actions, or unattended background work. Conversations and tasks do not sync across devices. Model availability and pricing depend on OpenRouter and the selected providers.

This is an independent project, not an official product of OpenAI, Anthropic, DeepSeek, Google, xAI, or Mistral. Brand names identify supported model families.

## Project ownership

Maintained by [zadwen](https://github.com/zadwen). No open-source license has been selected; the package is marked `UNLICENSED`.
