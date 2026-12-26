import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '../i18n';
import { addDays, dayOf } from '../logic/dates';
import { dues, Overview, reminderDays, rs } from '../logic/loans';

const CHANNEL = 'reminders';
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('Payment reminders'), importance: AndroidImportance.HIGH });
  const now = await Notifications.getPermissionsAsync();
  return now.granted || (now.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
}

/** This phone's Expo push address, or null when push is not set up (Expo Go, no EAS project, or not allowed). */
export async function pushToken(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return null;
  try { return (await allowed()) ? (await Notifications.getExpoPushTokenAsync({ projectId })).data : null; } catch { return null; }
}

export const cancelReminders = async () => { try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch { /* nothing was scheduled */ } };

/** Without push, the phone reminds by itself at 9 am: 3, 2 and 1 days before, on the day, and for a week after. */
export async function scheduleReminders(d: Overview): Promise<void> {
  try {
    await cancelReminders();
    const unpaid = dues(d.loans, d.today);
    if (!unpaid.length || !(await allowed())) return;
    const all = unpaid.flatMap(({ loan, repayment: r }) => [
      ...reminderDays(r.due).map(({ on, before }) => ({ on, title: before ? t('{lender} is due in {n} days', { lender: loan.lender, n: before }) : t('{lender} is due today', { lender: loan.lender }), body: t('Pay {amount}, then mark it as paid.', { amount: rs(r.amount) }) })),
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ on: addDays(r.due, n), title: t('{lender} is {n} days late', { lender: loan.lender, n }), body: t('Pay {amount}, then mark it as paid.', { amount: rs(r.amount) }) })),
    ]);
    const nine = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 9);
    const today = dayOf(new Date());
    // iOS keeps at most 64, so the nearest come first.
    for (const n of all.filter((x) => x.on >= today && nine(x.on).getTime() > Date.now()).sort((a, b) => a.on.localeCompare(b.on)).slice(0, 60))
      await Notifications.scheduleNotificationAsync({ content: { title: n.title, body: n.body }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nine(n.on), channelId: CHANNEL } });
  } catch { /* reminders must never break the app */ }
}
