import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { runAudit, getExplanation, getReport, runMitigate } from '../api/api';
import type { AuditReport } from '../api/api';
import FileDropzone from '../components/FileDropzone';
import FairnessTable from '../components/FairnessTable';
import GroupBarChart from '../components/GroupBarChart';
import MetricGauge from '../components/MetricGauge';
import { useDemo } from '../demo/DemoContext';
import {
  Play, Download, BrainCircuit, Loader2, ShieldCheck,
  ChevronDown, ChevronUp, Sparkles, Scale, Zap, AlertTriangle
} from 'lucide-react';

const calculateFairnessScore = (report: AuditReport) => {
  if (!report || !report.metrics) return 0;
  const diffMetrics = report.metrics.filter(m => m.name.includes('difference'));
  if (diffMetrics.length === 0) return 100;
  const avgDiff = diffMetrics.reduce((acc, m) => acc + Math.abs(m.value), 0) / diffMetrics.length;
  return Math.max(0, Math.round((1 - avgDiff) * 100));
};

const AuditPage: React.FC = () => {
  const { activeDemo, demoData } = useDemo();
  const [file, setFile] = useState<File | null>(null);
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [yTrueCol, setYTrueCol] = useState('');
  const [sensitiveCols, setSensitiveCols] = useState('');

  const [explanation, setExplanation] = useState<string | null>(null);
  const [auditId, setAuditId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [showMitigation, setShowMitigation] = useState(false);
  const [strategy, setStrategy] = useState('reweigher');
  const [mitigationResult, setMitigationResult] = useState<{ before: AuditReport; after: AuditReport; strategy: string } | null>(null);
  const [localAuditData, setLocalAuditData] = useState<AuditReport[] | null>(null);

  const auditMutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Please upload a test dataset (CSV).');
      if (!modelFile) throw new Error('Please upload a model file (.pkl).');
      if (!yTrueCol.trim()) throw new Error('Please enter the Label Column name.');
      if (!sensitiveCols.trim()) throw new Error('Please enter at least one Sensitive Attribute.');
      return runAudit(file, modelFile, yTrueCol, sensitiveCols.split(',').map(s => s.trim()).filter(s => s));
    },
    onSuccess: (data: AuditReport[]) => {
      setLocalAuditData(data);
      if (data.length > 0) setAuditId(data[0].audit_id || 'demo-id');
    }
  });

  // Handle Demo Mode
  useEffect(() => {
    if (activeDemo && demoData) {
      setLocalAuditData(demoData.audit);
      setAuditId('demo-id'); // Use a mock ID for demo
    } else {
      setLocalAuditData(null);
      setAuditId(null);
      setExplanation(null);
      setMitigationResult(null);
    }
  }, [activeDemo, demoData]);

  const mitigateMutation = useMutation({
    mutationFn: () => {
      if (!file || !modelFile) throw new Error('Files required');
      return runMitigate(file, modelFile, yTrueCol, sensitiveCols.split(','), strategy);
    },
    onSuccess: (data) => setMitigationResult(data)
  });

  const explainMutation = useMutation({
    mutationFn: () => {
      if (!auditId) throw new Error('Audit ID required');
      return getExplanation(auditId);
    },
    onSuccess: (summary: string) => setExplanation(summary)
  });

  const handleDownload = async () => {
    if (!auditId) return;
    if (activeDemo) {
      setToastMsg("PDF Report generation is disabled in Demo Mode.");
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }
    const blob = await getReport(auditId, 'pdf');
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `audit_report_${auditId}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="min-h-screen bg-cyber-dark p-8 pt-32 pb-32 font-sans relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-[20%] left-[10%] w-[30vw] h-[30vw] bg-cyber-purple/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-display font-black text-white mb-4 text-glow">Model Auditor</h1>
          <p className="text-slate-400 font-mono">Evaluate algorithmic fairness across protected attributes.</p>
        </header>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Controls Panel */}
          <div className="lg:col-span-1 space-y-6">
            <div className="glass-panel rounded-3xl p-6 space-y-6 relative overflow-hidden border-cyber-purple/20">
              <div className="absolute inset-0 bg-gradient-to-br from-cyber-purple/5 to-transparent pointer-events-none" />
              <div className="relative z-10 space-y-6">
                <FileDropzone onFileSelect={setFile} selectedFile={file} label="Test Dataset (CSV)" />
                <FileDropzone
                  onFileSelect={setModelFile}
                  selectedFile={modelFile}
                  label="Model File (.pkl)"
                  accept={{ 'application/octet-stream': ['.pkl'] }}
                />

                <div>
                  <label className="block text-sm font-mono font-bold text-cyber-neon mb-2 uppercase tracking-wider">Label Column</label>
                  <input
                    type="text"
                    className="w-full bg-cyber-card/50 border border-cyber-border rounded-xl px-4 py-3 text-sm text-white focus:border-cyber-neon focus:shadow-[0_0_15px_rgba(0,240,255,0.2)] outline-none transition-all"
                    value={yTrueCol}
                    onChange={(e) => setYTrueCol(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-mono font-bold text-cyber-purple mb-2 uppercase tracking-wider">Sensitive Attributes</label>
                  <input
                    type="text"
                    placeholder="e.g. gender, race"
                    className="w-full bg-cyber-card/50 border border-cyber-border rounded-xl px-4 py-3 text-sm text-white focus:border-cyber-purple focus:shadow-[0_0_15px_rgba(176,38,255,0.2)] outline-none transition-all"
                    value={sensitiveCols}
                    onChange={(e) => setSensitiveCols(e.target.value)}
                  />
                </div>

                <button
                  onClick={() => auditMutation.mutate()}
                  disabled={!file || !modelFile || auditMutation.isPending || !!activeDemo}
                  title={activeDemo ? "Disabled in Demo Mode" : (!file || !modelFile ? "Files required" : "Run Audit")}
                  className="w-full py-4 rounded-xl btn-primary disabled:opacity-50 flex items-center justify-center gap-2 font-display text-lg mt-4"
                >
                  {auditMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                  {activeDemo ? 'Demo Mode Active' : 'Run Audit'}
                </button>
              </div>
            </div>
          </div>

          {/* Results Area */}
          <div className="lg:col-span-3 space-y-12">
            {auditMutation.isPending && (
              <div className="h-[400px] flex flex-col items-center justify-center glass-panel rounded-3xl border-cyber-purple/30">
                <ShieldCheck className="w-16 h-16 text-cyber-purple mb-6 animate-pulse drop-shadow-[0_0_15px_rgba(176,38,255,0.8)]" />
                <h2 className="text-2xl font-display font-bold text-white mb-2 text-glow-purple">Evaluating fairness metrics...</h2>
                <p className="text-slate-400 font-mono text-sm">Processing model predictions against sensitive groups.</p>
              </div>
            )}

            {localAuditData && (
              <div className="space-y-12">
                {localAuditData.map((report: AuditReport, idx: number) => (
                  <div key={idx} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <h2 className="text-3xl font-display font-black text-white flex items-center gap-3">
                        <span className="text-cyber-neon font-mono uppercase text-sm tracking-widest mt-1">Attribute</span> {report.attribute}
                      </h2>
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => explainMutation.mutate()}
                          disabled={explainMutation.isPending}
                          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyber-purple/10 hover:bg-cyber-purple/20 text-cyber-purple text-sm font-bold border border-cyber-purple/30 disabled:opacity-50 transition-all hover:shadow-[0_0_15px_rgba(176,38,255,0.3)]"
                        >
                          <BrainCircuit className="w-4 h-4" />
                          {explainMutation.isPending ? 'Analyzing...' : 'AI Explanation'}
                        </button>
                        <button
                          onClick={handleDownload}
                          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyber-green/10 hover:bg-cyber-green/20 text-cyber-green text-sm font-bold border border-cyber-green/30 transition-all hover:shadow-[0_0_15px_rgba(0,255,136,0.3)]"
                        >
                          <Download className="w-4 h-4" />
                          Download PDF
                        </button>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8">
                      <FairnessTable metrics={report.metrics} title="Fairness Performance" />
                      <GroupBarChart
                        label="Positive Rate by Group"
                        data={[
                          { group: String(report.privileged_group), value: (report.metrics[0]?.details?.privileged_rate || 0) * 100 },
                          { group: String(report.unprivileged_group), value: (report.metrics[0]?.details?.unprivileged_rate || 0) * 100 }
                        ]}
                      />
                    </div>

                    {explanation && (
                      <div className="glass-panel border-cyber-purple/50 rounded-3xl p-8 relative overflow-hidden shadow-[0_0_30px_rgba(176,38,255,0.15)]">
                        <div className="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-cyber-neon to-cyber-purple" />
                        <h3 className="text-xl font-display font-bold text-cyber-purple mb-4 flex items-center gap-2 text-glow-purple">
                          <BrainCircuit className="w-6 h-6" />
                          AI Executive Summary
                        </h3>
                        <div className="text-slate-300 leading-relaxed border-l-2 border-white/10 pl-6 py-2 space-y-4 font-sans text-sm">
                          {explanation.split('\n').map((line, i) => {
                            if (!line.trim()) return null;
                            if (line.startsWith('### ')) return <h4 key={i} className="text-lg font-bold text-white mt-4">{line.replace('### ', '')}</h4>;
                            if (line.startsWith('## ')) return <h4 key={i} className="text-xl font-bold text-cyber-neon mb-2">{line.replace('## ', '')}</h4>;
                            if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc marker:text-cyber-purple">{line.replace('- ', '').replace(/\*\*(.*?)\*\*/g, '$1')}</li>;
                            // Bold formatting helper for inline text
                            const formattedLine = line.split(/(\*\*.*?\*\*)/).map((part, j) => 
                              part.startsWith('**') && part.endsWith('**') 
                                ? <strong key={j} className="text-white font-bold">{part.slice(2, -2)}</strong> 
                                : part
                            );
                            return <p key={i}>{formattedLine}</p>;
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* Mitigation Section */}
                <div className="pt-8 border-t border-cyber-border">
                  <button
                    onClick={() => setShowMitigation(!showMitigation)}
                    className="w-full flex items-center justify-between p-6 glass-card group border-cyber-pink/30 hover:border-cyber-pink/60 hover:shadow-[0_0_20px_rgba(255,0,85,0.15)]"
                  >
                    <div className="flex items-center gap-4 text-white">
                      <div className="w-12 h-12 rounded-xl bg-cyber-pink/10 flex items-center justify-center text-cyber-pink border border-cyber-pink/20 group-hover:scale-110 transition-transform">
                        <Scale className="w-6 h-6" />
                      </div>
                      <div className="text-left">
                        <h3 className="text-xl font-display font-bold">Bias Mitigation Strategies</h3>
                        <p className="text-sm font-mono text-slate-400 mt-1">Apply algorithms to neutralize detected bias.</p>
                      </div>
                    </div>
                    {showMitigation ? <ChevronUp className="text-cyber-pink" /> : <ChevronDown className="text-slate-500 group-hover:text-cyber-pink transition-colors" />}
                  </button>

                  {showMitigation && (
                    <div className="mt-6 p-8 glass-panel border-cyber-pink/20 rounded-3xl space-y-8 animate-in slide-in-from-top-4">
                      <div className="grid md:grid-cols-3 gap-6">
                        <StrategyCard
                          id="reweigher"
                          title="Reweigh"
                          desc="Assign weights to training instances to balance representation."
                          active={strategy === 'reweigher'}
                          onClick={() => setStrategy('reweigher')}
                        />
                        <StrategyCard
                          id="threshold_optimizer"
                          title="Threshold Calibration"
                          desc="Optimize per-group classification thresholds."
                          active={strategy === 'threshold_optimizer'}
                          onClick={() => setStrategy('threshold_optimizer')}
                        />
                        <StrategyCard
                          id="fairness_constraint"
                          title="Fairness Constraint"
                          desc="In-processing constraint to optimize fairness metrics."
                          active={strategy === 'fairness_constraint'}
                          onClick={() => setStrategy('fairness_constraint')}
                          disabled
                        />
                      </div>

                      <div className="flex justify-center">
                        <button
                          onClick={() => mitigateMutation.mutate()}
                          disabled={mitigateMutation.isPending || !!activeDemo}
                          title={activeDemo ? "Disabled in Demo Mode" : "Apply Mitigation"}
                          className="px-10 py-4 rounded-xl bg-gradient-to-r from-cyber-pink to-cyber-purple hover:opacity-90 text-white font-display font-bold text-lg flex items-center gap-3 transition-all shadow-[0_0_20px_rgba(255,0,85,0.4)] hover:shadow-[0_0_30px_rgba(176,38,255,0.6)] hover:scale-105 active:scale-95"
                        >
                          {mitigateMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                          {activeDemo ? 'Mitigation disabled in Demo' : 'Apply Mitigation'}
                        </button>
                      </div>

                      {mitigationResult && (
                        <div className="pt-12 border-t border-slate-800 animate-in fade-in duration-1000">
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold mb-8 uppercase tracking-widest">
                            <Zap className="w-3 h-3" />
                            Mitigation Applied — {mitigationResult.strategy.replace(/_/g, ' ')}
                          </div>

                          <div className="grid md:grid-cols-2 gap-12 mb-12">
                            <div className="flex flex-col items-center gap-4">
                              <MetricGauge score={calculateFairnessScore(mitigationResult.before)} label="Original Score" size={180} />
                              <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter">Pre-Mitigation</span>
                            </div>
                            <div className="flex flex-col items-center gap-4">
                              <MetricGauge score={calculateFairnessScore(mitigationResult.after)} label="Mitigated Score" size={180} />
                              <span className="text-sm font-medium text-emerald-500 uppercase tracking-tighter">Post-Mitigation</span>
                            </div>
                          </div>

                          <FairnessTable
                            title="Comparative Fairness Metrics"
                            metrics={mitigationResult.before.metrics}
                            comparisonMetrics={mitigationResult.after.metrics}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {!localAuditData && !auditMutation.isPending && (
              <div className="h-[400px] flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-3xl text-slate-600">
                <ShieldCheck className="w-16 h-16 mb-4 opacity-20" />
                <p>Configure and run an audit or select a demo.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-8 right-8 z-50 bg-rose-500/10 border border-rose-500 text-rose-400 px-6 py-4 rounded-xl shadow-lg flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <AlertTriangle className="w-5 h-5" />
          <span className="font-bold">{toastMsg}</span>
        </div>
      )}
    </div>
  );
};

const StrategyCard = ({ title, desc, active, onClick, disabled }: any) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`
      text-left p-6 rounded-2xl border transition-all relative overflow-hidden
      ${active ? 'bg-cyber-pink/10 border-cyber-pink shadow-[0_0_20px_rgba(255,0,85,0.2)]' : 'bg-cyber-card/40 border-cyber-border hover:border-cyber-pink/50'}
      ${disabled ? 'opacity-30 cursor-not-allowed grayscale' : 'cursor-pointer'}
    `}
  >
    {active && (
      <div className="absolute top-0 right-0 w-16 h-16 bg-cyber-pink/20 blur-xl pointer-events-none" />
    )}
    {active && (
      <div className="absolute top-4 right-4 w-5 h-5 rounded-full border-2 border-cyber-pink flex items-center justify-center shadow-[0_0_10px_rgba(255,0,85,0.5)]">
        <div className="w-2.5 h-2.5 rounded-full bg-cyber-pink animate-pulse" />
      </div>
    )}
    <h4 className="text-white font-display font-bold text-lg mb-2 relative z-10">{title}</h4>
    <p className="text-sm font-mono text-slate-400 leading-relaxed relative z-10">{desc}</p>
  </button>
);

export default AuditPage;
