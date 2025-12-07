import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';
import { Terminal, Activity, AlertCircle, CheckCircle, Info } from 'lucide-react';

interface ConsoleLogProps {
  logs: LogEntry[];
}

const ConsoleLog: React.FC<ConsoleLogProps> = ({ logs }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getIcon = (level: LogEntry['level']) => {
    switch (level) {
      case 'success': return <CheckCircle className="w-3 h-3 text-green-400" />;
      case 'error': return <AlertCircle className="w-3 h-3 text-red-400" />;
      case 'warn': return <Activity className="w-3 h-3 text-yellow-400" />;
      default: return <Info className="w-3 h-3 text-blue-400" />;
    }
  };

  const getColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'success': return 'text-green-300';
      case 'error': return 'text-red-300';
      case 'warn': return 'text-yellow-300';
      default: return 'text-slate-300';
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-lg overflow-hidden shadow-xl">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800">
        <div className="flex items-center gap-2 text-slate-400">
          <Terminal className="w-4 h-4" />
          <span className="text-xs font-mono font-bold uppercase tracking-wider">System Log</span>
        </div>
        <div className="flex gap-1">
            <div className="w-2 h-2 rounded-full bg-red-500/20"></div>
            <div className="w-2 h-2 rounded-full bg-yellow-500/20"></div>
            <div className="w-2 h-2 rounded-full bg-green-500/20"></div>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar font-mono text-xs space-y-2">
        {logs.length === 0 && (
          <div className="text-slate-600 italic">No system activity...</div>
        )}
        {logs.map((log) => (
          <div key={log.id} className="flex gap-3 items-start animate-fade-in">
            <span className="text-slate-600 shrink-0">
              {new Date(log.timestamp).toLocaleTimeString()}
            </span>
            <span className="mt-0.5 shrink-0">
              {getIcon(log.level)}
            </span>
            <div className="flex flex-col">
              <span className={`break-words ${getColor(log.level)}`}>
                <span className="opacity-50 mr-2">[{log.source}]</span>
                {log.message}
              </span>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
};

export default ConsoleLog;