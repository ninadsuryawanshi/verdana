import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Activity, ArrowRight, Zap, Database, Lock, Eye, CheckCircle2 } from 'lucide-react';

const Landing: React.FC = () => {
  return (
    <div className="min-h-screen bg-cyber-dark text-white selection:bg-cyber-neon/30 overflow-hidden font-sans relative">
      
      {/* Animated Background Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40vw] h-[40vw] bg-cyber-neon/20 rounded-full blur-[120px] mix-blend-screen animate-blob pointer-events-none" />
      <div className="absolute top-[20%] right-[-10%] w-[30vw] h-[30vw] bg-cyber-purple/20 rounded-full blur-[120px] mix-blend-screen animate-blob animation-delay-2000 pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[20%] w-[35vw] h-[35vw] bg-cyber-pink/10 rounded-full blur-[120px] mix-blend-screen animate-blob animation-delay-4000 pointer-events-none" />
      
      {/* Grid Pattern overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0zNiAzNHYtNGgtMnY0aC00djJoNHY0aDJ2LTRoNHYtMmgtNHptMC0zMFYwaC0ydjRoLTR2Mmg0djRoMnYtNGg0VjJoLTR6bS0zMCAwdjRoMnYtNGg0VjJoLTRWMGgtMnYyaC00djJoNHptMCAzMHYtNGgydjRoNHYyaC00djRoLTJ2LTRoLTR2LTJoNHoiIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyIvPjwvZz48L3N2Zz4=')] opacity-20 pointer-events-none" />

      {/* Hero Section */}
      <div className="relative pt-40 pb-32 px-6 z-10 flex flex-col items-center justify-center min-h-[90vh]">
        <div className="max-w-6xl mx-auto text-center relative w-full">
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyber-neon/10 border border-cyber-neon/30 text-cyber-neon text-sm font-bold font-mono uppercase tracking-widest mb-12 shadow-[0_0_15px_rgba(0,240,255,0.2)] animate-pulse-glow">
            <Zap className="w-4 h-4 fill-cyber-neon" />
            <span>FairAudit AI Core v2.0</span>
          </div>
          
          <h1 className="text-6xl md:text-8xl lg:text-[10rem] font-display font-black tracking-tighter mb-8 leading-[0.85] uppercase">
            <span className="text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">Algorithm</span> <br />
            <span className="gradient-text">Justice.</span>
          </h1>
          
          <p className="text-lg md:text-2xl text-slate-300 max-w-3xl mx-auto mb-14 leading-relaxed font-light">
            The next-generation infrastructure to <strong className="text-white font-bold">detect</strong>, <strong className="text-white font-bold">mitigate</strong>, and <strong className="text-white font-bold">monitor</strong> algorithmic bias across your entire machine learning lifecycle. Built for high-stakes AI.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link to="/scan" className="btn-primary px-10 py-5 text-lg w-full sm:w-auto flex items-center justify-center gap-3">
              Start Scanning
              <ArrowRight className="w-5 h-5 animate-bounce-x" />
            </Link>
            <Link to="/audit" className="px-10 py-5 rounded-xl bg-cyber-card border border-cyber-border text-white font-bold hover:bg-white/5 hover:border-cyber-purple/50 transition-all w-full sm:w-auto flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.5)]">
              Audit Model
            </Link>
          </div>
        </div>
        
        {/* Floating Code Snippet / Decorator */}
        <div className="absolute left-[5%] top-[20%] hidden lg:block animate-float">
          <div className="glass-panel p-4 rounded-xl font-mono text-xs text-cyber-neon/70 w-64 border-l-4 border-l-cyber-neon">
            <p>import fairscan</p>
            <p>auditor = FairnessAuditor()</p>
            <p>results = auditor.run(data)</p>
            <p className="text-cyber-green mt-2">{'// pass: 98% DP'}</p>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="max-w-7xl mx-auto px-6 py-24 relative z-10">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-display font-bold mb-4 text-glow">The Pipeline of Fairness</h2>
          <p className="text-slate-400 font-mono">End-to-end tooling for ethical AI deployment.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          <FeatureCard 
            step="01"
            icon={<Database className="w-8 h-8" />}
            title="Dataset Scanning"
            description="Identify representation gaps and label bias before you even train your model using advanced heuristics."
            color="neon"
          />
          <FeatureCard 
            step="02"
            icon={<ShieldCheck className="w-8 h-8" />}
            title="Bias Mitigation"
            description="Apply state-of-the-art algorithms like Reweighing and Threshold Optimization to neutralize disparate impact."
            color="purple"
          />
          <FeatureCard 
            step="03"
            icon={<Activity className="w-8 h-8" />}
            title="Drift Monitoring"
            description="Continuous tracking of fairness metrics in production with automated alerts via Redis and Celery."
            color="pink"
          />
        </div>
      </div>

      {/* Trust Section */}
      <div className="py-32 relative z-10 overflow-hidden">
        <div className="absolute inset-0 bg-cyber-card/80 border-y border-cyber-border/50 backdrop-blur-md" />
        <div className="max-w-7xl mx-auto px-6 relative flex flex-col md:flex-row items-center justify-between gap-16">
          <div className="max-w-xl">
            <h2 className="text-4xl md:text-5xl font-display font-black mb-8 leading-tight">Built for <br/><span className="text-cyber-green text-glow">Compliance & Ethics.</span></h2>
            <div className="space-y-6">
              <div className="flex gap-6 items-start glass-card p-4">
                <div className="w-12 h-12 rounded-xl bg-cyber-green/10 flex items-center justify-center text-cyber-green shrink-0 shadow-[0_0_10px_rgba(0,255,136,0.2)]">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white mb-1">Enterprise Ready</h4>
                  <p className="text-slate-400 text-sm">SOC2 & GDPR compliance ready reporting for internal committees and AI regulators.</p>
                </div>
              </div>
              <div className="flex gap-6 items-start glass-card p-4">
                <div className="w-12 h-12 rounded-xl bg-cyber-purple/10 flex items-center justify-center text-cyber-purple shrink-0 shadow-[0_0_10px_rgba(176,38,255,0.2)]">
                  <Eye className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white mb-1">Radical Transparency</h4>
                  <p className="text-slate-400 text-sm">LLM-powered executive summaries powered by Claude 3.5 Sonnet to explain complex metrics.</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-6 w-full md:w-auto relative">
             {/* Glow behind stats */}
             <div className="absolute inset-0 bg-cyber-neon/5 blur-[50px] rounded-full" />
             
             <div className="p-8 rounded-3xl glass-panel relative group overflow-hidden">
                <div className="absolute top-0 right-0 w-16 h-16 bg-cyber-green/20 blur-xl group-hover:bg-cyber-green/40 transition-colors" />
                <div className="text-5xl font-black text-white mb-3 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">98%</div>
                <div className="text-xs text-cyber-green font-mono uppercase font-bold tracking-widest flex items-center gap-2"><CheckCircle2 size={12}/> Accuracy Match</div>
             </div>
             <div className="p-8 rounded-3xl glass-panel relative group overflow-hidden border-cyber-neon/30">
                <div className="absolute bottom-0 left-0 w-16 h-16 bg-cyber-neon/20 blur-xl group-hover:bg-cyber-neon/40 transition-colors" />
                <div className="text-5xl font-black text-cyber-neon mb-3 drop-shadow-[0_0_15px_rgba(0,240,255,0.5)]">12ms</div>
                <div className="text-xs text-cyber-neon font-mono uppercase font-bold tracking-widest flex items-center gap-2"><Zap size={12}/> Audit Latency</div>
             </div>
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <footer className="py-8 text-center text-slate-500 font-mono text-sm border-t border-cyber-border/30 bg-cyber-dark relative z-10">
        <p>FairAudit AI © 2026. Built for Verdana.</p>
      </footer>
    </div>
  );
};

