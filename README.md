# Swarm Organism UI

A React-based visualization for the Swarm OS Organism - an interactive, physics-based node graph that connects to an organizational agent swarm backend.

![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite)
![Tailwind](https://img.shields.io/badge/Tailwind-4.1-06B6D4?logo=tailwindcss)

## Features

- **Force-Directed Graph** - Physics-based node visualization with repulsion, spring attraction, and boundary constraints
- **Real-time State** - Fetches organism state from backend API
- **Interactive Nodes** - Draggable nodes with hover effects and sound feedback
- **Task Panel** - Collapsible, momentum-based draggable task list with bounce physics
- **Sound Effects** - Web Audio API integration for UI feedback

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 19 |
| Build Tool | Vite 7 |
| Styling | Tailwind CSS 4 |
| Animation | Framer Motion 12 |
| Icons | Lucide React |

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd swarm-organism-ui

# Install dependencies
npm install
```

### Development

```bash
# Start dev server on port 5180
npm run dev
```

The app will be available at `http://localhost:5180`

### Production Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── main.jsx                     # App entry point
├── index.css                    # Global styles
├── components/
│   ├── OrganismCanvas.jsx       # Force-directed graph visualization
│   └── taskpanel/               # Draggable task panel component
│       ├── TaskPanel.tsx        # Main panel component
│       ├── types.ts             # TypeScript interfaces
│       ├── constants.ts         # Physics & UI configuration
│       ├── sounds.ts            # Sound wrapper
│       └── index.ts             # Module exports
└── utils/
    └── SoundEffects.ts          # Web Audio API sound system

public/
├── hover3.mp3                   # Hover sound effect
└── hoverfx2.mp3                 # Click sound effect
```

## Configuration

### Backend API

The organism state is fetched from a backend API. Update the `stateUrl` prop in `main.jsx`:

```jsx
<OrganismCanvas stateUrl="http://your-backend:8000/api/organism/state" />
```

### Expected API Response

```json
{
  "nodes": [
    {
      "id": "node-1",
      "label": "Agent Node",
      "type": "decision",
      "mass": 1.0,
      "damping": 0.9,
      "metadata": {
        "role": "coordinator"
      }
    }
  ],
  "links": [
    {
      "id": "link-1",
      "source": "node-1",
      "target": "node-2",
      "type": "causal",
      "strength": 0.05
    }
  ]
}
```

### Physics Settings

Adjust physics behavior in `src/components/taskpanel/constants.ts`:

| Setting | Default | Description |
|---------|---------|-------------|
| `baseFriction` | `0.975` | Velocity decay per frame |
| `bounceDamping` | `0.45` | Energy retained on bounce |
| `maxVelocity` | `40` | Maximum movement speed |
| `panelWidth` | `280` | Task panel width in pixels |

## Components

### OrganismCanvas

The main visualization component implementing a force-directed graph:

```jsx
import { OrganismCanvas } from './components/OrganismCanvas';

<OrganismCanvas stateUrl="http://api-endpoint/state" />
```

### TaskPanel

A draggable, physics-based task list panel:

```tsx
import { TaskPanel } from './components/taskpanel';

<TaskPanel
  tasks={[
    { id: '1', name: 'Process data', status: 'processing' },
    { id: '2', name: 'Generate report', status: 'completed' },
  ]}
  config={{ soundEnabled: true }}
  onTaskClear={(id) => console.log('Cleared:', id)}
/>
```

## License

ISC
