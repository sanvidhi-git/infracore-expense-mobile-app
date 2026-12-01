import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, View } from 'react-native';

import { Card, ErrorText, Row, Screen, SectionTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/util';
import { colors, space } from '@/theme';

type Detail = Record<string, any> & { photos: { image: string; caption?: string }[] };

export default function WorkDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const [doc, setDoc] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Detail>('infracore_mobile.api.work_update.get', { name })
      .then(setDoc)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [name]);

  if (error) return <Screen><ErrorText text={error} /></Screen>;
  if (!doc) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;

  return (
    <Screen>
      <Card>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{doc.project_name || doc.project}</Text>
        <Text style={{ color: colors.muted }}>
          {doc.name} · {formatDate(doc.posting_date)} · {doc.shift} shift
        </Text>
      </Card>
      <SectionTitle>Progress</SectionTitle>
      <Card>
        <Row label="Activity" value={doc.activity} />
        <Row label="Quantity" value={doc.quantity ? `${doc.quantity} ${doc.uom}` : undefined} />
        <Row label="Pipe / Duct" value={doc.pipe_size} />
        <Row label="Soil" value={doc.soil_type} />
        <Row label="Site / Chainage" value={doc.site_location} />
        <Row label="Machine" value={doc.equipment_unit} />
        <Row label="Machine hours" value={doc.machine_hours ? String(doc.machine_hours) : undefined} />
        <Row label="Diesel (L)" value={doc.diesel_litres ? String(doc.diesel_litres) : undefined} />
        <Row label="Manpower" value={doc.manpower ? String(doc.manpower) : undefined} />
        <Row label="Reported by" value={doc.employee_name || doc.owner} />
      </Card>
      {doc.work_done ? (
        <>
          <SectionTitle>Work done</SectionTitle>
          <Card><Text style={{ color: colors.text }}>{doc.work_done}</Text></Card>
        </>
      ) : null}
      {doc.hindrances ? (
        <>
          <SectionTitle>Hindrances</SectionTitle>
          <Card><Text style={{ color: colors.text }}>{doc.hindrances}</Text></Card>
        </>
      ) : null}
      {doc.photos?.length ? (
        <>
          <SectionTitle>Photos</SectionTitle>
          <ScrollView horizontal>
            {doc.photos.map((p) => (
              <View key={p.image} style={{ marginRight: space.sm }}>
                <Image source={{ uri: api.fileUrl(p.image) }} style={{ width: 220, height: 220, borderRadius: 8, backgroundColor: colors.border }} />
                {p.caption ? <Text style={{ color: colors.muted }}>{p.caption}</Text> : null}
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}
    </Screen>
  );
}
