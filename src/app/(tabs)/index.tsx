import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Application from 'expo-application';

import { Badge, Card, SectionTitle, styles as ui } from '@/components/ui';
import { useOutbox } from '@/context/outbox';
import { useBoot, useSession } from '@/context/session';
import { api } from '@/lib/api';
import type { ExpenseClaimRow, WorkUpdateRow } from '@/lib/types';
import { compareVersions, formatDate, formatMoney, toIsoDate } from '@/lib/util';
import { colors, space } from '@/theme';

export default function Home() {
  const boot = useBoot();
  const { refresh, offline } = useSession();
  const { items, syncing, syncNow } = useOutbox();
  const [today, setToday] = useState<WorkUpdateRow[]>([]);
  const [pendingClaims, setPendingClaims] = useState<ExpenseClaimRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [w, e] = await Promise.all([
        api.get<WorkUpdateRow[]>('infracore_mobile.api.work_update.get_list', { from_date: toIsoDate(new Date()), page_length: 20 }),
        boot.employee
          ? api.get<ExpenseClaimRow[]>('infracore_mobile.api.expense.get_list', { page_length: 50 })
          : Promise.resolve([] as ExpenseClaimRow[]),
      ]);
      setToday(w);
      setPendingClaims(e.filter((c) => c.docstatus === 0));
    } catch {
      // offline: keep what we have
    }
  }, [boot.employee]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([refresh(), load(), syncNow()]);
    setRefreshing(false);
  };

  const appVersion = Application.nativeApplicationVersion ?? '0';
  const needsUpdate = !!boot.settings.min_app_version && compareVersions(appVersion, boot.settings.min_app_version) < 0;
  const failed = items.filter((i) => i.state === 'failed').length;
  const pendingTotal = pendingClaims.reduce((s, c) => s + (c.total_claimed_amount || 0), 0);

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.screenContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={s.hello}>Hello, {boot.full_name?.split(' ')[0] || boot.user}</Text>
      <Text style={s.sub}>
        {boot.company} · {formatDate(toIsoDate(new Date()))}
      </Text>

      {needsUpdate ? (
        <Pressable
          style={[s.banner, { backgroundColor: '#FDEBD0' }]}
          onPress={() => boot.settings.apk_download_url && Linking.openURL(boot.settings.apk_download_url)}
        >
          <Text style={{ color: colors.warning, fontWeight: '700' }}>
            A new version of the app is required. Tap to download.
          </Text>
        </Pressable>
      ) : null}
      {offline ? (
        <View style={[s.banner, { backgroundColor: '#EAECEE' }]}>
          <Text style={{ color: colors.muted }}>No network. You can still record entries; they will be sent later.</Text>
        </View>
      ) : null}
      {!boot.employee ? (
        <View style={[s.banner, { backgroundColor: '#FADBD8' }]}>
          <Text style={{ color: colors.danger }}>
            Your login is not linked to an Employee record, so expense claims are disabled. Ask HR to set it up.
          </Text>
        </View>
      ) : null}

      {items.length ? (
        <Pressable onPress={() => router.push('/outbox')}>
          <Card style={{ borderColor: failed ? colors.danger : colors.accent, borderWidth: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>
              {syncing ? 'Sending…' : `${items.length} waiting to send`}
            </Text>
            <Text style={{ color: failed ? colors.danger : colors.muted, marginTop: 4 }}>
              {failed ? `${failed} could not be sent. Tap to see why.` : 'They will be sent as soon as there is network.'}
            </Text>
          </Card>
        </Pressable>
      ) : null}

      <View style={s.actions}>
        <Pressable style={[s.action, { backgroundColor: colors.primary }]} onPress={() => router.push('/work/new')}>
          <Text style={s.actionGlyph}>⛏</Text>
          <Text style={s.actionText}>Daily Work Update</Text>
        </Pressable>
        <Pressable
          style={[s.action, { backgroundColor: boot.employee ? colors.accent : colors.border }]}
          onPress={() => boot.employee && router.push('/expense/new')}
        >
          <Text style={s.actionGlyph}>₹</Text>
          <Text style={s.actionText}>Expense Claim</Text>
        </Pressable>
      </View>

      <SectionTitle>Today&apos;s updates</SectionTitle>
      {today.length === 0 ? (
        <Card>
          <Text style={{ color: colors.muted }}>No work update posted today yet.</Text>
        </Card>
      ) : (
        today.map((w) => (
          <Pressable key={w.name} onPress={() => router.push({ pathname: '/work/[name]', params: { name: w.name } })}>
            <Card>
              <Text style={{ fontWeight: '700', color: colors.text }}>{w.project_name || w.project}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>
                {w.activity} · {w.quantity} {w.uom} · {w.shift} shift
              </Text>
            </Card>
          </Pressable>
        ))
      )}

      {boot.employee ? (
        <>
          <SectionTitle>My claims awaiting approval</SectionTitle>
          <Pressable onPress={() => router.push('/expenses')}>
            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.text }}>{pendingClaims.length} claim(s)</Text>
              <Badge text={formatMoney(pendingTotal)} color={colors.warning} />
            </Card>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hello: { fontSize: 22, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginBottom: space.md },
  banner: { borderRadius: 8, padding: space.md, marginBottom: space.md },
  actions: { flexDirection: 'row', gap: space.md, marginBottom: space.sm },
  action: { flex: 1, borderRadius: 12, padding: space.lg, minHeight: 110, justifyContent: 'space-between' },
  actionGlyph: { fontSize: 28, color: '#fff' },
  actionText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
