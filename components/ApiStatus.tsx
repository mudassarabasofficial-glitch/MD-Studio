import React from 'react';
import { ApiConfig } from '../types';
import { Server, Wifi, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react';

interface ApiStatusProps {
  configs: ApiConfig[];
  onValidate: (config: ApiConfig) => void;
  onRotate: () => void;
}

const ApiStatus: React.FC<ApiStatusProps> = ({ configs, onValidate, onRotate }) => {
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
         <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
           <Server className="w-4 h-4" />
           Active Pools
         </h2>
         <button 
           onClick={onRotate}
           className="text-xs flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
         >
           <RefreshCw className="w-3 h-3" />
           Force Rotate
         </button>
      </div>

      <div className="space-y-3">
        {configs.map((config) => (
          <div 
            key={config.id}
            className={`
              relative group p-4 rounded-lg border transition-all duration-300
              ${config.status === 'active' 
                ? 'bg-blue-950/30 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.1)]' 
                : 'bg-slate-900 border-slate-800 opacity-70 hover:opacity-100'}
            `}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={`
                  w-2 h-2 rounded-full animate-pulse
                  ${config.status === 'active' ? 'bg-green-500' : ''}
                  ${config.status === 'standby' ? 'bg-slate-500' : ''}
                  ${config.status === 'failed' ? 'bg-red-500' : ''}
                  ${config.status === 'validating' ? 'bg-yellow-500' : ''}
                `} />
                <span className="font-mono text-sm font-bold text-slate-200">{config.name}</span>
              </div>
              <span className={`
                text-[10px] font-bold px-2 py-0.5 rounded border
                ${config.status === 'active' ? 'border-green-500/30 text-green-400 bg-green-500/10' : ''}
                ${config.status === 'standby' ? 'border-slate-600 text-slate-400' : ''}
                ${config.status === 'failed' ? 'border-red-500/30 text-red-400 bg-red-500/10' : ''}
                ${config.status === 'validating' ? 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10' : ''}
              `}>
                {config.status.toUpperCase()}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
               <span>{config.model}</span>
               <div className="flex items-center gap-3">
                 {config.latency && (
                   <span className="flex items-center gap-1 text-slate-400">
                     <Wifi className="w-3 h-3" /> {config.latency}ms
                   </span>
                 )}
                 <button 
                   onClick={(e) => { e.stopPropagation(); onValidate(config); }}
                   className="hover:text-white transition-colors p-1"
                   title="Validate Connection"
                 >
                   {config.status === 'failed' ? <ShieldAlert className="w-3 h-3 text-red-500" /> : <ShieldCheck className="w-3 h-3" />}
                 </button>
               </div>
            </div>
            
            {config.status === 'active' && (
              <div className="absolute -left-[1px] top-4 bottom-4 w-[3px] bg-blue-500 rounded-r shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ApiStatus;