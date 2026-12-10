import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';

export const ALARM_CATEGORY_ID = 'PROXIMITY_ALARM_CATEGORY';
export const DISMISS_ACTION_ID = 'DISMISS_ALARM';
const ALARM_CHANNEL_ID = 'gps-travel-alarm-critical';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ALARM_SOUND_ASSET = require('../../assets/alarm.wav');

let activeSound: Audio.Sound | null = null;
let configured = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function configureAlertSubsystem(): Promise<void> {
  if (configured) return;

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    staysActiveInBackground: true,
    playsInSilentModeIOS: true,
    interruptionModeIOS: InterruptionModeIOS.DuckOthers,
    interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
    shouldDuckAndroid: false,
    playThroughEarpieceAndroid: false,
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
      name: 'Destination Arrival Alarms',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 700, 300, 700],
      sound: 'default',
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  await Notifications.setNotificationCategoryAsync(ALARM_CATEGORY_ID, [
    {
      identifier: DISMISS_ACTION_ID,
      buttonTitle: 'Dismiss Alarm',
      options: {
        opensAppToForeground: true,
      },
    },
  ]);

  configured = true;
}

export async function requestNotificationPermission(): Promise<boolean> {
  await configureAlertSubsystem();
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function fireProximityAlert(
  journeyId: string,
  destinationName: string,
  distanceMeters: number
): Promise<void> {
  await configureAlertSubsystem();
  await stopProximityAlert();

  Vibration.vibrate([0, 700, 300, 700, 300, 700], true);

  try {
    const { sound } = await Audio.Sound.createAsync(ALARM_SOUND_ASSET, {
      isLooping: true,
      shouldPlay: true,
      volume: 1.0,
    });
    activeSound = sound;
  } catch {
    // Vibration + notification still fire if audio device fails to initialize.
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Approaching Destination!',
      body: `You are ${Math.round(distanceMeters)} m away from ${destinationName}.`,
      sound: true,
      sticky: true,
      categoryIdentifier: ALARM_CATEGORY_ID,
      data: { journeyId, destinationName },
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: null,
  });
}

export async function stopProximityAlert(): Promise<void> {
  Vibration.cancel();
  if (activeSound) {
    try {
      await activeSound.stopAsync();
      await activeSound.unloadAsync();
    } catch {
      // Ignore cleanup errors if sound was already unloaded.
    } finally {
      activeSound = null;
    }
  }
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

export function subscribeToNotificationDismiss(
  onDismiss: (journeyId: string | undefined) => void | Promise<void>
): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.actionIdentifier === DISMISS_ACTION_ID) {
      const journeyId = response.notification.request.content.data?.journeyId as
        | string
        | undefined;
      Promise.resolve(onDismiss(journeyId)).catch(() => {});
    }
  });

  return () => {
    subscription.remove();
  };
}
