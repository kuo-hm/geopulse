import { Ionicons } from '@expo/vector-icons';
import * as AuthSession from 'expo-auth-session';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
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
import { api, resolveApiBaseUrl } from '../../src/lib/api';
import { setApiUrlOverride } from '../../src/lib/auth-storage';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

export default function LoginScreen() {
  const router = useRouter();
  const { completeAuth } = useTelemetry();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [showServerUrl, setShowServerUrl] = useState(false);
  const [loading, setLoading] = useState(false);

  const googleClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '';
  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'geopulse' });

  const [googleRequest, googleResponse, promptGoogle] = AuthSession.useAuthRequest(
    {
      clientId: googleClientId || 'unconfigured',
      scopes: ['openid', 'profile', 'email'],
      redirectUri,
      responseType: AuthSession.ResponseType.IdToken,
    },
    GOOGLE_DISCOVERY,
  );

  useEffect(() => {
    void resolveApiBaseUrl().then(setServerUrl);
  }, []);

  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const idToken = googleResponse.params?.id_token;
      if (idToken) {
        void handleGoogleToken(idToken);
      }
    }
  }, [googleResponse]);

  const handleGoogleToken = async (idToken: string) => {
    setLoading(true);
    try {
      const res = await api.loginWithGoogleIdToken(idToken);
      await completeAuth(res.accessToken, res.refreshToken, res.user);
    } catch (err) {
      Alert.alert('Google Sign-In Failed', err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Credentials', 'Enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (showServerUrl) {
        await setApiUrlOverride(serverUrl);
      }
      const res = await api.login(email.trim(), password);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await completeAuth(res.accessToken, res.refreshToken, res.user);
    } catch (err) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Invalid credentials');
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
          <View style={styles.brandHeader}>
            <View style={styles.logoBadge}>
              <View style={styles.logoRing}>
                <View style={styles.logoDot} />
              </View>
            </View>
            <Text style={styles.brandTitle}>GEOPULSE</Text>
            <Text style={styles.brandSub}>MOBILE TELEMETRY COCKPIT</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign In</Text>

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

            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={COLORS.textDim}
              secureTextEntry
              style={styles.input}
            />

            <Pressable
              onPress={() => setShowServerUrl((v) => !v)}
              style={styles.serverToggle}
            >
              <Ionicons name="server-outline" size={14} color={COLORS.textMuted} />
              <Text style={styles.serverToggleText}>
                {showServerUrl ? 'Hide self-hosted server URL' : 'Configure self-hosted server URL'}
              </Text>
            </Pressable>

            {showServerUrl ? (
              <TextInput
                value={serverUrl}
                onChangeText={setServerUrl}
                placeholder="https://your-geopulse.domain/api"
                placeholderTextColor={COLORS.textDim}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            ) : null}

            <Pressable
              disabled={loading}
              onPress={handleLogin}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.85 },
                loading && { opacity: 0.6 },
              ]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>AUTHENTICATE</Text>
              )}
            </Pressable>

            {googleClientId ? (
              <Pressable
                disabled={!googleRequest || loading}
                onPress={() => void promptGoogle()}
                style={styles.secondaryBtn}
              >
                <Ionicons name="logo-google" size={18} color={COLORS.text} />
                <Text style={styles.secondaryBtnText}>Continue with Google</Text>
              </Pressable>
            ) : null}

            <View style={styles.footerLinks}>
              <Pressable onPress={() => router.push('/(auth)/forgot-password')}>
                <Text style={styles.linkText}>Forgot password?</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/(auth)/register')}>
                <Text style={styles.linkTextCyan}>Create account</Text>
              </Pressable>
            </View>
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
  brandHeader: { alignItems: 'center', marginBottom: 28 },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logoRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: COLORS.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.cyanBright },
  brandTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', letterSpacing: 5 },
  brandSub: {
    marginTop: 4,
    color: COLORS.cyan,
    fontSize: 10,
    fontFamily: MONO_FONT,
    letterSpacing: 2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 10,
  },
  cardTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  label: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 1.2,
    marginTop: 4,
  },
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
  bioToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    marginTop: 4,
  },
  bioToggleText: { flex: 1, color: COLORS.text, fontSize: 13 },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  serverToggleText: { color: COLORS.textMuted, fontSize: 12 },
  primaryBtn: {
    backgroundColor: COLORS.cyan,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: COLORS.bg, fontWeight: '800', fontSize: 14, letterSpacing: 1.5 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 13,
  },
  secondaryBtnText: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  linkText: { color: COLORS.textMuted, fontSize: 13 },
  linkTextCyan: { color: COLORS.cyan, fontSize: 13, fontWeight: '600' },
});
