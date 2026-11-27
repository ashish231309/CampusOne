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
  { key: 'timetable', label: 'Schedule' },
  { key: 'attendance', label: 'Roster' },
  { key: 'notices', label: 'Notices' },
  { key: 'profile', label: 'Account' },
];

export function FacultyMobileApp({ user, onSignOut }) {
  const [tab, setTab] = useState('timetable');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [slots, setSlots] = useState([]);
  const [notices, setNotices] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [roster, setRoster] = useState([]);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [tt, notRes] = await Promise.all([
        mobileApi.get('/timetable'),
        mobileApi.get('/notices'),
      ]);
      const slotList = tt?.slots ?? [];
      setSlots(slotList);
      setNotices(notRes?.notices ?? []);

      const firstCourseId = selectedCourseId || slotList[0]?.course_id;
      if (firstCourseId) {
        setSelectedCourseId(firstCourseId);
        const rosterRes = await mobileApi.get(`/attendance/roster?course_id=${firstCourseId}`);
        setRoster(rosterRes?.roster ?? []);
      }
    } catch (err) {
      Alert.alert('Sync Error', err?.message || 'Unable to load faculty schedule.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCourseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleStatus = (studentId) => {
    const order = ['present', 'late', 'absent'];
    setRoster((prev) =>
      prev.map((row) =>
        row.student_id === studentId
          ? { ...row, status: order[(order.indexOf(row.status) + 1) % order.length] }
          : row,
      ),
    );
  };

  const handleSaveRoster = async () => {
    if (!selectedCourseId || roster.length === 0) return;
    try {
      await mobileApi.post('/attendance/manual', {
        course_id: selectedCourseId,
        entries: roster.map((r) => ({ student_id: r.student_id, status: r.status })),
      });
      Alert.alert('Saved', 'Lecture attendance submitted and pushed to students.');
      loadAll();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to save attendance.');
    }
  };

  const handlePostNotice = async () => {
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      Alert.alert('Missing fields', 'Enter a notice title and message.');
      return;
    }
    try {
      await mobileApi.post('/notices', {
        title: noticeTitle.trim(),
        content: noticeBody.trim(),
        type: 'reschedule',
        target_scope: 'ALL',
      });
      setNoticeTitle('');
      setNoticeBody('');
      Alert.alert('Published', 'Live notice pushed to your department students.');
      loadAll();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to publish notice.');
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      Alert.alert('Validation', 'Enter current password and new password (min 8 chars).');
      return;
    }
    try {
      await mobileApi.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Updated', 'Your password has been updated.');
    } catch (err) {
      Alert.alert('Error', err?.message || 'Password change failed.');
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topTitle}>CampusOne Faculty</Text>
          <Text style={styles.topSub}>{user.name} · {user.email}</Text>
        </View>
        <Pressable style={styles.signOutPill} onPress={onSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.charcoal} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAll();
              }}
            />
          }
        >
          {tab === 'timetable' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Teaching Timetable</Text>
              {slots.map((slot) => (
                <View key={slot.id} style={styles.listRow}>
                  <View>
                    <Text style={styles.rowTitle}>
                      {slot.day} · {slot.start_time}–{slot.end_time}
                    </Text>
                    <Text style={styles.rowSub}>
                      {slot.course?.code} ({slot.section}) · Room {slot.room}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {tab === 'attendance' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Pre-filled Biometric Roster</Text>
              <Text style={styles.rowSub}>Tap a student status to cycle Present / Late / Absent.</Text>
              {roster.map((row) => (
                <Pressable
                  key={row.student_id}
                  style={styles.listRow}
                  onPress={() => toggleStatus(row.student_id)}
                >
                  <View>
                    <Text style={styles.rowTitle}>{row.name}</Text>
                    <Text style={styles.rowSub}>
                      {row.roll_no} {row.biometric_verified ? '· Biometric verified' : ''}
                    </Text>
                  </View>
                  <Text style={styles.statusPill}>{row.status.toUpperCase()}</Text>
                </Pressable>
              ))}
              <Pressable style={styles.primaryBtn} onPress={handleSaveRoster}>
                <Text style={styles.primaryBtnText}>Submit Attendance</Text>
              </Pressable>
            </View>
          ) : null}

          {tab === 'notices' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Send Live Class Notice</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Title (e.g. Lab shifted to LAB-104)"
                  value={noticeTitle}
                  onChangeText={setNoticeTitle}
                />
                <TextInput
                  style={[styles.input, { height: 80, marginTop: 8, textAlignVertical: 'top', paddingTop: 10 }]}
                  placeholder="Details…"
                  multiline
                  value={noticeBody}
                  onChangeText={setNoticeBody}
                />
                <Pressable style={styles.primaryBtn} onPress={handlePostNotice}>
                  <Text style={styles.primaryBtnText}>Publish Notice Live</Text>
                </Pressable>
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Recent Notices</Text>
                {notices.map((n) => (
                  <View key={n.id} style={styles.listRow}>
                    <View>
                      <Text style={styles.rowTitle}>{n.title}</Text>
                      <Text style={styles.rowSub}>{n.type} · {n.target_scope}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {tab === 'profile' ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Change Own Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Current password"
                secureTextEntry
                value={currentPassword}
                onChangeText={setCurrentPassword}
              />
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="New password (min 8 chars)"
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <Pressable style={styles.primaryBtn} onPress={handleChangePassword}>
                <Text style={styles.primaryBtnText}>Update Password</Text>
              </Pressable>
            </View>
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  content: { padding: spacing.gutter, gap: 14 },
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
  statusPill: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.charcoal,
    backgroundColor: colors.beige,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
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
  primaryBtn: {
    marginTop: 14,
    height: 44,
    borderRadius: radii.field,
    backgroundColor: colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: colors.canvas, fontSize: 14, fontWeight: '600' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  tabItemActive: { backgroundColor: colors.beige },
  tabLabel: { fontSize: 11, fontWeight: '600', color: colors.muted },
  tabLabelActive: { color: colors.charcoal, fontWeight: '700' },
});
