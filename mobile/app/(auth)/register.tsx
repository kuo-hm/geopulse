import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { completeAuth } = useTelemetry();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || password.length < 8) {
      Alert.alert('Invalid Input', 'Enter your name, email, and a password (8+ chars).');
      return;
    }

    setLoading(true);
    try {
      const res = await api.register(email.trim(), password, name.trim());
      Alert.alert(
        'Account Created',
        'Check your inbox to verify your email address. Signing you in now.',
      );
      await completeAuth(res.accessToken, res.refreshToken, res.user);
    } catch (err) {
      Alert.alert('Registration Failed', err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.kicker}>NEW OPERATOR</Text>
            <Text style={styles.title}>Create GeoPulse Account</Text>

            <Text style={styles.label}>FULL NAME</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Alex Mercer"
              placeholderTextColor={COLORS.textDim}
              style={styles.input}
            />

            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="operator@geopulse.io"
              placeholderTextColor={COLORS.textDim}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Text style={styles.label}>PASSWORD (8+ CHARS)</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={COLORS.textDim}
              secureTextEntry
              style={styles.input}
            />

            <Pressable
              disabled={loading}
              onPress={handleRegister}
              style={[styles.primaryBtn, loading && { opacity: 0.6 }]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>CREATE ACCOUNT</Text>
              )}
            </Pressable>

            <Pressable onPress={() => router.back()} style={styles.backLink}>
              <Text style={styles.backLinkText}>Back to Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 10,
  },
  kicker: { color: COLORS.cyan, fontSize: 11, fontFamily: MONO_FONT, letterSpacing: 2 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  label: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT, marginTop: 4 },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  primaryBtn: {
    backgroundColor: COLORS.cyan,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: COLORS.bg, fontWeight: '800', fontSize: 14, letterSpacing: 1.5 },
  backLink: { alignItems: 'center', paddingVertical: 10 },
  backLinkText: { color: COLORS.textMuted, fontSize: 13 },
});
