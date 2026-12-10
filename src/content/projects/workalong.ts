import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'workalong',
  date: '2026-06-25',
  title: 'Workalong',
  description: 'One place to keep up with your coding agents: Claude Code, Codex and Cursor report in, and you answer their decisions from your Mac, phone, watch or Tesla, by tap or by voice.',
  tags: ['TypeScript', 'Coding agents', 'Claude Code', 'macOS', 'Tesla'],
  liveUrl: 'https://workalong.dev',
  screenshot: '/projects/teslacode/preview.png',
  longDescription: `
**Your attention, only when it's needed.** Workalong is a single place to check on coding agents such as Claude Code, Codex and Cursor. When an agent needs a decision, it sends you the question with the trade-offs, and you answer wherever you are.

Workalong started life as teslacode.dev, a way to keep coding with Claude Code from the car while parked or charging. It has since grown into a home for all of your agents.

## How it works

- **Mac app.** Holds your workspace and agent sessions.
- **Phone and watch.** Connect to the Mac app over an encrypted relay, so you can catch up and answer away from the desk.
- **Tesla.** A car view runs in the car's built-in browser. Answer questions by tapping or by voice, with a countdown you can cancel before a spoken answer is sent.

## Features

- An agent feed for catching up and answering decisions.
- Project plans as tasks and dependencies, with a limit on how many agents run in parallel.
- Works with any agent that can run a command, through a CLI or an MCP server.

Early access is by invitation, with a waitlist at [workalong.dev](https://workalong.dev). Workalong is not affiliated with Tesla.
  `.trim(),
}

export default project
