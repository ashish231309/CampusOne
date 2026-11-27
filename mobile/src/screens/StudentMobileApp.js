import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { mobileApi } from '../services/apiClient';
import { colors, radii, spacing } from '../theme/tokens';

const TABS = [
  { key: 'home', label: 'Home' },
  { key: 'attendance', label: 'Attend' },
  { key: 'timetable', label: 'Schedule' },
  { key: 'fees', label: 'Fees' },
  { key: 'notices', label: 'Notices' },
  { key: 'qr', label: 'QR / Exam' },
  { key: 'profile', label: 'Profile' },
];

export function StudentMobileApp({ user, onSignOut }) {
  const [tab, setTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [attendance, setAttendance] = useState(null);
  const [slots, setSlots] = useState([]);
  const [feesData, setFeesData] = useState({ fees: [], summary: {} });
  const [finesData, setFinesData] = useState({ fines: [], summary: {} });
  const [noticesData, setNoticesData] = useState({ notices: [], unreadCount: 0 });
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);

  // Profile edit & Password change state
  const [phone, setPhone] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // QR + GPS check-in state (Stage 4 ready)
  const [selectedEventId, setSelectedEventId] = useState('');
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [latInput, setLatInput] = useState('26.4499');
  const [lngInput, setLngInput] = useState('80.3319');
  const [scanResult, setScanResult] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [att, tt, fees, fines, notices, me] = await Promise.all([
        mobileApi.get('/attendance/summary'),
        mobileApi.get('/timetable'),
        mobileApi.get('/fees'),
        mobileApi.get('/fines'),
        mobileApi.get('/notices'),
        mobileApi.get('/students/me'),
      ]);
      setAttendance(att);
      setSlots(tt?.slots ?? []);
      setFeesData(fees ?? { fees: [], summary: {} });
      setFinesData(fines ?? { fines: [], summary: {} });
      setNoticesData(notices ?? { notices: [], unreadCount: 0 });
      setProfile(me?.student ?? null);
      setPhone(me?.student?.contact_info?.phone ?? '');
      setGuardianName(me?.student?.contact_info?.guardian_name ?? '');

      try {
        const ev = await mobileApi.get('/events');
        setEvents(ev?.events ?? []);
        if (ev?.events?.[0]?.id && !selectedEventId) {
          setSelectedEventId(ev.events[0].id);
        }
      } catch {
        // Events endpoint enabled in Stage 4
      }
    } catch (err) {
      Alert.alert('Sync Error', err?.message || 'Unable to sync student data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedEventId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAll();
  };

  const handleMarkNoticeRead = async (id) => {
    await mobileApi.post(`/notices/${id}/read`);
    loadAll();
  };

  const handleSaveProfile = async () => {
    try {
      await mobileApi.patch('/students/me', {
        contact_info: {
          ...(profile?.contact_info || {}),
          phone,
          guardian_name: guardianName,
        },
      });
      Alert.alert('Saved', 'Contact details updated successfully.');
      loadAll();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to save profile.');
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      Alert.alert('Validation', 'Enter current password and a new password of at least 8 characters.');
      return;
    }
    try {
      await mobileApi.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Password Updated', 'Your password has been changed securely.');
    } catch (err) {
      Alert.alert('Error', err?.message || 'Password change failed.');
    }
  };

  const handleQrCheckIn = async () => {
    if (!selectedEventId || !qrTokenInput.trim()) {
      Alert.alert('Missing Fields', 'Select an event and enter/scan the rotating QR token.');
      return;
    }
    try {
      const res = await mobileApi.post(`/events/${selectedEventId}/scan`, {
        qr_token: qrTokenInput.trim(),
        lat: Number(latInput),
        lng: Number(lngInput),
      });
      setScanResult({ ok: true, text: `Verified (${Math.round(res?.distance_m ?? 0)}m from venue)!` });
    } catch (err) {
      setScanResult({ ok: false, text: err?.message || 'Check-in rejected.' });
    }
  };

  const overall = attendance?.overall ?? { percentage: 0, present: 0, late: 0, absent: 0, total: 0 };

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topTitle}>CampusOne Student</Text>
          <Text style={styles.topSub}>
            {profile ? `${profile.roll_no} · ${profile.course} Sec ${profile.section}` : user.name}
          </Text>
        </View>
        <Pressable style={styles.signOutPill} onPress={onSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.charcoal} />
          <Text style={styles.muted}>Loading CampusOne workspace…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {tab === 'home' ? (
            <>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>ATTENDANCE</Text>
                  <Text style={styles.kpiValue}>{overall.percentage}%</Text>
                  <Text style={styles.kpiHint}>{overall.attended ?? 0}/{overall.total} sessions</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>PENDING FEES</Text>
                  <Text style={styles.kpiValue}>₹{feesData.summary?.pendingAmount ?? 0}</Text>
                  <Text style={styles.kpiHint}>Paid ₹{feesData.summary?.paidAmount ?? 0}</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>UNPAID FINES</Text>
                  <Text style={styles.kpiValue}>₹{finesData.summary?.totalUnpaid ?? 0}</Text>
                  <Text style={styles.kpiHint}>{finesData.summary?.countUnpaid ?? 0} open</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>UNREAD NOTICES</Text>
                  <Text style={styles.kpiValue}>{noticesData.unreadCount ?? 0}</Text>
                  <Text style={styles.kpiHint}>{noticesData.notices?.length ?? 0} total</Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Subject Attendance</Text>
                {(attendance?.byCourse ?? []).map((c) => (
                  <View key={c.course_id} style={styles.listRow}>
                    <View>
                      <Text style={styles.rowTitle}>{c.code} · {c.name}</Text>
                      <Text style={styles.rowSub}>P:{c.present} L:{c.late} A:{c.absent}</Text>
                    </View>
                    <Text style={[styles.pctText, c.percentage < 75 && styles.dangerText]}>
                      {c.percentage}%
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {tab === 'attendance' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Attendance History ({overall.percentage}%)</Text>
              {(attendance?.recent ?? []).map((rec) => (
                <View key={rec.id} style={styles.listRow}>
                  <View>
                    <Text style={styles.rowTitle}>{rec.course?.code || rec.device?.mapped_room || 'Session'}</Text>
                    <Text style={styles.rowSub}>
                      {new Date(rec.timestamp).toLocaleString()} · {rec.source}
                    </Text>
                  </View>
                  <Text style={styles.badgeText}>{String(rec.status).toUpperCase()}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {tab === 'timetable' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Weekly Class Timetable</Text>
              {slots.map((slot) => (
                <View key={slot.id} style={styles.listRow}>
                  <View>
                    <Text style={styles.rowTitle}>{slot.day} · {slot.start_time}–{slot.end_time}</Text>
                    <Text style={styles.rowSub}>
                      {slot.course?.code} {slot.course?.name} · Room {slot.room}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {tab === 'fees' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Semester Fees</Text>
                {(feesData.fees ?? []).map((fee) => (
                  <View key={fee.id} style={styles.listRow}>
                    <View>
                      <Text style={styles.rowTitle}>{fee.label}</Text>
                      <Text style={styles.rowSub}>
                        Paid ₹{fee.paid_amount} / ₹{fee.total_amount} · Status: {fee.status}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Fines</Text>
                {(finesData.fines ?? []).length === 0 ? (
                  <Text style={styles.muted}>No fines recorded.</Text>
                ) : (
                  finesData.fines.map((fine) => (
                    <View key={fine.id} style={styles.listRow}>
                      <View>
                        <Text style={styles.rowTitle}>₹{fine.amount} ({fine.status})</Text>
                        <Text style={styles.rowSub}>{fine.reason}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </>
          ) : null}

          {tab === 'notices' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Notices &amp; Live Alerts</Text>
              {(noticesData.notices ?? []).map((n) => (
                <View key={n.id} style={styles.noticeItem}>
                  <Text style={styles.rowTitle}>{!n.is_read ? '● ' : ''}{n.title}</Text>
                  <Text style={styles.rowSub}>{n.type.toUpperCase()} · {n.target_scope}</Text>
                  <Text style={styles.bodyText}>{n.content}</Text>
                  {!n.is_read ? (
                    <Pressable style={styles.smallBtn} onPress={() => handleMarkNoticeRead(n.id)}>
                      <Text style={styles.smallBtnText}>Mark as read</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {tab === 'qr' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Event QR + GPS Geofence Check-In</Text>
              <Text style={styles.rowSub}>
                Scan or paste the 45-second rotating venue QR token along with your device GPS coordinates.
              </Text>
              {events.map((ev) => (
                <Pressable
                  key={ev.id}
                  style={[styles.eventChip, selectedEventId === ev.id && styles.eventChipActive]}
                  onPress={() => setSelectedEventId(ev.id)}
                >
                  <Text style={styles.rowTitle}>{ev.title}</Text>
                  <Text style={styles.rowSub}>{ev.venue} (Radius {ev.geofence_radius_m}m)</Text>
                </Pressable>
              ))}
              <Text style={styles.label}>QR Token Payload</Text>
              <TextInput
                style={styles.input}
                placeholder="Paste scanned QR token"
                value={qrTokenInput}
                onChangeText={setQrTokenInput}
                autoCapitalize="none"
              />
              <Text style={styles.label}>GPS Latitude / Longitude</Text>
              <View style={styles.coordRow}>
                <TextInput style={[styles.input, styles.flex]} value={latInput} onChangeText={setLatInput} />
                <TextInput style={[styles.input, styles.flex]} value={lngInput} onChangeText={setLngInput} />
              </View>
              <Pressable style={styles.primaryBtn} onPress={handleQrCheckIn}>
                <Text style={styles.primaryBtnText}>Verify QR &amp; Check In</Text>
              </Pressable>
              {scanResult ? (
                <Text style={[styles.resultNote, !scanResult.ok && styles.dangerText]}>
                  {scanResult.text}
                </Text>
              ) : null}
            </View>
          ) : null}

          {tab === 'profile' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Contact Details</Text>
                <Text style={styles.label}>Phone</Text>
                <TextInput style={styles.input} value={phone} onChangeText={setPhone} />
                <Text style={styles.label}>Guardian Name</Text>
                <TextInput style={styles.input} value={guardianName} onChangeText={setGuardianName} />
                <Pressable style={styles.primaryBtn} onPress={handleSaveProfile}>
                  <Text style={styles.primaryBtnText}>Save Contact Info</Text>
                </Pressable>
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Change Own Password</Text>
                <Text style={styles.label}>Current Password</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                />
                <Text style={styles.label}>New Password (min 8 chars)</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
                <Pressable style={styles.primaryBtn} onPress={handleChangePassword}>
                  <Text style={styles.primaryBtnText}>Update Password</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </ScrollView>
      )}

      <View style={styles.tabBar}>
        {TABS.map((item) => (
          <Pressable
            key={item.key}
            style={[styles.tabItem, tab === item.key && styles.tabItemActive]}
            onPress={() => setTab(item.key)}
          >
            <Text style={[styles.tabLabel, tab === item.key && styles.tabLabelActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  topTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  topSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  signOutPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  signOutText: { fontSize: 12, fontWeight: '600', color: colors.charcoal },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  muted: { fontSize: 13, color: colors.muted },
  scroll: { flex: 1 },
  content: { padding: spacing.gutter, gap: 14, paddingBottom: 32 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radii.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  kpiLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: colors.muted },
  kpiValue: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 6 },
  kpiHint: { fontSize: 11, color: colors.muted, marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 10 },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowTitle: { fontSize: 13.5, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  pctText: { fontSize: 14, fontWeight: '700', color: '#059669' },
  dangerText: { color: colors.danger },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.charcoal },
  noticeItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  bodyText: { fontSize: 13, color: colors.charcoal, marginTop: 6, lineHeight: 19 },
  smallBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.field,
    backgroundColor: colors.beige,
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: colors.charcoal },
  label: { marginTop: 12, marginBottom: 4, fontSize: 12, fontWeight: '600', color: colors.charcoal },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.field,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: '#fff',
  },
  coordRow: { flexDirection: 'row', gap: 8 },
  primaryBtn: {
    marginTop: 14,
    height: 44,
    borderRadius: radii.field,
    backgroundColor: colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: colors.canvas, fontSize: 14, fontWeight: '600' },
  eventChip: {
    marginTop: 8,
    padding: 10,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.line,
  },
  eventChipActive: { borderColor: colors.charcoal, backgroundColor: colors.beige },
  resultNote: { marginTop: 10, fontSize: 13, fontWeight: '600', color: '#059669' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  tabItemActive: { backgroundColor: colors.beige },
  tabLabel: { fontSize: 10.5, fontWeight: '600', color: colors.muted },
  tabLabelActive: { color: colors.charcoal, fontWeight: '700' },
});