const FeatureCard = ({ step, icon, title, description, color }: { step: string, icon: any, title: string, description: string, color: 'neon' | 'purple' | 'pink' }) => {
  const colorMap = {
    neon: 'text-cyber-neon bg-cyber-neon/10 border-cyber-neon/20 group-hover:shadow-[0_0_30px_rgba(0,240,255,0.3)]',
    purple: 'text-cyber-purple bg-cyber-purple/10 border-cyber-purple/20 group-hover:shadow-[0_0_30px_rgba(176,38,255,0.3)]',
    pink: 'text-cyber-pink bg-cyber-pink/10 border-cyber-pink/20 group-hover:shadow-[0_0_30px_rgba(255,0,85,0.3)]',
  };

  return (
    <div className="glass-card p-8 group relative flex flex-col items-start pt-12 mt-4">
      <div className="absolute top-[-20px] left-8 font-mono text-5xl font-black text-white/5 group-hover:text-white/10 transition-colors pointer-events-none">
        {step}
      </div>
      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-8 transition-all duration-500 group-hover:-translate-y-2 border ${colorMap[color]}`}>
        {icon}
      </div>
      <h3 className="text-2xl font-display font-bold mb-4 text-white">{title}</h3>
      <p className="text-slate-400 leading-relaxed flex-grow">{description}</p>
    </div>
  );
};

export default Landing;
