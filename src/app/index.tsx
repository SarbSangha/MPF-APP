import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

// Temporary screen until the navigation shell (Sprint 0, step 9). Unstyled on purpose:
// design tokens do not exist yet.
export default function Index() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'My Property Fact' }} />
      <Text>Foundation in progress — navigation shell arrives in Sprint 0, step 9.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
