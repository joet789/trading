import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { Portfolio } from '@trading/sim-core';
import { formatUsd } from '@trading/ui';

/**
 * Scaffold screen. Exercises the shared workspace packages so a successful
 * render confirms Metro resolves the monorepo correctly. The real mobile
 * trading UI (charts in a WebView, order tickets) lands in Phase 3.
 */
export function App(): React.JSX.Element {
  const pf = new Portfolio(100_000);
  pf.apply({
    orderId: '00000000-0000-0000-0000-000000000000',
    symbol: 'AAPL',
    side: 'buy',
    quantity: 100,
    price: 190,
    filledAt: 0n,
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Trading Simulator</Text>
      <Text>Mobile scaffold is wired.</Text>
      <Text>Sample equity: {formatUsd(pf.equity({ AAPL: 192.5 }))}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
  },
});
