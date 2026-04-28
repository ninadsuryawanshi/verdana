import React, { createContext, useContext, useState, useMemo } from 'react';
import compas from './compas.json';
import adult from './adult.json';
import german from './german.json';
import type { ScanResult, AuditReport } from '../api/api';

type DemoDataset = 'COMPAS' | 'Adult Income' | 'German Credit' | null;

export interface DemoData {
  scan: ScanResult;
  audit: AuditReport[];
}

interface DemoContextType {
  activeDemo: DemoDataset;
  setDemo: (dataset: DemoDataset) => void;
  demoData: DemoData | null;
}

const DemoContext = createContext<DemoContextType | undefined>(undefined);

export const DemoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeDemo, setActiveDemo] = useState<DemoDataset>(null);

  const demoDataMap = useMemo(() => ({
    'COMPAS': compas as unknown as DemoData,
    'Adult Income': adult as unknown as DemoData,
    'German Credit': german as unknown as DemoData
  }), []);

  const setDemo = (dataset: DemoDataset) => {
    setActiveDemo(dataset);
  };

  const demoData = activeDemo ? demoDataMap[activeDemo] : null;

  return (
    <DemoContext.Provider value={{ activeDemo, setDemo, demoData }}>
      {children}
    </DemoContext.Provider>
  );
};

export const useDemo = () => {
  const context = useContext(DemoContext);
  if (!context) throw new Error('useDemo must be used within DemoProvider');
  return context;
};
