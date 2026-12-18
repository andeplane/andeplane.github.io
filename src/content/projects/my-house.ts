import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'my-house',
  date: '2026-12-17',
  title: 'My house',
  description: 'Walk through two floors and out into the garden, then switch on Christmas to see the house in December.',
  tags: ['Three.js', 'Blender', '3D', 'WebGL'],
  liveUrl: '/demos/my-house/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/my-house',
  screenshot: '/projects/my-house/preview.jpg',
  screenshotAlt: 'The reconstructed living room, seen from inside the interactive house.',
  longDescription: `
I wanted to turn my living room into a cave on Apple Vision Pro. Before I could test where a passage might fit, I needed a copy of the room I could walk around on my Mac. Then I filmed the upstairs too.

## Joining the floors

I gave Codex a phone walkthrough of each floor and the floor plans. The plans gave us the shape of the rooms. The videos showed where the furniture went, which way the stairs rose and what you could see through each doorway. We built the walls, furniture and fittings with Python scripts in Blender.

The staircase was the test. The lower flight had to meet a hole in the upper floor, with enough space to step onto the landing. Both floors now share one set of coordinates, with 2.56 metres between them. You can walk all the way up, turn around and come downstairs again.

## The wallpaper detective story

One detail I wanted to get right was the pirate scene in the bunk room. We paused the upstairs walkthrough, looked for matching murals online and found Happywall’s *Pirate Fortress*, no. 57869. I recognised the one we had bought. The version in the model is a simplified island scene drawn for the room.

## What you can explore

The browser loads a single 3D model in Three.js. Click inside to look around with the mouse and use **WASD** to walk. On a phone, drag to look and use the thumb control to move.

A second walk with the camera took me into the downstairs bathroom and out into the garden. I also spotted a tall cabinet we had invented in the kitchen corner. That corner now has a worktop and a dishwasher. Open the fridge, look behind the sliding doors in the bathroom or try the light in the glass cabinet.

Use **Rooms & layers** to move between rooms or switch off everyday objects. Christmas has its own switch. You can visit the garden in either season. The garden boundary, furniture sizes and parts of the house hidden from the camera are still estimates.
`,
}

export default project
