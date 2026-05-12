/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  format, 
  getDaysInMonth, 
  isSameDay, 
  getDate,
  getMonth,
  getYear,
  addDays,
  addMonths,
  subMonths,
  isFriday,
  isSaturday,
  isSunday,
} from 'date-fns';
import { id } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calculator, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Info,
  Ban,
  Mail
} from 'lucide-react';

// --- Constants & Types ---

const MONTHS_LIST = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const YEARS_LIST = [2024, 2025, 2026, 2027];
const TOP_OPTIONS = [14, 30, 60, 90];
const CYCLE_OPTIONS = [1, 3, 6, 12];

interface BillingState {
  installationFee: number;
  monthlyFee: number;
  billingCycle: number;
  top: number;
  pph23: boolean;
  ppn11: boolean;
  materai: boolean;
  activationDate: Date;
  viewMonth: number;
  viewYear: number;
  isPreviousPaid: boolean;
}

// --- Helper Components ---

const CurrencyFormatter = ({ value }: { value: number }) => {
  return (
    <span>
      {new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(value)}
    </span>
  );
};

export default function App() {
  const [state, setState] = useState<BillingState>({
    installationFee: 0,
    monthlyFee: 0,
    billingCycle: 1,
    top: 14,
    pph23: false,
    ppn11: true,
    materai: false,
    activationDate: new Date(2026, 0, 1),
    viewMonth: 0,
    viewYear: 2026,
    isPreviousPaid: true,
  });

  const [pendingActivationDate, setPendingActivationDate] = useState<Date | null>(null);

  const [selectedMilestone, setSelectedMilestone] = useState<{
    type: 'active' | 'due' | 'isolated' | 'invoice';
    date: Date;
  } | null>(null);

  // --- Calculations ---

  const calculations = useMemo(() => {
    const { installationFee, monthlyFee, billingCycle, pph23, ppn11, materai, activationDate, top } = state;
    
    // 1. Invoice Date Calculation
    
    // 1. First Invoice (Starter Pack)
    const startDay = getDate(state.activationDate);
    const daysInStartMonth = getDaysInMonth(state.activationDate);
    const isFullFirstMonth = startDay === 1;

    // Prorate Amount: (Monthly Fee / Total Days) * Remaining Days
    const activeDays = daysInStartMonth - startDay + 1;
    const prorateAmount = isFullFirstMonth ? 0 : (monthlyFee / daysInStartMonth) * activeDays;
    
    // User wants: If start > 1st, then Install + Prorate.
    // If start == 1st, then Install + (Monthly Fee * Billing Cycle)
    const starterBase = installationFee + (isFullFirstMonth ? (monthlyFee * state.billingCycle) : prorateAmount);
    const starterPpn = state.ppn11 ? starterBase * 0.11 : 0;
    const starterPph = state.pph23 ? starterBase * 0.02 : 0;
    
    const starterThreshold = starterBase + starterPpn;
    const autoNeedsMaterai = starterThreshold > 7000000;
    const finalMaterai = (state.materai || autoNeedsMaterai) ? 10000 : 0;
    const starterPackTotal = starterBase + starterPpn - starterPph + finalMaterai;

    // 2. Recurring Monthly Fee (Future cycles)
    const recurringBase = monthlyFee * state.billingCycle;
    const recurringPpn = state.ppn11 ? recurringBase * 0.11 : 0;
    const recurringPph = state.pph23 ? recurringBase * 0.02 : 0;
    const recurringThreshold = recurringBase + recurringPpn;
    const autoNeedsMateraiMonthly = recurringThreshold > 7000000;
    const monthlyTotalFinal = recurringBase + recurringPpn - recurringPph + (state.materai || autoNeedsMateraiMonthly ? 10000 : 0);

    // 3. History / Arrears Logic
    const prevTotal = starterPackTotal; 
    const amountDue = state.isPreviousPaid ? monthlyTotalFinal : monthlyTotalFinal + prevTotal;

    // 4. Milestone Dates (Primary)
    const dueDate = addDays(state.activationDate, state.top);
    
    // Isolir: 27th of the month after Due Date
    const isolirMonth = addMonths(dueDate, 1);
    let isolDay = 27;
    const isolCheckDate = new Date(getYear(isolirMonth), getMonth(isolirMonth), isolDay);
    if (isFriday(isolCheckDate) || isSaturday(isolCheckDate) || isSunday(isolCheckDate)) {
      isolDay = 26;
    }
    const isolationDate = new Date(getYear(isolirMonth), getMonth(isolirMonth), isolDay);

    return {
      ppn: starterPpn,
      pph: starterPph,
      needsMaterai: finalMaterai > 0,
      autoNeedsMaterai,
      starterPackTotal,
      prevTotal,
      amountDue,
      monthlyTotal: monthlyTotalFinal,
      invoiceDate: state.activationDate,
      dueDate,
      isolationDate,
      isFullFirstMonth,
      prorateAmount,
      activeDays,
      daysInStartMonth,
      installationFee
    };
  }, [state]);

  const renderCalendar = (monthOffset: number) => {
    const baseDate = new Date(state.viewYear, state.viewMonth, 1);
    const targetDate = addMonths(baseDate, monthOffset);
    const currentMonth = getMonth(targetDate);
    const currentYear = getYear(targetDate);
    
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = getDaysInMonth(targetDate);
    
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const pads = Array.from({ length: firstDayOfMonth }, (_, i) => i);

    return (
      <div key={monthOffset} className="flex-1 min-w-[300px] p-6 rounded-[2.5rem] bg-white/40 backdrop-blur-xl border border-white/20 shadow-xl shadow-slate-200/50">
        <div className="text-center mb-6">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-[0.2em]">
            {MONTHS_LIST[currentMonth]} <span className="text-indigo-600/50">{currentYear}</span>
          </h3>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
            <div key={d} className="text-[9px] font-black text-slate-400 uppercase text-center py-2 tracking-widest">{d}</div>
          ))}
          {pads.map(p => <div key={`pad-${p}`} />)}
          {days.map(day => {
            const dateObj = new Date(currentYear, currentMonth, day);
            
            // Check for recurring milestones
            const monthDiffFromStart = (currentYear * 12 + currentMonth) - (getYear(state.activationDate) * 12 + getMonth(state.activationDate));
            const dayOfActivation = getDate(state.activationDate);
            
            const isInitialDay = isSameDay(dateObj, state.activationDate);
            const startDayNum = getDate(state.activationDate);
            const isProrateStart = startDayNum > 1;
            
            // Logic: 
            // 1st Invoice on Activation Date
            // Subsequent on the 1st of cycle months
            let isInvoice = false;
            if (monthDiffFromStart === 0) {
              isInvoice = day === startDayNum;
            } else if (monthDiffFromStart > 0 && day === 1) {
              if (isProrateStart) {
                // If prorate, first full cycle starts on Month 1, then 1+Cycle, 1+2*Cycle...
                isInvoice = (monthDiffFromStart - 1) % state.billingCycle === 0;
              } else {
                // If start on 1st, cycles are 0, Cycle, 2*Cycle...
                isInvoice = monthDiffFromStart % state.billingCycle === 0;
              }
            }
            
            // Due date logic needs to match above (Shift back TOP days to see if it lands on an invoice date)
            const potentialInvoiceDate = addDays(dateObj, -state.top);
            const piMonthDiff = (getYear(potentialInvoiceDate) * 12 + getMonth(potentialInvoiceDate)) - (getYear(state.activationDate) * 12 + getMonth(state.activationDate));
            const piDay = getDate(potentialInvoiceDate);
            
            let isDue = false;
            if (piMonthDiff === 0) {
              isDue = piDay === startDayNum;
            } else if (piMonthDiff > 0 && piDay === 1) {
              if (isProrateStart) {
                isDue = (piMonthDiff - 1) % state.billingCycle === 0;
              } else {
                isDue = piMonthDiff % state.billingCycle === 0;
              }
            }

            // Isolir logic: 27th of the month after a Due Date
            let isIsolir = false;
            if (day === 27 || day === 26) {
               // Check if the previous month had a due date
               const checkMonth = addMonths(dateObj, -1);
               // If there's an invoice in history that lands a Due Date in checkMonth
               for(let i=0; i<12; i++) {
                 // Calculate historical invoice date
                 let hInv;
                 if (i === 0) {
                   hInv = state.activationDate;
                 } else {
                   const shiftedMonth = isProrateStart ? (1 + (i - 1) * state.billingCycle) : (i * state.billingCycle);
                   hInv = new Date(getYear(state.activationDate), getMonth(state.activationDate) + shiftedMonth, 1);
                 }
                 
                 const hDue = addDays(hInv, state.top);
                 if (getMonth(hDue) === getMonth(checkMonth) && getYear(hDue) === getYear(checkMonth)) {
                   // Calculate the specific isolir date for that due date
                   const hIsolMonth = addMonths(hDue, 1);
                   let hIsolDay = 27;
                   const hIsolCheck = new Date(getYear(hIsolMonth), getMonth(hIsolMonth), hIsolDay);
                   if (isFriday(hIsolCheck) || isSaturday(hIsolCheck) || isSunday(hIsolCheck)) hIsolDay = 26;
                   if (isSameDay(dateObj, new Date(getYear(hIsolMonth), getMonth(hIsolMonth), hIsolDay))) {
                     isIsolir = true;
                     break;
                   }
                 }
               }
            }

            const isToday = isSameDay(dateObj, new Date());
            const isPending = pendingActivationDate && isSameDay(dateObj, pendingActivationDate);
            const isFirstOfMonth = day === 1;

            let dayStyle = "text-slate-600 hover:bg-white hover:shadow-sm";
            
            if (isInitialDay) {
              dayStyle = "bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-110 z-10 font-black";
            } else if (isInvoice) {
              dayStyle = "bg-blue-500 text-white shadow-lg shadow-blue-200 font-black animate-pulse ring-2 ring-blue-100 ring-offset-2";
            } else if (isDue) {
              dayStyle = "bg-red-600 text-white shadow-lg shadow-red-200 font-black ring-2 ring-red-100";
            } else if (isIsolir) {
              dayStyle = "bg-slate-900 text-white shadow-lg shadow-slate-400 font-black animate-pulse ring-1 ring-slate-400 ring-offset-1";
            } else if (isPending) {
              dayStyle = "bg-indigo-100 text-indigo-700 font-bold ring-2 ring-indigo-400 ring-offset-2 animate-pulse";
            } else if (isToday) {
              dayStyle = "bg-indigo-50 text-indigo-700 font-bold ring-1 ring-indigo-200";
            } else if (isFirstOfMonth) {
              dayStyle = "bg-blue-50 text-blue-600 font-bold ring-1 ring-blue-100 animate-pulse";
            }

            return (
              <button
                key={day}
                onClick={() => {
                  if (isInitialDay) {
                    setSelectedMilestone({ type: 'active', date: dateObj });
                    return;
                  }
                  if (isInvoice) {
                    setSelectedMilestone({ type: 'invoice', date: dateObj });
                    return;
                  }
                  if (isDue) {
                    setSelectedMilestone({ type: 'due', date: dateObj });
                    return;
                  }
                  if (isIsolir) {
                    setSelectedMilestone({ type: 'isolated', date: dateObj });
                    return;
                  }

                  // Handle double click selection
                  if (isPending) {
                    setState(prev => ({ ...prev, activationDate: dateObj }));
                    setPendingActivationDate(null);
                  } else {
                    setPendingActivationDate(dateObj);
                    // Clear pending after 2 seconds if not confirmed
                    setTimeout(() => setPendingActivationDate(null), 2000);
                  }
                }}
                className={`relative w-9 h-9 flex items-center justify-center rounded-full text-[11px] transition-all duration-300 ${dayStyle}`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 md:p-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        
        {/* Header */}
        <header className="sticky top-4 z-50 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/90 backdrop-blur-xl p-6 rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/40 transition-all duration-300">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200">
                <Calculator className="w-6 h-6 text-white" />
              </div>
              Simulasi Wadidaw
            </h1>
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mt-1 ml-[52px]">Buat yang bingung bingung aja!</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex bg-slate-50 px-4 py-3 rounded-2xl border border-slate-100">
              <div className="text-right">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Monthly Recurring</p>
                <p className="text-lg font-black text-indigo-500 leading-none">
                  <CurrencyFormatter value={calculations.monthlyTotal} />
                </p>
              </div>
            </div>
            <div className="bg-indigo-600 p-4 rounded-2xl shadow-xl shadow-indigo-100 flex items-center gap-6 min-w-[240px]">
              <div className="text-right w-full">
                <p className="text-[9px] font-bold text-indigo-200 uppercase tracking-widest leading-none mb-2">Grand Total Starter Pack</p>
                <p className="text-2xl font-black text-white leading-none">
                  <CurrencyFormatter value={calculations.starterPackTotal} />
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Milestone Popup */}
        <AnimatePresence>
          {selectedMilestone && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedMilestone(null)}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-sm bg-white rounded-[2.5rem] shadow-2xl p-8 border border-slate-100 overflow-hidden"
              >
                {/* Decorative background for popup */}
                <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl -mr-16 -mt-16 opacity-20 ${
                  selectedMilestone.type === 'active' ? 'bg-indigo-600' :
                  selectedMilestone.type === 'due' ? 'bg-amber-500' : 'bg-slate-900'
                }`} />

                <div className="relative">
                  <div className="flex items-center gap-4 mb-6">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${
                      selectedMilestone.type === 'active' ? 'bg-indigo-600 shadow-indigo-100' :
                      selectedMilestone.type === 'invoice' ? 'bg-blue-600 shadow-blue-100' :
                      selectedMilestone.type === 'due' ? 'bg-red-600 shadow-red-100' : 'bg-slate-900 shadow-slate-200'
                    }`}>
                      {selectedMilestone.type === 'active' && <CalendarIcon className="w-6 h-6 text-white" />}
                      {selectedMilestone.type === 'invoice' && <CheckCircle2 className="w-6 h-6 text-white" />}
                      {selectedMilestone.type === 'due' && <Mail className="w-6 h-6 text-white" />}
                      {selectedMilestone.type === 'isolated' && <Ban className="w-6 h-6 text-white" />}
                    </div>
                    <div>
                      <h4 className="text-xl font-black text-slate-800 tracking-tight leading-tight">
                        {selectedMilestone.type === 'active' && 'Layanan Aktif'}
                        {selectedMilestone.type === 'invoice' && 'Invoice Terbit'}
                        {selectedMilestone.type === 'due' && 'Jatuh Tempo'}
                        {selectedMilestone.type === 'isolated' && 'Isolir System'}
                      </h4>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">
                        {format(selectedMilestone.date, 'eeee, dd MMMM yyyy', { locale: id })}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    {selectedMilestone.type === 'active' && (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Layanan resmi diaktifkan. Masa langganan dimulai hari ini. Tagihan akumulatif akan terbit sesuai siklus billing di hari ini.
                          </p>
                          <div className={`text-[10px] px-3 py-1.5 rounded-lg inline-flex items-center gap-2 font-bold uppercase tracking-wider ${state.pph23 ? 'bg-amber-50 text-amber-600 border border-amber-100' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${state.pph23 ? 'bg-amber-500 animate-pulse' : 'bg-slate-300'}`} />
                            PPh 23: {state.pph23 ? 'Lapor Sendiri (Dipotong 2%)' : 'Diproses Penyedia'}
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div className={`grid ${getDate(selectedMilestone.date) === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                            {getDate(selectedMilestone.date) !== 1 && (
                              <button 
                                className="group/item relative bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100/50 text-center transition-all hover:bg-indigo-100/50"
                              >
                                <p className="text-[9px] font-black text-indigo-400 uppercase mb-1 tracking-widest">Prorate</p>
                                <p className="text-sm font-black text-indigo-700 truncate"><CurrencyFormatter value={calculations.prorateAmount} /></p>
                                
                                <div className="absolute inset-x-0 bottom-full mb-2 hidden group-hover/item:block z-50">
                                  <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl text-[9px] font-bold leading-relaxed w-48 mx-auto text-left border border-white/10 ring-4 ring-indigo-500/10">
                                    <p className="text-indigo-400 mb-1 text-[8px] uppercase tracking-widest">Rumus Prorate:</p>
                                    <p className="font-mono">({calculations.activeDays} Hari / {calculations.daysInStartMonth} Hari) × <CurrencyFormatter value={state.monthlyFee} /></p>
                                    <div className="mt-2 pt-2 border-t border-white/10 text-[8px] text-slate-400 italic">
                                      Terhitung: {format(state.activationDate, 'dd MMM')} s/d {format(new Date(getYear(state.activationDate), getMonth(state.activationDate), calculations.daysInStartMonth), 'dd MMM')}
                                    </div>
                                  </div>
                                </div>
                              </button>
                            )}
                            <button 
                              className="group/item relative bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50 text-center transition-all hover:bg-emerald-100/50"
                            >
                              <p className="text-[9px] font-black text-emerald-400 uppercase mb-1 tracking-widest">Est. Starter Pack</p>
                              <p className="text-sm font-black text-emerald-700 truncate"><CurrencyFormatter value={calculations.starterPackTotal} /></p>

                              <div className="absolute inset-x-0 bottom-full mb-2 hidden group-hover/item:block z-50">
                                <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl text-[9px] font-bold leading-relaxed w-52 mx-auto text-left border border-white/10 ring-4 ring-emerald-500/10">
                                  <p className="text-emerald-400 mb-1 text-[8px] uppercase tracking-widest">Rumus Starter Pack:</p>
                                  {calculations.isFullFirstMonth ? (
                                    <p className="font-mono">Install (<CurrencyFormatter value={state.installationFee} />) + ({state.billingCycle} × Monthly Fee)</p>
                                  ) : (
                                    <p className="font-mono">Install (<CurrencyFormatter value={state.installationFee} />) + Prorate (<CurrencyFormatter value={calculations.prorateAmount} />)</p>
                                  )}
                                  <div className="mt-2 pt-2 border-t border-white/10 text-[8px] text-slate-400 italic">
                                    Total Dasar + PPN 11% {state.pph23 ? '- PPh 23 2%' : ''} {calculations.needsMaterai ? '+ Meterai 10rb' : ''}
                                  </div>
                                </div>
                              </div>
                            </button>
                          </div>

                          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                             <div className="flex items-center gap-2 mb-2">
                               <Info className="w-3 h-3 text-indigo-500" />
                               <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Penjelasan Perhitungan</p>
                             </div>
                             <p className="text-[10px] text-slate-500 leading-relaxed italic">
                               {calculations.isFullFirstMonth 
                                 ? "Aktivasi di tanggal 1 mendapatkan siklus penuh ditambah biaya instalasi."
                                 : `Aktivasi di tanggal ${getDate(state.activationDate)} menggunakan prorate (${calculations.activeDays} hari) untuk bulan pertama, ditambah biaya instalasi.`
                               }
                               <span className="block mt-1 font-bold text-slate-600 underline">Arahkan kursor / Sentuh angka untuk melihat math breakdown.</span>
                             </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedMilestone.type === 'invoice' && (
                      <div className="space-y-6">
                        {/* Title Context */}
                        <div className="flex items-center justify-between px-1">
                          <div className="flex flex-col">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">
                              {isSameDay(selectedMilestone.date, state.activationDate) ? 'Tipe: Starter Pack' : 'Tipe: Monthly Recurring'}
                            </p>
                            <p className="text-[9px] font-bold text-indigo-400 italic">
                              {isSameDay(selectedMilestone.date, state.activationDate) 
                                ? (getDate(state.activationDate) > 1 ? 'Prorate + Install' : '1st Cycle + Install')
                                : `Cycle ${state.billingCycle} Bulan`
                              }
                            </p>
                          </div>
                          <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
                            {state.billingCycle} Bln
                          </p>
                        </div>

                        {/* Status Check - Only visible for recurring invoices or as simulation */}
                        <div className="p-6 bg-slate-50 rounded-[2.5rem] border border-slate-200">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4 text-center">Rekonsiliasi Pembayaran</p>
                          <div className="flex bg-white p-1.5 rounded-2xl border border-slate-200 shadow-inner">
                            <button 
                              onClick={() => setState(prev => ({ ...prev, isPreviousPaid: true }))}
                              className={`flex-1 py-3.5 rounded-xl text-[11px] font-black tracking-widest uppercase transition-all duration-300 ${state.isPreviousPaid ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-100 scale-[1.02]' : 'text-slate-400 hover:text-indigo-600'}`}
                            >
                              LUNAS (YES)
                            </button>
                            <button 
                              onClick={() => setState(prev => ({ ...prev, isPreviousPaid: false }))}
                              className={`flex-1 py-3.5 rounded-xl text-[11px] font-black tracking-widest uppercase transition-all duration-300 ${!state.isPreviousPaid ? 'bg-red-600 text-white shadow-xl shadow-red-100 scale-[1.02]' : 'text-slate-400 hover:text-red-600'}`}
                            >
                              BELUM (NO)
                            </button>
                          </div>
                          <p className="text-[9px] text-center text-slate-400 mt-4 font-medium italic">Sentuh status di atas untuk simulasi tunggakan</p>
                        </div>

                        <div className="space-y-3">
                          {!state.isPreviousPaid && (
                            <div className="p-6 bg-red-50/50 rounded-[2.2rem] border border-red-100 flex justify-between items-center group transition-all hover:bg-red-50 hover:border-red-200">
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                                  <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">
                                    Tagihan {MONTHS_LIST[getMonth(subMonths(selectedMilestone.date, isSameDay(selectedMilestone.date, state.activationDate) ? state.billingCycle : (getDate(state.activationDate) > 1 && getMonth(selectedMilestone.date) === (getMonth(state.activationDate)+1)%12 ? 0 : state.billingCycle)))]} (Kemarin)
                                  </p>
                                </div>
                                <p className="text-xl font-black text-red-700 tracking-tight"><CurrencyFormatter value={calculations.prevTotal} /></p>
                                <p className="text-[9px] font-bold text-red-400 mt-1 italic opacity-70">
                                  Tunggakan Invoice Sebelumnya
                                </p>
                              </div>
                            </div>
                          )}
                          
                          <div className="p-6 bg-blue-50/50 rounded-[2.2rem] border border-blue-100 flex justify-between items-center group transition-all hover:bg-blue-50 hover:border-blue-200">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                  {isSameDay(selectedMilestone.date, state.activationDate) ? 'Starter Pack' : 'Tagihan Berjalan'}
                                </p>
                              </div>
                              <p className="text-xl font-black text-blue-700 tracking-tight">
                                <CurrencyFormatter value={isSameDay(selectedMilestone.date, state.activationDate) ? calculations.starterPackTotal : calculations.monthlyTotal} />
                              </p>
                              <p className="text-[9px] font-bold text-blue-400 mt-1 italic opacity-70">
                                {isSameDay(selectedMilestone.date, state.activationDate) && getDate(state.activationDate) > 1 
                                  ? `Periode: ${format(state.activationDate, 'dd MMM')} - ${format(new Date(getYear(state.activationDate), getMonth(state.activationDate), getDaysInMonth(state.activationDate)), 'dd MMM')}`
                                  : `Cover Siklus ${state.billingCycle} Bulan`
                                }
                              </p>
                            </div>
                            <div className="text-right px-4 py-2 bg-white rounded-2xl border border-blue-100 shadow-sm">
                              <p className="text-[8px] font-black text-blue-300 uppercase leading-none mb-1">Cycle</p>
                              <p className="text-sm font-black text-blue-600 italic leading-none">
                                {isSameDay(selectedMilestone.date, state.activationDate) && getDate(state.activationDate) > 1 ? 'Prorate' : `${state.billingCycle} Bln`}
                              </p>
                            </div>
                          </div>

                          {!state.isPreviousPaid && (
                            <div className="mt-8 p-7 bg-slate-950 rounded-[2.5rem] shadow-2xl shadow-slate-300 flex justify-between items-center ring-8 ring-slate-50 relative overflow-hidden">
                              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                              <div className="relative z-10">
                                <p className="text-[11px] font-black text-slate-500 uppercase tracking-[0.4em] mb-1.5">Amount Due</p>
                                <p className="text-3xl font-black text-white italic tracking-tighter">
                                  <CurrencyFormatter value={state.isPreviousPaid ? (isSameDay(selectedMilestone.date, state.activationDate) ? calculations.starterPackTotal : calculations.monthlyTotal) : calculations.amountDue} />
                                </p>
                              </div>
                              <div className="relative z-10 w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-900/40">
                                <ArrowRight className="w-6 h-6 text-white animate-bounce-x" />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {selectedMilestone.type === 'due' && (
                      <div className="space-y-4">
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Batas akhir pembayaran tagihan (TOP <span className="font-bold text-red-600">{state.top} Hari</span>). 
                          Segera lakukan pelunasan untuk menghindari denda atau penangguhan layanan.
                        </p>
                        
                        {/* Determine if this is the due date for the first invoice */}
                        {(() => {
                          const potentialInvoiceDate = addDays(selectedMilestone.date, -state.top);
                          const isFirstDueDate = isSameDay(potentialInvoiceDate, state.activationDate);

                          return (
                            <div className="space-y-3">
                              <div className="p-5 bg-red-50/50 rounded-[2rem] border border-red-100 flex justify-between items-center group transition-all hover:bg-red-50">
                                <div>
                                  <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-1">
                                    {isFirstDueDate ? 'Tagihan Pertama (Starter Pack)' : 'Tagihan Berjalan'}
                                  </p>
                                  <p className="text-xl font-black text-red-700 tracking-tight">
                                    <CurrencyFormatter value={isFirstDueDate ? calculations.starterPackTotal : calculations.monthlyTotal} />
                                  </p>
                                </div>
                                <div className="w-10 h-10 rounded-2xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-200">
                                  <Mail className="w-5 h-5 text-white" />
                                </div>
                              </div>

                              {!state.isPreviousPaid && !isFirstDueDate && (
                                <div className="p-4 bg-red-100/30 rounded-2xl border border-red-200/50 flex justify-between items-center">
                                  <div className="flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-red-400" />
                                    <p className="text-[10px] font-bold text-red-600 uppercase">Tunggakan</p>
                                  </div>
                                  <p className="text-sm font-black text-red-700"><CurrencyFormatter value={calculations.prevTotal} /></p>
                                </div>
                              )}

                              {!state.isPreviousPaid && !isFirstDueDate && (
                                <div className="mt-4 p-6 bg-slate-950 rounded-[2.2rem] shadow-xl flex justify-between items-center">
                                  <div>
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-1">Amount Due</p>
                                    <p className="text-2xl font-black text-white italic tracking-tighter"><CurrencyFormatter value={calculations.amountDue} /></p>
                                  </div>
                                  <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center">
                                    <ArrowRight className="w-5 h-5 text-white animate-pulse" />
                                  </div>
                                </div>
                              )}
                              
                              {state.isPreviousPaid && isFirstDueDate && (
                                <div className="mt-4 p-5 bg-slate-900 rounded-[2.2rem] shadow-xl flex justify-between items-center ring-4 ring-slate-100">
                                  <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-1">Total Kewajiban</p>
                                    <p className="text-2xl font-black text-white italic tracking-tighter"><CurrencyFormatter value={calculations.starterPackTotal} /></p>
                                  </div>
                                  <ArrowRight className="w-6 h-6 text-indigo-400" />
                                </div>
                              )}
                              
                              {state.isPreviousPaid && !isFirstDueDate && (
                                <div className="mt-4 p-5 bg-slate-900 rounded-[2.2rem] shadow-xl flex justify-between items-center ring-4 ring-slate-100">
                                  <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-1">Total Kewajiban</p>
                                    <p className="text-2xl font-black text-white italic tracking-tighter"><CurrencyFormatter value={calculations.monthlyTotal} /></p>
                                  </div>
                                  <ArrowRight className="w-6 h-6 text-indigo-400" />
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {selectedMilestone.type === 'isolated' && (
                      <div className="space-y-4">
                        <div className="p-5 bg-slate-900 rounded-[2.5rem] border border-slate-700 shadow-2xl relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                          <div className="relative z-10 flex items-center gap-4 mb-4">
                            <div className="w-10 h-10 rounded-2xl bg-red-500 flex items-center justify-center shadow-lg shadow-red-900/50">
                              <Ban className="w-5 h-5 text-white" />
                            </div>
                            <h4 className="text-white font-black uppercase tracking-widest text-xs">Penangguhan Layanan</h4>
                          </div>
                          <p className="text-sm text-slate-400 leading-relaxed mb-4">
                            Layanan <span className="text-red-400 font-bold">Terisolir Otomatis</span>. Harap lunasi seluruh tunggakan sebesar:
                          </p>
                          <div className="py-3 px-4 bg-white/5 rounded-xl border border-white/10 flex justify-between items-center">
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Amount Due</p>
                            <p className="text-xl font-black text-white italic"><CurrencyFormatter value={calculations.amountDue} /></p>
                          </div>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                          <p className="text-[10px] font-black text-slate-400 flex items-center gap-2 uppercase tracking-tighter">
                            <Info className="w-3 h-3" /> System Policy
                          </p>
                          <p className="text-[10px] font-bold text-slate-500 mt-1 leading-relaxed italic">
                            Isolir dilakukan pkl 00:01 WIB. Tanggal disesuaikan jika jatuh pada hari libur/akhir pekan (Tgl 26/27).
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => setSelectedMilestone(null)}
                    className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-[0.2em] rounded-2xl transition-all"
                  >
                    Tutup Detail
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          
          <aside className="xl:col-span-2 space-y-5">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <h2 className="text-sm font-black flex items-center gap-2 text-slate-800 uppercase tracking-widest">
                <Info className="w-4 h-4 text-indigo-500" /> Params
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Install Fee</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                    <input 
                      type="number"
                      className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-xs font-bold"
                      placeholder="2000000"
                      value={state.installationFee || ''}
                      onChange={(e) => setState(prev => ({ ...prev, installationFee: Number(e.target.value) }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Monthly Fee</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                    <input 
                      type="number"
                      className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-xs font-bold"
                      placeholder="3000000"
                      value={state.monthlyFee || ''}
                      onChange={(e) => setState(prev => ({ ...prev, monthlyFee: Number(e.target.value) }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Cycle</label>
                  <select 
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold"
                    value={state.billingCycle}
                    onChange={(e) => setState(prev => ({ ...prev, billingCycle: Number(e.target.value) }))}
                  >
                    {CYCLE_OPTIONS.map(opt => <option key={opt} value={opt}>{opt} Bulan</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">TOP</label>
                  <select 
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-bold"
                    value={state.top}
                    onChange={(e) => setState(prev => ({ ...prev, top: Number(e.target.value) }))}
                  >
                    {TOP_OPTIONS.map(opt => <option key={opt} value={opt}>{opt} Hari</option>)}
                  </select>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  <label className="flex items-center gap-2.5 cursor-pointer group">
                    <input 
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      checked={state.pph23}
                      onChange={(e) => setState(prev => ({ ...prev, pph23: e.target.checked }))}
                    />
                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tight">PPH 23 (2%)</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer group">
                    <input 
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      checked={state.ppn11}
                      onChange={(e) => setState(prev => ({ ...prev, ppn11: e.target.checked }))}
                    />
                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tight">PPN 11%</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer group">
                    <input 
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      checked={state.materai || calculations.autoNeedsMaterai}
                      onChange={(e) => setState(prev => ({ ...prev, materai: e.target.checked }))}
                    />
                    <span className={`text-[10px] font-bold uppercase tracking-tight transition-colors ${calculations.autoNeedsMaterai ? 'text-indigo-600' : 'text-slate-600 group-hover:text-indigo-600'}`}>
                      Meterai {calculations.autoNeedsMaterai && <span className="text-[8px] animate-pulse ml-1">(Auto &gt; 7Jt)</span>}
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="flex flex-col bg-indigo-50 p-2.5 rounded-xl border border-indigo-100">
                  <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest mb-0.5">Grand Total Starter</span>
                  <span className="text-[13px] font-black text-indigo-700 truncate"><CurrencyFormatter value={calculations.starterPackTotal} /></span>
                </div>
                <div className="flex flex-col px-1">
                  <span className="text-[8px] font-black text-indigo-400 uppercase tracking-widest">Monthly Recurring</span>
                  <span className="text-[12px] font-black text-indigo-600 truncate"><CurrencyFormatter value={calculations.monthlyTotal} /></span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-sm font-black flex items-center gap-2 text-slate-800 uppercase tracking-widest px-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Ringkasan Tagihan
              </h2>
              <div className="space-y-3">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Siklus Billing</span>
                    <span className="text-xs font-black text-slate-700">{state.billingCycle} Bulan</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Periode Cover</span>
                    <span className="text-xs font-black text-slate-700">{calculations.isFullFirstMonth ? state.billingCycle : state.billingCycle + ' + Prorate'}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200 mt-1">
                    <span className="text-[10px] font-black text-indigo-500 uppercase">Jatuh Tempo</span>
                    <span className="text-[11px] font-black text-indigo-700">{format(calculations.dueDate, 'dd MMM yyyy', { locale: id })}</span>
                  </div>
                </div>

                <div className="p-3 text-[10px] text-slate-500 leading-relaxed bg-indigo-50/30 rounded-xl border border-indigo-100/50">
                  <p className="font-bold text-indigo-600 mb-1 flex items-center gap-1">
                    <Info className="w-3 h-3" /> Info Penagihan
                  </p>
                  Tagihan pertama (Invoice) akan terbit pada tanggal <strong>{format(calculations.invoiceDate, 'dd-MM-yyyy')}</strong>.
                  Mengakumulasi biaya satu siklus penuh {state.billingCycle > 1 ? `(${state.billingCycle} bulan)` : ''} 
                  {calculations.prorateAmount > 0 ? ' ditambah prorate hari pertama.' : '.'}
                </div>
              </div>
            </div>
          </aside>

          <main className="xl:col-span-10 space-y-5">
            <div className="bg-white/60 backdrop-blur-sm p-8 md:p-10 rounded-[3rem] border border-slate-200 shadow-xl shadow-slate-200/40 overflow-hidden min-h-[650px] relative">
              <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50/50 rounded-full blur-[100px] -mr-48 -mt-48 -z-10"></div>
              <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-50/30 rounded-full blur-[100px] -ml-48 -mb-48 -z-10"></div>

              <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-6 border-b border-slate-100 pb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200">
                    <CalendarIcon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">Timeline Billing</h2>
                    <p className="text-sm text-slate-400 font-bold uppercase tracking-[0.1em]">Pilih Tanggal Aktivasi pada Kalender</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-8">
                {Array.from({ 
                  length: Math.max(state.billingCycle, Math.ceil(state.top / 30)) + 2
                }, (_, i) => renderCalendar(i))}
              </div>

              <div className="mt-16 pt-10 border-t border-slate-100 flex flex-wrap gap-8 justify-center lg:justify-start">
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-indigo-600 shadow-md shadow-indigo-100"></div>
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-[0.15em] leading-none">Aktivasi</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500 shadow-md shadow-blue-100 animate-pulse ring-2 ring-blue-200"></div>
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-[0.15em] leading-none">Invoice Keluar</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-red-600 shadow-md shadow-red-100"></div>
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-[0.15em] leading-none">Jatuh Tempo</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-slate-900 shadow-md shadow-slate-200 animate-pulse ring-2 ring-slate-100"></div>
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-[0.15em] leading-none">Isolir</span>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
