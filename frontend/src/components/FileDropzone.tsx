import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X } from 'lucide-react';

interface FileDropzoneProps {
  onFileSelect: (file: File | null) => void;
  selectedFile?: File | null;
  accept?: Record<string, string[]>;
  label?: string;
}

const FileDropzone: React.FC<FileDropzoneProps> = ({ 
  onFileSelect, 
  selectedFile, 
  accept = { 'text/csv': ['.csv'] },
  label = "Upload Dataset"
}) => {
  const onDrop = useCallback((acceptedFiles: File[], fileRejections: any[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    } else if (fileRejections.length > 0) {
      const file = fileRejections[0].file;
      if (file.name.endsWith('.csv') || file.name.endsWith('.pkl')) {
        onFileSelect(file);
      }
    }
  }, [onFileSelect]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple: false
  });

  return (
    <div className="w-full">
      <label className="block text-sm font-mono font-bold text-cyber-neon mb-2 uppercase tracking-wider">{label}</label>
      <div 
        {...getRootProps()} 
        className={`
          border-2 border-dashed rounded-xl p-8 transition-all cursor-pointer relative overflow-hidden
          flex flex-col items-center justify-center gap-3
          ${isDragActive ? 'border-cyber-neon bg-cyber-neon/10 shadow-[0_0_30px_rgba(0,240,255,0.2)]' : 'border-cyber-border hover:border-cyber-neon/50 bg-cyber-card/30'}
          ${selectedFile ? 'border-cyber-green/50 bg-cyber-green/5 shadow-[0_0_20px_rgba(0,255,136,0.1)]' : ''}
        `}
      >
        <input {...getInputProps()} />
        {selectedFile ? (
          <div className="flex items-center gap-3 text-cyber-green z-10 relative">
            <FileText className="w-8 h-8" />
            <div className="flex flex-col">
              <span className="text-sm font-bold font-display">{selectedFile.name}</span>
              <span className="text-xs font-mono opacity-70">{(selectedFile.size / 1024).toFixed(1)} KB</span>
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); onFileSelect(null); }}
              className="ml-4 p-1 hover:bg-cyber-card rounded-full text-slate-400 hover:text-cyber-pink transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center z-10 relative">
            <Upload className={`w-8 h-8 mb-3 transition-colors ${isDragActive ? 'text-cyber-neon animate-bounce' : 'text-slate-500'}`} />
            <p className="text-sm font-mono text-slate-400 text-center">
              {isDragActive ? "Drop data stream here" : "Drag & drop payload, or click to inject"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default FileDropzone;
