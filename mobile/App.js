import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { authApi } from './src/services/authApi';
import { getApiBaseUrl, setApiBaseUrl } from './src/services/apiClient';
import { tokenStorage } from './src/services/tokenStorage';
import { StudentMobileApp } from './src/screens/StudentMobileApp';
import { FacultyMobileApp } from './src/screens/FacultyMobileApp';
import { colors, radii, spacing } from './src/theme/tokens';

function CampusOneShell() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('student@campusone.edu');
  const [password, setPassword] = useState('CampusOne@123');
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const storedRefresh = await tokenStorage.getRefreshToken();
        if (!storedRefresh) return;
        const result = await authApi.refresh();
        if (active) setUser(result?.user ?? null);
      } catch {
        await tokenStorage.clearTokens();
      } finally {
        if (active) setBooting(false);
      }
    };
    restore();
    return () => {
      active = false;
    };
  }, []);

  const handleSignIn = async () => {
    setError(null);
    setApiBaseUrl(apiUrl);
    setBusy(true);
    try {
      const result = await authApi.login({ email: email.trim(), password });
      setUser(result.user);
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Check your credentials and API URL.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await authApi.logout();
      setUser(null);
    } finally {
      setBusy(false);
    }
  };

  if (booting) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" backgroundColor={colors.canvas} />
        <View style={styles.center}>
          <ActivityIndicator color={colors.charcoal} />
          <Text style={styles.mutedCenter}>Checking secure session…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (user?.role === 'student') {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" backgroundColor={colors.surface} />
        <StudentMobileApp user={user} onSignOut={handleSignOut} />
      </SafeAreaView>
    );
  }

  if (user?.role === 'faculty') {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" backgroundColor={colors.surface} />
        <FacultyMobileApp user={user} onSignOut={handleSignOut} />
      </SafeAreaView>
    );
  }

  if (user) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" backgroundColor={colors.canvas} />
        <View style={styles.container}>
          <View style={styles.panel}>
            <Text style={styles.eyebrow}>WEB PORTAL ROLE</Text>
            <Text style={styles.title}>{user.name}</Text>
            <Text style={styles.subtitle}>
              Authority &amp; Admin analytics dashboards are optimized for the CampusOne Web Client.
              Sign in with a Student or Faculty account for the native mobile workspace.
            </Text>
            <Pressable style={styles.button} onPress={handleSignOut}>
              <Text style={styles.buttonText}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" backgroundColor={colors.canvas} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <View style={styles.logoTile}>
              <Text style={styles.logoGlyph}>C</Text>
            </View>
            <View>
              <Text style={styles.wordmark}>
                Campus<Text style={styles.wordmarkMuted}>One</Text>
              </Text>
              <Text style={styles.tagline}>SMART CAMPUS MOBILE</Text>
            </View>
          </View>

          <View style={styles.panel}>
            <Text style={styles.eyebrow}>STUDENT &amp; FACULTY APP</Text>
            <Text style={styles.title}>Sign in to CampusOne</Text>
            <Text style={styles.subtitle}>
              Access live attendance, weekly timetables, fees, real-time alerts, and QR check-in.
            </Text>

            {error ? (
              <View style={styles.alert}>
                <Text style={styles.alertText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Email address</Text>
            <TextInput
              style={styles.input}
              placeholder="student@campusone.edu"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={colors.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Text style={styles.label}>Backend API URL (LAN / Emulator)</Text>
            <TextInput
              style={styles.input}
              placeholder="http://10.0.2.2:5000/api"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              value={apiUrl}
              onChangeText={setApiUrl}
            />

            <View style={styles.quickRow}>
              <Pressable
                style={styles.quickChip}
                onPress={() => {
                  setEmail('student@campusone.edu');
                  setPassword('CampusOne@123');
                }}
              >
                <Text style={styles.quickChipText}>Demo Student</Text>
              </Pressable>
              <Pressable
                style={styles.quickChip}
                onPress={() => {
                  setEmail('faculty@campusone.edu');
                  setPassword('CampusOne@123');
                }}
              >
                <Text style={styles.quickChipText}>Demo Faculty</Text>
              </Pressable>
            </View>

            <Pressable
              style={[styles.button, busy && styles.buttonDisabled]}
              disabled={busy}
              onPress={handleSignIn}
            >
              <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CampusOneShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.gutter },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
  logoTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlyph: { fontSize: 22, fontWeight: '800', color: colors.charcoal },
  wordmark: { fontSize: 20, fontWeight: '800', color: colors.ink },
  wordmarkMuted: { color: colors.muted },
  tagline: { marginTop: 2, fontSize: 10, fontWeight: '600', letterSpacing: 1.4, color: colors.muted },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.panel,
  },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.muted },
  title: { marginTop: 6, fontSize: 24, fontWeight: '700', color: colors.ink },
  subtitle: { marginTop: 6, fontSize: 14, lineHeight: 20, color: colors.muted },
  label: { marginTop: 14, marginBottom: 6, fontSize: 13, fontWeight: '600', color: colors.charcoal },
  input: {
    height: 46,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.ink,
  },
  quickRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  quickChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.field,
    backgroundColor: colors.beige,
    alignItems: 'center',
  },
  quickChipText: { fontSize: 12, fontWeight: '600', color: colors.charcoal },
  alert: {
    marginTop: 14,
    padding: 12,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: '#fdf2f2',
  },
  alertText: { fontSize: 13, color: colors.danger },
  button: {
    marginTop: 18,
    height: 48,
    borderRadius: radii.field,
    backgroundColor: colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { fontSize: 15, fontWeight: '600', color: colors.canvas },
  mutedCenter: { marginTop: 12, textAlign: 'center', fontSize: 13, color: colors.muted },
});
