import React from 'react';
import { CheckCircle2, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import type { MetricResult } from '../api/api';

interface FairnessTableProps {
  metrics: MetricResult[];
  comparisonMetrics?: MetricResult[];
  title?: string;
}

const StatusBadge = ({ passed }: { passed: boolean }) => (
  passed ? (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyber-green/10 text-cyber-green border border-cyber-green/30 shadow-[0_0_10px_rgba(0,255,136,0.1)]">
      <CheckCircle2 className="w-3.5 h-3.5" />
      PASS
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyber-pink/10 text-cyber-pink border border-cyber-pink/30 shadow-[0_0_10px_rgba(255,0,85,0.1)]">
      <AlertCircle className="w-3.5 h-3.5" />
      FAIL
    </span>
  )
);

const FairnessTable: React.FC<FairnessTableProps> = ({ metrics, comparisonMetrics, title }) => {
  return (
    <div className="w-full glass-card overflow-hidden">
      {title && (
        <div className="px-6 py-4 border-b border-cyber-border/50 bg-cyber-card/50">
          <h3 className="text-lg font-display font-bold text-white tracking-wide">{title}</h3>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-cyber-card text-cyber-neon font-mono text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 font-medium">Metric</th>
              <th className="px-6 py-3 font-medium">{comparisonMetrics ? 'Before' : 'Value'}</th>
              {comparisonMetrics && <th className="px-6 py-3 font-medium">After</th>}
              <th className="px-6 py-3 font-medium">Threshold</th>
              <th className="px-6 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {metrics.map((m, idx) => {
              const comp = comparisonMetrics?.[idx];
              const isImproved = comp && Math.abs(comp.value) < Math.abs(m.value);
              const isWorse = comp && Math.abs(comp.value) > Math.abs(m.value);

              return (
                <tr key={idx} className="hover:bg-white/5 transition-colors group">
                  <td className="px-6 py-4">
                    <span className="text-sm font-medium text-slate-200">
                      {m.name.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono text-sm">
                    {m.value.toFixed(4)}
                  </td>
                  {comp && (
                    <td className="px-6 py-4 font-mono text-sm flex items-center gap-2">
                      <span className={isImproved ? 'text-cyber-green drop-shadow-[0_0_5px_rgba(0,255,136,0.5)]' : isWorse ? 'text-cyber-pink drop-shadow-[0_0_5px_rgba(255,0,85,0.5)]' : ''}>
                        {comp.value.toFixed(4)}
                      </span>
                      {isImproved && <TrendingUp className="w-3 h-3 text-cyber-green" />}
                      {isWorse && <TrendingDown className="w-3 h-3 text-cyber-pink" />}
                    </td>
                  )}
                  <td className="px-6 py-4 font-mono text-sm text-slate-500">
                    ±{m.threshold}
                  </td>
                  <td className="px-6 py-4">
                    {comp ? (
                      <div className="flex items-center gap-2">
                        <StatusBadge passed={m.passed} />
                        <span className="text-slate-500 font-mono text-xs">→</span>
                        <StatusBadge passed={comp.passed} />
                      </div>
                    ) : (
                      <StatusBadge passed={m.passed} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default FairnessTable;
