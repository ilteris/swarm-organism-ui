import React from 'react';
import ReactDOM from 'react-dom/client';
import { OrganismCanvas } from './components/OrganismCanvas';
import './index.css';

const App = () => {
  return (
    <div className="w-full h-screen bg-black">
      <header className="absolute top-0 left-0 z-50 p-6">
        <h1 className="text-xl font-bold text-white tracking-tighter">SWARM OS <span className="text-blue-500">ORGANISM</span></h1>
        <p className="text-xs text-gray-500 font-mono">BACKEND: ORGANIZATIONAL_AGENT_SWARM</p>
      </header>
      <OrganismCanvas stateUrl="http://localhost:8000/api/organism/state" />
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
