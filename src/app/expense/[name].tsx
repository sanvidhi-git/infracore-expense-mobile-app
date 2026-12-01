import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { claimStatus } from '@/components/status';
import { Badge, Button, Card, ErrorText, Field, Row, Screen, SectionTitle, styles as ui } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatMoney, parseAmount } from '@/lib/util';
import { colors, space } from '@/theme';

type Claim = {
  name: string;
  employee_name: string;
  posting_date: string;
  project?: string;
  equipment_unit?: string;
  remark?: string;
  approval_status: string;
  status: string;
  docstatus: number;
  expense_approver?: string;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  expenses: { idx: number; expense_date: string; expense_type: string; description: string; amount: number; sanctioned_amount: number }[];
  attachments: { file_name: string; file_url: string }[];
  can_approve: boolean;
};

export default function ClaimDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const [doc, setDoc] = useState<Claim | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sanctioned, setSanctioned] = useState<Record<string, string>>({});
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState<'Approve' | 'Reject' | null>(null);

  const load = useCallback(() => {
    api
      .get<Claim>('infracore_mobile.api.expense.get', { name })
      .then((d) => {
        setDoc(d);
        setSanctioned(Object.fromEntries(d.expenses.map((e) => [String(e.idx), String(e.sanctioned_amount ?? e.amount)])));
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [name]);

  useEffect(load, [load]);

  const act = (action: 'Approve' | 'Reject') => {
    if (!doc) return;
    const amounts: Record<string, number> = {};
    for (const e of doc.expenses) {
      const v = parseAmount(sanctioned[String(e.idx)] ?? '');
      if (Number.isNaN(v) || v < 0 || v > e.amount) {
        setError(`Line ${e.idx}: sanctioned amount must be between 0 and ${e.amount}.`);
        return;
      }
      amounts[String(e.idx)] = v;
    }
    const total = Object.values(amounts).reduce((a, b) => a + b, 0);
    const msg = action === 'Approve' ? `Approve ${formatMoney(total)} for ${doc.employee_name}?` : `Reject this claim from ${doc.employee_name}?`;
    Alert.alert(action, msg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: action === 'Reject' ? 'destructive' : 'default',
        onPress: async () => {
          setBusy(action);
          setError(null);
          try {
            await api.post('infracore_mobile.api.expense.act', {
              name: doc.name,
              action,
              sanctioned: JSON.stringify(amounts),
              remark: remark.trim() || undefined,
            });
            router.back();
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  if (!doc && error) return <Screen><ErrorText text={error} /></Screen>;
  if (!doc) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  const st = claimStatus(doc);
  const images = doc.attachments.filter((a) => /\.(jpe?g|png|webp|heic)$/i.test(a.file_name));
  const others = doc.attachments.filter((a) => !images.includes(a));

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{formatMoney(doc.total_claimed_amount)}</Text>
          <Badge text={st.text} color={st.color} />
        </View>
        <Text style={{ color: colors.muted }}>
          {doc.name} · {formatDate(doc.posting_date)}
        </Text>
        <Row label="Employee" value={doc.employee_name} />
        <Row label="Project" value={doc.project} />
        <Row label="Machine" value={doc.equipment_unit} />
        <Row label="Approver" value={doc.expense_approver} />
        {doc.docstatus === 1 ? <Row label="Sanctioned" value={formatMoney(doc.total_sanctioned_amount)} /> : null}
        <Row label="Remark" value={doc.remark} />
      </Card>

      <SectionTitle>Expenses</SectionTitle>
      {doc.expenses.map((e) => (
        <Card key={e.idx}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>{e.expense_type}</Text>
            <Text style={{ fontWeight: '700', color: colors.text }}>{formatMoney(e.amount)}</Text>
          </View>
          <Text style={{ color: colors.muted }}>{formatDate(e.expense_date)}</Text>
          {e.description ? <Text style={{ color: colors.text, marginTop: 4 }}>{e.description.replace(/\s*Receipt\s*$/g, '')}</Text> : null}
          {doc.can_approve ? (
            <View style={{ marginTop: space.sm }}>
              <Text style={{ color: colors.muted, marginBottom: 4 }}>Sanctioned amount</Text>
              <TextInput
                style={ui.input}
                keyboardType="decimal-pad"
                value={sanctioned[String(e.idx)]}
                onChangeText={(t) => setSanctioned((cur) => ({ ...cur, [String(e.idx)]: t }))}
              />
            </View>
          ) : null}
        </Card>
      ))}

      {doc.attachments.length ? <SectionTitle>Receipts</SectionTitle> : null}
      <ScrollView horizontal>
        {images.map((a) => (
          <Pressable key={a.file_url} onPress={() => Linking.openURL(api.fileUrl(a.file_url))} style={{ marginRight: space.sm }}>
            <Image source={{ uri: api.fileUrl(a.file_url) }} style={{ width: 160, height: 200, borderRadius: 8, backgroundColor: colors.border }} />
            <Text style={{ color: colors.muted, fontSize: 12 }}>{a.file_name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {others.map((a) => (
        <Pressable key={a.file_url} onPress={() => Linking.openURL(api.fileUrl(a.file_url))}>
          <Text style={{ color: colors.info, paddingVertical: 6 }}>{a.file_name}</Text>
        </Pressable>
      ))}

      {doc.can_approve ? (
        <>
          <SectionTitle>Your decision</SectionTitle>
          <Field label="Remark (optional)" value={remark} onChangeText={setRemark} multiline />
          <ErrorText text={error} />
          <Button title="Approve" variant="success" onPress={() => act('Approve')} loading={busy === 'Approve'} disabled={!!busy} />
          <Button title="Reject" variant="danger" onPress={() => act('Reject')} loading={busy === 'Reject'} disabled={!!busy} />
        </>
      ) : (
        <ErrorText text={error} />
      )}
    </Screen>
  );
}
