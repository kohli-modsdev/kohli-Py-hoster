import { motion } from 'framer-motion';
import {
  Activity,
  BadgeIndianRupee,
  Boxes,
  Check,
  KeyRound,
  Megaphone,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  UserX,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  Empty,
  Field,
  Input,
  Select,
  Skeleton,
  StatCard,
  Switch,
  Tabs,
  Textarea,
  toast,
} from '../components/ui.jsx';
import { create, list, remove, update } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { dateStr, num, timeAgo } from '../lib/utils.js';

const PLATFORM_KEYS = [
  ['maintenance', 'Maintenance mode', 'Panels show a maintenance banner and deploys are queued.', 'false'],
  ['announcement', 'Global banner text', 'Shown at the top of every dashboard. Leave empty to hide.', ''],
  ['min_version', 'Minimum panel version', 'Older clients are asked to refresh.', '3.0.0'],
  ['support_handle', 'Support handle', 'Shown in settings and receipts.', '@kohlimods'],
  ['apk_url', 'Companion app URL', 'Link used by the mobile CTA.', ''],
];

export default function Admin() {
  const { isAdmin, user } = useAuth();
  const { announcements, refreshAnnouncements, logEvent } = useData();
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({ members: [], bots: [], licenses: [], payments: [], events: [] });
  const [loading, setLoading] = useState(true);
  const [cfg, setCfg] = useState({});
  const [cfgIds, setCfgIds] = useState({});
  const [busy, setBusy] = useState('');
  const [newBroadcast, setNewBroadcast] = useState({ title: '', body: '', level: 'info', active: true });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [members, bots, licenses, payments, events, settings] = await Promise.all([
        list('members', { sort: '-created', perPage: 100 }).catch(() => ({ items: [] })),
        list('bots', { sort: '-created', perPage: 100 }).catch(() => ({ items: [] })),
        list('licenses', { sort: '-created', perPage: 100 }).catch(() => ({ items: [] })),
        list('payments', { sort: '-created', perPage: 100 }).catch(() => ({ items: [] })),
        list('events', { sort: '-created', perPage: 60 }).catch(() => ({ items: [] })),
        list('settings', { perPage: 60 }).catch(() => ({ items: [] })),
      ]);
      setData({
        members: members.items || [],
        bots: bots.items || [],
        licenses: licenses.items || [],
        payments: payments.items || [],
        events: events.items || [],
      });
      const ids = {};
      const values = {};
      (settings.items || []).forEach((s) => {
        ids[s.key] = s.id;
        values[s.key] = s.value;
      });
      PLATFORM_KEYS.forEach(([key, , , def]) => {
        if (values[key] === undefined) values[key] = def;
      });
      setCfgIds(ids);
      setCfg(values);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const kpi = useMemo(() => {
    const revenue = data.payments.filter((p) => p.status === 'approved').reduce((a, p) => a + Number(p.amount || 0), 0);
    const live = data.bots.filter((b) => b.status === 'running').length;
    return { revenue, live, members: data.members.length, keys: data.licenses.length };
  }, [data]);

  if (!isAdmin) {
    return (
      <div className="page-inner">
        <Card>
          <Empty
            icon={ShieldCheck}
            title="Owner access only"
            text="This area is restricted to the account owner. If you need admin tools, open a support ticket."
          />
        </Card>
      </div>
    );
  }

  async function saveCfg() {
    setBusy('cfg');
    try {
      for (const [key] of PLATFORM_KEYS) {
        const value = String(cfg[key] ?? '');
        if (cfgIds[key]) await update('settings', cfgIds[key], { value });
        else {
          const rec = await create('settings', { key, value });
          cfgIds[key] = rec.id;
        }
      }
      await logEvent('security', 'Platform settings updated');
      toast('Platform settings saved.', 'ok');
      await load();
    } catch (e) {
      toast(e.message || 'Save failed.', 'err');
    } finally {
      setBusy('');
    }
  }

  async function toggleBlock(m) {
    try {
      await update('members', m.id, { blocked: !m.blocked });
      setData((d) => ({ ...d, members: d.members.map((x) => (x.id === m.id ? { ...x, blocked: !x.blocked } : x)) }));
      toast(m.blocked ? 'Member unblocked.' : 'Member blocked.', 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    }
  }

  async function approvePayment(p, status) {
    try {
      await update('payments', p.id, { status });
      await logEvent('billing', `Payment ${status} · ₹${p.amount}`);
      await load();
      toast(`Payment ${status}.`, 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    }
  }

  async function publishBroadcast() {
    if (newBroadcast.title.trim().length < 3 || newBroadcast.body.trim().length < 4) {
      toast('Add a title and a message.', 'err');
      return;
    }
    setBusy('bc');
    try {
      await create('announcements', { ...newBroadcast, author: user.id });
      setNewBroadcast({ title: '', body: '', level: 'info', active: true });
      await refreshAnnouncements();
      await load();
      toast('Broadcast published.', 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    } finally {
      setBusy('');
    }
  }

  async function deleteBroadcast(id) {
    try {
      await remove('announcements', id);
      await refreshAnnouncements();
      await load();
      toast('Broadcast removed.', 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    }
  }

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>Admin suite</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>Owner tools — members, revenue, broadcasts and platform switches.</p>
        </div>
        <Badge tone="violet" dot="green">root session</Badge>
      </div>

      <div className="grid g4">
        <StatCard icon={Users} label="Members" value={kpi.members} delay={0.02} foot={<span className="muted">registered accounts</span>} />
        <StatCard icon={Boxes} label="Live bots" value={kpi.live} suffix={`/ ${data.bots.length}`} delay={0.06} foot={<span className="muted">fleet total</span>} />
        <StatCard icon={KeyRound} label="Licences" value={kpi.keys} delay={0.1} foot={<span className="muted">issued keys</span>} />
        <StatCard icon={BadgeIndianRupee} label="Revenue" value={`₹${num(kpi.revenue)}`} delay={0.14} foot={<span className="muted">approved payments</span>} />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'members', label: 'Members' },
          { value: 'payments', label: 'Payments' },
          { value: 'broadcasts', label: 'Broadcasts' },
          { value: 'platform', label: 'Platform' },
        ]}
      />

      {loading ? (
        <div className="grid g2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={120} r={20} />)}</div>
      ) : null}

      {!loading && tab === 'overview' ? (
        <div className="grid g-2-1">
          <Card>
            <div className="card-head">
              <Activity size={15} style={{ color: 'var(--accent-2)' }} />
              <div>
                <div className="card-title">Platform audit trail</div>
                <div className="card-sub">every account, newest first</div>
              </div>
            </div>
            <div className="card-body" style={{ maxHeight: 420, overflow: 'auto' }}>
              {data.events.length === 0 ? (
                <div className="tiny muted">No events recorded yet.</div>
              ) : (
                <div className="col" style={{ gap: 10 }}>
                  {data.events.slice(0, 20).map((e) => (
                    <div key={e.id} className="row between" style={{ gap: 10, borderBottom: '1px solid var(--stroke)', paddingBottom: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5 }} className="truncate">{e.message}</div>
                        <div className="tiny muted" style={{ marginTop: 2 }}>
                          <span className={`badge ${e.kind === 'crash' ? 'red' : e.kind === 'deploy' ? 'violet' : 'slate'}`} style={{ height: 16, fontSize: 9, padding: '0 6px' }}>{e.kind}</span>{' '}
                          {timeAgo(e.created)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <Settings2 size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Fleet health</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              {[
                ['Running', data.bots.filter((b) => b.status === 'running').length, 'green'],
                ['Idle', data.bots.filter((b) => b.status === 'stopped').length, 'slate'],
                ['Crashed', data.bots.filter((b) => b.status === 'crashed').length, 'red'],
                ['Keys unused', data.licenses.filter((k) => !k.redeemed && k.active).length, 'cyan'],
                ['Tickets pending', data.payments.filter((p) => p.status === 'pending').length, 'amber'],
              ].map(([label, value, tone]) => (
                <div key={label} className="row between">
                  <span className="tiny dim">{label}</span>
                  <Badge tone={tone}>{value}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && tab === 'members' ? (
        <Card>
          <div className="card-head">
            <Users size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Members</div>
            <div className="spacer" />
            <Badge tone="slate">{data.members.length}</Badge>
          </div>
          {data.members.length === 0 ? (
            <Empty icon={Users} title="No member records yet" text="Members appear here the first time they sign in to the panel." />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead><tr><th>Member</th><th>Plan</th><th>Status</th><th className="hide-sm">Joined</th><th className="hide-sm">Bots</th><th /></tr></thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="row" style={{ gap: 9 }}>
                          <span className="avatar sm">{(m.name || m.email || 'N').slice(0, 2).toUpperCase()}</span>
                          <div>
                            <div style={{ fontWeight: 600 }}>{m.name || '—'}</div>
                            <div className="tiny muted">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><Badge tone="violet">{m.plan || 'free'}</Badge></td>
                      <td><Badge tone={m.blocked ? 'red' : 'green'}>{m.blocked ? 'blocked' : 'active'}</Badge></td>
                      <td className="hide-sm tiny muted">{dateStr(m.created)}</td>
                      <td className="hide-sm mono">{data.bots.filter((b) => b.owner === m.user).length}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Button size="xs" icon={UserX} onClick={() => toggleBlock(m)}>{m.blocked ? 'Unblock' : 'Block'}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {!loading && tab === 'payments' ? (
        <Card>
          <div className="card-head">
            <BadgeIndianRupee size={15} style={{ color: 'var(--mint)' }} />
            <div className="card-title">Payment queue</div>
            <div className="spacer" />
            <Badge tone="amber">{data.payments.filter((p) => p.status === 'pending').length} pending</Badge>
          </div>
          {data.payments.length === 0 ? (
            <Empty icon={BadgeIndianRupee} title="No payments yet" text="Submitted UPI references land here for approval." />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead><tr><th>Plan</th><th>Amount</th><th>Reference</th><th>Status</th><th className="hide-sm">When</th><th /></tr></thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 600 }}>{p.plan}</td>
                      <td className="mono">₹{num(p.amount)}</td>
                      <td className="tiny mono">{p.ref || '—'}</td>
                      <td><Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge></td>
                      <td className="hide-sm tiny muted">{timeAgo(p.created)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Button size="xs" icon={Check} onClick={() => approvePayment(p, 'approved')}>Approve</Button>
                        <Button size="xs" variant="danger" onClick={() => approvePayment(p, 'rejected')} style={{ marginLeft: 5 }}>Reject</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {!loading && tab === 'broadcasts' ? (
        <div className="grid g2">
          <Card>
            <div className="card-head">
              <Megaphone size={15} style={{ color: 'var(--amber)' }} />
              <div className="card-title">New broadcast</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              <Field label="Title"><Input value={newBroadcast.title} onChange={(e) => setNewBroadcast({ ...newBroadcast, title: e.target.value })} placeholder="Node upgrade on Friday" /></Field>
              <Field label="Message"><Textarea value={newBroadcast.body} onChange={(e) => setNewBroadcast({ ...newBroadcast, body: e.target.value })} placeholder="What changed and what members should do." /></Field>
              <Field label="Level">
                <Select value={newBroadcast.level} onChange={(e) => setNewBroadcast({ ...newBroadcast, level: e.target.value })} options={[{ value: 'info', label: 'Info' }, { value: 'warn', label: 'Warning' }, { value: 'critical', label: 'Critical' }]} />
              </Field>
              <div className="row between">
                <span className="tiny dim">Publish immediately</span>
                <Switch checked={newBroadcast.active} onChange={(v) => setNewBroadcast({ ...newBroadcast, active: v })} label="active" />
              </div>
              <Button variant="primary" icon={Megaphone} loading={busy === 'bc'} onClick={publishBroadcast}>Publish</Button>
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <Megaphone size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Live broadcasts</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              {announcements.length === 0 ? (
                <div className="tiny muted">Nothing live. Broadcasts appear in every member's bell menu.</div>
              ) : (
                announcements.map((a) => (
                  <motion.div key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="card card-pad" style={{ background: 'rgba(255,255,255,.03)' }}>
                    <div className="row between">
                      <b style={{ fontSize: 12.8 }}>{a.title}</b>
                      <div className="row" style={{ gap: 6 }}>
                        <Badge tone={a.level === 'critical' ? 'red' : a.level === 'warn' ? 'amber' : 'cyan'}>{a.level}</Badge>
                        <Button size="xs" variant="danger" icon={Trash2} onClick={() => deleteBroadcast(a.id)} />
                      </div>
                    </div>
                    <p className="tiny muted" style={{ marginTop: 5, lineHeight: 1.6 }}>{a.body}</p>
                    <div className="tiny muted" style={{ marginTop: 6 }}>{timeAgo(a.created)}</div>
                  </motion.div>
                ))
              )}
            </div>
          </Card>
        </div>
      ) : null}

      {!loading && tab === 'platform' ? (
        <Card>
          <div className="card-head">
            <Settings2 size={15} style={{ color: 'var(--accent-2)' }} />
            <div>
              <div className="card-title">Platform switches</div>
              <div className="card-sub">applies to every member instantly</div>
            </div>
            <div className="spacer" />
            <Button size="sm" variant="primary" icon={Save} loading={busy === 'cfg'} onClick={saveCfg}>Save</Button>
          </div>
          <div className="card-body col" style={{ gap: 13 }}>
            {PLATFORM_KEYS.map(([key, label, hint]) => (
              <Field key={key} label={label} hint={hint}>
                <Input value={cfg[key] ?? ''} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} />
              </Field>
            ))}
            <div className="divider" />
            <div className="row between">
              <span className="tiny muted">Owner account</span>
              <span className="row tiny mono" style={{ gap: 6 }}>{user.email} <CopyButton value={user.email} label="" /></span>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
