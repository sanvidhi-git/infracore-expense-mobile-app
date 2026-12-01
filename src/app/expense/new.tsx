import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button, Card, DateField, ErrorText, Field, PhotoStrip, Screen, SectionTitle, Select, type Option } from '@/components/ui';
import { useOutbox } from '@/context/outbox';
import { useBoot } from '@/context/session';
import { capturePhoto, deleteLocalPhoto } from '@/lib/photos';
import { loadPrefs } from '@/lib/prefs';
import type { LocalPhoto } from '@/lib/types';
import { formatMoney, parseAmount, toIsoDate } from '@/lib/util';
import { colors, space } from '@/theme';

type Line = { key: string; expense_date: string; expense_type: string | null; amount: string; description: string; receipts: LocalPhoto[] };

const newLine = (): Line => ({
  key: Crypto.randomUUID(),
  expense_date: toIsoDate(new Date()),
  expense_type: null,
  amount: '',
  description: '',
  receipts: [],
});

export default function NewExpenseClaim() {
  const boot = useBoot();
  const { enqueue } = useOutbox();
  const [project, setProject] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const [remark, setRemark] = useState('');
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const linesRef = useRef(lines);
  linesRef.current = lines;
  const savedRef = useRef(false);
  useEffect(() => {
    loadPrefs().then((p) => {
      if (p.project && boot.projects.some((x) => x.name === p.project)) setProject(p.project);
    });
    return () => {
      if (!savedRef.current) linesRef.current.forEach((l) => l.receipts.forEach((r) => deleteLocalPhoto(r.uri)));
    };
  }, [boot]);

  const projectOptions: Option[] = useMemo(
    () => boot.projects.map((p) => ({ value: p.name, label: p.project_name, hint: p.name })),
    [boot.projects],
  );
  const equipmentOptions: Option[] = useMemo(
    () => boot.equipment.map((e) => ({ value: e.name, label: e.equipment_name, hint: e.equipment_type })),
    [boot.equipment],
  );
  const typeOptions = boot.expense_types.map((t) => ({ value: t, label: t }));
  const total = lines.reduce((s, l) => s + (parseAmount(l.amount) || 0), 0);

  const patch = (key: string, p: Partial<Line>) => setLines((cur) => cur.map((l) => (l.key === key ? { ...l, ...p } : l)));

  const addReceipt = async (key: string, source: 'camera' | 'gallery') => {
    try {
      const photo = await capturePhoto(source);
      if (photo) setLines((cur) => cur.map((l) => (l.key === key ? { ...l, receipts: [...l.receipts, photo] } : l)));
    } catch (e) {
      Alert.alert('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const removeReceipt = (key: string, idx: number) =>
    setLines((cur) =>
      cur.map((l) => {
        if (l.key !== key) return l;
        deleteLocalPhoto(l.receipts[idx].uri);
        return { ...l, receipts: l.receipts.filter((_, i) => i !== idx) };
      }),
    );

  const removeLine = (key: string) =>
    setLines((cur) => {
      cur.find((l) => l.key === key)?.receipts.forEach((r) => deleteLocalPhoto(r.uri));
      return cur.filter((l) => l.key !== key);
    });

  const submit = async () => {
    setError(null);
    for (const [i, l] of lines.entries()) {
      const n = i + 1;
      if (!l.expense_type) return setError(`Line ${n}: select the expense type.`);
      const amt = parseAmount(l.amount);
      if (Number.isNaN(amt) || amt <= 0) return setError(`Line ${n}: enter an amount more than zero.`);
      if (boot.settings.require_receipt_photo && l.receipts.length === 0) return setError(`Line ${n}: add a receipt photo.`);
    }
    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      await enqueue({
        id,
        kind: 'expense',
        createdAt: new Date().toISOString(),
        state: 'pending',
        attempts: 0,
        receipts: lines.flatMap((l, line) => l.receipts.map((photo) => ({ line, photo }))),
        payload: {
          client_ref: id,
          project,
          project_name: boot.projects.find((p) => p.name === project)?.project_name,
          equipment_unit: equipment,
          remark: remark.trim(),
          expenses: lines.map((l) => ({
            expense_date: l.expense_date,
            expense_type: l.expense_type as string,
            amount: parseAmount(l.amount),
            description: l.description.trim(),
          })),
        },
      });
      savedRef.current = true;
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Select label="Project / Work order" value={project} options={projectOptions} onChange={setProject} allowClear placeholder="Select project (optional)" />
      <Select label="Machine" value={equipment} options={equipmentOptions} onChange={setEquipment} allowClear placeholder="Select machine (optional)" />

      {lines.map((l, i) => (
        <Card key={l.key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.sm }}>
            <Text style={{ fontWeight: '800', color: colors.text }}>Expense {i + 1}</Text>
            {lines.length > 1 ? (
              <Pressable onPress={() => removeLine(l.key)} hitSlop={8}>
                <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
          <DateField label="Date" value={l.expense_date} onChange={(d) => patch(l.key, { expense_date: d })} />
          <Select label="Type" required value={l.expense_type} options={typeOptions} onChange={(v) => patch(l.key, { expense_type: v })} />
          <Field label="Amount (₹)" required value={l.amount} onChangeText={(t) => patch(l.key, { amount: t })} keyboardType="decimal-pad" />
          <Field label="Details" value={l.description} onChangeText={(t) => patch(l.key, { description: t })} placeholder="e.g. 40 L diesel for Apollo A900" />
          <PhotoStrip
            label="Receipt"
            required={!!boot.settings.require_receipt_photo}
            uris={l.receipts.map((r) => r.uri)}
            onAdd={(src) => addReceipt(l.key, src)}
            onRemove={(idx) => removeReceipt(l.key, idx)}
            max={3}
          />
        </Card>
      ))}
      <Button title="+ Add another expense" variant="secondary" onPress={() => setLines((cur) => [...cur, newLine()])} />

      <SectionTitle>Summary</SectionTitle>
      <Field label="Remark for approver" value={remark} onChangeText={setRemark} multiline />
      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: space.sm }}>Total {formatMoney(total)}</Text>
      <ErrorText text={error} />
      <Button title="Submit for approval" onPress={submit} loading={busy} />
    </Screen>
  );
}
