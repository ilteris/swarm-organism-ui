import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { PanelSoundEffects } from '../utils/SoundEffects';

export function OrganismCanvas({ stateUrl }) {
    const [nodes, setNodes] = useState([]);
    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const canvasRef = useRef(null);
    const soundRef = useRef(null);
    const linksRef = useRef([]);

    // Initial Fetch - with guard against StrictMode double-fetch
    const fetchedRef = useRef(false);
    useEffect(() => {
        if (fetchedRef.current) return;
        fetchedRef.current = true;

        const fetchData = async () => {
            try {
                console.log("Fetching state from:", stateUrl);
                const response = await fetch(stateUrl);
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                const data = await response.json();
                console.log("Received data:", data);

                // Initialize nodes with positions spread around center
                const centerX = window.innerWidth / 2;
                const centerY = window.innerHeight / 2;
                const spread = 200;

                const initializedNodes = data.nodes.map((node, index) => {
                    const angle = (index / data.nodes.length) * Math.PI * 2;
                    const radius = spread * (0.5 + Math.random() * 0.5);
                    const x = centerX + Math.cos(angle) * radius;
                    const y = centerY + Math.sin(angle) * radius;
                    console.log(`Node ${node.id} initial position:`, { x, y });
                    return {
                        ...node,
                        x,
                        y,
                        vx: 0,
                        vy: 0,
                        mass: node.mass || 1.0,
                        damping: node.damping || 0.92
                    };
                });

                console.log("Setting nodes:", initializedNodes.length);
                setNodes(initializedNodes);
                setLinks(data.links || []);
                setLoading(false);
            } catch (err) {
                console.error("Failed to fetch Organism state:", err);
                setError(err.message);
                setLoading(false);
            }
        };

        fetchData();
        try {
            soundRef.current = new PanelSoundEffects();
            if (soundRef.current.initialize) soundRef.current.initialize();
        } catch (e) {
            console.warn("Sound initialization failed:", e);
        }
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

                    // Attraction to Links (Springs)
                    currentLinks.forEach(link => {
                        if (link.source !== n1.id && link.target !== n1.id) return;
                        const otherId = link.source === n1.id ? link.target : link.source;
                        const other = physicsNodes.find(n => n.id === otherId);
                        if (!other) return;

                        const dx = other.x - n1.x;
                        const dy = other.y - n1.y;
                        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                        const strength = 0.003;
                        const targetDist = 350;  // Much larger target distance
                        const force = (dist - targetDist) * strength;

                        fx1 += (dx / dist) * force;
                        fy1 += (dy / dist) * force;
                    });

                    // WEAK center gravity
                    const centerX = window.innerWidth / 2;
                    const centerY = window.innerHeight / 2;
                    fx1 += (centerX - n1.x) * 0.001;
                    fy1 += (centerY - n1.y) * 0.001;

                    // Apply forces to velocity
                    n1.vx = (n1.vx || 0) + fx1 / mass1;
                    n1.vy = (n1.vy || 0) + fy1 / mass1;

                    // Strong damping for stability
                    n1.vx *= 0.85;
                    n1.vy *= 0.85;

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
        if (soundRef.current?.playRandomized) {
            soundRef.current.playRandomized(0.05, 1.2);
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
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {links.map(link => {
                    const source = renderNodes.find(n => n.id === link.source);
                    const target = renderNodes.find(n => n.id === link.target);
                    if (!source || !target) return null;
                    return (
                        <line
                            key={link.id}
                            ref={el => { if (el) linkElementsRef.current[link.id] = el; }}
                            x1={source.x}
                            y1={source.y}
                            x2={target.x}
                            y2={target.y}
                            stroke={link.type === 'causal' ? '#3b82f6' : '#ffffff'}
                            strokeWidth={link.type === 'causal' ? 2 : 1}
                            strokeOpacity={0.2}
                        />
                    );
                })}
            </svg>

            {renderNodes.map(node => (
                <div
                    key={node.id}
                    ref={el => { if (el) nodeElementsRef.current[node.id] = el; }}
                    className="absolute cursor-grab active:cursor-grabbing select-none hover:scale-105 hover:border-blue-400 transition-transform"
                    style={{
                        left: node.x,
                        top: node.y,
                        width: 140,
                        transform: 'translate(-50%, -50%)',
                        padding: '12px',
                        backgroundColor: node.type === 'decision' ? '#111' : '#1a1a1a',
                        border: `1px solid ${node.type === 'decision' ? '#3b82f6' : '#333'}`,
                        borderRadius: '8px',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.8)',
                    }}
                    onMouseDown={(e) => handleNodeMouseDown(node.id, e)}
                >
                    <div className="text-[9px] uppercase font-bold text-blue-500 mb-1 opacity-80">
                        {node.type}
                    </div>
                    <div className="text-[11px] font-medium text-gray-200 leading-snug break-words">
                        {node.label}
                    </div>
                    {node.metadata?.role && (
                        <div className="mt-2 pt-2 border-t border-white/5 text-[9px] text-gray-500 font-mono">
                            {node.metadata.role}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
