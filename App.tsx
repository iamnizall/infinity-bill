
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PSUnit, PSStatus, HistoryRecord, ActiveRental, RentalType, CustomerRank } from './types';
import PSUnitCard from './components/PSUnitCard';

// --- CONSTANTS ---
const PRICING = {
  [RentalType.PS_ONLY]: {
    6: 25000,
    12: 40000,
    24: 70000
  },
  [RentalType.PS_TV]: {
    6: 35000,
    12: 60000,
    24: 110000
  }
};

const HOURLY_RATE = 5000;

// --- SERVICES ---
const getBusinessInsights = async (history: HistoryRecord[]) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Analisis data rental PS ini: ${JSON.stringify(history.slice(-10))}. Berikan 1 saran singkat dan motivasi dalam bahasa gaul Indonesia.`;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: { 
        maxOutputTokens: 100,
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text || "Gas terus! Rejeki gak kemana.";
  } catch (e) { return "Sistem AI siap membantu."; }
};

// --- HELPER FUNCTIONS ---
const calculateRank = (spend: number): { rank: CustomerRank['rank'], color: string, next: number } => {
  if (spend > 1000000) return { rank: 'Platinum', color: 'text-cyan-400', next: 0 };
  if (spend > 500000) return { rank: 'Gold', color: 'text-yellow-400', next: 1000000 - spend };
  if (spend > 200000) return { rank: 'Silver', color: 'text-gray-300', next: 500000 - spend };
  return { rank: 'Bronze', color: 'text-orange-700', next: 200000 - spend };
};

const formatCurrency = (num: number) => `Rp ${num.toLocaleString('id-ID')}`;

const calculateUnitCost = (durationInMinutes: number, startTime: number | null) => {
    if (!startTime) return 0;
    const elapsedMinutes = Math.min(durationInMinutes, Math.ceil((Date.now() - startTime) / 60000));
    return Math.round((elapsedMinutes / 60) * HOURLY_RATE);
}

const playNotificationSound = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch (e) {
    // Silently fail
  }
};

const formatDateDDMMYYYY = (date: Date) => {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
};

// --- COMPONENTS ---

const Logo = () => (
  <svg viewBox="0 0 100 60" className="w-10 h-8 text-indigo-500" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M30 15C21.7157 15 15 21.7157 15 30C15 38.2843 21.7157 45 30 45C34.1421 45 37.8921 43.3208 40.6066 40.6066L59.3934 19.3934C62.1079 16.6792 65.8579 15 70 15C78.2843 15 85 21.7157 85 30C85 38.2843 78.2843 45 70 45C65.8579 45 62.1079 43.3208 59.3934 40.6066L40.6066 19.3934C37.8921 16.6792 34.1421 15 30 15Z" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
  </svg>
);

const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 text-gray-400" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19.4 15C20.0627 14.2 20.7255 13.4 20.7255 12C20.7255 10.6 20.0627 9.8 19.4 9C19.4 9 19.4 9 18.2941 8.5 17.6314 7.6C16.9686 6.7 16.6373 5.4 17.1895 4.3C16.5268 3.6 15.8641 3.1 14.9804 2.8C13.8758 2.4 12.6601 3.1 12 3.8C11.3399 3.1 10.1242 2.4 9.01961 2.8C8.13595 3.1 7.4732 3.6 6.81046 4.3C7.36275 5.4 7.03137 6.7 6.36863 7.6C5.70588 8.5 4.6 9 4.6 9C4.6 9 3.93725 9.8 3.27451 10.6C3.27451 10.6 3.27451 10.6C2.61176 11.4 2 12.2 2 13.6C2 15 2.61176 15.8 3.27451 16.6C3.93725 17.4 5.04248 17.9 5.70588 18.8C6.36863 19.7 6.03725 21 6.81046 22.1C7.4732 22.8 8.13595 23.3 9.01961 23.6C10.1242 24 11.3399 23.3 12 22.6C12.6601 23.3 13.8758 24 14.9804 23.6C15.8641 23.3 16.5268 22.8 17.1895 22.1C16.6373 21 16.9686 19.7 17.6314 18.8C18.2941 17.9 19.4 17.4 19.4 17.4C19.4 17.4 20.0627 16.6 20.7255 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const Toast: React.FC<{ message: string; id: number; onClose: (id: number) => void }> = ({ message, id, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => onClose(id), 5000);
    return () => clearTimeout(timer);
  }, [id, onClose]);

  return (
    <div className="bg-indigo-600 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center justify-between gap-4 mb-2 animate-in slide-in-from-right fade-in border border-indigo-400/50">
      <span className="text-xs font-bold">{message}</span>
      <button onClick={() => onClose(id)} className="text-white/50 hover:text-white">✕</button>
    </div>
  );
};

// --- DATA SETTINGS MODAL ---
const SettingsModal: React.FC<{ 
    onClose: () => void, 
    onExport: () => void, 
    onImport: (e: React.ChangeEvent<HTMLInputElement>) => void, 
    onReset: () => void,
    history: HistoryRecord[] // Added history prop for export
}> = ({ onClose, onExport, onImport, onReset, history }) => {

    const handleExcelExport = () => {
        const dataToExport = history.map(h => ({
            Tanggal: new Date(h.timestamp).toLocaleDateString('id-ID'),
            Jam: new Date(h.timestamp).toLocaleTimeString('id-ID'),
            Nama_Pelanggan: h.customerName,
            Unit_Paket: h.unitName,
            Jenis: h.type,
            Durasi_Jam: parseFloat(h.duration.toFixed(2)),
            Pendapatan: h.cost
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Laporan Transaksi");
        const dateStr = new Date().toISOString().split('T')[0];
        XLSX.writeFile(wb, `Laporan_InfinityPS_${dateStr}.xlsx`);
    };

    const handlePDFExport = () => {
        const doc = new jsPDF();
        const dateStr = new Date().toLocaleDateString('id-ID');
        
        doc.setFontSize(18);
        doc.text("Laporan Keuangan Infinity PS", 14, 22);
        doc.setFontSize(11);
        doc.text(`Tanggal Cetak: ${dateStr}`, 14, 30);
        
        const tableColumn = ["Tanggal", "Pelanggan", "Unit/Paket", "Durasi", "Pendapatan"];
        const tableRows: any[] = [];

        history.forEach(h => {
            const rowData = [
                new Date(h.timestamp).toLocaleDateString('id-ID'),
                h.customerName,
                h.unitName,
                h.duration.toFixed(1) + " Jam",
                `Rp ${h.cost.toLocaleString('id-ID')}`
            ];
            tableRows.push(rowData);
        });

        // Calculate total
        const totalRevenue = history.reduce((sum, h) => sum + h.cost, 0);
        tableRows.push(["", "", "", "TOTAL", `Rp ${totalRevenue.toLocaleString('id-ID')}`]);

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 40,
            theme: 'grid',
            headStyles: { fillColor: [79, 70, 229] }, // Indigo-600
            footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' }
        });

        doc.save(`Laporan_InfinityPS_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
        <div className="glass-morphism border border-[var(--border-color)] p-6 rounded-[2rem] w-full max-w-sm shadow-2xl space-y-6 relative overflow-hidden animate-in zoom-in-95 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-[var(--text-color)]">Pengaturan & Data</h3>
                <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 hover:bg-white/20 transition-all">✕</button>
            </div>
            
            <div className="space-y-6">
                
                {/* Export Report Section */}
                <div className="p-5 rounded-3xl bg-emerald-500/10 border border-emerald-500/20">
                     <p className="text-[10px] text-emerald-400 font-black uppercase mb-2 tracking-widest">Laporan Keuangan</p>
                     <p className="text-[11px] text-gray-400 mb-4 leading-relaxed font-medium">
                        Unduh data transaksi yang telah tersimpan dalam format Excel atau PDF untuk pembukuan.
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                         <button onClick={handleExcelExport} className="py-3 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-1 transition-all active:scale-95 shadow-lg shadow-emerald-600/20">
                            Unduh Excel (.xlsx)
                        </button>
                        <button onClick={handlePDFExport} className="py-3 px-2 bg-rose-500 hover:bg-rose-400 text-white rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-1 transition-all active:scale-95 shadow-lg shadow-rose-500/20">
                            Unduh PDF (.pdf)
                        </button>
                    </div>
                </div>

                {/* Backup/Sync Section */}
                <div className="p-5 rounded-3xl bg-indigo-500/10 border border-indigo-500/20">
                    <p className="text-[10px] text-indigo-400 font-black uppercase mb-2 tracking-widest">Backup & Restore</p>
                    <p className="text-[11px] text-gray-400 mb-4 leading-relaxed font-medium">
                        Pindahkan data antar perangkat menggunakan file JSON.
                    </p>
                    
                    <div className="grid grid-cols-2 gap-3">
                        <button onClick={onExport} className="py-3 px-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-1 transition-all active:scale-95 shadow-lg shadow-indigo-600/20">
                            Backup File (.json)
                        </button>
                        <label className="py-3 px-2 bg-gray-600 hover:bg-gray-500 text-white rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 shadow-lg shadow-gray-600/20">
                            Restore File
                            <input type="file" accept=".json" onChange={onImport} className="hidden" />
                        </label>
                    </div>
                </div>
                
                {/* Reset Section */}
                <div className="p-4 rounded-3xl bg-rose-500/5 border border-rose-500/10">
                    <button type="button" onClick={onReset} className="w-full py-4 bg-rose-600 text-white rounded-2xl text-[10px] font-black uppercase hover:bg-rose-500 transition-all shadow-lg shadow-rose-600/20 active:scale-95 flex items-center justify-center">
                        Reset Aplikasi (Hapus Data)
                    </button>
                </div>
            </div>
        </div>
    </div>
)};

