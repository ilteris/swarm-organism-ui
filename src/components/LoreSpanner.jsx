import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Database, Zap, Search, Code, Shield, Activity, Plus, X, Rocket } from 'lucide-react';

export function LoreSpanner({ stateUrl }) {
    const [nodes, setNodes] = useState([]);
    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedNode, setSelectedNode] = useState(null);
    const [showSpawnModal, setShowSpawnModal] = useState(false);
    
    const canvasRef = useRef(null);
    const nodesRef = useRef([]);
    const linksRef = useRef([]);
    const nodeElementsRef = useRef({});
    const linkElementsRef = useRef({});

    // Physics Constants
    const LORE_RADIUS = 250;
    const ORBITAL_STRENGTH = 0.05;
    const REPULSION = 8000;
    const DAMPING = 0.92;

    const fetchData = async () => {
        try {
            const response = await fetch(stateUrl);
            const data = await response.json();
            
            const centerX = window.innerWidth / 2;
            const centerY = window.innerHeight / 2;

            // Inject the central Lore node if it doesn't exist
            const loreNode = {
                id: 'LORE_CENTER',
                type: 'lore',
                label: 'THE LORE',
                x: centerX,
                y: centerY,
                vx: 0, vy: 0,
                mass: 5,
                fixed: true
            };

            const newNodes = [loreNode, ...data.nodes.map((n, i) => {
                const angle = (i / data.nodes.length) * Math.PI * 2;
                return {
                    ...n,
                    x: centerX + Math.cos(angle) * LORE_RADIUS,
                    y: centerY + Math.sin(angle) * LORE_RADIUS,
                    vx: (Math.random() - 0.5) * 2,
                    vy: (Math.random() - 0.5) * 2,
                    mass: n.mass || 1,
                    damping: n.damping || DAMPING
                };
            })];

            nodesRef.current = newNodes;
            setNodes(newNodes);
            setLinks(data.links || []);
            setLoading(false);
        } catch (err) {
            console.error("LoreSpanner Fetch Error:", err);
        }
    };

    useEffect(() => {
        fetchData();
    }, [stateUrl]);

    // Physics Loop
    useEffect(() => {
        if (loading) return;

        let frame;
        const animate = () => {
            const physicsNodes = nodesRef.current;
            const centerX = window.innerWidth / 2;
            const centerY = window.innerHeight / 2;

            physicsNodes.forEach((n1, i) => {
                if (n1.fixed) {
                    n1.x = centerX;
                    n1.y = centerY;
                    return;
                }

                let fx = 0, fy = 0;

                // 1. Orbital Gravity (Seek the radius)
                const dxCenter = n1.x - centerX;
                const dyCenter = n1.y - centerY;
                const distCenter = Math.sqrt(dxCenter * dxCenter + dyCenter * dyCenter) || 1;
                const orbitalForce = (distCenter - LORE_RADIUS) * -ORBITAL_STRENGTH;
                fx += (dxCenter / distCenter) * orbitalForce;
                fy += (dyCenter / distCenter) * orbitalForce;

                // 2. Repulsion from others
                physicsNodes.forEach((n2, j) => {
                    if (i === j) return;
                    const dx = n1.x - n2.x;
                    const dy = n1.y - n2.y;
                    const d2 = dx * dx + dy * dy + 100;
                    const force = REPULSION / d2;
                    fx += (dx / Math.sqrt(d2)) * force;
                    fy += (dy / Math.sqrt(d2)) * force;
                });

                n1.vx = (n1.vx + fx) * (n1.damping || DAMPING);
                n1.vy = (n1.vy + fy) * (n1.damping || DAMPING);
                n1.x += n1.vx;
                n1.y += n1.vy;

                // DOM Sync
                const el = nodeElementsRef.current[n1.id];
                if (el) {
                    el.style.transform = `translate(${n1.x}px, ${n1.y}px) translate(-50%, -50%)`;
                }
            });

            frame = requestAnimationFrame(animate);
        };

        frame = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(frame);
    }, [loading]);

    const handleSpawnMission = async (objective) => {
        try {
            const formData = new FormData();
            formData.append('objective', objective);
            
            const response = await fetch('http://localhost:8000/api/swarm/command', {
                method: 'POST',
                body: formData
            });
            
            if (response.ok) {
                setShowSpawnModal(false);
                // The mission-update SSE will trigger a refresh
            }
        } catch (err) {
            console.error("Failed to spawn mission:", err);
        }
    };

    if (loading) return <div className="text-blue-500 font-mono p-10">INITIALIZING LORE SPANNER...</div>;

    return (
        <div className="fixed inset-0 bg-[#020205] overflow-hidden font-sans text-white">
            {/* Background Grid/Stars */}
            <div className="absolute inset-0 opacity-10" style={{ 
                backgroundImage: 'radial-gradient(circle, #3b82f6 1px, transparent 1px)', 
                backgroundSize: '40px 40px' 
            }} />

            {/* Nodes */}
            {nodes.map(node => (
                <div
                    key={node.id}
                    ref={el => nodeElementsRef.current[node.id] = el}
                    className="absolute top-0 left-0 will-change-transform pointer-events-auto"
                >
                    {node.type === 'lore' ? (
                        <div onClick={() => setShowSpawnModal(true)} className="cursor-pointer">
                            <LoreCenter node={node} />
                        </div>
                    ) : (
                        <SpannerNode 
                            node={node} 
                            onClick={() => setSelectedNode(node)} 
                        />
                    )}
                </div>
            ))}

            {/* Overlays */}
            <AnimatePresence>
                {showSpawnModal && (
                    <SpawnModal 
                        onClose={() => setShowSpawnModal(false)} 
                        onSpawn={handleSpawnMission}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

function LoreCenter({ node }) {
    return (
        <div className="relative group">
            <motion.div 
                animate={{ 
                    scale: [1, 1.05, 1],
                    opacity: [0.7, 1, 0.7] 
                }}
                transition={{ duration: 4, repeat: Infinity }}
                className="w-32 h-32 rounded-full bg-blue-600/20 border-2 border-blue-500/50 blur-xl absolute -inset-4"
            />
            <div className="w-24 h-24 rounded-full bg-[#0a0a0f] border border-blue-500/50 flex items-center justify-center relative overflow-hidden group-hover:border-blue-400 transition-colors">
                <Database className="w-10 h-10 text-blue-400 group-hover:text-blue-300" />
                <motion.div 
                    className="absolute inset-0 bg-gradient-to-t from-blue-500/20 to-transparent"
                    animate={{ y: [100, -100] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-blue-500/10 backdrop-blur-sm transition-opacity">
                    <Plus className="text-blue-400" />
                </div>
            </div>
            <div className="absolute top-full mt-4 left-1/2 -translate-x-1/2 text-[10px] font-mono tracking-widest text-blue-400 whitespace-nowrap opacity-50 group-hover:opacity-100 transition-opacity">
                NEW MISSION
            </div>
        </div>
    );
}

function SpannerNode({ node, onClick }) {
    const isDecision = node.type === 'decision';
    return (
        <motion.div 
            whileHover={{ scale: 1.1 }}
            onClick={onClick}
            className={`p-3 rounded-lg border backdrop-blur-md flex items-center gap-3 transition-colors cursor-pointer ${
                isDecision ? 'bg-purple-900/20 border-purple-500/40 hover:border-purple-400' : 'bg-gray-900/40 border-gray-700/50 hover:border-gray-500'
            }`}
            style={{ width: '180px' }}
        >
            <div className={`p-2 rounded bg-black/40 ${isDecision ? 'text-purple-400' : 'text-gray-400'}`}>
                {isDecision ? <Zap size={16} /> : <Search size={16} />}
            </div>
            <div className="flex-1 min-w-0 text-left">
                <div className="text-[9px] uppercase tracking-tighter opacity-50 truncate">
                    {node.metadata?.role || node.type}
                </div>
                <div className="text-[11px] font-medium leading-tight truncate">
                    {node.label}
                </div>
            </div>
        </motion.div>
    );
}

function SpawnModal({ onClose, onSpawn }) {
    const [objective, setObjective] = useState('');

    return (
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
            <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-[#0a0a0f] border border-blue-500/30 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl"
            >
                <div className="p-4 border-b border-blue-500/20 flex justify-between items-center bg-blue-500/5">
                    <div className="flex items-center gap-2 text-blue-400">
                        <Rocket size={18} />
                        <h2 className="text-sm font-bold uppercase tracking-widest">Spawn New Mission</h2>
                    </div>
                    <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>
                
                <div className="p-6">
                    <label className="block text-[10px] uppercase tracking-widest text-gray-500 mb-2 font-bold">
                        Objective / System Mandate
                    </label>
                    <textarea 
                        autoFocus
                        value={objective}
                        onChange={(e) => setObjective(e.target.value)}
                        placeholder="Define the mission objective..."
                        className="w-full h-40 bg-black/50 border border-blue-500/10 rounded-lg p-4 text-sm text-gray-200 focus:outline-none focus:border-blue-500/50 transition-colors resize-none font-mono"
                    />
                    
                    <div className="mt-6 flex justify-end gap-3">
                        <button 
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300 transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            disabled={!objective.trim()}
                            onClick={() => onSpawn(objective)}
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:hover:bg-blue-600 text-white text-xs font-bold uppercase tracking-widest rounded transition-all flex items-center gap-2"
                        >
                            Execute Mandate <Rocket size={14} />
                        </button>
                    </div>
                </div>
                
                <div className="p-3 bg-blue-950/20 border-t border-blue-500/10 text-[9px] font-mono text-blue-400/50 text-center">
                    SWARM_OS PROVISIONING PROTOCOL v2.4
                </div>
            </motion.div>
        </motion.div>
    );
}
