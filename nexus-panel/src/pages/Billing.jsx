import { motion } from 'framer-motion';
import { BadgeIndianRupee, Check, CreditCard, Crown, Receipt, Sparkles, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  Empty,
  Field,
  Input,
  Modal,
  ProgressBar,
  Select,
  Skeleton,
  StatCard,
  toast,
} from '../components/ui.jsx';
import { create, list } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { PLANS } from '../lib/plans.js';
import { dateStr, num } from '../lib/utils.js';

const UPI = 'vikasdev@fam';

export default function Billing() {
  const { user } = useAuth();
  const { bots, settings, logEvent } = useData();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ method: 'upi', ref: '', note: '' });

  const current = PLANS[1];
  const used = bots.length;
  const limit = current.bots;

  const load = useCallback(async () => {
    try {
      const res = await list('payments', { sort: '-created', perPage: 40, filter: `owner="${user.id}"` });
      setPayments(res.items || []);
    } catch {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const spent = useMemo(() => payments.filter((p) => p.status === 'approved').reduce((a, p) => a + Number(p.amount || 0), 0), [payments]);

  async function submit() {
    if (!picked) return;
    if (!form.ref.trim()) {
      toast('Add the transaction reference so we can match your payment.', 'err');
      return;
    }
    setBusy(true);
    try {
      await create('payments', {
        owner: user.id,
        plan: picked.id,
        amount: picked.price,
        method: form.method,
        ref: form.ref.trim(),
        note: form.note,
        status: 'pending',
      });
      await logEvent('billing', `Payment submitted for ${picked.name} · ₹${picked.price}`);
      await load();
      toast('Payment submitted — activation lands within minutes.', 'ok');
      setPicked(null);
      setForm({ method: 'upi', ref: '', note: '' });
    } catch (e) {
      toast(e.message || 'Could not submit payment.', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>Billing & plans</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>Scale your fleet. Cancel anytime — no lock-in.</p>
        </div>
        <Badge tone="green" dot="green">secure checkout</Badge>
      </div>

      <div className="grid g-2-1">
        <Card>
          <div className="card-head">
            <Crown size={15} style={{ color: 'var(--amber)' }} />
            <div>
              <div className="card-title">Current plan</div>
              <div className="card-sub">billed monthly · renews automatically</div>
            </div>
            <div className="spacer" />
            <Badge tone="violet">{current.name}</Badge>
          </div>
          <div className="card-body col" style={{ gap: 14 }}>
            <div className="row between">
              <div>
                <div style={{ fontFamily: 'var(--display)', fontSize: 30 }}>₹{current.price}<span className="tiny muted"> /mo</span></div>
                <div className="tiny muted" style={{ marginTop: 3 }}>{current.ram} · {current.logs}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono tiny muted">bot slots</div>
                <div style={{ fontFamily: 'var(--display)', fontSize: 20 }}>{used} / {limit}</div>
              </div>
            </div>
            <ProgressBar value={(used / limit) * 100} tone={used / limit > 0.85 ? 'amber' : undefined} />
            <div className="row wrap" style={{ gap: 6 }}>
              {current.features.slice(0, 4).map((f) => (
                <span key={f} className="pill tiny" style={{ height: 26, fontSize: 11 }}>
                  <Check size={11} style={{ color: 'var(--mint)' }} /> {f}
                </span>
              ))}
            </div>
          </div>
        </Card>

        <div className="grid g2" style={{ gap: 16 }}>
          <StatCard icon={BadgeIndianRupee} label="Lifetime spend" value={`₹${num(spent)}`} delay={0.02} foot={<span className="muted">{payments.length} invoices</span>} />
          <StatCard icon={Zap} label="Slots left" value={Math.max(0, limit - used)} delay={0.06} foot={<span className="muted">upgrade for more</span>} />
        </div>
      </div>

      <div className="grid g4">
        {PLANS.map((p, i) => {
          const isCurrent = p.id === current.id;
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card style={{ height: '100%', borderColor: p.id === 'pro' ? 'color-mix(in srgb, var(--accent) 45%, transparent)' : undefined }}>
                <div className="card-pad col" style={{ gap: 12, height: '100%' }}>
                  <div className="row between">
                    <span style={{ fontFamily: 'var(--display)', fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                    {p.badge ? <Badge tone="violet">{p.badge}</Badge> : isCurrent ? <Badge tone="green">current</Badge> : null}
                  </div>
                  <div>
                    <span style={{ fontFamily: 'var(--display)', fontSize: 26 }}>₹{p.price}</span>
                    <span className="tiny muted"> {p.days ? `/ ${p.days}d` : 'one-time'}</span>
                  </div>
                  <div className="col" style={{ gap: 7 }}>
                    {p.features.map((f) => (
                      <div key={f} className="row tiny" style={{ gap: 7, color: 'var(--text-2)' }}>
                        <Check size={11} style={{ color: 'var(--mint)', flex: '0 0 11px' }} /> {f}
                      </div>
                    ))}
                  </div>
                  <div className="spacer" />
                  <Button
                    variant={p.id === 'pro' ? 'primary' : 'default'}
                    disabled={isCurrent}
                    onClick={() => setPicked(p)}
                  >
                    {isCurrent ? 'Active plan' : p.price === 0 ? 'Free forever' : 'Choose plan'}
                  </Button>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <Card>
        <div className="card-head">
          <Receipt size={15} style={{ color: 'var(--accent-2)' }} />
          <div>
            <div className="card-title">Payment history</div>
            <div className="card-sub">invoices are generated automatically</div>
          </div>
        </div>
        {loading ? (
          <div className="card-body col">{[0, 1].map((i) => <Skeleton key={i} h={36} />)}</div>
        ) : payments.length === 0 ? (
          <Empty icon={Receipt} title="No invoices yet" text="Pick a plan above — payments are matched automatically after you submit the reference." />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead><tr><th>Plan</th><th>Amount</th><th>Method</th><th>Status</th><th className="hide-sm">Date</th><th className="hide-sm">Reference</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{PLANS.find((x) => x.id === p.plan)?.name || p.plan}</td>
                    <td className="mono">₹{num(p.amount)}</td>
                    <td className="mono tiny">{p.method}</td>
                    <td><Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge></td>
                    <td className="hide-sm tiny muted">{dateStr(p.created)}</td>
                    <td className="hide-sm tiny mono muted">{p.ref || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!picked}
        onClose={() => setPicked(null)}
        title={picked ? `Pay for ${picked.name}` : ''}
        footer={
          <>
            <Button onClick={() => setPicked(null)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={submit}>I've paid — submit</Button>
          </>
        }
      >
        {picked ? (
          <>
            <div className="card card-pad" style={{ background: 'rgba(255,255,255,.03)' }}>
              <div className="row between">
                <span className="tiny muted">Amount due</span>
                <span style={{ fontFamily: 'var(--display)', fontSize: 20 }}>₹{picked.price}</span>
              </div>
              <div className="divider" style={{ margin: '10px 0' }} />
              <div className="row between">
                <span className="tiny muted">Pay to UPI</span>
                <span className="row mono tiny" style={{ gap: 6 }}>{UPI} <CopyButton value={UPI} label="" /></span>
              </div>
            </div>

            <div className="grid g2" style={{ gap: 12 }}>
              <Field label="Method">
                <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} options={[{ value: 'upi', label: 'UPI / GPay' }, { value: 'usdt', label: 'USDT (TRC20)' }]} />
              </Field>
              <Field label="Reference / UTR">
                <Input placeholder="12-digit UTR" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
              </Field>
            </div>
            <Field label="Note" hint="Optional — anything we should know.">
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Paid from 98XXXXXX21" />
            </Field>
            <p className="tiny muted" style={{ lineHeight: 1.6 }}>
              Send the exact amount, then submit the reference. Activation is instant once matched — usually under two minutes.
            </p>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
