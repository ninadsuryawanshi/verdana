import React, { useState } from 'react';
import MetricGauge from '../components/MetricGauge';
import GroupBarChart from '../components/GroupBarChart';

const Playground: React.FC = () => {
  const [bias, setBias] = useState(0.2);
  const [threshold, setThreshold] = useState(0.1);

  // Simulated fairness metrics
  const privilegedRate = 0.8 - bias;
  const unprivilegedRate = 0.8 + bias;
  const fairnessScore = 100 - Math.abs(bias) * 100;

  return (
    <div className="min-h-screen bg-cyber-dark p-8 pt-32 flex flex-col items-center font-sans">
      <h1 className="text-4xl font-display font-black text-white mb-4 text-glow">Fairness Playground</h1>
      <p className="text-slate-400 font-mono mb-12 max-w-xl text-center">Experiment with bias mitigation strategies in real time. Adjust the sliders to see how fairness metrics and group outcomes change instantly.</p>
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-12 mb-16">
        <div className="glass-panel rounded-3xl p-8 border border-cyber-border shadow-[0_0_30px_rgba(0,240,255,0.1)] flex flex-col items-center">
          <MetricGauge score={fairnessScore} label="Fairness Score" size={200} />
          <div className="mt-8 w-full">
            <label className="block text-cyber-neon font-mono font-bold text-sm uppercase tracking-wider mb-2">Bias Level</label>
            <input type="range" min="0" max="0.5" step="0.01" value={bias} onChange={e => setBias(Number(e.target.value))} className="w-full accent-cyber-neon" />
            <div className="flex justify-between text-xs text-slate-500 font-mono mt-1">
              <span>0 (None)</span>
              <span>0.5 (High)</span>
            </div>
          </div>
          <div className="mt-8 w-full">
            <label className="block text-cyber-green font-mono font-bold text-sm uppercase tracking-wider mb-2">Mitigation Threshold</label>
            <input type="range" min="0" max="0.5" step="0.01" value={threshold} onChange={e => setThreshold(Number(e.target.value))} className="w-full accent-cyber-green" />
            <div className="flex justify-between text-xs text-slate-500 font-mono mt-1">
              <span>0</span>
              <span>0.5</span>
            </div>
          </div>
        </div>
        <div className="glass-panel rounded-3xl p-8 border border-cyber-border shadow-[0_0_30px_rgba(176,38,255,0.1)] flex flex-col items-center">
          <GroupBarChart 
            label="Positive Rate by Group"
            data={[
              { group: 'Privileged', value: privilegedRate * 100 },
              { group: 'Unprivileged', value: unprivilegedRate * 100 }
            ]}
          />
          <div className="mt-8 text-center text-slate-400 font-mono text-sm">
            <p>Observe how group outcomes shift as you adjust the bias and mitigation threshold. This simulates the effect of real-world bias mitigation strategies.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Playground;
