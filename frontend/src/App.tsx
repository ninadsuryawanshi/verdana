import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Scan from './pages/Scan';
import AuditPage from './pages/AuditPage';
import Playground from './pages/Playground';
import { Search, ShieldCheck, Activity, LayoutGrid, Zap, X, Database, AlertTriangle } from 'lucide-react';
import { DemoProvider, useDemo } from './demo/DemoContext';
import { ErrorBoundary } from './components/ErrorBoundary';

const MonitorPlaceholder = () => (
  <div className="min-h-screen bg-cyber-dark flex flex-col items-center justify-center p-8">
    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyber-pink/10 border border-cyber-pink/20 text-cyber-pink text-xs font-bold mb-6 uppercase tracking-widest">
      Coming Soon
    </div>
    <Activity className="w-16 h-16 text-cyber-neon mb-4 opacity-50 animate-pulse" />
    <h1 className="text-3xl font-display font-black text-white mb-2 text-glow">Drift Dashboard</h1>
    <p className="text-slate-400 font-mono text-center max-w-md">Real-time fairness monitoring module is currently under development.</p>
  </div>
);

function DemoBanner() {
  const { activeDemo, setDemo } = useDemo();
  if (!activeDemo) return null;

  return (
    <div className="fixed top-0 left-0 w-full z-[100] bg-cyber-purple text-white px-6 py-2 flex items-center justify-between text-sm font-bold shadow-[0_0_20px_rgba(176,38,255,0.4)]">
      <div className="flex items-center gap-2 font-mono uppercase tracking-wider text-xs">
        <Zap className="w-4 h-4 fill-white animate-pulse" />
        <span>Demo mode — viewing pre-computed {activeDemo} results</span>
      </div>
      <button onClick={() => setDemo(null)} className="hover:bg-white/10 p-1 rounded transition-colors">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function Navbar() {
  const location = useLocation();
  const { setDemo } = useDemo();
  const [showDemoModal, setShowDemoModal] = useState(false);
  
  if (location.pathname === '/') return null;

  return (
    <>
      <nav className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-cyber-card/80 backdrop-blur-xl border border-cyber-border/80 rounded-full flex items-center gap-2 shadow-[0_10px_40px_rgba(0,240,255,0.1)]">
        <NavLink to="/" icon={<LayoutGrid size={18} />} label="Home" />
        <div className="w-px h-4 bg-slate-800 mx-1" />
        <NavLink to="/scan" icon={<Search size={18} />} label="Scan" />
        <NavLink to="/audit" icon={<ShieldCheck size={18} />} label="Audit" />
        <NavLink to="/playground" icon={<Activity size={18} />} label="Playground" />
        <NavLink to="/monitor" icon={<Activity size={18} />} label="Monitor" />
        <div className="w-px h-4 bg-slate-800 mx-1" />
        <button 
          onClick={() => setShowDemoModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold bg-cyber-neon/10 text-cyber-neon hover:bg-cyber-neon hover:text-cyber-dark hover:shadow-[0_0_15px_rgba(0,240,255,0.5)] transition-all border border-cyber-neon/30"
        >
          <Zap size={18} />
          <span>Run Demo</span>
        </button>
      </nav>

      {showDemoModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-cyber-dark/90 backdrop-blur-md">
          <div className="w-full max-w-4xl bg-cyber-card border border-cyber-border rounded-3xl p-8 shadow-[0_0_50px_rgba(0,240,255,0.1)] animate-in zoom-in-95 duration-200 relative overflow-hidden">
            {/* Glowing orb background effect */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyber-neon/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyber-purple/10 rounded-full blur-[100px] pointer-events-none" />
            
            <div className="flex items-center justify-between mb-8 relative z-10">
              <h2 className="text-3xl font-display font-black text-white">Select a Demo Dataset</h2>
              <button onClick={() => setShowDemoModal(false)} className="text-slate-500 hover:text-white"><X /></button>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <DemoCard 
                title="COMPAS" 
                desc="Criminal recidivism risk scores showing racial bias against African-Americans." 
                onClick={() => { setDemo('COMPAS'); setShowDemoModal(false); }}
              />
              <DemoCard 
                title="Adult Income" 
                desc="Census data showing gender-based pay gaps and predictive inequality." 
                onClick={() => { setDemo('Adult Income'); setShowDemoModal(false); }}
              />
              <DemoCard 
                title="German Credit" 
                desc="Credit risk data where age is a significant factor in loan approval bias." 
                onClick={() => { setDemo('German Credit'); setShowDemoModal(false); }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface DemoCardProps { title: string; desc: string; onClick: () => void; }
const DemoCard = ({ title, desc, onClick }: DemoCardProps) => (
  <button 
    onClick={onClick}
    className="text-left p-6 rounded-2xl glass-card group relative overflow-hidden"
  >
    <div className="absolute inset-0 bg-gradient-to-br from-cyber-neon/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
    <div className="w-12 h-12 rounded-xl bg-cyber-neon/10 border border-cyber-neon/20 flex items-center justify-center text-cyber-neon mb-4 group-hover:scale-110 group-hover:shadow-[0_0_15px_rgba(0,240,255,0.3)] transition-all relative z-10">
      <Database size={24} />
    </div>
    <h3 className="text-xl font-display font-bold text-white mb-2 relative z-10">{title}</h3>
    <p className="text-xs text-slate-400 leading-relaxed mb-4 relative z-10">{desc}</p>
    <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-cyber-pink uppercase tracking-widest relative z-10">
      <AlertTriangle size={12} className="animate-pulse" />
      <span>Known Bias</span>
    </div>
  </button>
);

const NavLink = ({ to, icon, label }: { to: string, icon: any, label: string }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  
  return (
    <Link 
      to={to} 
      className={`
        flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all
        ${isActive ? 'bg-gradient-to-r from-cyber-neon to-cyber-purple text-white shadow-[0_0_15px_rgba(0,240,255,0.3)]' : 'text-slate-400 hover:text-white hover:bg-white/5'}
      `}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
};

function App() {
  return (
    <DemoProvider>
      <Router>
        <DemoBanner />
        <Navbar />
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/scan" element={<Scan />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/monitor" element={<MonitorPlaceholder />} />
            <Route path="/playground" element={<Playground />} />
          </Routes>
        </ErrorBoundary>
      </Router>
    </DemoProvider>
  );
}

export default App;
