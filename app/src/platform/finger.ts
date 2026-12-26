import * as LocalAuthentication from 'expo-local-authentication';

export const canUseFinger = async () => { try { return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync()); } catch { return false; } };
/** True only when the phone recognised its owner. The phone's own passcode is not accepted instead of the PIN. */
export const askFinger = async (message: string) => { try { return (await LocalAuthentication.authenticateAsync({ promptMessage: message, disableDeviceFallback: true })).success; } catch { return false; } };
