import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await api.forgotPassword(email.trim());
      Alert.alert('Email Sent', 'Check your inbox for the password reset token.');
      setStep('reset');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to send reset email');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!token.trim() || newPassword.length < 8) {
      Alert.alert('Invalid Input', 'Provide the reset token and a new password (8+ chars).');
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(token.trim(), newPassword);
      Alert.alert('Password Updated', 'You can now sign in with your new password.');
      router.replace('/(auth)/login');
    } catch (err) {
      Alert.alert('Reset Failed', err instanceof Error ? err.message : 'Invalid or expired token');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.kicker}>ACCOUNT RECOVERY</Text>
          <Text style={styles.title}>
            {step === 'request' ? 'Reset Password' : 'Enter Reset Token'}
          </Text>

          {step === 'request' ? (
            <>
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
              <Pressable
                disabled={loading}
                onPress={handleRequest}
                style={styles.primaryBtn}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.bg} />
                ) : (
                  <Text style={styles.primaryBtnText}>SEND RESET EMAIL</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>RESET TOKEN</Text>
              <TextInput
                value={token}
                onChangeText={setToken}
                placeholder="Paste token from email"
                placeholderTextColor={COLORS.textDim}
                autoCapitalize="none"
                style={styles.input}
              />
              <Text style={styles.label}>NEW PASSWORD (8+ CHARS)</Text>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="••••••••"
                placeholderTextColor={COLORS.textDim}
                secureTextEntry
                style={styles.input}
              />
              <Pressable
                disabled={loading}
                onPress={handleReset}
                style={styles.primaryBtn}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.bg} />
                ) : (
                  <Text style={styles.primaryBtnText}>UPDATE PASSWORD</Text>
                )}
              </Pressable>
            </>
          )}

          <Pressable onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backLinkText}>Back to Sign In</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, justifyContent: 'center', padding: 20 },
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
