import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { claimStatus } from '@/components/status';
import { Badge, Card, Empty, ErrorText } from '@/components/ui';
import { useBoot } from '@/context/session';
import type { ExpenseClaimRow } from '@/lib/types';
import { usePagedList } from '@/lib/usePagedList';
import { formatDate, formatMoney } from '@/lib/util';
import { colors, space } from '@/theme';

export default function ExpenseList() {
  const boot = useBoot();
  const list = usePagedList<ExpenseClaimRow>('infracore_mobile.api.expense.get_list');

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={list.rows}
        keyExtractor={(r) => r.name}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={list.loading} onRefresh={list.refresh} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={<ErrorText text={list.error} />}
        ListEmptyComponent={
          list.loading ? null : (
            <Empty text={boot.employee ? 'No expense claims yet.' : 'Expense claims need an Employee record linked to your login.'} />
          )
        }
        renderItem={({ item }) => {
          const st = claimStatus(item);
          return (
            <Pressable onPress={() => router.push({ pathname: '/expense/[name]', params: { name: item.name } })}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{formatMoney(item.total_claimed_amount)}</Text>
                  <Badge text={st.text} color={st.color} />
                </View>
                <Text style={{ color: colors.muted, marginTop: 4 }}>
                  {formatDate(item.posting_date)} · {item.name}
                </Text>
                {item.docstatus === 1 && item.total_sanctioned_amount !== item.total_claimed_amount ? (
                  <Text style={{ color: colors.muted }}>Sanctioned {formatMoney(item.total_sanctioned_amount)}</Text>
                ) : null}
              </Card>
            </Pressable>
          );
        }}
      />
      {boot.employee ? (
        <Pressable
          onPress={() => router.push('/expense/new')}
          style={{
            position: 'absolute',
            right: space.lg,
            bottom: space.lg,
            backgroundColor: colors.accent,
            borderRadius: 28,
            paddingHorizontal: 20,
            height: 56,
            justifyContent: 'center',
            elevation: 4,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>+ New claim</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
