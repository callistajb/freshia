import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { getCountdownParts } from "../utils/fruitLifecycle";

interface LiveCountdownBadgeProps {
  targetTimestampMs: number;
  accentColor: string;
  isExpired?: boolean;
  compact?: boolean;
}

/**
 * Timer hitung mundur real-time (Hari : Jam : Menit : Detik) yang berdetak tiap 1 detik
 * secara terisolasi agar tidak membebani performa layar utama.
 */
export function LiveCountdownBadge({
  targetTimestampMs,
  accentColor,
  isExpired = false,
  compact = false,
}: LiveCountdownBadgeProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (isExpired || targetTimestampMs <= 0) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isExpired, targetTimestampMs]);

  const parts = getCountdownParts(isExpired ? 0 : targetTimestampMs, nowMs);

  if (compact) {
    return (
      <Text style={[styles.compactText, { color: accentColor }]}>
        {parts.isZero ? "00h : 00j : 00m : 00d (Habis)" : parts.compactText}
      </Text>
    );
  }

  const boxes = [
    { val: parts.days, label: "Hari" },
    { val: parts.hours, label: "Jam" },
    { val: parts.minutes, label: "Mnt" },
    { val: parts.seconds, label: "Dtk" },
  ];

  return (
    <View style={styles.row}>
      {boxes.map((b, idx) => (
        <View key={b.label} style={styles.unitGroup}>
          <View style={[styles.box, { borderColor: accentColor }]}>
            <Text style={[styles.value, { color: accentColor }]}>{b.val}</Text>
            <Text style={styles.label}>{b.label}</Text>
          </View>
          {idx < boxes.length - 1 && (
            <Text style={[styles.colon, { color: accentColor }]}>:</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 4,
  },
  unitGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  box: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 9,
    alignItems: "center",
    minWidth: 48,
  },
  value: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  label: {
    fontSize: 9.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#6E6565",
    marginTop: -1,
  },
  colon: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    fontWeight: "800",
  },
  compactText: {
    fontSize: 11.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
