import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Text } from 'react-native';

import {
  Button,
  DateField,
  ErrorText,
  Field,
  PhotoStrip,
  Screen,
  Segmented,
  SectionTitle,
  Select,
  type Option,
} from '@/components/ui';
import { useOutbox } from '@/context/outbox';
import { useBoot } from '@/context/session';
import { capturePhoto, currentPosition, deleteLocalPhoto } from '@/lib/photos';
import { loadPrefs, savePrefs } from '@/lib/prefs';
import type { LocalPhoto } from '@/lib/types';
import { parseAmount, toIsoDate } from '@/lib/util';
import { colors } from '@/theme';

const SOIL = ['Soft Soil', 'Hard Soil', 'Murum', 'Rock', 'Mixed', 'Not Applicable'];

function num(text: string): number | null {
  const n = parseAmount(text);
  return Number.isNaN(n) ? null : n;
}

export default function NewWorkUpdate() {
  const boot = useBoot();
  const { enqueue } = useOutbox();

  const [date, setDate] = useState(toIsoDate(new Date()));
  const [shift, setShift] = useState<'Day' | 'Night'>('Day');
  const [project, setProject] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const [activity, setActivity] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [uom, setUom] = useState('Meter');
  const [siteLocation, setSiteLocation] = useState('');
  const [pipeSize, setPipeSize] = useState('');
  const [soil, setSoil] = useState<string | null>(null);
  const [startHm, setStartHm] = useState('');
  const [endHm, setEndHm] = useState('');
  const [diesel, setDiesel] = useState('');
  const [manpower, setManpower] = useState('');
  const [workDone, setWorkDone] = useState('');
  const [hindrances, setHindrances] = useState('');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [pos, setPos] = useState<{ latitude: number; longitude: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadPrefs().then((p) => {
      if (p.project && boot.projects.some((x) => x.name === p.project)) setProject(p.project);
      if (p.equipment_unit && boot.equipment.some((x) => x.name === p.equipment_unit)) setEquipment(p.equipment_unit);
      if (p.activity && boot.activities.includes(p.activity)) setActivity(p.activity);
    });
    currentPosition().then(setPos);
  }, [boot]);

  // Delete photos taken on this screen if the user leaves without saving.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const savedRef = useRef(false);
  useEffect(
    () => () => {
      if (!savedRef.current) photosRef.current.forEach((p) => deleteLocalPhoto(p.uri));
    },
    [],
  );

  const projectOptions: Option[] = useMemo(
    () => boot.projects.map((p) => ({ value: p.name, label: p.project_name, hint: p.name })),
    [boot.projects],
  );
  const equipmentOptions: Option[] = useMemo(
    () => boot.equipment.map((e) => ({ value: e.name, label: e.equipment_name, hint: e.equipment_type })),
    [boot.equipment],
  );
  const max = boot.settings.max_photos || 6;
  const hours = (num(endHm) ?? 0) - (num(startHm) ?? 0);

  const addPhoto = async (source: 'camera' | 'gallery') => {
    try {
      const p = await capturePhoto(source);
      if (p) setPhotos((cur) => [...cur, p]);
    } catch (e) {
      Alert.alert('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const removePhoto = (i: number) => {
    setPhotos((cur) => {
      deleteLocalPhoto(cur[i].uri);
      return cur.filter((_, idx) => idx !== i);
    });
  };

  const submit = async () => {
    setError(null);
    if (!project) return setError('Select the project / work order.');
    if (!activity) return setError('Select the activity.');
    if (quantity && num(quantity) === null) return setError('Quantity must be a number.');
    if (startHm && endHm && hours < 0) return setError('End hour meter must be more than the start reading.');
    if (boot.settings.require_work_photo && photos.length === 0) return setError('Add at least one site photo.');

    setBusy(true);
    try {
      const id = Crypto.randomUUID();
      await enqueue({
        id,
        kind: 'work',
        createdAt: new Date().toISOString(),
        state: 'pending',
        attempts: 0,
        photos,
        payload: {
          client_ref: id,
          posting_date: date,
          shift,
          project,
          project_name: boot.projects.find((p) => p.name === project)?.project_name,
          equipment_unit: equipment,
          site_location: siteLocation.trim(),
          latitude: pos?.latitude ?? null,
          longitude: pos?.longitude ?? null,
          activity,
          quantity: num(quantity),
          uom,
          pipe_size: pipeSize.trim(),
          soil_type: soil ?? '',
          start_hour_meter: num(startHm),
          end_hour_meter: num(endHm),
          diesel_litres: num(diesel),
          manpower: num(manpower),
          work_done: workDone.trim(),
          hindrances: hindrances.trim(),
        },
      });
      await savePrefs({ project, equipment_unit: equipment, activity });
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
      <DateField label="Date" value={date} onChange={setDate} />
      <Segmented label="Shift" value={shift} options={['Day', 'Night']} onChange={setShift} />
      <Select
        label="Project / Work order"
        required
        value={project}
        options={projectOptions}
        onChange={setProject}
        placeholder={projectOptions.length ? 'Select project' : 'No open projects for you'}
      />
      <Field label="Site / Chainage" value={siteLocation} onChangeText={setSiteLocation} placeholder="e.g. NH-48 crossing, Ch 2+350" />
      <Select label="Machine" value={equipment} options={equipmentOptions} onChange={setEquipment} allowClear placeholder="Select machine (optional)" />

      <SectionTitle>Progress</SectionTitle>
      <Select
        label="Activity"
        required
        value={activity}
        options={boot.activities.map((a) => ({ value: a, label: a }))}
        onChange={setActivity}
      />
      <Field label={`Quantity done (${uom})`} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="e.g. 120" />
      <Segmented label="Unit" value={uom} options={boot.uoms.length ? boot.uoms : ['Meter', 'Nos']} onChange={setUom} />
      <Field label="Pipe / Duct size" value={pipeSize} onChangeText={setPipeSize} placeholder="e.g. 110 mm HDPE" />
      <Select label="Soil type" value={soil} options={SOIL.map((x) => ({ value: x, label: x }))} onChange={setSoil} allowClear />

      <SectionTitle>Machine and resources</SectionTitle>
      <Field label="Start hour meter" value={startHm} onChangeText={setStartHm} keyboardType="decimal-pad" />
      <Field label="End hour meter" value={endHm} onChangeText={setEndHm} keyboardType="decimal-pad" />
      {startHm && endHm && hours >= 0 ? (
        <Text style={{ color: colors.muted, marginTop: -6, marginBottom: 10 }}>Machine hours: {hours.toFixed(1)}</Text>
      ) : null}
      <Field label="Diesel used (litres)" value={diesel} onChangeText={setDiesel} keyboardType="decimal-pad" />
      <Field label="Manpower on site" value={manpower} onChangeText={setManpower} keyboardType="number-pad" />

      <SectionTitle>Remarks</SectionTitle>
      <Field label="Work done" value={workDone} onChangeText={setWorkDone} multiline />
      <Field label="Hindrances / issues" value={hindrances} onChangeText={setHindrances} multiline placeholder="Breakdown, permission, rain, utility clash…" />

      <PhotoStrip
        label="Site photos"
        required={!!boot.settings.require_work_photo}
        uris={photos.map((p) => p.uri)}
        onAdd={addPhoto}
        onRemove={removePhoto}
        max={max}
      />
      <Text style={{ color: colors.muted, marginBottom: 8 }}>
        {pos ? `Location captured (${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)})` : 'Location not available'}
      </Text>

      <ErrorText text={error} />
      <Button title="Submit work update" onPress={submit} loading={busy} />
    </Screen>
  );
}
