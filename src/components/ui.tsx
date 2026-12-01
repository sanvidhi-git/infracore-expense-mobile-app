import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '@/theme';
import { formatDate, toIsoDate } from '@/lib/util';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) return <View style={styles.screen}>{children}</View>;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.danger
        : variant === 'success'
          ? colors.success
          : colors.card;
  const fg = variant === 'secondary' ? colors.primary : colors.primaryText;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === 'secondary' && styles.buttonSecondary,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Label({ text, required }: { text: string; required?: boolean }) {
  return (
    <Text style={styles.label}>
      {text}
      {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
    </Text>
  );
}

export function Field({ label, required, ...props }: TextInputProps & { label: string; required?: boolean }) {
  return (
    <View style={styles.field}>
      <Label text={label} required={required} />
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

export type Option = { value: string; label: string; hint?: string | null };

/** A tappable field that opens a searchable list. */
export function Select({
  label,
  required,
  value,
  options,
  onChange,
  placeholder = 'Select',
  allowClear,
}: {
  label: string;
  required?: boolean;
  value?: string | null;
  options: Option[];
  onChange: (value: string | null) => void;
  placeholder?: string;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return options;
    return options.filter((o) => `${o.label} ${o.hint ?? ''} ${o.value}`.toLowerCase().includes(t));
  }, [q, options]);

  return (
    <View style={styles.field}>
      <Label text={label} required={required} />
      <Pressable style={styles.input} onPress={() => setOpen(true)} accessibilityRole="button">
        <Text style={{ color: selected ? colors.text : colors.muted }} numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={12}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Close</Text>
            </Pressable>
          </View>
          {options.length > 8 ? (
            <TextInput
              autoFocus
              placeholder="Search"
              placeholderTextColor={colors.muted}
              value={q}
              onChangeText={setQ}
              style={[styles.input, { marginHorizontal: space.lg, marginBottom: space.sm }]}
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              allowClear && value ? (
                <Pressable
                  style={styles.option}
                  onPress={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <Text style={{ color: colors.danger }}>Clear selection</Text>
                </Pressable>
              ) : null
            }
            ListEmptyComponent={<Text style={styles.empty}>Nothing found</Text>}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.option, item.value === value && { backgroundColor: '#E6EEF5' }]}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                  setQ('');
                }}
              >
                <Text style={{ color: colors.text, fontSize: 16 }}>{item.label}</Text>
                {item.hint ? <Text style={{ color: colors.muted, marginTop: 2 }}>{item.hint}</Text> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  maxDate = new Date(),
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  maxDate?: Date;
}) {
  const open = () => {
    const [y, m, d] = value.split('-').map((n) => parseInt(n, 10));
    DateTimePickerAndroid.open({
      value: new Date(y, m - 1, d),
      maximumDate: maxDate,
      mode: 'date',
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toIsoDate(date));
      },
    });
  };
  return (
    <View style={styles.field}>
      <Label text={label} required />
      <Pressable style={styles.input} onPress={open} accessibilityRole="button">
        <Text style={{ color: colors.text }}>{formatDate(value)}</Text>
      </Pressable>
    </View>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Label text={label} />
      <View style={styles.segment}>
        {options.map((o) => (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            style={[styles.segmentItem, o === value && { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: o === value ? colors.primaryText : colors.text, fontWeight: '600' }}>{o}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function PhotoStrip({
  uris,
  onAdd,
  onRemove,
  max,
  label = 'Photos',
  required,
}: {
  uris: string[];
  onAdd?: (source: 'camera' | 'gallery') => void;
  onRemove?: (index: number) => void;
  max?: number;
  label?: string;
  required?: boolean;
}) {
  const canAdd = onAdd && (max === undefined || uris.length < max);
  return (
    <View style={styles.field}>
      <Label text={max ? `${label} (${uris.length}/${max})` : label} required={required} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {uris.map((uri, i) => (
          <View key={uri} style={{ marginRight: space.sm }}>
            <Image source={{ uri }} style={styles.thumb} />
            {onRemove ? (
              <Pressable style={styles.thumbRemove} onPress={() => onRemove(i)} hitSlop={8}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {canAdd ? (
          <View style={{ gap: space.sm }}>
            <Pressable style={styles.addPhoto} onPress={() => onAdd('camera')}>
              <Text style={styles.addPhotoText}>📷 Camera</Text>
            </Pressable>
            <Pressable style={styles.addPhoto} onPress={() => onAdd('gallery')}>
              <Text style={styles.addPhotoText}>🖼 Gallery</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

export function Row({ label, value }: { label: string; value?: ReactNode }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

export function ErrorText({ text }: { text?: string | null }) {
  if (!text) return null;
  return <Text style={styles.error}>{text}</Text>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space.lg, paddingBottom: 48 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: space.lg,
    marginBottom: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: space.md,
    marginBottom: space.sm,
  },
  button: {
    minHeight: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    marginVertical: space.xs,
  },
  buttonSecondary: { borderWidth: 1, borderColor: colors.primary },
  buttonText: { fontSize: 16, fontWeight: '700' },
  field: { marginBottom: space.md },
  label: { fontSize: 14, color: colors.muted, marginBottom: space.xs, fontWeight: '600' },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    minHeight: 48,
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: space.lg,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  option: {
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  empty: { textAlign: 'center', color: colors.muted, padding: space.xl },
  segment: { flexDirection: 'row', borderWidth: 1, borderColor: colors.primary, borderRadius: 8, overflow: 'hidden' },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 12, backgroundColor: colors.card },
  thumb: { width: 96, height: 96, borderRadius: 8, backgroundColor: colors.border },
  thumbRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: 96,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  badge: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, gap: space.md },
  rowLabel: { color: colors.muted, flexShrink: 0 },
  rowValue: { color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  error: { color: colors.danger, marginVertical: space.sm },
});
