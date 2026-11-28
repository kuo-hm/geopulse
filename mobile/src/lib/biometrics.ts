import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';

export interface BiometricCapabilities {
  available: boolean;
  hasHardware: boolean;
  isEnrolled: boolean;
  label: string;
  types: LocalAuthentication.AuthenticationType[];
}

export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = hasHardware ? await LocalAuthentication.isEnrolledAsync() : false;
  const types = hasHardware
    ? await LocalAuthentication.supportedAuthenticationTypesAsync()
    : [];

  let label = 'Biometrics';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
    label = 'Fingerprint';
  } else if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
    label = 'Face ID';
  } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
    label = 'Iris';
  }

  return {
    available: hasHardware && isEnrolled,
    hasHardware,
    isEnrolled,
    label,
    types,
  };
}

export async function authenticateWithBiometrics(
  promptMessage = 'Verify your identity for GeoPulse',
  fallbackLabel = 'Use Password',
): Promise<{ success: boolean; error?: string }> {
  const caps = await getBiometricCapabilities();
  if (!caps.available) {
    return {
      success: false,
      error: !caps.hasHardware
        ? 'Biometric hardware unavailable on this device'
        : 'No fingerprint or biometric enrolled in device settings',
    };
  }

  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    fallbackLabel,
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });

  if (result.success) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return { success: true };
  }

  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  return {
    success: false,
    error: result.error ?? 'Authentication cancelled',
  };
}
