import React from 'react';
import { RadialBarChart, RadialBar, ResponsiveContainer, PolarAngleAxis } from 'recharts';

interface MetricGaugeProps {
  score: number;
  label: string;
  size?: number;
}

const MetricGauge: React.FC<MetricGaugeProps> = ({ score, label, size = 200 }) => {
  const data = [{ value: score }];
  
  const getColor = (val: number) => {
    if (val >= 80) return '#00ff88'; // Cyber Green
    if (val >= 50) return '#f59e0b'; // Amber
    return '#ff0055'; // Cyber Pink
  };

  return (
    <div 
      className="flex flex-col items-center justify-center relative" 
      style={{ width: size, height: size }}
      role="meter"
      aria-label={label}
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart 
          cx="50%" 
          cy="50%" 
          innerRadius="70%" 
          outerRadius="100%" 
          barSize={15} 
          data={data} 
          startAngle={225} 
          endAngle={-45}
        >
          <PolarAngleAxis
            type="number"
            domain={[0, 100]}
            angleAxisId={0}
            tick={false}
          />
          <RadialBar
            background
            dataKey="value"
            cornerRadius={10}
            fill={getColor(score)}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-4xl font-display font-black text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">{Math.round(score)}</span>
        <span className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">{label}</span>
      </div>
    </div>
  );
};

export default MetricGauge;
