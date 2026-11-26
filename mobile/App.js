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
import { tokenStorage } from './src/services/tokenStorage';
import { colors, radii, spacing } from './src/theme/tokens';

function CampusOneShell() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
              <Text style={styles.tagline}>SMART CAMPUS ERP</Text>
            </View>
          </View>

          {booting ? (
            <View style={styles.panel}>
              <ActivityIndicator color={colors.charcoal} />
              <Text style={styles.mutedCenter}>Checking secure session…</Text>
            </View>
          ) : user ? (
            <View style={styles.panel}>
              <Text style={styles.eyebrow}>ACTIVE SECURE SESSION</Text>
              <Text style={styles.title}>{user.name}</Text>
              <Text style={styles.subtitle}>{user.email}</Text>

              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{String(user.role).toUpperCase()}</Text>
                </View>
                {user.department_scope ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>SCOPE: {user.department_scope}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.body}>
                Access and rotating refresh tokens are stored via Expo SecureStore. Role screens
                will attach to this Dev Client shell in upcoming stages.
              </Text>

              <Pressable
                style={[styles.button, busy && styles.buttonDisabled]}
                disabled={busy}
                onPress={handleSignOut}
              >
                <Text style={styles.buttonText}>{busy ? 'Signing out…' : 'Sign out'}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.panel}>
              <Text style={styles.eyebrow}>EXPO DEV CLIENT · STAGE 1</Text>
              <Text style={styles.title}>Sign in to CampusOne</Text>
              <Text style={styles.subtitle}>
                Use your institutional account. Credentials authenticate against the CampusOne API
                and store tokens in encrypted device storage.
              </Text>

              {error ? (
                <View style={styles.alert}>
                  <Text style={styles.alertText}>{error}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                placeholder="you@campusone.edu"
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

              <Pressable
                style={[styles.button, busy && styles.buttonDisabled]}
                disabled={busy}
                onPress={handleSignIn}
              >
                <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
              </Pressable>
            </View>
          )}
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
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.gutter,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  logoTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlyph: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.charcoal,
  },
  wordmark: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
  },
  wordmarkMuted: {
    color: colors.muted,
  },
  tagline: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: colors.muted,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.panel,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.muted,
  },
  title: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: '700',
    color: colors.ink,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  body: {
    marginTop: 16,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.beige,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.charcoal,
    letterSpacing: 0.6,
  },
  label: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: 13,
    fontWeight: '600',
    color: colors.charcoal,
  },
  input: {
    height: 46,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.ink,
  },
  alert: {
    marginTop: 14,
    padding: 12,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: '#fdf2f2',
  },
  alertText: {
    fontSize: 13,
    color: colors.danger,
  },
  button: {
    marginTop: 22,
    height: 48,
    borderRadius: radii.field,
    backgroundColor: colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.canvas,
  },
  mutedCenter: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 13,
    color: colors.muted,
  },
});
