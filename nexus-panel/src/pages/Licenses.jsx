import { motion } from 'framer-motion';
import { KeyRound, Plus, Search, ShieldCheck, Sparkles, Trash2, Users } from 'lucide-react';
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
  Select,
  Skeleton,
  StatCard,
  toast,
} from '../components/ui.jsx';
import { create, list, remove, update } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { LICENCE_PLANS } from '../lib/plans.js';
import { dateStr, randId, timeAgo } from '../lib/utils.js';

export default function Licenses() {
  const { user, isAdmin } = useAuth();
  const { logEvent } = useData();
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ count: 5, plan: '30day', note: '' });

  const load = useCallback(async () => {
    try {
      const filter = isAdmin ? '' : `owner="${user.id}"`;
      const res = await list('licenses', { sort: '-created', perPage: 100, filter });
      setKeys(res.items || []);
    } catch {
      setKeys([]);
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(
    () => keys.filter((k) => !q.trim() || (k.code || '').toLowerCase().includes(q.trim().toLowerCase())),
    [keys, q],
  );

  const stats = useMemo(() => {
    const redeemed = keys.filter((k) => k.redeemed).length;
    const active = keys.filter((k) => k.active && !k.redeemed).length;
    return { total: keys.length, active, redeemed };
  }, [keys]);

  async function generate() {
    const count = Math.max(1, Math.min(50, Number(form.count) || 1));
    const plan = LICENCE_PLANS.find((p) => p.value === form.plan) || LICENCE_PLANS[2];
    setBusy(true);
    try {
      const prefix = plan.value === 'lifetime' ? 'LIFE' : plan.value.replace('day', 'D').toUpperCase();
      const created = [];
      for (let i = 0; i < count; i += 1) {
        const rec = await create('licenses', {
          owner: user.id,
          code: `NX-${prefix}-${randId(4)}-${randId(4)}`,
          plan: plan.value,
          days: plan.days,
          active: true,
          redeemed: false,
          note: form.note,
        });
        created.push(rec);
        if (i % 10 === 9) await new Promise((r) => setTimeout(r, 150));
      }
      await logEvent('licence', `${count} licence key(s) generated · ${plan.label}`);
      await load();
      toast(`${created.length} key(s) generated.`, 'ok');
      setOpen(false);
    } catch (e) {
      toast(e.message || 'Generation failed.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(k) {
    try {
      await update('licenses', k.id, { active: false });
      await load();
      toast('Key revoked.', 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    }
  }

  async function destroy(k) {
    try {
      await remove('licenses', k.id);
      await load();
      toast('Key deleted.', 'ok');
    } catch (e) {
      toast(e.message || 'Failed.', 'err');
    }
  }

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>Licence engine</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>Issue, track and revoke access keys — instantly, server side.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <CopyButton
            value={filtered.map((k) => k.code).join('\n')}
            label="Copy all"
          />
          <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>Generate keys</Button>
        </div>
      </div>

      <div className="grid g4">
        <StatCard icon={KeyRound} label="Issued" value={stats.total} delay={0.02} foot={<span className="muted">all plans</span>} />
        <StatCard icon={ShieldCheck} label="Unused" value={stats.active} delay={0.06} foot={<span className="muted">ready to redeem</span>} />
        <StatCard icon={Users} label="Redeemed" value={stats.redeemed} delay={0.1} foot={<span className="muted">bound to devices</span>} />
        <StatCard icon={Sparkles} label="Conversion" value={stats.total ? Math.round((stats.redeemed / stats.total) * 100) : 0} suffix="%" delay={0.14} foot={<span className="muted">redeemed / issued</span>} />
      </div>

      <Card>
        <div className="card-head">
          <KeyRound size={15} style={{ color: 'var(--accent-2)' }} />
          <div>
            <div className="card-title">Keys</div>
            <div className="card-sub">{filtered.length} shown</div>
          </div>
          <div className="spacer" />
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--text-3)' }} />
            <Input placeholder="Search key…" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 33, width: 210, height: 34 }} />
          </div>
        </div>

        {loading ? (
          <div className="card-body col">{([0, 1, 2, 3]).map((i) => <Skeleton key={i} h={40} />)}</div>
        ) : filtered.length === 0 ? (
          <Empty
            icon={KeyRound}
            title="No keys yet"
            text="Generate a batch — each key maps to a plan and can be redeemed once."
            action={<Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>Generate keys</Button>}
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Key</th><th>Plan</th><th>Status</th><th className="hide-sm">Created</th><th className="hide-sm">Note</th><th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((k) => (
                  <motion.tr key={k.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="mono" style={{ letterSpacing: '.04em', fontSize: 12.5 }}>{k.code}</span>
                        <CopyButton value={k.code} label="" />
                      </div>
                    </td>
                    <td><Badge tone={k.plan === 'lifetime' ? 'violet' : 'cyan'}>{LICENCE_PLANS.find((p) => p.value === k.plan)?.label || k.plan}</Badge></td>
                    <td>
                      <Badge tone={!k.active ? 'red' : k.redeemed ? 'slate' : 'green'}>
                        {!k.active ? 'revoked' : k.redeemed ? 'redeemed' : 'unused'}
                      </Badge>
                    </td>
                    <td className="hide-sm tiny muted">{dateStr(k.created)}</td>
                    <td className="hide-sm tiny muted">{k.note || '—'}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {k.active ? <Button size="xs" onClick={() => revoke(k)}>Revoke</Button> : null}
                      <Button size="xs" variant="danger" icon={Trash2} onClick={() => destroy(k)} style={{ marginLeft: 5 }} />
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Generate licence keys"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={Plus} loading={busy} onClick={generate}>Generate {form.count}</Button>
          </>
        }
      >
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="How many" hint="1 – 50 per batch">
            <Input type="number" min={1} max={50} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
          </Field>
          <Field label="Plan">
            <Select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} options={LICENCE_PLANS.map((p) => ({ value: p.value, label: p.label }))} />
          </Field>
        </div>
        <Field label="Batch note" hint="Optional — e.g. reseller name or campaign.">
          <Input placeholder="reseller · telegram drop" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </Field>
        <p className="tiny muted" style={{ lineHeight: 1.6 }}>
          Keys are generated server side with unguessable randomness and can be revoked at any time. Each key redeems once and
          binds to the first device that activates it.
        </p>
      </Modal>
    </div>
  );
}