// NEW: Analytics View Component
const AnalyticsView: React.FC<{ history: HistoryRecord[], onClearHistory: () => void }> = ({ history, onClearHistory }) => {
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [filterType, setFilterType] = useState<'ALL' | 'HOURLY' | 'RENTAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [packageFilter, setPackageFilter] = useState<'ALL' | 'PS_ONLY' | 'PS_TV'>('ALL');
  const [showConfirm, setShowConfirm] = useState(false);

  const processedData = useMemo(() => {
    const start = new Date(startDate);
    start.setHours(0,0,0,0);
    const end = new Date(endDate);
    end.setHours(23,59,59,999);

    const filtered = history.filter(h => {
       const d = new Date(h.timestamp);
       const dateMatch = d >= start && d <= end;
       const typeMatch = filterType === 'ALL' || h.type === filterType;
       const nameMatch = h.customerName.toLowerCase().includes(searchQuery.toLowerCase());
       
       let packageMatch = true;
       if (packageFilter !== 'ALL') {
          if (h.type === 'RENTAL') {
              if (packageFilter === 'PS_ONLY') packageMatch = h.unitName.includes('PS Only');
              else if (packageFilter === 'PS_TV') packageMatch = h.unitName.includes('PS + TV') || h.unitName.includes('PS+TV');
          } else {
             packageMatch = false; 
          }
       }

       return dateMatch && typeMatch && nameMatch && packageMatch;
    });

    const agg: Record<string, { revenue: number, count: number, dateObj: Date }> = {};
    
    filtered.forEach(h => {
        const d = new Date(h.timestamp);
        const key = d.toISOString().split('T')[0];
        if (!agg[key]) agg[key] = { revenue: 0, count: 0, dateObj: d };
        agg[key].revenue += h.cost;
        agg[key].count += 1;
    });

    const sortedKeys = Object.keys(agg).sort();
    const chartData = sortedKeys.map(k => ({
        label: formatDateDDMMYYYY(agg[k].dateObj),
        revenue: agg[k].revenue,
        count: agg[k].count
    }));

    const totalRevenue = filtered.reduce((sum, h) => sum + h.cost, 0);
    const totalCount = filtered.length;

    return { filtered, chartData, totalRevenue, totalCount };
  }, [history, startDate, endDate, filterType, searchQuery, packageFilter]);

  // NEW CHART: Weekly Rental Revenue
  const rentalWeeklyChart = useMemo(() => {
    const last7Days: string[] = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
    }

    const data = last7Days.map(dateStr => {
        const dObj = new Date(dateStr);
        const dailyRevenue = history
            .filter(h => h.type === 'RENTAL' && new Date(h.timestamp).toISOString().split('T')[0] === dateStr)
            .reduce((sum, h) => sum + h.cost, 0);
        return {
            label: formatDateDDMMYYYY(dObj).substring(0, 5), // dd-mm
            revenue: dailyRevenue,
            fullDate: formatDateDDMMYYYY(dObj)
        };
    });
    return data;
  }, [history]);

  // NEW: Today's Revenue Calculation
  const todayRevenue = useMemo(() => {
    const now = new Date();
    const todayDay = now.getDate();
    const todayMonth = now.getMonth();
    const todayYear = now.getFullYear();

    return history.reduce((total, record) => {
      const recordDate = new Date(record.timestamp);
      if (
        recordDate.getDate() === todayDay &&
        recordDate.getMonth() === todayMonth &&
        recordDate.getFullYear() === todayYear
      ) {
        return total + record.cost;
      }
      return total;
    }, 0);
  }, [history]);

  return (
    <div className="space-y-6 pb-28 animate-in slide-in-from-bottom-4">
       <div className="glass-morphism p-5 rounded-[2rem] space-y-4">
          <div className="flex justify-between items-center">
             <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-[var(--text-color)]">Analytics</h2>
                <button 
                  onClick={() => setShowConfirm(true)} 
                  title="Hapus Data History"
                  className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500 hover:bg-rose-500 hover:text-white transition-all border border-rose-500/20 active:scale-95 group"
                >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-1 1-1h6c0 0 1 0 1 1v2"></path></svg>
                </button>
             </div>
             <span className="text-[10px] bg-indigo-500/20 text-indigo-400 px-3 py-1 rounded-full border border-indigo-500/30 font-bold">{processedData.totalCount} Transaksi</span>
          </div>
          
          <div className="grid grid-cols-2 gap-3">
             <div>
                <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Dari</label>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full layer-bg border border-[var(--border-color)] rounded-xl px-3 py-2 text-[10px] font-bold text-[var(--text-color)]" />
             </div>
             <div>
                <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Sampai</label>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full layer-bg border border-[var(--border-color)] rounded-xl px-3 py-2 text-[10px] font-bold text-[var(--text-color)]" />
             </div>
          </div>

          <div>
             <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Cari Nama Pelanggan</label>
             <input 
                type="text" 
                value={searchQuery} 
                onChange={e => setSearchQuery(e.target.value)} 
                placeholder="Ketikan nama..."
                className="w-full layer-bg border border-[var(--border-color)] rounded-xl px-4 py-2 text-[10px] font-bold text-[var(--text-color)] mt-1" 
             />
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
                <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Kategori</label>
                <div className="flex layer-bg p-1 rounded-xl mt-1">
                    {(['ALL', 'HOURLY', 'RENTAL'] as const).map(t => (
                    <button 
                        key={t}
                        onClick={() => setFilterType(t)}
                        className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-all ${filterType === t ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-500 hover:text-[var(--text-color)]'}`}
                    >
                        {t === 'ALL' ? 'Semua' : t}
                    </button>
                    ))}
                </div>
            </div>
          </div>
          
          {filterType !== 'HOURLY' && (
              <div>
                <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Jenis Paket Rental</label>
                <div className="flex layer-bg p-1 rounded-xl mt-1">
                    {(['ALL', 'PS_ONLY', 'PS_TV'] as const).map(p => (
                    <button 
                        key={p}
                        onClick={() => setPackageFilter(p)}
                        className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-all ${packageFilter === p ? 'bg-emerald-600 text-white shadow-lg' : 'text-gray-500 hover:text-[var(--text-color)]'}`}
                    >
                        {p === 'ALL' ? 'Semua' : p === 'PS_ONLY' ? 'PS Only' : 'PS+TV'}
                    </button>
                    ))}
                </div>
              </div>
          )}
       </div>

       <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Today's Revenue Card */}
          <div className="layer-bg p-5 rounded-[2rem] border border-emerald-500/20 bg-emerald-500/5 relative overflow-hidden group">
             <div className="absolute -right-4 -top-4 w-20 h-20 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all"></div>
             <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest mb-1">Hari Ini</p>
             <p className="text-2xl font-black text-emerald-400 mt-1 relative z-10">{formatCurrency(todayRevenue)}</p>
          </div>

          <div className="layer-bg p-5 rounded-[2rem] border border-[var(--border-color)]">
             <p className="text-[9px] font-black text-gray-500 uppercase">Total (Filtered)</p>
             <p className="text-xl font-black text-[var(--text-color)] mt-1">{formatCurrency(processedData.totalRevenue)}</p>
          </div>
          <div className="layer-bg p-5 rounded-[2rem] border border-[var(--border-color)]">
             <p className="text-[9px] font-black text-gray-500 uppercase">Rata-rata / Tx</p>
             <p className="text-xl font-black text-blue-500 mt-1">
                {processedData.totalCount > 0 ? formatCurrency(Math.round(processedData.totalRevenue / processedData.totalCount)) : 'Rp 0'}
             </p>
          </div>
       </div>

        {/* --- MAIN CHART --- */}
       {processedData.chartData.length > 0 ? (
         <div className="glass-morphism p-5 rounded-[2rem] border border-[var(--border-color)]">
            <h3 className="text-sm font-black text-[var(--text-color)] mb-4">Tren Pendapatan (Filtered)</h3>
            <div className="h-40 flex items-end gap-1 px-1">
               {processedData.chartData.map((d, i) => {
                  const maxRev = Math.max(...processedData.chartData.map(x => x.revenue));
                  const height = maxRev > 0 ? (d.revenue / maxRev) * 100 : 0;
                  return (
                    <div key={i} className="flex-1 flex flex-col justify-end group relative">
                       <div 
                         style={{ height: `${Math.max(height, 5)}%` }} 
                         className="bg-indigo-500/50 hover:bg-indigo-500 rounded-t-sm transition-all relative min-h-[4px]"
                       >
                         <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-black/90 text-white text-[9px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10 font-bold border border-white/10">
                            {formatCurrency(d.revenue)}
                            <div className="text-[7px] text-gray-400 font-normal">{d.count} Transaksi</div>
                         </div>
                       </div>
                       <span className="text-[8px] text-gray-500 text-center mt-2 truncate w-full rotate-0 md:rotate-0">{d.label}</span>
                    </div>
                  );
               })}
            </div>
         </div>
       ) : (
         <div className="text-center py-10 text-gray-500 text-xs layer-bg rounded-2xl">Tidak ada data untuk periode ini.</div>
       )}

       {/* --- NEW RENTAL SPECIFIC CHART --- */}
        <div className="glass-morphism p-5 rounded-[2rem] border border-[var(--border-color)]">
           <h3 className="text-sm font-black text-[var(--text-color)] mb-4">Pendapatan Rental (7 Hari Terakhir)</h3>
           <div className="h-32 flex items-end gap-1 px-1">
              {rentalWeeklyChart.map((d, i) => {
                 const maxRev = Math.max(...rentalWeeklyChart.map(x => x.revenue), 1000); // Default min max to show scale
                 const height = maxRev > 0 ? (d.revenue / maxRev) * 100 : 0;
                 return (
                   <div key={i} className="flex-1 flex flex-col justify-end group relative">
                      <div 
                        style={{ height: `${Math.max(height, 2)}%` }} 
                        className="bg-orange-500/50 hover:bg-orange-500 rounded-t-sm transition-all relative min-h-[4px]"
                      >
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-black/90 text-white text-[9px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10 font-bold border border-white/10">
                           {formatCurrency(d.revenue)}
                           <div className="text-[7px] text-gray-400 font-normal">{d.fullDate}</div>
                        </div>
                      </div>
                      <span className="text-[8px] text-gray-500 text-center mt-2 truncate w-full">{d.label}</span>
                   </div>
                 );
              })}
           </div>
        </div>

       <div>
         <h3 className="text-sm font-black text-[var(--text-color)] mb-3 ml-2">Detail Transaksi</h3>
         <div className="space-y-2">
            {processedData.filtered.length === 0 && <p className="text-center text-xs text-gray-500 py-4">Kosong.</p>}
            {processedData.filtered.slice().reverse().map(h => (
              <div key={h.id} className="flex justify-between items-center layer-bg p-3 rounded-xl border border-[var(--border-color)]">
                 <div>
                    <p className="font-bold text-xs text-[var(--text-color)]">{h.customerName}</p>
                    <p className="text-[9px] text-gray-500">{formatDateDDMMYYYY(new Date(h.timestamp))} • {h.type === 'RENTAL' ? h.unitName.replace('Sewa ', '') : h.type}</p>
                 </div>
                 <span className="font-mono font-bold text-xs text-emerald-500">{formatCurrency(h.cost)}</span>
              </div>
            ))}
         </div>
       </div>

       {showConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
           <div className="bg-[#1a1a1a] border border-white/10 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4 text-center">
               <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center mx-auto mb-2 border border-rose-500/20">
                   <span className="text-3xl">🗑️</span>
               </div>
               <h3 className="text-xl font-black text-white">Hapus Semua History?</h3>
               <p className="text-xs text-gray-400 leading-relaxed">
                   Tindakan ini akan <b>menghapus permanen</b> semua data transaksi yang tersimpan. Laporan pendapatan akan di-reset.
               </p>
               <div className="grid grid-cols-2 gap-3 mt-4">
                   <button
                       onClick={() => setShowConfirm(false)}
                       className="py-3 rounded-xl text-xs font-bold text-gray-400 hover:bg-white/5 transition-all"
                   >
                       Batal
                   </button>
                   <button
                       onClick={() => {
                           onClearHistory();
                           setShowConfirm(false);
                       }}
                       className="py-3 rounded-xl bg-rose-600 text-white text-xs font-black uppercase shadow-lg shadow-rose-600/20 hover:bg-rose-500 transition-all"
                   >
                       Ya, Hapus Data
                   </button>
               </div>
           </div>
        </div>
      )}
    </div>
  );
};

// --- RENTAL VIEW COMPONENT ---
const RentalView: React.FC<{
  activeRentals: ActiveRental[];
  onAddRental: (r: ActiveRental) => void;
  onReturn: (id: string) => void;
  onExtend: (id: string, hours: 6 | 12 | 24, cost: number) => void;
  topCustomers: CustomerRank[];
  onNotify: (msg: string) => void; 
}> = ({ activeRentals, onAddRental, onReturn, onExtend, topCustomers, onNotify }) => {
  const [tab, setTab] = useState<'new' | 'active'>('new');
  const [customerName, setCustomerName] = useState('');
  const [address, setAddress] = useState('');
  
  // STICKY FILTER STATE: Read from localStorage
  const [type, setType] = useState<RentalType>(() => {
    return (localStorage.getItem('last_rental_type') as RentalType) || RentalType.PS_ONLY;
  });

  const [duration, setDuration] = useState<6 | 12 | 24>(6);
  const [discount, setDiscount] = useState(0);
  const [extendId, setExtendId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [finishingRental, setFinishingRental] = useState<ActiveRental | null>(null);

  // STICKY FILTER EFFECT: Save to localStorage
  useEffect(() => {
    localStorage.setItem('last_rental_type', type);
  }, [type]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const existingCustomer = useMemo(() => 
    topCustomers.find(c => c.name.toLowerCase() === customerName.toLowerCase()), 
  [customerName, topCustomers]);

  const handleSubmit = () => {
    if (!customerName.trim()) {
        onNotify("Mohon masukkan nama penyewa!"); 
        return;
    }
    if (!address.trim()) {
        onNotify("Mohon masukkan alamat penyewa!"); 
        return;
    }

    const basePrice = PRICING[type][duration];
    const finalPrice = basePrice - discount;

    const newRental: ActiveRental = {
      id: Date.now().toString(),
      customerName,
      address,
      type,
      packageName: `${duration} Jam`,
      startTime: Date.now(),
      endTime: Date.now() + duration * 60 * 60 * 1000,
      totalPrice: Math.max(0, finalPrice),
      discount
    };
    onAddRental(newRental);
    setCustomerName('');
    setAddress('');
    setDiscount(0);
    setTab('active');
  };

  const getCountdown = (endTime: number) => {
    const diff = endTime - now;
    if (diff <= 0) {
        const overdue = Math.abs(diff);
        const hrs = Math.floor(overdue / (1000 * 60 * 60));
        const mins = Math.floor((overdue % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((overdue % (1000 * 60)) / 1000);
        return { 
            text: `-${hrs.toString().padStart(2,'0')}:${mins.toString().padStart(2,'0')}:${secs.toString().padStart(2,'0')}`, 
            isOverdue: true, 
            overdueBy: overdue 
        };
    }
    
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);
    return { 
        text: `${hrs.toString().padStart(2,'0')}:${mins.toString().padStart(2,'0')}:${secs.toString().padStart(2,'0')}`, 
        isOverdue: false 
    };
  };

  return (
    <div className="space-y-6 pb-28 animate-in slide-in-from-bottom-4">
      {finishingRental && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-[#1a1a1a] border border-white/10 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-6">
            <h3 className="text-xl font-black text-white text-center">Selesaikan Sewa?</h3>
            
            <div className="space-y-4">
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                    <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Penyewa</p>
                    <p className="font-bold text-lg text-white">{finishingRental.customerName}</p>
                    <p className="text-xs text-gray-400">{finishingRental.address}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                        <p className="text-[9px] text-gray-500 uppercase">Paket</p>
                        <p className="font-bold text-sm text-indigo-400">{finishingRental.packageName}</p>
                    </div>
                    <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                        <p className="text-[9px] text-gray-500 uppercase">Type</p>
                        <p className="font-bold text-sm text-indigo-400">{finishingRental.type === RentalType.PS_ONLY ? 'PS Only' : 'PS+TV'}</p>
                    </div>
                </div>
                
                {finishingRental.endTime < now && (
                    <div className="bg-rose-500/10 p-3 rounded-xl border border-rose-500/20 flex items-center gap-3">
                        <span className="text-xl">⚠️</span>
                        <div>
                        <p className="text-[10px] text-rose-500 font-black uppercase">Overdue / Terlambat</p>
                        <p className="text-xs text-rose-300">Cek denda keterlambatan jika ada.</p>
                        </div>
                    </div>
                )}

                <div className="flex justify-between items-center pt-2 border-t border-white/10">
                    <span className="text-xs font-black uppercase text-gray-500">Total Tagihan</span>
                    <span className="text-2xl font-black text-emerald-400">{formatCurrency(finishingRental.totalPrice)}</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setFinishingRental(null)} className="py-3 rounded-xl text-xs font-bold text-gray-400 hover:bg-white/5 transition-all">Batal</button>
                <button onClick={() => { onReturn(finishingRental.id); setFinishingRental(null); }} className="py-3 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 transition-all">Konfirmasi</button>
            </div>
            </div>
        </div>
      )}

      <div className="flex layer-bg p-1 rounded-xl">
        <button onClick={() => setTab('new')} className={`flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all ${tab === 'new' ? 'bg-indigo-600 text-white' : 'text-gray-500'}`}>Sewa Baru</button>
        <button onClick={() => setTab('active')} className={`flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all ${tab === 'active' ? 'bg-indigo-600 text-white' : 'text-gray-500'}`}>Sedang Sewa ({activeRentals.length})</button>
      </div>

      {tab === 'new' ? (
        <div className="glass-morphism p-6 rounded-[2rem] border-2 border-indigo-500/20 relative">
          <h2 className="text-xl font-black mb-6 text-[var(--text-color)]">Form Penyewaan</h2>
          
          <div className="space-y-4">
            
            {/* STICKY RENTAL TYPE FILTER */}
            <div className="sticky top-0 z-10 backdrop-blur-md pb-4 pt-1 bg-[var(--card-bg)]/80 -mx-6 px-6 border-b border-[var(--border-color)] mb-4">
                <label className="text-[10px] font-black text-gray-500 uppercase ml-2 mb-2 block">Tipe Paket (Sticky)</label>
                <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setType(RentalType.PS_ONLY)} className={`py-4 rounded-2xl border-2 text-xs font-black uppercase transition-all ${type === RentalType.PS_ONLY ? 'border-indigo-500 bg-indigo-500/10 text-[var(--text-color)] shadow-lg shadow-indigo-500/10' : 'border-[var(--border-color)] text-gray-500'}`}>PS Only</button>
                    <button onClick={() => setType(RentalType.PS_TV)} className={`py-4 rounded-2xl border-2 text-xs font-black uppercase transition-all ${type === RentalType.PS_TV ? 'border-emerald-500 bg-emerald-500/10 text-[var(--text-color)] shadow-lg shadow-emerald-500/10' : 'border-[var(--border-color)] text-gray-500'}`}>PS + TV 32"</button>
                </div>
            </div>

            <div className="layer-bg p-4 rounded-2xl mb-6 border border-[var(--border-color)]">
                <h3 className="text-[10px] font-black uppercase text-gray-500 mb-3 tracking-widest text-center">Harga Paket: {type === RentalType.PS_ONLY ? 'PS ONLY' : 'PS + TV'}</h3>
                <div className="flex justify-around text-center">
                    {[6, 12, 24].map(h => (
                        <div key={h}>
                            <div className="text-[10px] font-black text-gray-400 uppercase">{h} Jam</div>
                            <div className={`text-sm font-black ${type === RentalType.PS_ONLY ? 'text-indigo-400' : 'text-emerald-400'}`}>{formatCurrency(PRICING[type][h as 6|12|24])}</div>
                        </div>
                    ))}
                </div>
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase ml-2">Nama Penyewa</label>
              <input 
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                className="w-full layer-bg border border-[var(--border-color)] rounded-2xl px-5 py-4 font-bold outline-none focus:border-indigo-500 transition-all text-[var(--text-color)] placeholder-gray-500"
                placeholder="Masukkan nama..."
              />
              {existingCustomer && (
                <div className="mt-2 ml-2 flex items-center gap-2">
                  <span className={`text-[10px] px-2 py-0.5 rounded bg-white/5 border ${existingCustomer.color} font-black uppercase`}>Rank: {existingCustomer.rank}</span>
                  <span className="text-[10px] text-gray-500">Total Spend: {formatCurrency(existingCustomer.totalSpend)}</span>
                </div>
              )}
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase ml-2">Alamat Penyewa</label>
              <input 
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full layer-bg border border-[var(--border-color)] rounded-2xl px-5 py-4 font-bold outline-none focus:border-indigo-500 transition-all text-[var(--text-color)] placeholder-gray-500"
                placeholder="Masukkan alamat lengkap..."
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase ml-2">Durasi (Pilih)</label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {[6, 12, 24].map((h) => (
                  <button key={h} onClick={() => setDuration(h as 6|12|24)} className={`py-3 rounded-xl border text-center transition-all ${duration === h ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-[var(--border-color)] layer-bg text-[var(--text-color)]'}`}>
                    <span className="block text-lg font-black">{h}h</span>
                    <span className="text-[9px] opacity-70 block">{formatCurrency(PRICING[type][h as 6|12|24])}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase ml-2">Diskon (Rp)</label>
              <div className="relative">
                <input 
                    type="number"
                    min="0"
                    value={discount === 0 ? '' : discount}
                    onChange={e => {
                        const val = parseInt(e.target.value);
                        setDiscount(isNaN(val) ? 0 : Math.max(0, val));
                    }}
                    className="w-full layer-bg border border-[var(--border-color)] rounded-2xl px-5 py-3 pl-12 font-bold outline-none text-sm text-[var(--text-color)] placeholder-gray-500"
                    placeholder="0"
                />
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-black text-xs">Rp</span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-color)] mt-4 flex justify-between items-center">
               <div>
                  <span className="text-[10px] uppercase font-black text-gray-500 block">Total</span>
                  <span className="text-2xl font-black text-indigo-400">{formatCurrency(Math.max(0, PRICING[type][duration] - discount))}</span>
               </div>
               <button onClick={handleSubmit} className="px-8 py-4 bg-indigo-600 rounded-2xl font-black text-xs uppercase text-white shadow-lg shadow-indigo-600/20 active:scale-95 transition-all">Proses Sewa</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {activeRentals.length === 0 && <p className="text-center text-gray-500 italic py-10">Tidak ada unit yang sedang disewa.</p>}
          {activeRentals.map(r => {
             const countdown = getCountdown(r.endTime);
             return (
            <div key={r.id} className="glass-morphism p-5 rounded-[1.5rem] border border-[var(--border-color)] relative">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--text-color)]">{r.customerName}</h3>
                  <div className="flex items-center gap-2 mt-1">
                     <span className="text-[9px] px-2 py-0.5 rounded bg-white/5 border border-[var(--border-color)] text-gray-400">{r.address}</span>
                  </div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-2">{r.type === RentalType.PS_ONLY ? 'PS Only' : 'PS + TV'} • {r.packageName}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-black text-indigo-400">{formatCurrency(r.totalPrice)}</p>
                  <p className="text-[9px] text-gray-500">Diskon: {formatCurrency(r.discount)}</p>
                </div>
              </div>

              <div className={`rounded-xl p-4 mb-4 flex justify-between items-center relative overflow-hidden ${countdown.isOverdue ? 'bg-rose-500/10 border border-rose-500/20' : 'layer-bg border border-[var(--border-color)]'}`}>
                 <div>
                    <span className="text-[9px] text-gray-400 uppercase font-black tracking-widest block mb-1">
                        {countdown.isOverdue ? '⚠️ Overdue' : 'Sisa Waktu'}
                    </span>
                    <span className={`text-2xl font-mono font-black ${countdown.isOverdue ? 'text-rose-500' : 'text-emerald-400'}`}>
                        {countdown.text}
                    </span>
                 </div>
                 <div className="text-right">
                     <p className="text-[9px] text-gray-500">Selesai Pada</p>
                     <p className="text-xs font-bold text-[var(--text-color)]">{formatDateDDMMYYYY(new Date(r.endTime))} {new Date(r.endTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                 </div>
              </div>

              {extendId === r.id ? (
                 <div className="layer-bg p-3 rounded-xl animate-in zoom-in-95">
                    <p className="text-[10px] font-black uppercase text-center mb-2 text-[var(--text-color)]">Pilih Tambahan Waktu</p>
                    <div className="grid grid-cols-3 gap-2 mb-2">
                       {[6, 12, 24].map((h) => (
                         <button key={h} onClick={() => {
                            onExtend(r.id, h as 6|12|24, PRICING[r.type][h as 6|12|24]);
                            setExtendId(null);
                         }} className="py-2 text-[10px] font-black bg-indigo-600 text-white rounded-lg">+{h}h</button>
                       ))}
                    </div>
                    <button onClick={() => setExtendId(null)} className="w-full text-[10px] text-center text-gray-500">Batal</button>
                 </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setExtendId(r.id)} className="py-3 rounded-xl border border-[var(--border-color)] hover:bg-[var(--layer-bg)] text-[10px] font-black uppercase text-[var(--text-color)]">Tambah Waktu</button>
                  <button onClick={() => setFinishingRental(r)} className="py-3 rounded-xl bg-rose-600/20 text-rose-500 hover:bg-rose-600 hover:text-white transition-all text-[10px] font-black uppercase">Selesai/Kembali</button>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const App: React.FC = () => {
  const [view, setView] = useState<'UNITS' | 'RENTAL' | 'ANALYTICS'>('UNITS');
  const [psUnits, setPsUnits] = useState<PSUnit[]>(() => {
    const saved = localStorage.getItem('ps_units');
    return saved ? JSON.parse(saved) : Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      name: `PlayStation ${i + 1}`,
      status: PSStatus.AVAILABLE,
      customerName: '',
      startTime: null,
      finishedAt: null,
      durationInMinutes: 0,
      remainingSeconds: 0,
      totalCost: 0
    }));
  });
  
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    const saved = localStorage.getItem('history');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [activeRentals, setActiveRentals] = useState<ActiveRental[]>(() => {
    const saved = localStorage.getItem('active_rentals');
    return saved ? JSON.parse(saved) : [];
  });

  const [showSettings, setShowSettings] = useState(false);
  const [insight, setInsight] = useState('');
  const [toasts, setToasts] = useState<{id: number, message: string}[]>([]);
  
  // THEME STATE
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  useEffect(() => { localStorage.setItem('ps_units', JSON.stringify(psUnits)); }, [psUnits]);
  useEffect(() => { localStorage.setItem('history', JSON.stringify(history)); }, [history]);
  useEffect(() => { localStorage.setItem('active_rentals', JSON.stringify(activeRentals)); }, [activeRentals]);

  useEffect(() => {
    const timer = setInterval(() => {
        setPsUnits(prev => prev.map(u => {
            if (u.status === PSStatus.OCCUPIED && u.startTime) {
                const now = Date.now();
                const endTime = u.startTime + (u.durationInMinutes * 60 * 1000);
                const remaining = Math.max(0, Math.ceil((endTime - now) / 1000));
                
                if (remaining === 0 && u.status === PSStatus.OCCUPIED) {
                    playNotificationSound();
                    addToast(`Waktu Habis: ${u.name}`, 3000);
                    return { ...u, status: PSStatus.FINISHED, finishedAt: now, remainingSeconds: 0 };
                }
                return { ...u, remainingSeconds: remaining };
            }
            return u;
        }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const addToast = (msg: string, duration = 3000) => {
      const id = Date.now();
      setToasts(prev => [...prev, { id, message: msg }]);
  };

  const removeToast = (id: number) => {
      setToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleStartPS = (id: number, minutes: number, customerName: string) => {
      setPsUnits(prev => prev.map(u => {
          if (u.id === id) {
              const totalCost = (minutes / 60) * HOURLY_RATE;
              return {
                  ...u,
                  status: PSStatus.OCCUPIED,
                  startTime: Date.now(),
                  durationInMinutes: minutes,
                  customerName,
                  totalCost,
                  remainingSeconds: minutes * 60
              };
          }
          return u;
      }));
  };

  const handleStopPS = (id: number) => {
      setPsUnits(prev => prev.map(u => {
          if (u.id === id) {
             return { ...u, status: PSStatus.FINISHED, finishedAt: Date.now(), remainingSeconds: 0 };
          }
          return u;
      }));
  };

  const handleResetPS = (id: number) => {
      const unit = psUnits.find(u => u.id === id);
      if (unit && unit.status === PSStatus.FINISHED) {
          const record: HistoryRecord = {
              id: Date.now().toString(),
              unitName: unit.name,
              customerName: unit.customerName,
              duration: unit.durationInMinutes / 60, 
              cost: unit.totalCost, 
              timestamp: Date.now(),
              type: 'HOURLY'
          };
          setHistory(prev => [...prev, record]);
          
          setPsUnits(prev => prev.map(u => {
              if (u.id === id) {
                  return {
                      ...u,
                      status: PSStatus.AVAILABLE,
                      startTime: null,
                      finishedAt: null,
                      customerName: '',
                      durationInMinutes: 0,
                      remainingSeconds: 0,
                      totalCost: 0
                  };
              }
              return u;
          }));
      }
  };

  const handleForceResetPS = (id: number) => {
      setPsUnits(prev => prev.map(u => {
          if (u.id === id) {
              return {
                  ...u,
                  status: PSStatus.AVAILABLE,
                  startTime: null,
                  finishedAt: null,
                  customerName: '',
                  durationInMinutes: 0,
                  remainingSeconds: 0,
                  totalCost: 0
              };
          }
          return u;
      }));
  };

  const handleAddRental = (rental: ActiveRental) => {
      setActiveRentals(prev => [...prev, rental]);
  };

  const handleReturnRental = (id: string) => {
      const rental = activeRentals.find(r => r.id === id);
      if (rental) {
          const record: HistoryRecord = {
              id: Date.now().toString(),
              unitName: `Sewa ${rental.type === RentalType.PS_ONLY ? 'PS Only' : 'PS+TV'} (${rental.packageName})`,
              customerName: rental.customerName,
              duration: (rental.endTime - rental.startTime) / (1000 * 60 * 60),
              cost: rental.totalPrice,
              timestamp: Date.now(),
              type: 'RENTAL'
          };
          setHistory(prev => [...prev, record]);
          setActiveRentals(prev => prev.filter(r => r.id !== id));
      }
  };

  const handleExtendRental = (id: string, hours: number, additionalCost: number) => {
      setActiveRentals(prev => prev.map(r => {
          if (r.id === id) {
              return {
                  ...r,
                  endTime: r.endTime + (hours * 60 * 60 * 1000),
                  totalPrice: r.totalPrice + additionalCost,
                  packageName: r.packageName + ` + ${hours}h`
              };
          }
          return r;
      }));
  };

  const handleExport = () => {
      const data = { psUnits, history, activeRentals };
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ps_rental_backup_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
              try {
                  const data = JSON.parse(event.target?.result as string);
                  if (data.psUnits) setPsUnits(data.psUnits);
                  if (data.history) setHistory(data.history);
                  if (data.activeRentals) setActiveRentals(data.activeRentals);
                  addToast("Data berhasil diimport!");
                  setShowSettings(false);
              } catch (err) {
                  addToast("Gagal import data.");
              }
          };
          reader.readAsText(file);
      }
  };

  const handleResetApp = () => {
      if (confirm("Yakin ingin menghapus semua data?")) {
        localStorage.clear();
        window.location.reload();
      }
  };

  const topCustomers = useMemo(() => {
      const map = new Map<string, {name: string, spend: number, visits: number}>();
      history.forEach(h => {
          const entry = map.get(h.customerName) || { name: h.customerName, spend: 0, visits: 0 };
          entry.spend += h.cost;
          entry.visits += 1;
          map.set(h.customerName, entry);
      });
      return Array.from(map.values()).map(c => {
          const r = calculateRank(c.spend);
          return { ...c, totalSpend: c.spend, totalVisits: c.visits, ...r };
      }).sort((a,b) => b.spend - a.spend).slice(0, 5);
  }, [history]);

  useEffect(() => {
      if (view === 'ANALYTICS' && history.length > 0) {
          getBusinessInsights(history).then(setInsight);
      }
  }, [view, history]);

  return (
    <div className="min-h-screen bg-[var(--bg-color)] text-[var(--text-color)] font-sans selection:bg-indigo-500/30 pb-10 transition-colors duration-500">
        <header className="fixed top-0 inset-x-0 z-30 bg-[var(--bg-color)]/80 backdrop-blur-md border-b border-[var(--border-color)]">
            <div className="max-w-2xl mx-auto px-6 h-20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Logo />
                    <div>
                        <h1 className="text-lg font-black tracking-tight leading-none text-[var(--text-color)]">Infinity <span className="text-indigo-500">PS</span></h1>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Dashboard Manager</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {/* Theme Toggle Button */}
                    <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-white/5 active:scale-90 transition-all text-gray-400 hover:text-[var(--text-color)]">
                         {theme === 'dark' ? (
                             <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                             </svg>
                         ) : (
                             <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                             </svg>
                         )}
                    </button>
                    <button onClick={() => setShowSettings(true)} className="p-2 rounded-full hover:bg-white/5 active:scale-90 transition-all text-gray-400 hover:text-[var(--text-color)]">
                        <SettingsIcon />
                    </button>
                </div>
            </div>
            
            <div className="max-w-2xl mx-auto px-6 pb-0">
                <div className="flex gap-6 border-b border-transparent">
                    {(['UNITS', 'RENTAL', 'ANALYTICS'] as const).map(t => (
                        <button 
                            key={t} 
                            onClick={() => setView(t)}
                            className={`pb-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${view === t ? 'border-indigo-500 text-indigo-500' : 'border-transparent text-gray-500 hover:text-[var(--text-color)]'}`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </div>
        </header>

        <main className="pt-32 px-6 max-w-2xl mx-auto min-h-screen">
            {view === 'UNITS' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 animate-in slide-in-from-bottom-4">
                    {psUnits.map(unit => (
                        <PSUnitCard 
                            key={unit.id}
                            unit={unit}
                            onStart={handleStartPS}
                            onStop={handleStopPS}
                            onReset={handleResetPS}
                            onForceReset={handleForceResetPS}
                            hourlyRate={HOURLY_RATE}
                        />
                    ))}
                </div>
            )}
            
            {view === 'RENTAL' && (
                <RentalView 
                    activeRentals={activeRentals}
                    onAddRental={handleAddRental}
                    onReturn={handleReturnRental}
                    onExtend={handleExtendRental}
                    topCustomers={topCustomers}
                    onNotify={msg => addToast(msg)}
                />
            )}

            {view === 'ANALYTICS' && (
                <>
                    {insight && (
                        <div className="mb-6 p-5 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-600/20 animate-in zoom-in-95">
                            <div className="flex items-start gap-3">
                                <span className="text-2xl">💡</span>
                                <div>
                                    <h3 className="text-xs font-black uppercase opacity-70 mb-1">AI Business Insight</h3>
                                    <p className="text-sm font-medium leading-relaxed">"{insight}"</p>
                                </div>
                            </div>
                        </div>
                    )}
                    <AnalyticsView 
                        history={history} 
                        onClearHistory={() => {
                            setHistory([]);
                            addToast("Data history berhasil dihapus bersih!");
                        }} 
                    />
                </>
            )}
        </main>

        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end pointer-events-none">
            {toasts.map(t => (
                <div key={t.id} className="pointer-events-auto">
                    <Toast id={t.id} message={t.message} onClose={removeToast} />
                </div>
            ))}
        </div>

        {showSettings && (
            <SettingsModal 
                onClose={() => setShowSettings(false)}
                onExport={handleExport}
                onImport={handleImport}
                onReset={handleResetApp}
                history={history}
            />
        )}
    </div>
  );
};

export default App;
