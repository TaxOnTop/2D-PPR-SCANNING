
import React, { useState, useRef } from 'react';
import { 
  Activity, 
  Upload, 
  Search, 
  FileJson, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  Layers, 
  ArrowRightLeft,
  Cpu,
  BarChart3,
  Split,
  Ruler,
  ChevronRight
} from 'lucide-react';
import { analyzeInspection } from './services/geminiService';
import { InspectionResult } from './types';
import VisualizationOverlay from './components/VisualizationOverlay';

async function splitImage(base64: string): Promise<{ left: string; right: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const halfWidth = Math.floor(img.width / 2);
      canvas.width = halfWidth;
      canvas.height = img.height;
      
      // Left
      ctx.drawImage(img, 0, 0, halfWidth, img.height, 0, 0, halfWidth, img.height);
      const left = canvas.toDataURL('image/png');
      
      // Right
      ctx.clearRect(0, 0, halfWidth, img.height);
      ctx.drawImage(img, halfWidth, 0, halfWidth, img.height, 0, 0, halfWidth, img.height);
      const right = canvas.toDataURL('image/png');
      
      resolve({ left, right });
    };
    img.src = base64;
  });
}

const App: React.FC = () => {
  const [combinedImage, setCombinedImage] = useState<string | null>(null);
  const [splitImages, setSplitImages] = useState<{ left: string; right: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [activeTab, setActiveTab] = useState<'visual' | 'json' | 'metrics'>('visual');
  const [error, setError] = useState<string | null>(null);
  
  const cadContainerRef = useRef<HTMLDivElement>(null);
  const scanContainerRef = useRef<HTMLDivElement>(null);

  const formatNum = (val: any, decimals: number = 1) => {
    if (val === null || val === undefined || isNaN(val)) return "0.0";
    return typeof val === 'number' ? val.toFixed(decimals) : "0.0";
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;
        setCombinedImage(base64);
        setResult(null);
        const split = await splitImage(base64);
        setSplitImages(split);
      };
      reader.readAsDataURL(file);
    }
  };

  const runAnalysis = async () => {
    if (!splitImages) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeInspection(splitImages.left, splitImages.right);
      setResult(res);
      setActiveTab('visual');
    } catch (err) {
      console.error(err);
      setError("Inspection fault: Geometric verification aborted.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const measurements = (result?.defects || []).flatMap(d => d.measurements || []);

  return (
    <div className="flex flex-col h-screen overflow-hidden text-slate-200 font-sans bg-slate-950">
      <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/20">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Kokki <span className="text-indigo-400 font-black">PPR</span></h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-bold">Geometric Analysis Node</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {combinedImage && !isAnalyzing && (
            <button 
              onClick={runAnalysis}
              className="group flex items-center gap-2 bg-white hover:bg-indigo-50 text-slate-950 px-6 py-2 rounded-full font-bold transition-all shadow-xl hover:scale-105 active:scale-95"
            >
              <Activity className="w-4 h-4 group-hover:animate-pulse" />
              Analyze
            </button>
          )}
          {isAnalyzing && (
            <div className="flex items-center gap-3 bg-slate-800/80 px-6 py-2 rounded-full border border-slate-700">
              <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-bold tracking-tight text-indigo-300">Differential Scan...</span>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <aside className="w-80 border-r border-slate-800 bg-slate-900/30 p-6 flex flex-col gap-6 overflow-y-auto shrink-0">
          <div>
            <label className="text-[10px] font-black text-slate-500 uppercase mb-3 block tracking-widest">Input</label>
            <div 
              className={`relative h-48 border-2 border-dashed rounded-2xl transition-all flex flex-col items-center justify-center p-4 text-center cursor-pointer group overflow-hidden ${combinedImage ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-slate-800 hover:border-slate-700'}`}
              onClick={() => document.getElementById('combined-input')?.click()}
            >
              {combinedImage ? (
                <div className="w-full h-full relative group">
                  <img src={combinedImage} className="w-full h-full object-contain rounded-lg" alt="Combined View" />
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-[10px] font-bold text-white px-3 py-1 border border-white/20 rounded-full uppercase tracking-tighter">Swap</span>
                  </div>
                </div>
              ) : (
                <Upload className="w-8 h-8 text-slate-600" />
              )}
              <input id="combined-input" type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </div>
          </div>

          {result && (
            <div className="flex flex-col gap-4">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Ratio Log</label>
              <div className="space-y-2">
                {measurements.slice(0, 10).map((m, i) => (
                  <div key={i} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 hover:bg-slate-800/60 transition-colors">
                    <p className="text-[10px] font-black text-indigo-400 uppercase truncate mb-1">{m.label || 'Feature'}</p>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400">
                       <span>PPR: {formatNum(m.ratio, 3)}</span>
                       <span className={Math.abs(m.deviation_from_nominal_pct ?? 0) > 2 ? 'text-rose-400 font-bold' : 'text-slate-500'}>
                         Δ:{ (m.deviation_from_nominal_pct || 0) > 0 ? '+' : ''}{formatNum(m.deviation_from_nominal_pct, 1)}%
                       </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        <section className="flex-1 flex flex-col overflow-hidden relative">
          <nav className="flex px-6 pt-4 gap-6 shrink-0 bg-slate-950 border-b border-slate-800/50">
            {['visual', 'json', 'metrics'].map((t) => (
              <button 
                key={t}
                onClick={() => setActiveTab(t as any)}
                className={`pb-3 text-xs font-black uppercase tracking-widest transition-all relative ${activeTab === t ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {t} Interface
                {activeTab === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />}
              </button>
            ))}
          </nav>

          <div className="flex-1 p-8 overflow-hidden">
            {activeTab === 'visual' && (
              <div className="h-full flex gap-8">
                <div className="flex-1 bg-slate-900 border border-slate-800 rounded-[2.5rem] p-6 relative flex flex-col shadow-2xl overflow-hidden">
                  <div className="flex-1 relative flex overflow-hidden rounded-[1.5rem] bg-slate-950/50">
                    {!combinedImage ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center opacity-10">
                         <Activity className="w-20 h-20 mb-4 text-slate-400" />
                         <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500">System Ready</p>
                      </div>
                    ) : (
                      <div className="flex w-full h-full">
                        {/* LEFT: CAD (Ideal) */}
                        <div className="w-1/2 h-full border-r border-slate-800 border-dashed relative overflow-hidden bg-slate-900/40" ref={cadContainerRef}>
                          {splitImages && <img src={splitImages.left} className="w-full h-full object-contain p-8 brightness-[0.3] grayscale" alt="CAD" />}
                          <div className="absolute bottom-6 left-6 text-[10px] font-black text-slate-600 bg-black/60 px-3 py-1.5 rounded-full border border-slate-700/30 tracking-widest uppercase">
                             CAD
                          </div>
                          {result && cadContainerRef.current && (
                            <VisualizationOverlay 
                              result={result} 
                              width={cadContainerRef.current.clientWidth} 
                              height={cadContainerRef.current.clientHeight}
                              mode="cad"
                            />
                          )}
                        </div>

                        {/* RIGHT: Scan (Reality) */}
                        <div className="w-1/2 h-full relative overflow-hidden bg-slate-900" ref={scanContainerRef}>
                          {splitImages && <img src={splitImages.right} className="w-full h-full object-contain p-8" alt="Scan" />}
                          <div className="absolute bottom-6 right-6 text-[10px] font-black text-indigo-500/60 bg-indigo-500/5 px-3 py-1.5 rounded-full border border-indigo-500/20 tracking-widest uppercase">
                             QC scan
                          </div>
                          {result && scanContainerRef.current && (
                            <VisualizationOverlay 
                              result={result} 
                              width={scanContainerRef.current.clientWidth} 
                              height={scanContainerRef.current.clientHeight} 
                              mode="scan"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {result && (
                     <div className="grid grid-cols-4 gap-4 mt-6 shrink-0">
                        {[
                          { label: 'Global PPR', value: `${formatNum((result.global_ppr_mean ?? 0) * 100, 1)}%` },
                          { label: 'Ratio σ', value: formatNum(result.global_ppr_std, 4) },
                          { label: 'Anomalies', value: (result.defects || []).length, color: (result.defects || []).length > 0 ? 'text-rose-400' : 'text-emerald-400' },
                          { label: 'Status', value: result.overall_status || 'UNKNOWN', color: result.overall_status === 'FAIL' ? 'text-rose-400' : 'text-emerald-400' }
                        ].map((stat, i) => (
                          <div key={i} className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800/50">
                            <p className="text-[8px] uppercase font-black tracking-widest text-slate-500 mb-1">{stat.label}</p>
                            <p className={`text-lg font-mono tracking-tighter ${stat.color || 'text-white'}`}>{stat.value}</p>
                          </div>
                        ))}
                     </div>
                  )}
                </div>

                {result && result.defects && (
                  <div className="w-80 flex flex-col gap-4 overflow-y-auto shrink-0">
                    <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-4">Root Cause Inference</h3>
                    {result.defects.map((defect, i) => (
                      <div key={i} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 hover:border-indigo-500/30 transition-all">
                         <span className="text-[8px] font-black text-rose-400 px-2 py-0.5 bg-rose-500/10 rounded-full border border-rose-500/20 uppercase tracking-widest mb-2 inline-block">{defect.type || 'UNKNOWN'}</span>
                         <p className="text-[11px] text-slate-200 mb-4 leading-relaxed font-semibold italic">"{defect.root_cause_hypothesis || 'N/A'}"</p>
                         <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80">
                            <p className="text-[8px] text-slate-500 font-black uppercase mb-2 tracking-widest">Recommended Action</p>
                            <p className="text-[10px] text-indigo-300 font-bold leading-tight">{defect.process_recommendation || 'No action identified.'}</p>
                         </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'json' && (
              <div className="h-full bg-slate-900 rounded-[2.5rem] border border-slate-800 p-8 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                <pre className="text-[12px] text-indigo-300/80 font-mono leading-relaxed">
                  {result ? JSON.stringify(result, null, 2) : '// No data generated.'}
                </pre>
              </div>
            )}

            {activeTab === 'metrics' && (
              <div className="h-full flex flex-col gap-6">
                 <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 h-48">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6">PPR Distribution</p>
                    <div className="flex gap-2 items-end h-24">
                       {[0.2, 0.5, 0.7, 1.0, 0.8, 0.4, 0.2].map((h, i) => (
                         <div key={i} className="flex-1 bg-slate-800/50 rounded-full relative">
                            <div 
                              className="absolute bottom-0 left-0 right-0 bg-indigo-500 rounded-full transition-all duration-1000" 
                              style={{ height: `${result ? (h * 100) : 0}%` }} 
                            />
                         </div>
                       ))}
                    </div>
                 </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="h-10 border-t border-slate-800 bg-slate-900 flex items-center justify-between px-8 shrink-0 text-[10px] font-black uppercase tracking-[0.3em] z-50">
        <div className="flex items-center gap-10">
          <span className="text-slate-500">PPR Node: ALPHA-SYNC</span>
          <span className="text-slate-700">|</span>
          <span className="text-slate-500">V2.8.5</span>
        </div>
        <div className="flex items-center gap-8 text-slate-600">
          <span>&copy; 2025 KOKKI AI NETWORK</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
