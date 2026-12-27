/** Browsers get no notifications. ui/ReminderBanner.tsx shows the reminder inside the app instead. */
export const pushToken = async (): Promise<string | null> => null;
export const scheduleReminders = async (_: unknown) => {};
export const cancelReminders = async () => {};
