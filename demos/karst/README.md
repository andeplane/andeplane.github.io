# Karst

Water carving a river network through a crystal that dissolves and regrows. Served at `/demos/karst/`.

- `src/sim.ts`: the simulation (no DOM). Creeping-flow D2Q9 lattice Boltzmann with grey (partial bounce-back) crystal cells, a flux-holding pump, a kinetic Monte Carlo crystal (attach/detach by neighbour count, shear and seepage) and conserved Brownian atoms.
- `src/render.ts`: WebGL2 drawing of the grid and atoms.
- `src/main.ts`: controls, readouts (Darcy permeability, porosity, channelling) and pointer tools.

`npm run dev` for a local server, `npm run build` to type-check and build.
