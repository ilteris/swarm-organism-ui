import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Cpu, FileText, Activity, Clock, User, GitBranch } from 'lucide-react';

export function NodeInspector({ node, onClose, onFork }) {
    if (!node) return null;

    const isDecision = node.type === 'decision';
    const metadata = node.metadata || {};

    return (
        <AnimatePresence>
            <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed right-0 top-0 h-full w-96 bg-[#0a0a0f]/95 border-l border-white/10 backdrop-blur-xl z-[100] shadow-2xl overflow-y-auto"
            >
                <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${isDecision ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
                                {isDecision ? <Cpu size={20} /> : <FileText size={20} />}
                            </div>
                            <div>
                                <h2 className="text-sm font-bold tracking-widest uppercase text-white/50">{node.type}</h2>
                                <p className="text-xs font-mono text-white/30 truncate w-48">{node.id}</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-white/5 rounded-full text-white/50 transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="space-y-8">
                        {/* Title Section */}
                        <section>
                            <label className="text-[10px] font-bold uppercase tracking-widest text-blue-500/70 mb-2 block">Identity</label>
                            <h3 className="text-lg font-medium text-white leading-tight">
                                {isDecision ? (metadata.role || 'Agent Decision') : (metadata.path?.split('/').pop() || 'Artifact')}
                            </h3>
                        </section>

                        {/* Label/Reasoning Section */}
                        <section className="bg-white/5 rounded-xl p-4 border border-white/5">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-blue-500/70 mb-2 block">Core Logic</label>
                            <p className="text-sm text-gray-300 leading-relaxed italic">
                                "{node.label}"
                            </p>
                        </section>

                        {/* Metadata Grid */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-white/2 p-3 rounded-lg border border-white/5">
                                <label className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-white/30 mb-1">
                                    <User size={10} /> Agent
                                </label>
                                <p className="text-xs text-white font-mono truncate">{metadata.agent || 'SYSTEM'}</p>
                            </div>
                            <div className="bg-white/2 p-3 rounded-lg border border-white/5">
                                <label className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-white/30 mb-1">
                                    <Activity size={10} /> Status
                                </label>
                                <p className={`text-xs font-bold uppercase ${metadata.status === 'approved' ? 'text-green-500' : 'text-amber-500'}`}>
                                    {metadata.status || 'pending'}
                                </p>
                            </div>
                        </div>

                        {/* Detailed Reasoning Trace (if decision) */}
                        {isDecision && (
                            <section>
                                <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-blue-500/70 mb-3">
                                    <Clock size={12} /> Temporal Context
                                </label>
                                <div className="text-[11px] text-white/40 font-mono space-y-2">
                                    <div className="flex justify-between border-b border-white/5 pb-2">
                                        <span>Timestamp:</span>
                                        <span className="text-white/60">{new Date(metadata.timestamp).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-white/5 pb-2">
                                        <span>Mission ID:</span>
                                        <span className="text-white/60 truncate ml-4">{metadata.mission_id || 'EPH-GLOBAL'}</span>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Path Section (if artifact) */}
                        {!isDecision && metadata.path && (
                            <section>
                                <label className="text-[10px] font-bold uppercase tracking-widest text-purple-500/70 mb-2 block">Location</label>
                                <p className="text-xs bg-black/40 p-3 rounded font-mono text-purple-300 break-all border border-purple-500/10">
                                    {metadata.path}
                                </p>
                            </section>
                        )}
                    </div>
                </div>

                {/* Simulation Controls */}
                <div className="absolute bottom-6 left-6 right-6">
                    <button
                        onClick={() => onFork?.(node)}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-900/20 active:scale-95 group"
                    >
                        <GitBranch size={14} className="group-hover:rotate-12 transition-transform" />
                        FORK SIMULATION
                    </button>
                    <p className="text-[9px] text-center text-white/20 mt-3 font-mono">
                        GENERATES ETHEREAL CAUSAL BRANCHES
                    </p>
                </div>

                {/* Footer decorator */}
                <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 opacity-30" />
            </motion.div>
        </AnimatePresence>
    );
}
