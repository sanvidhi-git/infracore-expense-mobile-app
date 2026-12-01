import { useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ErrorText, Field } from '@/components/ui';
import { useSession } from '@/context/session';
import { colors, space } from '@/theme';

export default function Login() {
  const { login, serverUrl, savedUser } = useSession();
  const [server, setServer] = useState(serverUrl);
  const [usr, setUsr] = useState(savedUser ?? '');
  const [pwd, setPwd] = useState('');
  const [showServer, setShowServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!usr.trim() || !pwd) {
      setError('Enter your ERPNext username (email) and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(server, usr.trim(), pwd);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primary }}>
      <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
          <View style={s.brand}>
            <Image source={require('../../assets/icon.png')} style={s.logo} />
            <Text style={s.title}>Infracore Site</Text>
            <Text style={s.subtitle}>Work updates and expense claims</Text>
          </View>
          <View style={s.card}>
            <Field
              label="Username or email"
              value={usr}
              onChangeText={setUsr}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
            />
            <Field
              label="Password"
              value={pwd}
              onChangeText={setPwd}
              secureTextEntry
              textContentType="password"
              onSubmitEditing={submit}
            />
            {showServer ? (
              <Field
                label="Server"
                value={server}
                onChangeText={setServer}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            ) : null}
            <ErrorText text={error} />
            <Button title="Log in" onPress={submit} loading={busy} />
            <Pressable onPress={() => setShowServer((v) => !v)} style={{ marginTop: space.md }}>
              <Text style={s.link}>{showServer ? 'Hide server' : `Server: ${server.replace(/^https?:\/\//, '')}`}</Text>
            </Pressable>
          </View>
          <Text style={s.hint}>Use the same login you use for ERPNext on the computer.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  brand: { alignItems: 'center', marginBottom: space.xl },
  logo: { width: 72, height: 72, borderRadius: 16, marginBottom: space.md },
  title: { color: colors.primaryText, fontSize: 26, fontWeight: '800' },
  subtitle: { color: '#C9D6E2', marginTop: space.xs },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: space.lg },
  link: { color: colors.muted, textAlign: 'center' },
  hint: { color: '#C9D6E2', textAlign: 'center', marginTop: space.lg },
});
