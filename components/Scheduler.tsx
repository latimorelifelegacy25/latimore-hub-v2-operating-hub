import React, { useMemo, useState } from 'react';
import { APPOINTMENT_TYPES, MOCK_CLIENTS } from '../constants';
import { Appointment, AppointmentType, Client, County, LeadSource, ProductType, Task, HubEvent } from '../types';
import { useLocalStorageState } from '../services/useLocalStorageState';

const STORAGE = {
  clients: 'latimore.clients.v1',
  appointments: 'latimore.appointments.v1',
  tasks: 'latimore.tasks.v1',
  events: 'latimore.events.v1',
};

const uid = () => Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);

function isoLocalFromDateTimeInput(date: string, time: string) {
  // Interpret as local time and convert to ISO.
  const [y, m, d] = date.split('-').map((n) => Number(n));
  const [hh, mm] = time.split(':').map((n) => Number(n));
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.toISOString();
}

const Scheduler: React.FC = () => {
  const [clients, setClients] = useLocalStorageState<Client[]>(STORAGE.clients, MOCK_CLIENTS);
  const [appointments, setAppointments] = useLocalStorageState<Appointment[]>(STORAGE.appointments, []);
  const [tasks, setTasks] = useLocalStorageState<Task[]>(STORAGE.tasks, []);
  const [events, setEvents] = useLocalStorageState<HubEvent[]>(STORAGE.events, []);

  const [mode, setMode] = useState<'Existing' | 'New'>('Existing');
  const [selectedClientId, setSelectedClientId] = useState<string>(() => (clients[0]?.id ? clients[0].id : ''));

  const [lead, setLead] = useState<Partial<Client>>({
    name: '',
    email: '',
    phone: '',
    county: 'Schuylkill',
    leadSource: 'Social',
    productInterest: 'None',
    household: '',
    notes: '',
    goals: [],
  });

  const [apptType, setApptType] = useState<AppointmentType>('30-min Protection + Potential');
  const [date, setDate] = useState<string>(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [time, setTime] = useState<string>('09:00');
  const [location, setLocation] = useState<Appointment['location']>('Phone');
  const [apptNotes, setApptNotes] = useState<string>('');

  const selectedClient = useMemo(() => clients.find((c) => c.id === selectedClientId) || null, [clients, selectedClientId]);

  const recentAppointments = useMemo(() => {
    const sorted = [...appointments].sort((a, b) => (a.startISO < b.startISO ? 1 : -1));
    return sorted.slice(0, 12);
  }, [appointments]);

  const dispatchEvent = (evt: HubEvent) => {
    setEvents((prev) => [evt, ...prev].slice(0, 250));
  };

  const createTask = (clientId: string, title: string, type: Task['type'], dueISO?: string) => {
    const t: Task = {
      id: uid(),
      clientId,
      title,
      type,
      dueISO,
      status: 'Open',
      createdAtISO: new Date().toISOString(),
    };
    setTasks((prev) => [t, ...prev]);
    dispatchEvent({
      id: uid(),
      type: 'TASK_CREATED',
      createdAtISO: new Date().toISOString(),
      clientId,
      payload: { title, taskType: type, dueISO },
    });
  };

  const ensureClient = (): Client => {
    if (mode === 'Existing') {
      if (!selectedClient) throw new Error('Select a client.');
      return selectedClient;
    }

    if (!lead.name || !lead.email) throw new Error('New lead requires at least Name + Email.');
    const nowISO = new Date().toISOString();
    const newClient: Client = {
      id: uid(),
      name: lead.name.trim(),
      email: lead.email.trim(),
      phone: (lead.phone || '').trim(),
      status: 'New Lead',
      county: (lead.county as County) || 'Schuylkill',
      leadSource: (lead.leadSource as LeadSource) || 'Social',
      productInterest: (lead.productInterest as ProductType) || 'None',
      household: lead.household || '',
      lastInteraction: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      goals: lead.goals || [],
      notes: lead.notes || '',
    };

    setClients((prev) => [newClient, ...prev]);
    dispatchEvent({
      id: uid(),
      type: 'LEAD_CREATED',
      createdAtISO: nowISO,
      clientId: newClient.id,
      payload: {
        leadSource: newClient.leadSource,
        county: newClient.county,
        productInterest: newClient.productInterest,
      },
    });

    // Immediate operational task: initial outreach
    createTask(newClient.id, 'Initial outreach: call/text within 2 hours', 'Call');
    return newClient;
  };

  const bookCall = () => {
    const apptMeta = APPOINTMENT_TYPES.find((x) => x.label === apptType);
    const durationMins = apptMeta?.durationMins ?? 30;
    const startISO = isoLocalFromDateTimeInput(date, time);

    const client = ensureClient();
    const nowISO = new Date().toISOString();

    // Stage update
    setClients((prev) => prev.map((c) => (c.id === client.id ? { ...c, status: 'Booked Call' } : c)));
    dispatchEvent({
      id: uid(),
      type: 'STAGE_CHANGED',
      createdAtISO: nowISO,
      clientId: client.id,
      payload: { from: client.status, to: 'Booked Call' },
    });

    // Appointment record
    const appt: Appointment = {
      id: uid(),
      clientId: client.id,
      type: apptType,
      startISO,
      durationMins,
      location,
      notes: apptNotes || undefined,
      createdAtISO: nowISO,
      status: 'Scheduled',
    };
    setAppointments((prev) => [appt, ...prev]);
    dispatchEvent({
      id: uid(),
      type: 'APPOINTMENT_CREATED',
      createdAtISO: nowISO,
      clientId: client.id,
      payload: { appointmentId: appt.id, type: appt.type, startISO, durationMins, location },
    });
    dispatchEvent({
      id: uid(),
      type: 'CALL_BOOKED',
      createdAtISO: nowISO,
      clientId: client.id,
      payload: { appointmentId: appt.id },
    });

    // Standard workflow tasks
    createTask(client.id, 'Send intake link + confirm appointment details', 'Email', startISO);
    createTask(client.id, 'Prep agenda + product angle for discovery call', 'Doc', startISO);
    createTask(client.id, 'Day-of reminder (text)', 'Text', startISO);

    // UX reset
    setApptNotes('');
    if (mode === 'New') {
      setLead({
        name: '',
        email: '',
        phone: '',
        county: 'Schuylkill',
        leadSource: 'Social',
        productInterest: 'None',
        household: '',
        notes: '',
        goals: [],
      });
      setMode('Existing');
      setSelectedClientId(client.id);
    }
  };

  const toggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: t.status === 'Done' ? 'Open' : 'Done' } : t))
    );
  };

  const clientOpenTasks = useMemo(() => {
    if (!selectedClientId) return [];
    return tasks
      .filter((t) => t.clientId === selectedClientId)
      .sort((a, b) => (a.createdAtISO < b.createdAtISO ? 1 : -1))
      .slice(0, 8);
  }, [tasks, selectedClientId]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Scheduler</h1>
          <p className="text-slate-500">Create leads, book calls, and auto-generate the next actions.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMode('Existing')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              mode === 'Existing'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Existing Client
          </button>
          <button
            onClick={() => setMode('New')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              mode === 'New'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            New Lead
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-8 border-b border-slate-100">
            <h2 className="text-xl font-black text-slate-800">Book an Appointment</h2>
            <p className="text-sm text-slate-500 mt-1">This action updates pipeline stage + generates standard tasks.</p>
          </div>

          <div className="p-8 space-y-6">
            {mode === 'Existing' ? (
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Client</label>
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} • {c.status} • {c.county}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Name</label>
                  <input
                    value={lead.name || ''}
                    onChange={(e) => setLead((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                    placeholder="Client name"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Email</label>
                  <input
                    value={lead.email || ''}
                    onChange={(e) => setLead((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                    placeholder="email@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Phone</label>
                  <input
                    value={lead.phone || ''}
                    onChange={(e) => setLead((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                    placeholder="(xxx) xxx-xxxx"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">County</label>
                  <select
                    value={(lead.county as any) || 'Schuylkill'}
                    onChange={(e) => setLead((p) => ({ ...p, county: e.target.value as any }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                  >
                    <option>Schuylkill</option>
                    <option>Luzerne</option>
                    <option>Northumberland</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Lead Source</label>
                  <select
                    value={(lead.leadSource as any) || 'Social'}
                    onChange={(e) => setLead((p) => ({ ...p, leadSource: e.target.value as any }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                  >
                    <option>Website</option>
                    <option>Referral</option>
                    <option>Community</option>
                    <option>School District</option>
                    <option>Social</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Product Interest</label>
                  <select
                    value={(lead.productInterest as any) || 'None'}
                    onChange={(e) => setLead((p) => ({ ...p, productInterest: e.target.value as any }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                  >
                    <option>None</option>
                    <option>Term</option>
                    <option>IUL</option>
                    <option>FE</option>
                    <option>FIA</option>
                    <option>Business</option>
                    <option>Whole Life</option>
                  </select>
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-xs font-black uppercase tracking-widest text-slate-500">Notes</label>
                  <textarea
                    value={lead.notes || ''}
                    onChange={(e) => setLead((p) => ({ ...p, notes: e.target.value }))}
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 min-h-[90px]"
                    placeholder="Quick context: budget, family, goals, time constraints..."
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Appointment Type</label>
                <select
                  value={apptType}
                  onChange={(e) => setApptType(e.target.value as AppointmentType)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                >
                  {APPOINTMENT_TYPES.map((t) => (
                    <option key={t.label} value={t.label}>
                      {t.label} ({t.durationMins}m)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Location</label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value as any)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                >
                  <option>Phone</option>
                  <option>Zoom</option>
                  <option>In-Person</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
                />
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-slate-500">Appointment Notes</label>
                <textarea
                  value={apptNotes}
                  onChange={(e) => setApptNotes(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 min-h-[90px]"
                  placeholder="Anything special for this call?"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-500">
                <span className="font-bold">Automation:</span> sets stage to <span className="font-bold">Booked Call</span> and creates 3 tasks.
              </div>
              <button
                onClick={() => {
                  try {
                    bookCall();
                    alert('Booked. Pipeline updated + tasks created.');
                  } catch (e: any) {
                    alert(e?.message || 'Could not book appointment.');
                  }
                }}
                className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all"
              >
                Book
              </button>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="font-black text-slate-800">Open Tasks (Selected)</h3>
              <p className="text-xs text-slate-500 mt-1">Quick operational checklist.</p>
            </div>
            <div className="p-6 space-y-3">
              {selectedClientId ? (
                clientOpenTasks.length ? (
                  clientOpenTasks.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => toggleTask(t.id)}
                      className={`w-full text-left px-4 py-3 rounded-2xl border transition-all ${
                        t.status === 'Done'
                          ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                          : 'bg-slate-50 border-slate-100 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold text-sm">{t.title}</span>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t.type}</span>
                      </div>
                      {t.dueISO && (
                        <div className="text-xs text-slate-500 mt-1">Due: {new Date(t.dueISO).toLocaleString()}</div>
                      )}
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No tasks yet for this client.</p>
                )
              ) : (
                <p className="text-sm text-slate-500">Select a client to see tasks.</p>
              )}
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="font-black text-slate-800">Recent Appointments</h3>
              <p className="text-xs text-slate-500 mt-1">Last 12 booked sessions.</p>
            </div>
            <div className="p-6 space-y-3">
              {recentAppointments.length ? (
                recentAppointments.map((a) => {
                  const c = clients.find((x) => x.id === a.clientId);
                  return (
                    <div key={a.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-black text-slate-800 text-sm">{c?.name || 'Client'}</div>
                          <div className="text-xs text-slate-500">{a.type}</div>
                        </div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">{a.status}</div>
                      </div>
                      <div className="text-xs text-slate-600 mt-2">
                        {new Date(a.startISO).toLocaleString()} • {a.location}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">No appointments yet.</p>
              )}
            </div>
          </section>
        </aside>
      </div>

      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="font-black text-slate-800">Event Log</h3>
          <p className="text-xs text-slate-500 mt-1">Operational audit trail (most recent first).</p>
        </div>
        <div className="p-6 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-widest text-slate-400">
                <th className="text-left pb-3">Time</th>
                <th className="text-left pb-3">Event</th>
                <th className="text-left pb-3">Client</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.slice(0, 25).map((e) => {
                const c = e.clientId ? clients.find((x) => x.id === e.clientId) : null;
                return (
                  <tr key={e.id} className="align-top">
                    <td className="py-3 text-slate-600 whitespace-nowrap">{new Date(e.createdAtISO).toLocaleString()}</td>
                    <td className="py-3">
                      <div className="font-bold text-slate-800">{e.type}</div>
                      {e.payload ? (
                        <div className="text-xs text-slate-500 mt-1 break-words">{JSON.stringify(e.payload)}</div>
                      ) : null}
                    </td>
                    <td className="py-3 text-slate-700">{c ? c.name : e.clientId ? 'Unknown client' : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Scheduler;
