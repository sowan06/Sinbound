/**
 * Root layout.
 *
 * Responsibilities, in order:
 *   1. Keep the splash screen up until fonts + database are ready.
 *   2. Load the three custom fonts from spec §3.
 *   3. Run SQLite migrations + catalogue seeding once.
 *   4. Hand off to the router.
 *
 * Follows the Expo SDK 57 font + SQLite guidance (useFonts hook,
 * SQLiteProvider with an async onInit).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DATABASE_NAME, migrate } from '../db/migrations';
import { seedCatalogues } from '../db/seed';
import { colors } from '../theme/tokens';
import { AppText } from '../components/AppText';

void SplashScreen.preventAutoHideAsync();

/** Runs on first database open — migrations then catalogue seeding. */
async function initialiseDatabase(db: SQLiteDatabase) {
  await migrate(db);
  await seedCatalogues(db);
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NewRocker: require('../../assets/fonts/NewRocker-Regular.ttf'),
    PressStart2P: require('../../assets/fonts/PressStart2P-Regular.ttf'),
    Inter: require('../../assets/fonts/Inter-Regular.ttf'),
  });

  const [dbReady, setDbReady] = useState(false);

  // If the database fails to open we must still surface *something* rather
  // than hanging on the splash screen forever.
  const [dbError, setDbError] = useState<Error | null>(null);

  const fontsSettled = fontsLoaded || !!fontError;
  const ready = fontsSettled && (dbReady || !!dbError);

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  const handleInit = useCallback(async (db: SQLiteDatabase) => {
    try {
      await initialiseDatabase(db);
      setDbReady(true);
    } catch (e) {
      setDbError(e instanceof Error ? e : new Error(String(e)));
      throw e;
    }
  }, []);

  // NOTE: the SQLiteProvider must always be mounted so its `onInit` can run and
  // flip `dbReady`. The splash is held (and the router withheld) until then,
  // but the provider subtree itself is never gated behind readiness — doing so
  // would deadlock, since nothing else can signal that the database opened.
  if (dbError && !dbReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.fallback}>
          <AppText variant="heading" color={colors.bloodRed} center>
            The void rejects your offering.
          </AppText>
          <AppText variant="bodyMuted" center style={styles.fallbackMsg}>
            The database could not be opened. Restart the app to try again.
          </AppText>
          <AppText variant="caption" center color={colors.tombGrey}>
            {dbError.message}
          </AppText>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SQLiteProvider
        databaseName={DATABASE_NAME}
        onInit={handleInit}
        onError={(e) => setDbError(e)}
      >
        {/* While fonts/database settle we render an empty dark surface; the
            splash screen is still covering everything at this point. */}
        {ready ? (
          <View style={styles.root}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.voidBlack },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(tabs)" />
            </Stack>
          </View>
        ) : (
          <View style={styles.root} />
        )}
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.voidBlack },
  fallback: {
    flex: 1,
    backgroundColor: colors.voidBlack,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  fallbackMsg: { maxWidth: 320 },
});
