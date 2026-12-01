import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { Card, Empty, ErrorText } from '@/components/ui';
import type { ExpenseClaimRow } from '@/lib/types';
import { usePagedList } from '@/lib/usePagedList';
import { formatDate, formatMoney } from '@/lib/util';
import { colors, space } from '@/theme';

export default function Approvals() {
  const list = usePagedList<ExpenseClaimRow>('infracore_mobile.api.expense.pending_approvals', {}, 50);
  return (
    <FlatList
      data={list.rows}
      keyExtractor={(r) => r.name}
      contentContainerStyle={{ padding: space.lg }}
      refreshControl={<RefreshControl refreshing={list.loading} onRefresh={list.refresh} />}
      onEndReached={list.loadMore}
      ListHeaderComponent={<ErrorText text={list.error} />}
      ListEmptyComponent={list.loading ? null : <Empty text="Nothing waiting for your approval." />}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push({ pathname: '/expense/[name]', params: { name: item.name } })}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700', color: colors.text }}>{item.employee_name}</Text>
              <Text style={{ fontWeight: '700', color: colors.text }}>{formatMoney(item.total_claimed_amount)}</Text>
            </View>
            <Text style={{ color: colors.muted, marginTop: 4 }}>
              {formatDate(item.posting_date)} · {item.project || 'No project'}
            </Text>
          </Card>
        </Pressable>
      )}
    />
  );
}
