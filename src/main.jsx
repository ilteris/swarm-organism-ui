import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { OrganismCanvas } from './components/OrganismCanvas';
import { LoreSpanner } from './components/LoreSpanner';
import { TaskPanel } from './components/taskpanel';
import './index.css';

const App = () => {
  const [tasks, setTasks] = React.useState([]);
  const [view, setView] = useState('spanner'); // Toggle between 'organism' and 'spanner'

  React.useEffect(() => {
    const telemetryUrl = 'http://localhost:8000/api/telemetry/stream';
    const eventSource = new EventSource(telemetryUrl);

    eventSource.addEventListener('activity', (e) => {
      const data = JSON.parse(e.data);
      const newTask = {
        id: data.id || Math.random().toString(36).substr(2, 9),
        name: data.source + ': ' + data.message.replace(/\*\*/g, '').replace(/`/g, ''),
        status: data.type === 'busy' ? 'processing' : 'completed',
        timestamp: data.timestamp
      };

      setTasks(prev => {
        // Keep only last 20 tasks
        const updated = [newTask, ...prev];
        return updated.slice(0, 20);
      });
    });

    return () => eventSource.close();
  }, []);

  return (
    <div className="w-full h-screen bg-black overflow-hidden">
      <header className="absolute top-0 left-0 z-50 p-6 pointer-events-none">
        <h1 className="text-xl font-bold text-white tracking-tighter">SWARM OS <span className="text-blue-500">{view === 'spanner' ? 'SPANNER' : 'ORGANISM'}</span></h1>
        <p className="text-xs text-gray-400 font-mono opacity-50">BACKEND: ORGANIZATIONAL_AGENT_SWARM</p>
      </header>

      <div className="absolute top-6 right-6 z-50 flex gap-2">
        <button 
          onClick={() => setView(view === 'spanner' ? 'organism' : 'spanner')}
          className="px-3 py-1 bg-blue-500/10 border border-blue-500/30 text-blue-500 text-[10px] font-bold tracking-widest uppercase hover:bg-blue-500/20 transition-all rounded"
        >
          {view === 'spanner' ? 'View Organism' : 'View Spanner'}
        </button>
      </div>

      {view === 'spanner' ? (
        <LoreSpanner stateUrl="http://localhost:8000/api/organism/state" />
      ) : (
        <OrganismCanvas stateUrl="http://localhost:8000/api/organism/state" />
      )}

      <TaskPanel
        tasks={tasks}
        onClearAll={() => setTasks([])}
        onTaskClear={(id) => setTasks(prev => prev.filter(t => t.id !== id))}
      />
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
