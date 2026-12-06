'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Car,
  Users,
  Plus,
  Pencil,
  Trash2,
  Lock,
  Eye,
  EyeOff,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

type User = { id: string; name: string; role: string; pin: string | null; color: string };
type Vehicle = { id: string; name: string; license_plate: string | null; parking_spot: string | null; color: string };
type Reservation = {
  id: string;
  vehicle_id: string;
  user_id: string;
  start_time: string;
  end_time: string;
  note: string | null;
};

const COLORS = ['#2563eb', '#059669', '#d97706', '#db2777', '#7c3aed', '#0891b2', '#dc2626'];

function toLocalDateStr(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLocalTimeStr(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function VehiclePlannerApp() {
  const [users, setUsers] = useState<User[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [unlockedPins, setUnlockedPins] = useState<Record<string, string>>({});
  const [pinPromptUser, setPinPromptUser] = useState<User | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<'calendar' | 'vehicles' | 'users'>('calendar');
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');
  const [viewDate, setViewDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateStr(new Date()));
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);

  // Reservierungs-Modal State
  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<Reservation | null>(null);
  const [resVehicleId, setResVehicleId] = useState('');
  const [resDate, setResDate] = useState('');
  const [resStart, setResStart] = useState('09:00');
  const [resEnd, setResEnd] = useState('12:00');
  const [resNote, setResNote] = useState('');
  const [resError, setResError] = useState('');
  const [saving, setSaving] = useState(false);

  // Fahrzeug-Modal State
  const [vehModalOpen, setVehModalOpen] = useState(false);
  const [editingVeh, setEditingVeh] = useState<Vehicle | null>(null);
  const [vehName, setVehName] = useState('');
  const [vehPlate, setVehPlate] = useState('');
  const [vehSpot, setVehSpot] = useState('');
  const [vehColor, setVehColor] = useState(COLORS[0]);
  const [deletingVeh, setDeletingVeh] = useState<Vehicle | null>(null);

  // Nutzer-Formular & Lösch-State
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState('Familie');
  const [newUserPin, setNewUserPin] = useState('');
  const [showNewUserPin, setShowNewUserPin] = useState(false);
  const [newUserColor, setNewUserColor] = useState(COLORS[0]);
  const [revealedUserPins, setRevealedUserPins] = useState<Record<string, boolean>>({});
  const [deletingUser, setDeletingUser] = useState<User | null>(null);

  const loadData = async () => {
    const res = await fetch('/api/data', { cache: 'no-store' });
    const data = await res.json();
    if (data.users) {
      setUsers(data.users);
      setVehicles(data.vehicles || []);
      setReservations(data.reservations || []);
      setCurrentUserId((prev) => {
        if (prev && data.users.some((u: User) => u.id === prev)) return prev;
        const saved = typeof window !== 'undefined' ? localStorage.getItem('vp_user_id') : null;
        if (saved && data.users.some((u: User) => u.id === saved)) return saved;
        return data.users[0]?.id || '';
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const currentUser = users.find((u) => u.id === currentUserId);

  const handleSelectUser = (targetId: string) => {
    const target = users.find((u) => u.id === targetId);
    if (!target) return;
    if (target.pin && unlockedPins[target.id] !== target.pin) {
      setPinPromptUser(target);
      setPinInput('');
      setPinError('');
      return;
    }
    setCurrentUserId(target.id);
    localStorage.setItem('vp_user_id', target.id);
  };

  const confirmPinSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinPromptUser) return;
    if (pinInput === pinPromptUser.pin) {
      setUnlockedPins((prev) => ({ ...prev, [pinPromptUser.id]: pinInput }));
      setCurrentUserId(pinPromptUser.id);
      localStorage.setItem('vp_user_id', pinPromptUser.id);
      setPinPromptUser(null);
    } else {
      setPinError('Falsche PIN. Bitte erneut versuchen.');
    }
  };

  // Kalender-Tage berechnen
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    if (calendarMode === 'week') {
      const base = new Date(selectedDate + 'T12:00:00');
      const dayOfWeek = (base.getDay() + 6) % 7;
      const monday = new Date(base);
      monday.setDate(base.getDate() - dayOfWeek);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return { date: d, inCurrentMonth: true };
      });
    }
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const startDate = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return { date: d, inCurrentMonth: d.getMonth() === month };
    });
  }, [viewDate, calendarMode, selectedDate]);

  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => vehicleFilter === 'all' || r.vehicle_id === vehicleFilter);
  }, [reservations, vehicleFilter]);

  const displayedReservations = useMemo(() => {
    if (showAllUpcoming) {
      const nowIso = new Date().toISOString();
      return filteredReservations.filter((r) => r.end_time >= nowIso);
    }
    return filteredReservations.filter((r) => {
      const s = toLocalDateStr(new Date(r.start_time));
      const e = toLocalDateStr(new Date(r.end_time));
      return selectedDate >= s && selectedDate <= e;
    });
  }, [filteredReservations, selectedDate, showAllUpcoming]);

  // Live-Belegung im Reservierungs-Modal (06:00 - 23:00)
  const dayOccupancy = useMemo(() => {
    if (!resVehicleId || !resDate) return { busy: [], freeGaps: [], hasOverlap: false };
    const dayStart = new Date(`${resDate}T06:00:00`);
    const dayEnd = new Date(`${resDate}T23:00:00`);
    const totalMins = 17 * 60;

    const busy = reservations
      .filter((r) => r.vehicle_id === resVehicleId && (!editingRes || r.id !== editingRes.id))
      .map((r) => ({
        ...r,
        s: new Date(r.start_time),
        e: new Date(r.end_time),
        userName: users.find((u) => u.id === r.user_id)?.name || 'Unbekannt',
      }))
      .filter((r) => r.e > dayStart && r.s < dayEnd)
      .sort((a, b) => a.s.getTime() - b.s.getTime());

    const freeGaps: { start: string; end: string }[] = [];
    let cursor = dayStart.getTime();
    for (const b of busy) {
      const bStart = Math.max(b.s.getTime(), dayStart.getTime());
      if (bStart - cursor >= 30 * 60 * 1000) {
        freeGaps.push({ start: toLocalTimeStr(new Date(cursor)), end: toLocalTimeStr(new Date(bStart)) });
      }
      cursor = Math.max(cursor, Math.min(b.e.getTime(), dayEnd.getTime()));
    }
    if (dayEnd.getTime() - cursor >= 30 * 60 * 1000) {
      freeGaps.push({ start: toLocalTimeStr(new Date(cursor)), end: toLocalTimeStr(dayEnd) });
    }

    const selStart = new Date(`${resDate}T${resStart}:00`);
    const selEnd = new Date(`${resDate}T${resEnd}:00`);
    const hasOverlap =
      selEnd <= selStart ||
      reservations.some(
        (r) =>
          r.vehicle_id === resVehicleId &&
          (!editingRes || r.id !== editingRes.id) &&
          selStart < new Date(r.end_time) &&
          selEnd > new Date(r.start_time)
      );

    return { busy, freeGaps, hasOverlap, dayStart, totalMins };
  }, [resVehicleId, resDate, resStart, resEnd, reservations, editingRes, users]);

  const openNewReservation = () => {
    setEditingRes(null);
    setResVehicleId(vehicleFilter !== 'all' ? vehicleFilter : vehicles[0]?.id || '');
    setResDate(selectedDate);
    setResStart('09:00');
    setResEnd('12:00');
    setResNote('');
    setResError('');
    setResModalOpen(true);
  };

  const openEditReservation = (r: Reservation) => {
    const s = new Date(r.start_time);
    const e = new Date(r.end_time);
    setEditingRes(r);
    setResVehicleId(r.vehicle_id);
    setResDate(toLocalDateStr(s));
    setResStart(toLocalTimeStr(s));
    setResEnd(toLocalTimeStr(e));
    setResNote(r.note || '');
    setResError('');
    setResModalOpen(true);
  };

  const saveReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const startIso = new Date(`${resDate}T${resStart}:00`).toISOString();
    const endIso = new Date(`${resDate}T${resEnd}:00`).toISOString();
    if (endIso <= startIso) {
      setResError('Die Endzeit muss nach der Startzeit liegen.');
      return;
    }
    setSaving(true);
    setResError('');

    const payload = {
      id: editingRes?.id,
      vehicle_id: resVehicleId,
      user_id: currentUser.id,
      current_user_id: currentUser.id,
      pin: unlockedPins[currentUser.id] || '',
      start_time: startIso,
      end_time: endIso,
      note: resNote,
    };

    const res = await fetch('/api/reservations', {
      method: editingRes ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setResError(data.error || 'Speichern fehlgeschlagen.');
      return;
    }
    setResModalOpen(false);
    await loadData();
  };

  const deleteReservation = async (r: Reservation) => {
    if (!currentUser || !confirm('Diese Reservierung wirklich stornieren?')) return;
    const pin = encodeURIComponent(unlockedPins[currentUser.id] || '');
    await fetch(`/api/reservations?id=${r.id}&user_id=${currentUser.id}&pin=${pin}`, { method: 'DELETE' });
    await loadData();
  };

  const openVehicleModal = (v?: Vehicle) => {
    setEditingVeh(v || null);
    setVehName(v?.name || '');
    setVehPlate(v?.license_plate || '');
    setVehSpot(v?.parking_spot || '');
    setVehColor(v?.color || COLORS[0]);
    setVehModalOpen(true);
  };

  const saveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehName.trim()) return;
    await fetch('/api/vehicles', {
      method: editingVeh ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingVeh?.id,
        name: vehName.trim(),
        license_plate: vehPlate.trim() || null,
        parking_spot: vehSpot.trim() || null,
        color: vehColor,
        created_by: currentUser?.id,
      }),
    });
    setVehModalOpen(false);
    await loadData();
  };

  const confirmDeleteVehicle = async () => {
    if (!deletingVeh) return;
    await fetch(`/api/vehicles?id=${deletingVeh.id}`, { method: 'DELETE' });
    if (vehicleFilter === deletingVeh.id) setVehicleFilter('all');
    setDeletingVeh(null);
    await loadData();
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim()) return;
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newUserName.trim(),
        role: newUserRole,
        pin: newUserPin.trim() || null,
        color: newUserColor,
      }),
    });
    setNewUserName('');
    setNewUserPin('');
    await loadData();
  };

  const confirmDeleteUser = async () => {
    if (!deletingUser) return;
    await fetch(`/api/users?id=${deletingUser.id}`, { method: 'DELETE' });
    setDeletingUser(null);
    await loadData();
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Lade Fahrzeug-Planer...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 text-white p-2 rounded-xl">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">Fuhrpark-Planer</h1>
              <p className="text-xs text-slate-500">Gemeinsame Fahrzeug-Buchung</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 hidden sm:inline">Aktiv:</span>
            <select
              value={currentUserId}
              onChange={(e) => handleSelectUser(e.target.value)}
              className="text-sm font-medium bg-slate-100 border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} {u.pin ? '🔒' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="max-w-4xl mx-auto mt-3 grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center justify-center gap-1.5 py-1.5 text-sm font-medium rounded-lg transition ${
              activeTab === 'calendar' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarIcon className="w-4 h-4" /> Kalender & Plan
          </button>
          <button
            onClick={() => setActiveTab('vehicles')}
            className={`flex items-center justify-center gap-1.5 py-1.5 text-sm font-medium rounded-lg transition ${
              activeTab === 'vehicles' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Car className="w-4 h-4" /> Fahrzeuge ({vehicles.length})
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center justify-center gap-1.5 py-1.5 text-sm font-medium rounded-lg transition ${
              activeTab === 'users' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" /> Nutzer ({users.length})
          </button>
        </nav>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-5">
        {activeTab === 'calendar' && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setVehicleFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  vehicleFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Alle Fahrzeuge
              </button>
              {vehicles.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setVehicleFilter(v.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                    vehicleFilter === v.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: v.color }} />
                  {v.name}
                </button>
              ))}
            </div>

            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const d = new Date(viewDate);
                      d.setMonth(d.getMonth() - 1);
                      setViewDate(d);
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="font-semibold text-sm">
                    {viewDate.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}
                  </h2>
                  <button
                    onClick={() => {
                      const d = new Date(viewDate);
                      d.setMonth(d.getMonth() + 1);
                      setViewDate(d);
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs">
                  <button
                    onClick={() => setCalendarMode('month')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      calendarMode === 'month' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    Monat
                  </button>
                  <button
                    onClick={() => setCalendarMode('week')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      calendarMode === 'week' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    Woche
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 mb-1">
                {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map(({ date, inCurrentMonth }) => {
                  const dStr = toLocalDateStr(date);
                  const isSelected = !showAllUpcoming && dStr === selectedDate;
                  const isToday = dStr === toLocalDateStr(new Date());
                  const dayVehicles = Array.from(
                    new Set(
                      filteredReservations
                        .filter((r) => {
                          const s = toLocalDateStr(new Date(r.start_time));
                          const e = toLocalDateStr(new Date(r.end_time));
                          return dStr >= s && dStr <= e;
                        })
                        .map((r) => r.vehicle_id)
                    )
                  );

                  return (
                    <button
                      key={dStr}
                      onClick={() => {
                        setSelectedDate(dStr);
                        setShowAllUpcoming(false);
                      }}
                      className={`h-11 rounded-xl flex flex-col items-center justify-center transition border ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-600 font-bold'
                          : isToday
                          ? 'bg-blue-50 text-blue-700 border-blue-200 font-semibold'
                          : inCurrentMonth
                          ? 'bg-white hover:bg-slate-50 border-transparent text-slate-800'
                          : 'bg-slate-50/50 border-transparent text-slate-300'
                      }`}
                    >
                      <span className="text-xs">{date.getDate()}</span>
                      <div className="flex gap-0.5 mt-0.5 h-1.5">
                        {dayVehicles.map((vid) => {
                          const veh = vehicles.find((v) => v.id === vid);
                          return (
                            <span
                              key={vid}
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#ffffff' : veh?.color || '#64748b' }}
                            />
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap gap-3">
                  {vehicles.map((v) => (
                    <span key={v.id} className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: v.color }} />
                      {v.name}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => setShowAllUpcoming((v) => !v)}
                  className="text-blue-600 font-medium hover:underline"
                >
                  {showAllUpcoming ? 'Nur ausgewählten Tag zeigen' : 'Alle anstehenden Tage anzeigen'}
                </button>
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-slate-700">
                  {showAllUpcoming
                    ? 'Alle anstehenden Reservierungen'
                    : `Buchungen am ${new Date(selectedDate + 'T12:00:00').toLocaleDateString('de-DE', {
                        weekday: 'long',
                        day: '2-digit',
                        month: '2-digit',
                      })}`}
                </h3>
                <span className="text-xs text-slate-400">{displayedReservations.length} Einträge</span>
              </div>

              {displayedReservations.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm text-slate-500">
                  Keine Reservierungen für diese Auswahl vorhanden.
                </div>
              ) : (
                displayedReservations.map((r) => {
                  const veh = vehicles.find((v) => v.id === r.vehicle_id);
                  const driver = users.find((u) => u.id === r.user_id);
                  const isOwn = r.user_id === currentUserId;
                  const s = new Date(r.start_time);
                  const e = new Date(r.end_time);

                  return (
                    <div
                      key={r.id}
                      className={`bg-white rounded-2xl p-3.5 border transition flex items-center justify-between gap-3 ${
                        isOwn ? 'border-blue-400 shadow-sm' : 'border-slate-200 opacity-90'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-1.5 self-stretch rounded-full shrink-0"
                          style={{ backgroundColor: veh?.color || '#64748b' }}
                        />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm">{veh?.name || 'Fahrzeug'}</span>
                            {veh?.license_plate && (
                              <span className="text-[11px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">
                                {veh.license_plate}
                              </span>
                            )}
                            <span
                              className="text-[11px] px-2 py-0.5 rounded-full text-white font-medium"
                              style={{ backgroundColor: driver?.color || '#475569' }}
                            >
                              {driver?.name} {isOwn ? '(Ich)' : ''}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {showAllUpcoming && `${s.toLocaleDateString('de-DE')} · `}
                            {toLocalTimeStr(s)} – {toLocalTimeStr(e)} Uhr
                          </div>
                          {r.note && <p className="text-xs text-slate-500 mt-1">„{r.note}“</p>}
                        </div>
                      </div>

                      {isOwn ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditReservation(r)}
                            className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl"
                            title="Bearbeiten"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteReservation(r)}
                            className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl"
                            title="Stornieren"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="p-2 text-slate-300" title="Fremde Reservierung (gesperrt)">
                          <Lock className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </section>
          </>
        )}

        {activeTab === 'vehicles' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Verfügbare Fahrzeuge</h2>
              <button
                onClick={() => openVehicleModal()}
                className="flex items-center gap-1.5 bg-blue-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" /> Neues Fahrzeug
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {vehicles.map((v) => {
                const count = reservations.filter((r) => r.vehicle_id === v.id).length;
                return (
                  <div key={v.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: v.color }} />
                        <div>
                          <h3 className="font-bold text-sm">{v.name}</h3>
                          {v.license_plate && (
                            <span className="text-xs font-mono text-slate-500">{v.license_plate}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => openVehicleModal(v)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Fahrzeug bearbeiten"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingVeh(v)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Fahrzeug löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {v.parking_spot || 'Kein fester Stellplatz'}
                      </span>
                      <span>{count} Buchungen</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'users' && (
          <section className="space-y-5">
            <form onSubmit={createUser} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
              <h2 className="font-bold text-sm">Neuen Nutzer anlegen</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Name (z. B. Thomas)"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  <option value="Familie">Familie</option>
                  <option value="Haushalt">Haushalt</option>
                  <option value="Mitfahrer">Mitfahrer</option>
                </select>
                <div className="relative">
                  <input
                    type={showNewUserPin ? 'text' : 'password'}
                    maxLength={4}
                    pattern="\d{4}"
                    placeholder="4-stellige PIN (optional)"
                    value={newUserPin}
                    onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewUserPin((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                  >
                    {showNewUserPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 mr-1">Avatar-Farbe:</span>
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setNewUserColor(c)}
                      className={`w-6 h-6 rounded-full border-2 ${
                        newUserColor === c ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-700"
                >
                  Nutzer speichern
                </button>
              </div>
            </form>

            <div className="grid sm:grid-cols-2 gap-3">
              {users.map((u) => {
                const isCurrent = u.id === currentUserId;
                const count = reservations.filter((r) => r.user_id === u.id).length;
                const pinVisible = revealedUserPins[u.id];
                return (
                  <div
                    key={u.id}
                    className={`bg-white border rounded-2xl p-4 flex items-center justify-between gap-3 ${
                      isCurrent ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full text-white font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          {u.name}
                          {isCurrent && (
                            <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">
                              Aktiv
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>{u.role}</span>
                          <span>·</span>
                          <span>{count} Termine</span>
                          {u.pin && (
                            <button
                              onClick={() => setRevealedUserPins((p) => ({ ...p, [u.id]: !p[u.id] }))}
                              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                            >
                              · PIN: {pinVisible ? u.pin : '••••'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isCurrent && (
                        <button
                          onClick={() => handleSelectUser(u.id)}
                          className="text-xs bg-slate-100 hover:bg-slate-200 font-medium px-2.5 py-1.5 rounded-lg"
                        >
                          Wechseln
                        </button>
                      )}
                      {!isCurrent && (
                        <button
                          onClick={() => setDeletingUser(u)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                          title="Nutzer löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {vehicles.length > 0 && (
        <button
          onClick={openNewReservation}
          className="fixed bottom-5 right-5 z-30 flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-3.5 rounded-full shadow-lg shadow-blue-600/30 transition"
        >
          <Plus className="w-5 h-5" /> Reservieren
        </button>
      )}

      {resModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingRes ? 'Reservierung bearbeiten' : 'Neue Fahrzeug-Reservierung'}
              </h3>
              <button onClick={() => setResModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveReservation} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fahrzeug</label>
                  <select
                    value={resVehicleId}
                    onChange={(e) => setResVehicleId(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Datum</label>
                  <input
                    type="date"
                    required
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Startzeit</label>
                  <input
                    type="time"
                    required
                    value={resStart}
                    onChange={(e) => setResStart(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Endzeit</label>
                  <input
                    type="time"
                    required
                    value={resEnd}
                    onChange={(e) => setResEnd(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Tagesplan-Ausschnitt (06:00 – 23:00 Uhr)</span>
                  {dayOccupancy.hasOverlap ? (
                    <span className="text-red-600 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> Überschneidung!
                    </span>
                  ) : (
                    <span className="text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Zeitfenster frei
                    </span>
                  )}
                </div>

                <div className="relative h-7 bg-slate-200/80 rounded-lg overflow-hidden">
                  {dayOccupancy.busy.map((b) => {
                    const dayStartMs = dayOccupancy.dayStart!.getTime();
                    const totalMs = dayOccupancy.totalMins! * 60 * 1000;
                    const left = Math.max(0, ((b.s.getTime() - dayStartMs) / totalMs) * 100);
                    const width = Math.min(100 - left, ((b.e.getTime() - b.s.getTime()) / totalMs) * 100);
                    return (
                      <div
                        key={b.id}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        className="absolute top-0 bottom-0 bg-slate-500/80 text-[10px] text-white flex items-center justify-center truncate px-1"
                        title={`${b.userName}: ${toLocalTimeStr(b.s)}-${toLocalTimeStr(b.e)}`}
                      >
                        {b.userName}
                      </div>
                    );
                  })}

                  {(() => {
                    const dayStartMs = dayOccupancy.dayStart!.getTime();
                    const totalMs = dayOccupancy.totalMins! * 60 * 1000;
                    const sMs = new Date(`${resDate}T${resStart}:00`).getTime();
                    const eMs = new Date(`${resDate}T${resEnd}:00`).getTime();
                    if (eMs <= sMs) return null;
                    const left = Math.max(0, ((sMs - dayStartMs) / totalMs) * 100);
                    const width = Math.min(100 - left, ((eMs - sMs) / totalMs) * 100);
                    return (
                      <div
                        style={{ left: `${left}%`, width: `${width}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded border-2 ${
                          dayOccupancy.hasOverlap
                            ? 'bg-red-500/40 border-red-600'
                            : 'bg-blue-500/40 border-blue-600'
                        }`}
                      />
                    );
                  })()}
                </div>

                {dayOccupancy.busy.length > 0 && (
                  <div className="text-[11px] text-slate-600 space-y-0.5">
                    {dayOccupancy.busy.map((b) => (
                      <div key={b.id}>
                        • Belegt {toLocalTimeStr(b.s)}–{toLocalTimeStr(b.e)} ({b.userName})
                      </div>
                    ))}
                  </div>
                )}

                {dayOccupancy.freeGaps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {dayOccupancy.freeGaps.map((g, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => {
                          setResStart(g.start);
                          setResEnd(g.end);
                        }}
                        className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 px-2 py-1 rounded-lg font-medium"
                      >
                        + Lücke {g.start}–{g.end}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Notiz / Zweck (optional)</label>
                <input
                  type="text"
                  placeholder="z. B. Wocheneinkauf, Ausflug..."
                  value={resNote}
                  onChange={(e) => setResNote(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              {resError && <p className="text-xs text-red-600 font-medium">{resError}</p>}

              <button
                type="submit"
                disabled={saving || dayOccupancy.hasOverlap}
                className="w-full bg-blue-600 disabled:bg-slate-300 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-700 transition"
              >
                {saving ? 'Speichere...' : editingRes ? 'Änderungen speichern' : 'Verbindlich reservieren'}
              </button>
            </form>
          </div>
        </div>
      )}

      {vehModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveVehicle} className="bg-white w-full max-w-md rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">{editingVeh ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug anlegen'}</h3>
              <button type="button" onClick={() => setVehModalOpen(false)} className="p-1 rounded-full hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bezeichnung *</label>
              <input
                type="text"
                required
                placeholder="z. B. Kombi, E-Auto, Bus"
                value={vehName}
                onChange={(e) => setVehName(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Kennzeichen</label>
                <input
                  type="text"
                  placeholder="F-XY 123"
                  value={vehPlate}
                  onChange={(e) => setVehPlate(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Stellplatz</label>
                <input
                  type="text"
                  placeholder="Garage / Straße"
                  value={vehSpot}
                  onChange={(e) => setVehSpot(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Kennfarbe im Kalender</label>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setVehColor(c)}
                    className={`w-7 h-7 rounded-full border-2 ${
                      vehColor === c ? 'border-slate-900 scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <button type="submit" className="w-full bg-blue-600 text-white font-semibold py-2.5 rounded-xl">
              Fahrzeug speichern
            </button>
          </form>
        </div>
      )}

      {pinPromptUser && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={confirmPinSwitch} className="bg-white w-full max-w-xs rounded-3xl p-5 space-y-3 text-center">
            <Lock className="w-8 h-8 text-blue-600 mx-auto" />
            <h3 className="font-bold text-base">PIN für {pinPromptUser.name}</h3>
            <input
              type="password"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full text-center tracking-widest text-lg border border-slate-300 rounded-xl py-2"
            />
            {pinError && <p className="text-xs text-red-600">{pinError}</p>}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPinPromptUser(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-medium"
              >
                Abbrechen
              </button>
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-xl text-sm font-semibold">
                Entsperren
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingVeh && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-3">
            <h3 className="font-bold text-base">Fahrzeug „{deletingVeh.name}“ löschen?</h3>
            <p className="text-xs text-slate-600">
              Alle verknüpften Reservierungen für dieses Fahrzeug werden ebenfalls unwiderruflich entfernt.
            </p>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setDeletingVeh(null)} className="flex-1 bg-slate-100 py-2 rounded-xl text-sm">
                Abbrechen
              </button>
              <button
                onClick={confirmDeleteVehicle}
                className="flex-1 bg-red-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Endgültig löschen
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-3">
            <h3 className="font-bold text-base">Nutzer „{deletingUser.name}“ löschen?</h3>
            <p className="text-xs text-slate-600">
              Alle bestehenden Reservierungen dieses Nutzers werden dabei ebenfalls bereinigt.
            </p>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setDeletingUser(null)} className="flex-1 bg-slate-100 py-2 rounded-xl text-sm">
                Abbrechen
              </button>
              <button
                onClick={confirmDeleteUser}
                className="flex-1 bg-red-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Nutzer löschen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
