
import React, { useState, useEffect, useRef } from 'react';
import { PSUnit, PSStatus } from '../types';

interface PSUnitCardProps {
  unit: PSUnit;
  onStart: (id: number, minutes: number, customerName: string) => void;
  onStop: (id: number) => void;
  onReset: (id: number) => void;
  onForceReset: (id: number) => void;
  hourlyRate: number;
  miniMode?: boolean; 
  theme?: 'dark' | 'light';
}

const PSUnitCard: React.FC<PSUnitCardProps> = ({ unit, onStart, onStop, onReset, onForceReset, hourlyRate, miniMode }) => {
  const [customMinutes, setCustomMinutes] = useState<string>('60');
  const [customerNameInput, setCustomerNameInput] = useState<string>('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false); // New state for reset confirmation
  const [now, setNow] = useState(Date.now());
  const [nameError, setNameError] = useState(false);
  const [showSummaryOverlay, setShowSummaryOverlay] = useState(false);
  const prevStatus = useRef(unit.status);

  const effectiveHourlyRate = unit.customHourlyRate ?? hourlyRate;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Detect transition to FINISHED for Overlay
  useEffect(() => {
    if (prevStatus.current === PSStatus.OCCUPIED && unit.status === PSStatus.FINISHED) {
      setShowSummaryOverlay(true);
      const timer = setTimeout(() => setShowSummaryOverlay(false), 4000); // Show for 4 seconds
      return () => clearTimeout(timer);
    }
    prevStatus.current = unit.status;
  }, [unit.status]);

  const getRemainingSeconds = () => {
    if (unit.status !== PSStatus.OCCUPIED || !unit.startTime) return 0;
    const endTime = unit.startTime + (unit.durationInMinutes * 60 * 1000);
    const left = Math.ceil((endTime - now) / 1000);
    return Math.max(0, left);
  };

  const remainingSeconds = getRemainingSeconds();

  const calculateRealTimeCost = () => {
    if (unit.status === PSStatus.OCCUPIED && unit.startTime) {
       const elapsedMinutes = Math.ceil((now - unit.startTime) / 60000);
       const effectiveMinutes = Math.min(unit.durationInMinutes, elapsedMinutes);
       return Math.round((effectiveMinutes / 60) * effectiveHourlyRate);
    }
    return unit.totalCost;
  };

  const currentCost = calculateRealTimeCost();

  // Check for Idle state (> 3 minutes in FINISHED)
  const isIdleLong = unit.status === PSStatus.FINISHED && unit.finishedAt && (now - unit.finishedAt > 3 * 60 * 1000);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusConfig = () => {
    switch (unit.status) {
      case PSStatus.AVAILABLE:
        return { text: 'Ready', colorClass: 'text-emerald-500', bgClass: 'bg-emerald-500/10', borderClass: 'border-emerald-500 border-2 shadow-[0_0_15px_-3px_rgba(16,185,129,0.2)]' };
      case PSStatus.OCCUPIED:
        return { text: 'Playing', colorClass: 'text-blue-500', bgClass: 'bg-blue-500/10', borderClass: 'border-blue-500 border-2' };
      case PSStatus.FINISHED:
        return { text: 'Time Up', colorClass: 'text-rose-500', bgClass: 'bg-rose-500/10', borderClass: 'border-rose-500 border-2' };
      default:
        return { text: '?', colorClass: 'text-gray-500', bgClass: 'bg-gray-500/10', borderClass: 'border-gray-500' };
    }
  };

  const status = getStatusConfig();

  const handleStartSession = (mins: number) => {
    if (!customerNameInput.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    onStart(unit.id, mins, customerNameInput);
    setCustomerNameInput('');
  };

  const glowEffect = unit.status === PSStatus.OCCUPIED 
    ? 'shadow-[0_0_30px_-5px_rgba(59,130,246,0.4)]' 
    : unit.status === PSStatus.FINISHED 
      ? 'shadow-[0_0_30px_-5px_rgba(225,29,72,0.4)]'
      : 'shadow-xl hover:shadow-2xl';

  return (
    <div 
      key={unit.status} 
      className={`glass-morphism rounded-3xl p-6 pb-6 transition-all duration-300 relative flex flex-col justify-between ${status.borderClass} ${glowEffect} animate-in fade-in zoom-in-95 duration-500`} 
      style={{minHeight: '480px'}}
    >
      
      {/* --- FINISHED TRANSITION OVERLAY --- */}
      {showSummaryOverlay && (
        <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in-95 fade-in duration-300 rounded-[1.3rem] overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-tr from-rose-500/20 to-transparent pointer-events-none" />
            <h4 className="text-3xl font-black text-white mb-2 relative z-10 drop-shadow-[0_2px_10px_rgba(244,63,94,0.5)]">Sesi Selesai!</h4>
            <div className="w-16 h-1 bg-rose-500 rounded-full mb-8 relative z-10" />
            <div className="space-y-6 relative z-10 w-full">
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                    <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1">Total Tagihan</p>
                    <p className="text-4xl font-black text-emerald-400">Rp {unit.totalCost.toLocaleString()}</p>
                </div>
                <div className="flex justify-between px-4">
                    <div className="text-left">
                        <p className="text-[10px] text-gray-500 uppercase">Unit</p>
                        <p className="font-bold text-white">{unit.name}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] text-gray-500 uppercase">Durasi</p>
                        <p className="font-bold text-white">~{(unit.totalCost / effectiveHourlyRate).toFixed(1)} Jam</p>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* --- CUSTOM CONFIRM MODALS --- */}
      
      {/* 1. Stop/End Session Confirmation (Saves Data) */}
      {showConfirm && (
        <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in rounded-[1.3rem]">
          <div className="bg-[#1a1a1a] p-6 rounded-3xl border border-white/10 w-full shadow-2xl transform scale-100 transition-all">
            <h3 className="text-white font-black mb-2 text-center text-xl">Akhiri Sesi?</h3>
            <p className="text-gray-400 text-center text-xs mb-6 px-4">Pastikan pelanggan sudah selesai bermain. Waktu akan dihentikan dan tagihan dihitung.</p>
            <div className="flex flex-col w-full gap-3">
                <button onClick={() => { onStop(unit.id); setShowConfirm(false); }} className="w-full bg-rose-600 text-white font-black py-4 rounded-2xl active:scale-95 hover:bg-rose-500 transition-all shadow-lg shadow-rose-600/20">Ya, Akhiri Sekarang</button>
                <button onClick={() => setShowConfirm(false)} className="w-full bg-white/5 text-gray-300 font-bold py-4 rounded-2xl hover:bg-white/10 transition-all">Batal</button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Force Reset Confirmation (Deletes Data) */}
      {showResetConfirm && (
        <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in rounded-[1.3rem] text-center">
            <div className="bg-rose-900/20 border border-rose-500/30 p-6 rounded-3xl w-full shadow-2xl">
                <div className="w-12 h-12 rounded-full bg-rose-500/20 flex items-center justify-center mx-auto mb-4 border border-rose-500/50">
                    <span className="text-xl">⚠️</span>
                </div>
                <h3 className="text-rose-500 font-black text-lg mb-2">Reset Paksa Unit?</h3>
                <p className="text-gray-300 text-xs mb-6 leading-relaxed">
                    Tindakan ini akan <b>MENGHAPUS</b> sesi ini tanpa menyimpan data ke laporan keuangan.
                    <br/><span className="text-[10px] text-gray-500 mt-1 block">(Gunakan jika salah input atau batal main)</span>
                </p>
                <div className="space-y-3">
                     <button onClick={() => { onForceReset(unit.id); setShowResetConfirm(false); }} className="w-full bg-rose-600 text-white font-black py-3 rounded-xl hover:bg-rose-500 transition-all shadow-lg">Ya, Hapus Data</button>
                     <button onClick={() => setShowResetConfirm(false)} className="w-full bg-white/5 text-gray-400 font-bold py-3 rounded-xl hover:bg-white/10 transition-all">Batal</button>
                </div>
            </div>
        </div>
      )}

      {/* --- FINISHED STATE (EXCLUSIVE VIEW) --- */}
      {unit.status === PSStatus.FINISHED ? (
        <div className="flex flex-col items-center justify-center h-full animate-in zoom-in-95 flex-1 relative">
          
          <div className="flex items-center gap-2 mb-4">
             <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.8)]"/>
             <span className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em]">Session Ended</span>
          </div>
          
          <div className="flex items-center gap-2 mb-1">
             <h4 className="text-2xl font-black text-[var(--text-color)]">{unit.name}</h4>
             {/* IDLE INDICATOR (>3m) */}
             {isIdleLong && (
                <div className="animate-pulse flex items-center justify-center w-6 h-6 rounded-full bg-yellow-500/20 border border-yellow-500 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.5)]" title="Idle > 3 mins">
                    <span className="text-xs">⚠️</span>
                </div>
             )}
          </div>

          <p className="font-bold text-sm mb-6 text-gray-500">Gamer: <span className="text-indigo-400">{unit.customerName}</span></p>
          
          <div className="w-full bg-gradient-to-br from-rose-500/10 to-transparent p-6 rounded-3xl border border-rose-500/20 mb-6 text-center relative overflow-hidden group">
            <div className="absolute inset-0 bg-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity"/>
            <span className="text-[9px] font-black text-rose-400 uppercase tracking-widest block mb-2 relative z-10">Total Tagihan</span>
            <span className="text-4xl font-black text-[var(--text-color)] relative z-10 drop-shadow-sm">Rp {unit.totalCost.toLocaleString()}</span>
          </div>
          
          <div className="w-full space-y-3 mt-auto">
             <button onClick={() => onReset(unit.id)} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-rose-600/20 active:scale-95 transition-all flex items-center justify-center gap-2 group">
                <span>Bayar & Selesai</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
             </button>
             <button 
              onClick={() => setShowResetConfirm(true)} 
              className="w-full py-3 rounded-xl border border-transparent hover:border-[var(--border-color)] text-[10px] font-bold text-gray-500 hover:text-[var(--text-color)] hover:bg-[var(--layer-bg)] transition-all"
            >
              Batalkan / Reset Paksa
            </button>
          </div>
        </div>
      ) : (
        <>
            {/* --- ACTIVE / READY STATES --- */}
            
            <div className="flex justify-between items-start mb-6">
                <div>
                <h3 className={`text-2xl font-black tracking-tight text-[var(--text-color)] transition-all duration-700`}>
                    {unit.name}
                </h3>
                <div className="flex items-center gap-2 mt-2">
                    {/* STATUS TEXT ANIMATION */}
                    <span 
                      key={status.text} 
                      className={`text-[9px] px-3 py-1 rounded-full border inline-block font-black uppercase ${status.bgClass} ${status.colorClass} border-current/20 animate-in fade-in zoom-in-95 duration-300`}
                    >
                        {status.text}
                    </span>
                    
                    {/* Header Reset Button (Force Reset) */}
                    {unit.status !== PSStatus.AVAILABLE && (
                        <button 
                        onClick={() => setShowResetConfirm(true)}
                        className="text-[9px] px-2 py-0.5 rounded border border-[var(--border-color)] text-gray-400 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-all"
                        title="Reset Status"
                        >
                        Reset
                        </button>
                    )}
                </div>
                {unit.status !== PSStatus.AVAILABLE && (
                    <p className="text-xs font-black text-gray-400 mt-3 truncate max-w-[120px]">Gamer: <span className="text-indigo-400">{unit.customerName}</span></p>
                )}
                </div>
                <div className="text-right">
                <span className="text-[8px] font-black text-gray-500 uppercase block">Rate</span>
                <span className="text-lg font-black text-indigo-500">Rp {(effectiveHourlyRate/1000).toFixed(0)}k<span className="text-[10px]">/j</span></span>
                </div>
            </div>

            {/* Timer Display */}
            {unit.status !== PSStatus.AVAILABLE && (
                <div className="layer-bg rounded-[2rem] py-8 text-center border border-[var(--border-color)] mb-6 shadow-inner animate-in zoom-in-95 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-full h-1 bg-[var(--border-color)]">
                        <div 
                            className={`h-full transition-all duration-1000 ${unit.status === PSStatus.OCCUPIED ? 'bg-blue-500' : 'bg-rose-500'}`} 
                            style={{ width: `${Math.min(100, (remainingSeconds / (unit.durationInMinutes * 60)) * 100)}%` }}
                        />
                    </div>
                    <span className={`text-4xl font-mono font-black ${status.colorClass} tracking-tight`}>{formatTime(remainingSeconds)}</span>
                    <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mt-2">Sisa Waktu</p>
                </div>
            )}

            {/* Input Form (Ready State) */}
            {unit.status === PSStatus.AVAILABLE && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 mt-auto">
                <div className="relative group">
                    <input 
                    type="text" 
                    placeholder="Nama Gamer..." 
                    value={customerNameInput} 
                    onChange={e => {
                        setCustomerNameInput(e.target.value);
                        if (e.target.value.trim()) setNameError(false);
                    }} 
                    className={`w-full px-5 py-4 rounded-2xl layer-bg border-2 text-sm font-bold text-[var(--text-color)] focus:ring-4 focus:ring-indigo-500/20 outline-none transition-all placeholder:text-gray-600 ${nameError ? 'border-rose-500 bg-rose-500/5 animate-pulse' : 'border-[var(--border-color)] focus:border-indigo-500 group-hover:border-indigo-500/50'}`} 
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50">
                        <span className="text-indigo-500 text-xs">✎</span>
                    </div>
                </div>
                
                <div className="grid grid-cols-3 gap-2">
                    {[30, 60, 120].map(m => (
                        <button 
                        key={m} 
                        disabled={!customerNameInput.trim()}
                        onClick={() => handleStartSession(m)} 
                        className={`py-3 text-[10px] font-black border rounded-xl transition-all uppercase transform duration-200 ${
                            customerNameInput.trim() 
                                ? 'bg-white/5 border-[var(--border-color)] hover:bg-indigo-500/20 text-[var(--text-color)] hover:scale-110 hover:shadow-lg hover:-translate-y-1 active:scale-95' 
                                : 'opacity-30 border-transparent cursor-not-allowed text-gray-500'
                        }`}>
                        {m >= 60 ? `${m/60} Jam` : `${m}m`}
                        </button>
                    ))}
                </div>
                <div className="flex flex-col gap-3">
                    <div className="relative">
                        <input 
                            type="number" 
                            value={customMinutes} 
                            onChange={e => setCustomMinutes(e.target.value)} 
                            className="w-full layer-bg border border-[var(--border-color)] text-[var(--text-color)] rounded-2xl px-5 py-3 text-xs font-black focus:border-indigo-500 outline-none transition-all placeholder-gray-500" 
                            placeholder="Custom Menit"
                        />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 font-bold uppercase pointer-events-none">Menit</span>
                    </div>
                    
                    <button 
                        disabled={!customerNameInput.trim()}
                        onClick={() => handleStartSession(parseInt(customMinutes))} 
                        className={`w-full py-4 rounded-2xl text-xs font-black uppercase shadow-lg transition-all flex items-center justify-center gap-2 group ${customerNameInput.trim() ? 'bg-indigo-600 text-white active:scale-95 hover:bg-indigo-500 hover:shadow-indigo-500/30 hover:shadow-xl' : 'bg-gray-700 text-gray-500 cursor-not-allowed'}`}>
                        <span>Start Session</span>
                        <span className="group-hover:translate-x-1 transition-transform">→</span>
                    </button>
                </div>
                </div>
            )}

            {/* Occupied Controls */}
            {unit.status === PSStatus.OCCUPIED && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 mt-auto">
                    <div className="flex justify-between items-center bg-indigo-500/5 p-4 rounded-2xl border border-indigo-500/10">
                        <span className="text-[9px] font-black text-gray-500 uppercase">Billing Saat Ini</span>
                        {/* REAL-TIME ACCUMULATED COST DISPLAY */}
                        <span className="font-black text-[var(--text-color)] text-lg animate-in fade-in">Rp {currentCost.toLocaleString()}</span>
                    </div>
                    <button onClick={() => setShowConfirm(true)} className="w-full py-4 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-2xl text-[10px] font-black uppercase hover:bg-rose-500 hover:text-white transition-all shadow-lg hover:shadow-rose-500/20 active:scale-95">End Session</button>
                    
                     <button 
                        onClick={() => setShowResetConfirm(true)}
                        className="w-full py-2 text-[10px] text-gray-500 font-bold hover:text-rose-500 transition-colors uppercase tracking-wider"
                    >
                        Batalkan / Reset Paksa
                    </button>
                </div>
            )}
        </>
      )}
    </div>
  );
};

export default PSUnitCard;
