import { motion } from 'framer-motion';
import { Headphones, LifeBuoy, MessageSquare, Plus, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
  toast,
} from '../components/ui.jsx';
import { create, list } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { timeAgo } from '../lib/utils.js';

const FAQ = [
  ['How fast is a deploy?', 'Usually 8–15 seconds including dependency install. The progress bar shows each phase.'],
  ['Do my env variables stay secret?', 'Yes — they are injected at process start and never written to logs or shown to other users.'],
  ['What happens if a bot crashes?', 'The watchdog restarts it automatically with 3s → 60s backoff and logs every attempt.'],
  ['Can I get a refund?', 'Unused full months are refunded to panel credit. Open a ticket with your invoice id.'],
];

export default function Support() {
  const { user } = useAuth();
  const { logEvent } = useData();
  const [tickets, setTickets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState('');
  const [form, setForm] = useState({ subject: '', priority: 'normal', body: '' });

  const load = useCallback(async () => {
    try {
      const res = await list('tickets', { sort: '-created', perPage: 40, filter: `owner="${user.id}"` });
      setTickets(res.items || []);
      if (!activeId && res.items?.length) setActiveId(res.items[0].id);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [user, activeId]);

  const loadMessages = useCallback(async (tid) => {
    try {
      const res = await list('ticket_messages', { sort: 'created', perPage: 100, filter: `ticket="${tid}"` });
      setMessages(res.items || []);
    } catch {
      setMessages([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (activeId) loadMessages(activeId); }, [activeId, loadMessages]);

  const active = tickets.find((t) => t.id === activeId);

  async function submit() {
    if (form.subject.trim().length < 4 || form.body.trim().length < 10) {
      toast('Add a subject and a bit more detail.', 'err');
      return;
    }
    setBusy(true);
    try {
      const t = await create('tickets', {
        owner: user.id,
        subject: form.subject.trim(),
        body: form.body.trim(),
        priority: form.priority,
        status: 'open',
      });
      await create('ticket_messages', { ticket: t.id, owner: user.id, body: form.body.trim(), staff: false });
      await logEvent('security', `Support ticket opened: ${form.subject.trim()}`);
      await load();
      setActiveId(t.id);
      setOpen(false);
      setForm({ subject: '', priority: 'normal', body: '' });
      toast('Ticket opened — the team replies from the panel.', 'ok');
    } catch (e) {
      toast(e.message || 'Could not open ticket.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (reply.trim().length < 2 || !activeId) return;
    setBusy(true);
    try {
      await create('ticket_messages', { ticket: activeId, owner: user.id, body: reply.trim(), staff: false });
      setReply('');
      await loadMessages(activeId);
    } catch (e) {
      toast(e.message || 'Send failed.', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>Support desk</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>Real humans, median first reply 6 minutes.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>New ticket</Button>
      </div>

      <div className="grid g-1-2">
        <Card style={{ alignSelf: 'start' }}>
          <div className="card-head">
            <MessageSquare size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Your tickets</div>
            <div className="spacer" />
            <Badge tone="slate">{tickets.length}</Badge>
          </div>
          {loading ? (
            <div className="card-body col">{[0, 1].map((i) => <Skeleton key={i} h={52} />)}</div>
          ) : tickets.length === 0 ? (
            <Empty icon={LifeBuoy} title="No tickets" text="Questions about deploys, billing or the node agent? Open a ticket." action={<Button size="sm" onClick={() => setOpen(true)}>Open one</Button>} />
          ) : (
            <div style={{ padding: 8, display: 'grid', gap: 4 }}>
              {tickets.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveId(t.id)}
                  style={{
                    textAlign: 'left', padding: '10px 11px', borderRadius: 12, cursor: 'pointer',
                    border: '1px solid ' + (t.id === activeId ? 'color-mix(in srgb, var(--accent) 45%, transparent)' : 'transparent'),
                    background: t.id === activeId ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent',
                    color: 'inherit',
                  }}
                >
                  <div className="row between" style={{ gap: 8 }}>
                    <span className="truncate" style={{ fontSize: 12.8, fontWeight: 600 }}>{t.subject}</span>
                    <Badge tone={t.status === 'open' ? 'amber' : t.status === 'answered' ? 'green' : 'slate'}>{t.status}</Badge>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 3 }}>{t.priority} · {timeAgo(t.created)}</div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="col" style={{ gap: 16 }}>
          <Card>
            <div className="card-head">
              <Headphones size={15} style={{ color: 'var(--accent-2)' }} />
              <div>
                <div className="card-title">{active ? active.subject : 'Conversation'}</div>
                <div className="card-sub">{active ? `ticket ${active.id.slice(0, 8)} · ${active.status}` : 'select a ticket'}</div>
              </div>
            </div>
            <div className="card-body" style={{ maxHeight: 420, overflow: 'auto', display: 'grid', gap: 10 }}>
              {!active ? (
                <Empty icon={MessageSquare} title="Nothing selected" text="Pick a ticket on the left or open a new one." />
              ) : messages.length === 0 ? (
                <div className="tiny muted">No messages yet.</div>
              ) : (
                messages.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{
                      justifySelf: m.staff ? 'start' : 'end',
                      maxWidth: '86%',
                      padding: '9px 12px',
                      borderRadius: 13,
                      fontSize: 12.8,
                      lineHeight: 1.55,
                      background: m.staff ? 'rgba(255,255,255,.07)' : 'color-mix(in srgb, var(--accent) 22%, transparent)',
                      border: '1px solid var(--stroke)',
                    }}
                  >
                    <div className="tiny muted" style={{ marginBottom: 3, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', fontSize: 9 }}>
                      {m.staff ? 'support team' : 'you'} · {timeAgo(m.created)}
                    </div>
                    {m.body}
                  </motion.div>
                ))
              )}
            </div>
            {active ? (
              <div className="card-body row" style={{ gap: 8, paddingTop: 0 }}>
                <Input placeholder="Write a reply…" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendReply()} />
                <Button variant="primary" icon={Send} loading={busy} onClick={sendReply}>Send</Button>
              </div>
            ) : null}
          </Card>

          <Card>
            <div className="card-head">
              <Sparkles size={15} style={{ color: 'var(--amber)' }} />
              <div className="card-title">Quick answers</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              {FAQ.map(([q, a]) => (
                <div key={q}>
                  <div style={{ fontSize: 12.8, fontWeight: 600 }}>{q}</div>
                  <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.6 }}>{a}</div>
                </div>
              ))}
              <div className="row tiny muted" style={{ gap: 6 }}>
                <ShieldCheck size={12} /> Never share your password or bot tokens in a ticket.
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Open a support ticket"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={submit}>Submit ticket</Button>
          </>
        }
      >
        <Field label="Subject">
          <Input placeholder="Deploy stuck at dependency install" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        </Field>
        <Field label="Priority">
          <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={[{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High — bot down' }]} />
        </Field>
        <Field label="What's happening?">
          <Textarea placeholder="Describe the issue, include the bot name and any error text." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </Field>
      </Modal>
    </div>
  );
}
