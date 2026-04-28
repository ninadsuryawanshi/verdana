import React from 'react';
import { ShieldAlert, ArrowRight, ShieldCheck } from 'lucide-react';

interface ProxyAlertProps {
  proxies: { feature: string; target: string; score: number }[];
}

const ProxyAlert: React.FC<ProxyAlertProps> = ({ proxies }) => {
  if (proxies.length === 0) {
    return (
      <div className="w-full bg-cyber-green/10 border border-cyber-green/20 rounded-2xl p-6 flex items-center gap-3 text-cyber-green">
        <ShieldCheck className="w-6 h-6" />
        <h3 className="text-lg font-bold">No Proxy Features Detected</h3>
      </div>
    );
  }

  return (
    <div className="w-full bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-4 text-amber-500">
        <ShieldAlert className="w-6 h-6" />
        <h3 className="text-lg font-bold">Proxy Detection Warning</h3>
      </div>
      <p className="text-sm text-amber-200/70 mb-4 leading-relaxed">
        The following features show high mutual information with sensitive attributes. 
        Using these features may inadvertently introduce bias into your model even if 
        protected attributes are removed.
      </p>
      <div className="grid gap-3">
        {proxies.map((p, idx) => (
          <div key={idx} className="flex items-center justify-between bg-amber-500/5 p-3 rounded-xl border border-amber-500/10">
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-bold text-amber-400">{p.feature}</span>
              <ArrowRight className="w-4 h-4 text-amber-600" />
              <span className="text-sm text-amber-500/80">{p.target}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-600 font-medium uppercase tracking-tighter">MI Score</span>
              <span className="font-mono text-sm font-bold text-amber-400">{p.score.toFixed(3)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProxyAlert;
