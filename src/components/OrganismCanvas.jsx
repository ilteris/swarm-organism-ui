import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { PanelSoundEffects } from '../utils/SoundEffects';
import { NodeInspector } from './NodeInspector';

export function OrganismCanvas({ stateUrl }) {
    const [nodes, setNodes] = useState([]);
    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedNodeId, setSelectedNodeId] = useState(null);
    const canvasRef = useRef(null);
    const soundRef = useRef(null);
    const linksRef = useRef([]);

    // Initial Fetch - with guard against StrictMode double-fetch
    const fetchedRef = useRef(false);
    // Unified Fetch & Merge Logic
    const fetchData = async (isUpdate = false) => {
        try {
            if (!isUpdate) console.log("Fetching initial state from:", stateUrl);
            const response = await fetch(stateUrl);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const data = await response.json();

            // Initialize or Merge nodes
            const centerX = window.innerWidth / 2;
            const centerY = window.innerHeight / 2;

            const existingNodes = nodesRef.current;
            const updatedNodes = data.nodes.map((newNode, index) => {
                const existing = existingNodes.find(n => n.id === newNode.id);
                if (existing) {
                    // Update metadata but keep physical properties
                    return { ...newNode, ...existing };
                }

                // New Node: Position either randomly or in circle if initial
                let x, y;
                if (isUpdate) {
                    x = centerX + (Math.random() - 0.5) * 200;
                    y = centerY + (Math.random() - 0.5) * 200;
                } else {
                    const angle = (index / data.nodes.length) * Math.PI * 2;
                    const radius = 200 * (0.5 + Math.random() * 0.5);
                    x = centerX + Math.cos(angle) * radius;
                    y = centerY + Math.sin(angle) * radius;
                }

                return {
                    ...newNode,
                    x, y, vx: 0, vy: 0,
                    mass: newNode.mass || 1.0,
                    damping: newNode.damping || 0.92
                };
            });

            nodesRef.current = updatedNodes;
            setNodes(updatedNodes);
            setLinks(data.links || []);
            setLoading(false);
        } catch (err) {
            console.error("Failed to fetch Organism state:", err);
            setError(err.message);
            setLoading(false);
        }
    };

    useEffect(() => {
        if (fetchedRef.current) return;
        fetchedRef.current = true;
        fetchData();

        try {
            soundRef.current = new PanelSoundEffects();
            if (soundRef.current.initialize) soundRef.current.initialize();
        } catch (e) {
            console.warn("Sound initialization failed:", e);
        }
    }, [stateUrl]);

    // Live Telemetry via SSE
    useEffect(() => {
        const telemetryUrl = stateUrl.replace('/api/organism/state', '/api/telemetry/stream');
        console.log("Connecting to SSE Telemetry:", telemetryUrl);

        const eventSource = new EventSource(telemetryUrl);

        eventSource.addEventListener('activity', (e) => {
            const data = JSON.parse(e.data);
            console.log("SSE Activity:", data.type);
            // Throttle re-fetch to allow Spanner consistency
            setTimeout(() => fetchData(true), 800);
        });

        eventSource.addEventListener('physics_impact', (e) => {
            const pulse = JSON.parse(e.data);
            console.log("SSE Physics Impact:", pulse.node_id);

            const node = nodesRef.current.find(n => n.id === pulse.node_id);
            if (node) {
                const angle = Math.random() * Math.PI * 2;
                const force = (pulse.intensity || 0.5) * 25;
                node.vx += Math.cos(angle) * force;
                node.vy += Math.sin(angle) * force;

                // Visual Pulse Trigger
                const nodeEl = nodeElementsRef.current[node.id];
                if (nodeEl) {
                    nodeEl.classList.add('pulse-active');
                    setTimeout(() => nodeEl.classList.remove('pulse-active'), 1000);
                }
            }

            if (soundRef.current?.playRandomized) {
                soundRef.current.playRandomized(pulse.intensity * 0.08, pulse.sound_pitch);
            }
        });

        eventSource.onerror = (err) => {
            console.warn("SSE Connection lost, retrying...", err);
        };

        return () => eventSource.close();
    }, [stateUrl]);

    useEffect(() => {
        linksRef.current = links;
    }, [links]);

    // Store physics data in a ref to avoid React state batching issues
    const nodesRef = useRef([]);
    const nodeElementsRef = useRef({}); // Store DOM element refs by node id
    const linkElementsRef = useRef({}); // Store SVG line refs by link id
    const draggedNodeRef = useRef(null); // Track which node is being dragged

    // Sync nodes to ref when they change from fetch
    useEffect(() => {
        if (nodes.length > 0 && nodesRef.current.length === 0) {
            nodesRef.current = nodes.map(n => ({ ...n }));
            console.log("Synced nodes to ref:", nodesRef.current.length);
        }
    }, [nodes]);

    // Simple Force-Directed Physics Loop with direct DOM manipulation
    useEffect(() => {
        if (loading || nodesRef.current.length === 0) return;

        console.log("Physics loop starting, nodes:", nodesRef.current.length);

        let frame;
        let isRunning = true;
        let frameCount = 0;

        const animate = () => {
            if (!isRunning) return;

            frameCount++;
            const physicsNodes = nodesRef.current;
            const currentLinks = linksRef.current;

            if (physicsNodes.length === 0) {
                frame = requestAnimationFrame(animate);
                return;
            }

            // 1. Apply Forces
            for (let i = 0; i < physicsNodes.length; i++) {
                const n1 = physicsNodes[i];
                const mass1 = n1.mass || 1;

                // Reset forces each frame
                let fx1 = 0, fy1 = 0;

                // Skip physics for dragged node - it follows the mouse
                const isDragged = draggedNodeRef.current === n1.id;
                if (isDragged) {
                    n1.vx = 0;
                    n1.vy = 0;
                } else {
                    // STRONG repulsion between all nodes
                    for (let j = 0; j < physicsNodes.length; j++) {
                        if (i === j) continue;
                        const n2 = physicsNodes[j];
                        const dx = n1.x - n2.x;
                        const dy = n1.y - n2.y;
                        const distSq = dx * dx + dy * dy;
                        const dist = Math.sqrt(distSq) || 1;

                        // Strong repulsion that falls off with distance
                        const repulsionStrength = 5000;
                        const force = repulsionStrength / (distSq + 200);
                        fx1 += (dx / dist) * force;
                        fy1 += (dy / dist) * force;
                    }

                    // Attraction to Links (Springs) - use link.strength from Spanner
                    currentLinks.forEach(link => {
                        if (link.source !== n1.id && link.target !== n1.id) return;
                        const otherId = link.source === n1.id ? link.target : link.source;
                        const other = physicsNodes.find(n => n.id === otherId);
                        if (!other) return;

                        const dx = other.x - n1.x;
                        const dy = other.y - n1.y;
                        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                        // Use link strength from Spanner (causal=0.8, produced=0.5)
                        const strength = (link.strength || 0.5) * 0.01;
                        const targetDist = link.type === 'causal' ? 280 : 350;
                        const force = (dist - targetDist) * strength;

                        fx1 += (dx / dist) * force;
                        fy1 += (dy / dist) * force;
                    });

                    // WEAK center gravity
                    const centerX = window.innerWidth / 2;
                    const centerY = window.innerHeight / 2;
                    fx1 += (centerX - n1.x) * 0.001;
                    fy1 += (centerY - n1.y) * 0.001;

                    // Apply forces to velocity (mass affects acceleration)
                    n1.vx = (n1.vx || 0) + fx1 / mass1;
                    n1.vy = (n1.vy || 0) + fy1 / mass1;

                    // Use node.damping from Spanner (confidence score)
                    // High confidence = 0.95 (stable), Low confidence = 0.7 (jittery)
                    const nodeDamping = n1.damping || 0.9;
                    n1.vx *= nodeDamping;
                    n1.vy *= nodeDamping;

                    // Lower max velocity for smooth motion
                    const maxVel = 8;
                    n1.vx = Math.max(-maxVel, Math.min(maxVel, n1.vx));
                    n1.vy = Math.max(-maxVel, Math.min(maxVel, n1.vy));

                    // Integration
                    n1.x += n1.vx;
                    n1.y += n1.vy;
                }

                // Boundary Check with soft bounce
                const margin = 120;
                if (n1.x < margin) { n1.x = margin; n1.vx *= -0.3; }
                if (n1.x > window.innerWidth - margin) { n1.x = window.innerWidth - margin; n1.vx *= -0.3; }
                if (n1.y < margin) { n1.y = margin; n1.vy *= -0.3; }
                if (n1.y > window.innerHeight - margin) { n1.y = window.innerHeight - margin; n1.vy *= -0.3; }

                // Direct DOM update for this node
                const nodeEl = nodeElementsRef.current[n1.id];
                if (nodeEl) {
                    nodeEl.style.left = `${n1.x}px`;
                    nodeEl.style.top = `${n1.y}px`;
                }
            }

            // Update link positions
            currentLinks.forEach(link => {
                const source = physicsNodes.find(n => n.id === link.source);
                const target = physicsNodes.find(n => n.id === link.target);
                const lineEl = linkElementsRef.current[link.id];
                if (source && target && lineEl) {
                    lineEl.setAttribute('x1', source.x);
                    lineEl.setAttribute('y1', source.y);
                    lineEl.setAttribute('x2', target.x);
                    lineEl.setAttribute('y2', target.y);
                }
            });

            // Log every 60 frames
            if (frameCount % 60 === 0) {
                console.log("Physics frame:", frameCount, "Node[0]:", {
                    x: physicsNodes[0].x.toFixed(1),
                    y: physicsNodes[0].y.toFixed(1)
                });
            }

            frame = requestAnimationFrame(animate);
        };

        frame = requestAnimationFrame(animate);
        return () => {
            isRunning = false;
            cancelAnimationFrame(frame);
        };
    }, [loading, nodes.length]);


    if (error) return (
        <div className="p-20 text-red-500 bg-black h-screen">
            <h2 className="text-xl font-bold">Organism Error</h2>
            <p className="font-mono mt-4">{error}</p>
        </div>
    );

    if (loading) return (
        <div className="flex items-center justify-center h-screen bg-black text-blue-500 font-mono animate-pulse">
            AWAKENING SWARM ORGANISM...
        </div>
    );

    // Use physics nodes for rendering
    const renderNodes = nodesRef.current.length > 0 ? nodesRef.current : nodes;
    const selectedNode = renderNodes.find(n => n.id === selectedNodeId);

    // Drag handlers
    const handleMouseMove = (e) => {
        if (!draggedNodeRef.current) return;
        const node = nodesRef.current.find(n => n.id === draggedNodeRef.current);
        if (node) {
            node.x = e.clientX;
            node.y = e.clientY;
            // Update DOM directly for smooth dragging
            const el = nodeElementsRef.current[node.id];
            if (el) {
                el.style.left = `${node.x}px`;
                el.style.top = `${node.y}px`;
            }
        }
    };

    const handleMouseUp = () => {
        draggedNodeRef.current = null;
    };

    const handleNodeMouseDown = (nodeId, e) => {
        e.preventDefault();
        draggedNodeRef.current = nodeId;
        setSelectedNodeId(nodeId); // Select node on click/drag
        if (soundRef.current?.playRandomized) {
            soundRef.current.playRandomized(0.05, 1.2);
        }
    };

    const handleFork = (parentNode) => {
        if (!parentNode) return;
        console.log("Forking simulation from node:", parentNode.id);

        const ghostCount = 2 + Math.floor(Math.random() * 2);
        const newGhostNodes = [];
        const newGhostLinks = [];
        const parentId = parentNode.id;

        for (let i = 0; i < ghostCount; i++) {
            const ghostId = `ghost_${Math.random().toString(36).substr(2, 9)}`;
            const angle = (Math.PI * 2 * i) / ghostCount + (Math.random() * 0.5);
            const dist = 150 + Math.random() * 50;

            const newNode = {
                id: ghostId,
                type: 'decision',
                label: `SIMULATED: Potential causal trajectory #${i + 1}`,
                mass: 0.6,
                damping: 0.8,
                isGhost: true,
                x: parentNode.x + Math.cos(angle) * dist,
                y: parentNode.y + Math.sin(angle) * dist,
                vx: Math.cos(angle) * 2,
                vy: Math.sin(angle) * 2,
                metadata: {
                    status: 'pending',
                    role: 'Simulation',
                    timestamp: new Date().toISOString(),
                    isGhost: true
                }
            };

            const newLink = {
                id: `link_${parentId}_${ghostId}`,
                source: parentId,
                target: ghostId,
                type: 'causal',
                isGhost: true,
                strength: 0.02
            };

            newGhostNodes.push(newNode);
            newGhostLinks.push(newLink);
        }

        // Add to persistence refs
        nodesRef.current = [...nodesRef.current, ...newGhostNodes];
        linksRef.current = [...linksRef.current, ...newGhostLinks];

        // Trigger React updates for rendering
        setNodes(nodesRef.current);
        setLinks(linksRef.current);

        if (soundRef.current?.play) {
            soundRef.current.play(0.15); // Simulation start sound
        }
    };

    return (
        <div
            ref={canvasRef}
            className="fixed inset-0 bg-[#050505] overflow-hidden"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <style>{`
                @keyframes shimmer {
                    0% { opacity: 0.2; filter: brightness(1); }
                    50% { opacity: 0.5; filter: brightness(1.4) blur(0.5px); }
                    100% { opacity: 0.2; filter: brightness(1); }
                }
                .ghost-node {
                    animation: shimmer 4s ease-in-out infinite;
                }
                .pulse-active {
                    scale: 1.15;
                    filter: brightness(1.5);
                    border-width: 2px !important;
                    z-index: 50;
                }
            `}</style>

            <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {links.map(link => {
                    const source = renderNodes.find(n => n.id === link.source);
                    const target = renderNodes.find(n => n.id === link.target);
                    if (!source || !target) return null;

                    const isCausal = link.type === 'causal';
                    const isGhost = link.isGhost;
                    const strokeWidth = isCausal ? 2 + (link.strength || 0.5) : 1;

                    return (
                        <line
                            key={link.id}
                            ref={el => { if (el) linkElementsRef.current[link.id] = el; }}
                            x1={source.x}
                            y1={source.y}
                            x2={target.x}
                            y2={target.y}
                            stroke={isCausal ? '#3b82f6' : '#9333ea'}
                            strokeWidth={isGhost ? 1 : strokeWidth}
                            strokeOpacity={isGhost ? 0.1 : (isCausal ? 0.4 : 0.25)}
                            strokeDasharray={(isCausal && !isGhost) ? 'none' : '4,4'}
                        />
                    );
                })}
            </svg>

            {renderNodes.map(node => {
                const isDecision = node.type === 'decision';
                const isApproved = node.metadata?.status === 'approved';
                const isGhost = node.isGhost;

                return (
                    <div
                        key={node.id}
                        ref={el => { if (el) nodeElementsRef.current[node.id] = el; }}
                        className={`absolute cursor-grab active:cursor-grabbing select-none hover:scale-105 transition-all duration-300 ${isGhost ? 'ghost-node' : ''}`}
                        style={{
                            left: node.x,
                            top: node.y,
                            width: isDecision ? 160 : 120,
                            transform: 'translate(-50%, -50%)',
                            padding: isDecision ? '14px' : '10px',
                            backgroundColor: isDecision ? '#0a0a0f' : '#0f0a14',
                            opacity: isGhost ? 0.4 : 1,
                            border: `1px solid ${selectedNodeId === node.id ? '#3b82f6' : (isDecision ? (isApproved ? '#3b82f6' : '#f59e0b') : '#6b21a8')}`,
                            borderStyle: isGhost ? 'dashed' : 'solid',
                            borderWidth: (selectedNodeId === node.id || isGhost) ? '2px' : '1px',
                            borderRadius: isDecision ? '10px' : '6px',
                            boxShadow: selectedNodeId === node.id
                                ? `0 0 30px rgba(59, 130, 246, 0.4), 0 0 10px rgba(59, 130, 246, 0.2)`
                                : isDecision
                                    ? `0 4px 20px rgba(59, 130, 246, ${isApproved ? 0.2 : 0.1}), 0 0 ${isApproved ? '15px' : '8px'} rgba(59, 130, 246, ${isApproved ? 0.15 : 0.05})`
                                    : '0 4px 15px rgba(107, 33, 168, 0.15)',
                            zIndex: selectedNodeId === node.id ? 50 : 1
                        }}
                        onMouseDown={(e) => handleNodeMouseDown(node.id, e)}
                    >
                        <div className={`text-[9px] uppercase font-bold mb-1 opacity-80 ${isDecision ? 'text-blue-500' : 'text-purple-400'}`}>
                            {node.type}
                            {isDecision && !isApproved && (
                                <span className="ml-2 text-amber-500">● pending</span>
                            )}
                        </div>
                        <div className={`text-[11px] font-medium leading-snug break-words ${isDecision ? 'text-gray-200' : 'text-purple-200'}`}>
                            {node.label}
                        </div>
                        {node.metadata?.role && (
                            <div className="mt-2 pt-2 border-t border-white/5 text-[9px] text-gray-500 font-mono">
                                🤖 {node.metadata.role}
                            </div>
                        )}
                        {node.metadata?.path && (
                            <div className="mt-2 pt-2 border-t border-white/5 text-[9px] text-purple-500/70 font-mono truncate">
                                📄 {node.metadata.path}
                            </div>
                        )}
                    </div>
                );
            })}

            <NodeInspector
                node={selectedNode}
                onClose={() => setSelectedNodeId(null)}
                onFork={handleFork}
            />
        </div>
    );
}
