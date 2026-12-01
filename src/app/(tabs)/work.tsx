import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { Badge, Card, Empty, ErrorText, Segmented } from '@/components/ui';
import { useBoot } from '@/context/session';
import type { WorkUpdateRow } from '@/lib/types';
import { usePagedList } from '@/lib/usePagedList';
import { formatDate } from '@/lib/util';
import { colors, space } from '@/theme';

export default function WorkList() {
  const boot = useBoot();
  const [scope, setScope] = useState<'Mine' | 'All sites'>('Mine');
  const list = usePagedList<WorkUpdateRow>('infracore_mobile.api.work_update.get_list', {
    mine: scope === 'Mine' ? 1 : 0,
  });

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={list.rows}
        keyExtractor={(r) => r.name}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={list.loading} onRefresh={list.refresh} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <>
            {boot.is_manager || boot.roles.includes('Projects User') ? (
              <Segmented label="Show" value={scope} options={['Mine', 'All sites']} onChange={setScope} />
            ) : null}
            <ErrorText text={list.error} />
          </>
        }
        ListEmptyComponent={list.loading ? null : <Empty text="No work updates yet." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push({ pathname: '/work/[name]', params: { name: item.name } })}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                <Text style={{ fontWeight: '700', color: colors.text, flex: 1 }} numberOfLines={1}>
                  {item.project_name || item.project}
                </Text>
                <Text style={{ color: colors.muted }}>{formatDate(item.posting_date)}</Text>
              </View>
              <Text style={{ color: colors.text, marginTop: 4 }}>
                {item.activity}
                {item.quantity ? ` · ${item.quantity} ${item.uom}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ color: colors.muted }}>
                  {scope === 'Mine' ? `${item.shift} shift` : item.employee_name || item.owner}
                </Text>
                {item.docstatus === 0 ? <Badge text="Draft" color={colors.warning} /> : null}
              </View>
            </Card>
          </Pressable>
        )}
      />
      <Pressable
        onPress={() => router.push('/work/new')}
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
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>+ New update</Text>
      </Pressable>
    </View>
  );
}
