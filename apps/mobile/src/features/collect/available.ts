/**
 * Whether this build can collect the field test set. Apple refuses hidden
 * features: the published app has none. A build for the phone of the developer
 * gets it with EXPO_PUBLIC_COLLECT=1.
 */
export const COLLECT_AVAILABLE = __DEV__ || process.env.EXPO_PUBLIC_COLLECT === '1';
