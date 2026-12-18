import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'listelusk',
  date: '2026-12-18',
  title: 'Listelusk',
  description: 'A mouse-sized adventure through my house. Climb the furniture, look for keys and find your way out to the garden playhouse.',
  tags: ['Game', 'Three.js', 'TypeScript'],
  liveUrl: '/demos/listelusk/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/listelusk',
  screenshot: '/projects/listelusk/preview.webp',
  screenshotAlt: 'An illustrated mouse runs across the kitchen floor with a golden key. A wind-up robot follows.',
  longDescription: `
I filmed a walk through our house and sent the video to GPT-6.3 Astra. You can walk through the same house at full size in [My house](/projects/my-house). In Listelusk you’re the size of a mouse, and a room full of furniture and toys is a room full of things to climb over or squeeze past.

There’s a ladder up to the kitchen counter and a drain you can jump into. The robot vacuum comes out from under the sofa, and you can hitch a ride. The stairs become a series of jumps. Out in the garden you can go through the playhouse door or climb the ladder right up onto its roof.

## How to play

The menus and story are in Norwegian. Choose **Spill** to start the eight-chapter story in a matchbox behind the skirting board. Follow the golden arrow to your next objective. You’ll climb to the piano, look for three keys and help get a little spool train running again.

Choose **Fri utforsking** to pick a toy and a place to start. **Dukkestua** starts you outside the garden playhouse. On a computer, click the scene to look with the mouse, move with **WASD** and jump with **Space**. On a phone, use the thumb stick to move, drag the scene to look and tap the up arrow to jump.
`.trim(),
}

export default project
