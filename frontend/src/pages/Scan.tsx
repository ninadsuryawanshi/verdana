import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { runScan } from '../api/api';
import type { ScanResult } from '../api/api';
import FileDropzone from '../components/FileDropzone';
import MetricGauge from '../components/MetricGauge';
import ProxyAlert from '../components/ProxyAlert';
import { useDemo } from '../demo/DemoContext';
import { Play, Loader2, Database, AlertCircle } from 'lucide-react';

const Scan: React.FC = () => {
  const { activeDemo, demoData } = useDemo();
  const [file, setFile] = useState<File | null>(null);
  const [sensitiveCols, setSensitiveCols] = useState('');
  const [labelCol, setLabelCol] = useState('');
  const [localData, setLocalData] = useState<ScanResult | null>(null);

  const scanMutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Please select a dataset file (CSV).');
      if (!sensitiveCols.trim()) throw new Error('Please enter at least one sensitive column (e.g., race, gender).');
      return runScan(file, sensitiveCols.split(',').map(s => s.trim()).filter(s => s), labelCol);
    },
    onSuccess: (data) => setLocalData(data)
  });

  // Handle Demo Mode
  useEffect(() => {
    if (activeDemo && demoData) {
      setLocalData(demoData.scan);
    } else {
      setLocalData(null);
    }
  }, [activeDemo, demoData]);

  const results = localData;

  const proxies = results?.proxy_detection 
    ? Object.entries(results.proxy_detection).flatMap(([feat, targets]) => 
        Object.entries(targets as any)
          .filter(([_, stats]: any) => stats.proxy)
          .map(([target, stats]: any) => ({
            feature: feat,
            target,
            score: stats.mi_score
          }))
      )
    : [];

  return (
    <div className="min-h-screen bg-cyber-dark p-8 pt-32 font-sans">
      <div className="max-w-6xl mx-auto relative z-10">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-display font-black text-white mb-4 text-glow">Dataset Scanner</h1>
          <p className="text-slate-400 font-mono">Upload your raw data to detect structural bias and feature proxies.</p>
        </header>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Controls */}
          <div className="lg:col-span-1 space-y-6">
            <div className="glass-panel rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-cyber-neon/5 blur-2xl rounded-full" />
              <div className="space-y-6 relative z-10">
                <FileDropzone 
                  onFileSelect={setFile} 
                  selectedFile={file} 
                  label="Dataset (CSV)" 
                />
                
                <div>
                  <label className="block text-sm font-mono font-bold text-cyber-neon mb-2 uppercase tracking-wider">Sensitive Columns</label>
                  <input 
                    type="text" 
                    placeholder="gender, race, age"
                    className="w-full bg-cyber-card/50 border border-cyber-border rounded-xl px-4 py-3 text-sm text-white focus:border-cyber-neon focus:shadow-[0_0_15px_rgba(0,240,255,0.2)] focus:outline-none transition-all"
                    value={sensitiveCols}
                    onChange={(e) => setSensitiveCols(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-mono font-bold text-cyber-purple mb-2 uppercase tracking-wider">Target Label (Optional)</label>
                  <input 
                    type="text" 
                    placeholder="income_bracket"
                    className="w-full bg-cyber-card/50 border border-cyber-border rounded-xl px-4 py-3 text-sm text-white focus:border-cyber-purple focus:shadow-[0_0_15px_rgba(176,38,255,0.2)] focus:outline-none transition-all"
                    value={labelCol}
                    onChange={(e) => setLabelCol(e.target.value)}
                  />
                </div>

                <button 
                  onClick={() => scanMutation.mutate()}
                  disabled={!file || scanMutation.isPending || !!activeDemo}
                  className="w-full py-4 rounded-xl btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-display text-lg"
                >
                  {scanMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                  {activeDemo ? 'Demo Mode Active' : 'Run Analysis'}
                </button>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-2 space-y-8">
            {!results && !scanMutation.isPending && (
              <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-cyber-border rounded-3xl p-20 text-slate-600 text-center bg-cyber-card/20">
                <Database className="w-16 h-16 mb-4 opacity-20" />
                <p className="font-mono text-sm">Run a scan or select a demo to see the results here.</p>
              </div>
            )}

            {scanMutation.isPending && (
              <div className="h-full flex flex-col items-center justify-center glass-panel rounded-3xl p-20 text-center border-cyber-neon/30">
                <Loader2 className="w-12 h-12 mb-4 animate-spin text-cyber-neon drop-shadow-[0_0_10px_rgba(0,240,255,0.8)]" />
                <h2 className="text-2xl font-display font-bold text-white mb-2 text-glow">Analyzing Dataset...</h2>
                <p className="text-slate-400 font-mono text-sm">Computing mutual information scores and representation metrics.</p>
              </div>
            )}

            {results && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="grid md:grid-cols-2 gap-8">
                  <div className="glass-panel rounded-3xl p-8 flex flex-col items-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-cyber-neon/5 to-transparent pointer-events-none" />
                    <MetricGauge score={results.health_score} label="Health Score" />
                    <p className="text-sm text-slate-400 mt-6 text-center font-mono">
                      Overall dataset health based on representation and proxy risk.
                    </p>
                  </div>
                  
                  <div className="glass-panel rounded-3xl p-8 border-cyber-purple/20">
                    <h3 className="text-xl font-display font-bold mb-6 text-glow-purple">Quick Insights</h3>
                    <div className="space-y-4">
                       <InsightItem 
                         label="Underrepresented Groups" 
                         value={Object.values(results.representation).flatMap(g => Object.values(g as any).filter((v:any) => v.underrepresented)).length} 
                         type="alert"
                       />
                       <InsightItem 
                         label="Proxy Features Detected" 
                         value={proxies.length} 
                         type="warning"
                       />
                    </div>
                  </div>
                </div>

                {results.label_bias && Object.keys(results.label_bias).length > 0 && (
                  <div className="glass-panel rounded-3xl p-8 border-cyber-neon/20">
                    <h3 className="text-xl font-display font-bold mb-6 text-glow">Label Distribution Bias</h3>
                    <div className="grid gap-4">
                      {Object.entries(results.label_bias).map(([group, stats]: any) => (
                         <div key={group} className="flex justify-between items-center p-4 bg-cyber-card/50 rounded-xl border border-cyber-border hover:border-cyber-neon/50 transition-colors">
                           <span className="font-mono text-sm text-cyber-neon uppercase">{group}</span>
                           <span className="font-mono text-sm text-slate-300">
                             {typeof stats === 'object' ? Object.entries(stats).map(([k,v]) => `${k}: ${v}`).join(' | ') : String(stats)}
                           </span>
                         </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Demographic Representation Detail */}
                <div className="glass-panel rounded-3xl p-8 border-cyber-pink/20">
                  <h3 className="text-xl font-display font-bold mb-6 text-glow-purple">Demographic Representation</h3>
                  <div className="space-y-6">
                    {Object.entries(results.representation).map(([attr, groups]: [string, any]) => {
                      const total = Object.values(groups).reduce((sum: number, g: any) => sum + g.count, 0);
                      return (
                        <div key={attr} className="bg-cyber-dark/40 rounded-xl p-5 border border-cyber-border">
                          <h4 className="text-lg font-mono text-cyber-pink mb-4 capitalize">{attr} Breakdown</h4>
                          <div className="space-y-4">
                            {Object.entries(groups).map(([group, stats]: [string, any]) => {
                              const percentage = ((stats.count / total) * 100).toFixed(1);
                              return (
                                <div key={group}>
                                  <div className="flex justify-between text-sm font-mono mb-1">
                                    <span className="text-slate-300">{group} {stats.underrepresented && <span className="text-amber-500 text-xs ml-2 border border-amber-500/30 px-1.5 rounded-full bg-amber-500/10">Underrepresented</span>}</span>
                                    <span className="text-cyber-neon">{percentage}% <span className="text-slate-500 text-xs ml-1">({stats.count})</span></span>
                                  </div>
                                  <div className="w-full bg-cyber-card rounded-full h-2 overflow-hidden border border-cyber-border">
                                    <div 
                                      className={`h-2 rounded-full ${stats.underrepresented ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]' : 'bg-cyber-neon shadow-[0_0_10px_rgba(0,240,255,0.5)]'}`}
                                      style={{ width: `${percentage}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <ProxyAlert proxies={proxies} />
              </div>
            )}

            {scanMutation.isError && (
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-6 flex items-center gap-4 text-rose-400">
                <AlertCircle className="w-6 h-6" />
                <p>Error running scan: {(scanMutation.error as any).message}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const InsightItem = ({ label, value, type }: { label: string, value: number, type: 'alert' | 'warning' | 'info' }) => (
  <div className="flex items-center justify-between p-4 bg-cyber-card/50 rounded-2xl border border-cyber-border/80">
    <span className="text-xs font-mono text-slate-300 uppercase tracking-wider">{label}</span>
    <span className={`text-2xl font-black font-display drop-shadow-md ${value > 0 ? (type === 'alert' ? 'text-cyber-pink' : 'text-amber-500') : 'text-cyber-green'}`}>
      {value}
    </span>
  </div>
);

export default Scan;
