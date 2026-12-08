# Contributing to Nexus AI Lab

Start with the [README](README.md) for setup, collaboration modes, data handling, and current limits.

## Working locally

1. Use Node.js 22 or newer.
2. Create a branch for your change.
3. Start the app with `npm run dev` and open http://127.0.0.1:4173.
4. Make a focused change in `dist/`, `preview.mjs`, or the tests.
5. Run `npm run check` and `npm test` before opening a pull request.

There are no package dependencies and no build step. Files in `dist/` are the app source and deployment output.

## Verification

- For collaboration changes, check how models share context, how failures are reported, and whether stopping prevents later requests.
- For UI changes, check the workspace, AI team, task board, dialogs, keyboard controls, and a small mobile viewport.
- Use mock completions in automated tests. Never commit real API keys, conversation exports, or personal task data.
- Label examples or mocked output clearly. Show an action as completed only when it was performed.

## Pull requests

Explain the problem, resulting behavior, and checks you ran. Include a screenshot for visible changes when possible. Mention live provider behavior you could not verify without credentials.
